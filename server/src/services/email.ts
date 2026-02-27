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
import { classifyEmail } from './ai';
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

function createSmtpTransport(config: EmailConfig) {
  const smtpPort = Number(config.smtpPort) || 587;
  const tlsEnabled = config.smtpTls !== false;

  // 465 使用隐式 TLS；其他端口在明文连接后升级到 STARTTLS。
  const secure = tlsEnabled && smtpPort === 465;

  const transportOptions: any = {
    host: config.smtpHost,
    port: smtpPort,
    secure,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPassword,
    },
  };

  // 为 STARTTLS (端口 587/25) 添加 TLS 配置
  if (tlsEnabled && !secure) {
    transportOptions.requireTLS = true;
    transportOptions.tls = {
      // 允许更广泛的 TLS 版本兼容性
      minVersion: 'TLSv1',
      // 在某些自签名证书或内部邮件服务器上可能需要
      rejectUnauthorized: true,
      // 允许使用不安全的 cipher 以兼容旧服务器
      ciphers: 'SSLv3',
    };
  }

  // 为 SSL/TLS (端口 465) 添加 TLS 配置
  if (secure) {
    transportOptions.tls = {
      minVersion: 'TLSv1',
      rejectUnauthorized: true,
    };
  }

  return nodemailer.createTransport(transportOptions);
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

  try {
    await new Promise<void>((resolve, reject) => {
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
        resolve();
      });

      imap.once('error', (err: Error) => {
        reject(new Error(`IMAP 连接失败: ${err.message}`));
      });

      imap.connect();
    });

    const transporter = createSmtpTransport(config);
    await transporter.verify();

    return { success: true, message: '邮箱连接成功（IMAP + SMTP）' };
  } catch (error: any) {
    return { success: false, message: `连接失败: ${error.message}` };
  }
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

    imap.once('ready', () => {
      let processedCount = 0;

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
 * 流程：AI 分类 → 判重（email） → 解析 → 入库
 */
export async function processEmail(parsed: ParsedMail): Promise<number> {
  let count = 0;
  const senderEmail = parsed.from?.value?.[0]?.address || '';
  const subject = parsed.subject || '';

  // ── Step 1: 检查是否有简历类附件 ──
  const resumeAttachments = (parsed.attachments || []).filter(att => {
    const ext = path.extname(att.filename || '').toLowerCase();
    return ['.pdf', '.docx', '.doc'].includes(ext);
  });
  const hasResumeAttachment = resumeAttachments.length > 0;

  // ── Step 2: AI 分类 — 只有简历/求职邮件才继续处理 ──
  const htmlText = typeof parsed.html === 'string' ? parsed.html.replace(/<[^>]*>/g, ' ') : '';
  const bodySnippet = parsed.text || htmlText || '';
  const classification = await classifyEmail(subject, bodySnippet, hasResumeAttachment);

  if (!classification.isResume) {
    logger.info(`邮件跳过（非简历）: "${subject}" — ${classification.reason}`, { from: senderEmail });
    return 0;
  }

  logger.info(`邮件判定为简历: "${subject}" — ${classification.reason}`, { from: senderEmail });

  // ── Step 3: 判重 — 同一发件人 email 是否已在数据库中 ──
  if (senderEmail) {
    const existing = db.prepare(
      'SELECT id FROM resumes WHERE email = ? LIMIT 1'
    ).get(senderEmail) as { id: string } | undefined;

    if (existing) {
      logger.info(`邮件跳过（重复候选人）: ${senderEmail} 已存在 resume=${existing.id}`, { subject });
      return 0;
    }
  }

  // ── Step 4: 处理附件简历 ──
  const uploadDir = path.resolve('./data/attachments');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  if (hasResumeAttachment) {
    for (const attachment of resumeAttachments) {
      const ext = path.extname(attachment.filename || '').toLowerCase();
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
        senderEmail,
        resumeData.phone || '',
        subject,
        resumeData.rawContent || '',
        parsed.messageId || '',
        subject,
        attachment.filename || '',
        filePath,
      );

      count++;
      logger.info(`成功处理简历: ${attachment.filename}`, { id });

      // 同一封邮件多个附件只建一条 resume（用第一个附件），避免重复
      break;
    }
  } else if (parsed.text) {
    // 没有附件但 AI 判定为简历（纯文本求职信）
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO resumes (id, candidate_name, email, raw_content,
                           source_email_id, source_email_subject, status)
      VALUES (?, ?, ?, ?, ?, ?, 'new')
    `);

    stmt.run(
      id,
      parsed.from?.value?.[0]?.name || '未知',
      senderEmail,
      parsed.text,
      parsed.messageId || '',
      subject,
    );

    count++;
    logger.info(`成功处理纯文本简历`, { id, from: senderEmail });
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

  const transporter = createSmtpTransport(config);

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

  const transporter = createSmtpTransport(config);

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
