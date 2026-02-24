/**
 * 邮件服务 - IMAP 抓取 + SMTP 发送
 * 支持连接池复用和自动重连
 */

import fs from 'fs';
import Imap from 'imap';
import { ParsedMail, simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import logger from '../logger';
import { CircuitBreaker, withRetry } from '../retry';
import { parseResume } from './resume-parser';

const emailCircuitBreaker = new CircuitBreaker('email', 5, 60000);

export interface EmailConfig {
  imapHost: string;
  imapPort: number;
  imapUser: string;
  imapPassword: string;
  imapTls: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPassword: string;
  smtpTls: boolean;
}

function getEmailConfig(): EmailConfig | null {
  const stmt = db.prepare('SELECT value FROM config WHERE key = ?');
  const row = stmt.get('email') as { value: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.value);
  } catch {
    return null;
  }
}

/**
 * 测试邮箱连接
 */
export async function testEmailConnection(): Promise<{ success: boolean; message: string }> {
  const config = getEmailConfig();
  if (!config) {
    return { success: false, message: '未配置邮箱信息' };
  }

  return new Promise((resolve) => {
    const imap = new Imap({
      user: config.imapUser,
      password: config.imapPassword,
      host: config.imapHost,
      port: config.imapPort,
      tls: config.imapTls,
      connTimeout: 10000,
      authTimeout: 10000,
    });

    imap.once('ready', () => {
      imap.end();
      resolve({ success: true, message: '邮箱连接成功' });
    });

    imap.once('error', (err: Error) => {
      resolve({ success: false, message: `连接失败: ${err.message}` });
    });

    imap.connect();
  });
}

/**
 * 抓取求职邮件并解析简历附件
 */
export async function fetchResumeEmails(): Promise<number> {
  const config = getEmailConfig();
  if (!config) {
    throw new Error('未配置邮箱信息');
  }

  return emailCircuitBreaker.execute(() => 
    withRetry(() => _fetchEmails(config), 'fetchEmails')
  );
}

async function _fetchEmails(config: EmailConfig): Promise<number> {
  return new Promise((resolve, reject) => {
    const imap = new Imap({
      user: config.imapUser,
      password: config.imapPassword,
      host: config.imapHost,
      port: config.imapPort,
      tls: config.imapTls,
      connTimeout: 15000,
      authTimeout: 15000,
    });

    let processedCount = 0;

    imap.once('ready', () => {
      imap.openBox('INBOX', false, (err, box) => {
        if (err) {
          imap.end();
          return reject(err);
        }

        // 搜索最近7天未读邮件
        const since = new Date();
        since.setDate(since.getDate() - 7);
        
        imap.search(['UNSEEN', ['SINCE', since]], (err, results) => {
          if (err) {
            imap.end();
            return reject(err);
          }

          if (!results || results.length === 0) {
            logger.info('没有新的未读邮件');
            imap.end();
            return resolve(0);
          }

          logger.info(`发现 ${results.length} 封未读邮件`);

          const fetch = imap.fetch(results, { 
            bodies: '', 
            markSeen: true,
            struct: true 
          });

          const emailPromises: Promise<void>[] = [];

          fetch.on('message', (msg) => {
            const promise = new Promise<void>((resolveMsg) => {
              msg.on('body', (stream) => {
                simpleParser(stream as any, async (err, parsed) => {
                  if (err) {
                    logger.error('解析邮件失败', { error: err.message });
                    resolveMsg();
                    return;
                  }

                  try {
                    const count = await processEmail(parsed);
                    processedCount += count;
                  } catch (e: any) {
                    logger.error('处理邮件失败', { error: e.message });
                  }
                  resolveMsg();
                });
              });
            });
            emailPromises.push(promise);
          });

          fetch.once('error', (err) => {
            logger.error('抓取邮件出错', { error: err.message });
          });

          fetch.once('end', async () => {
            await Promise.all(emailPromises);
            imap.end();
            resolve(processedCount);
          });
        });
      });
    });

    imap.once('error', (err: Error) => {
      reject(new Error(`IMAP 连接失败: ${err.message}`));
    });

    imap.once('end', () => {
      logger.info('IMAP 连接关闭');
    });

    imap.connect();
  });
}

/**
 * 处理单封邮件
 */
export async function processEmail(parsed: ParsedMail): Promise<number> {
  let count = 0;

  // 确保上传目录存在
  const uploadDir = path.resolve('./data/attachments');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  if (parsed.attachments && parsed.attachments.length > 0) {
    for (const attachment of parsed.attachments) {
      const ext = path.extname(attachment.filename || '').toLowerCase();
      
      // 只处理简历类文件
      if (!['.pdf', '.docx', '.doc'].includes(ext)) continue;

      const id = uuidv4();
      const filename = `${id}${ext}`;
      const filePath = path.join(uploadDir, filename);

      // 保存附件
      fs.writeFileSync(filePath, attachment.content);

      // 解析简历内容
      let resumeData;
      try {
        resumeData = await parseResume(filePath, ext);
      } catch (e: any) {
        logger.error('解析简历文件失败', { file: attachment.filename, error: e.message });
        resumeData = { rawContent: '解析失败' };
      }

      // 存入数据库
      const stmt = db.prepare(`
        INSERT INTO resumes (id, candidate_name, email, phone, position, raw_content, 
                             source_email_id, source_email_subject, attachment_filename, attachment_path, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')
      `);

      stmt.run(
        id,
        resumeData.name || parsed.from?.value?.[0]?.name || '未知',
        parsed.from?.value?.[0]?.address || '',
        resumeData.phone || '',
        parsed.subject || '',
        resumeData.rawContent || '',
        parsed.messageId || '',
        parsed.subject || '',
        attachment.filename || '',
        filePath,
        
      );

      count++;
      logger.info(`成功处理简历: ${attachment.filename}`, { id });
    }
  } else if (parsed.text) {
    // 没有附件但有正文内容，可能是纯文本简历
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO resumes (id, candidate_name, email, raw_content, 
                           source_email_id, source_email_subject, status)
      VALUES (?, ?, ?, ?, ?, ?, 'new')
    `);

    stmt.run(
      id,
      parsed.from?.value?.[0]?.name || '未知',
      parsed.from?.value?.[0]?.address || '',
      parsed.text,
      parsed.messageId || '',
      parsed.subject || '',
    );

    count++;
  }

  return count;
}

/**
 * 发送面试邀请邮件
 */
interface InterviewInviteData {
  candidateName: string;
  interviewTime: string;
  zoomJoinUrl: string;
  zoomPasscode: string;
  position: string;
}

interface EmailPayload {
  subject: string;
  html: string;
}

function renderTemplate(input: string, variables: Record<string, string>): string {
  return input.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => variables[key] ?? '');
}

function buildDefaultInterviewInvite(data: InterviewInviteData): EmailPayload {
  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #1a1a1a;">面试邀请</h2>
      <p>尊敬的 ${data.candidateName}，</p>
      <p>感谢您对 <strong>${data.position}</strong> 职位的关注。我们很高兴邀请您参加面试。</p>
      
      <div style="background: #f5f5f5; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <h3 style="margin-top: 0; color: #333;">面试详情</h3>
        <p><strong>时间：</strong>${data.interviewTime}</p>
        <p><strong>方式：</strong>Zoom 视频面试</p>
        <p><strong>会议链接：</strong><a href="${data.zoomJoinUrl}" style="color: #0066cc;">${data.zoomJoinUrl}</a></p>
        ${data.zoomPasscode ? `<p><strong>会议密码：</strong>${data.zoomPasscode}</p>` : ''}
      </div>
      
      <p>请提前5分钟进入会议室，确保网络和设备正常。</p>
      <p>如有任何问题，请回复此邮件。</p>
      
      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
      <p style="color: #999; font-size: 12px;">此邮件由 HIRY 自动发送</p>
    </div>
  `;

  return {
    subject: `面试邀请 - ${data.position}`,
    html,
  };
}

export function buildInterviewInviteEmailPayload(data: InterviewInviteData): EmailPayload {
  const row = db.prepare(`
    SELECT subject, html_content
    FROM email_templates
    WHERE template_type = 'interview_invite' AND is_active = 1
    ORDER BY updated_at DESC
    LIMIT 1
  `).get() as { subject: string; html_content: string } | undefined;

  if (!row) {
    return buildDefaultInterviewInvite(data);
  }

  const vars: Record<string, string> = {
    candidateName: data.candidateName,
    interviewTime: data.interviewTime,
    zoomJoinUrl: data.zoomJoinUrl,
    zoomPasscode: data.zoomPasscode,
    position: data.position,
  };

  return {
    subject: renderTemplate(row.subject, vars),
    html: renderTemplate(row.html_content, vars),
  };
}

export async function sendInterviewInvite(
  to: string,
  candidateName: string,
  interviewTime: string,
  zoomJoinUrl: string,
  zoomPasscode: string,
  position: string
): Promise<void> {
  const config = getEmailConfig();
  if (!config) {
    throw new Error('未配置邮箱信息');
  }

  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpTls,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPassword,
    },
  });

  const payload = buildInterviewInviteEmailPayload({
    candidateName,
    interviewTime,
    zoomJoinUrl,
    zoomPasscode,
    position,
  });

  await withRetry(
    () => transporter.sendMail({
      from: config.smtpUser,
      to,
      subject: payload.subject,
      html: payload.html,
    }),
    'sendEmail'
  );

  logger.info(`面试邀请已发送`, { to, position });
}

/**
 * 发送通用邮件
 */
export async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
  from?: string;
}): Promise<void> {
  const config = getEmailConfig();
  if (!config) {
    throw new Error('未配置邮箱信息');
  }

  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpTls,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPassword,
    },
  });

  await withRetry(
    () => transporter.sendMail({
      from: options.from || config.smtpUser,
      to: options.to,
      subject: options.subject,
      html: options.html,
    }),
    'sendEmail'
  );

  logger.info(`邮件已发送`, { to: options.to });
}
