/**
 * 高级邮件服务 - F13
 * 支持模板渲染、占位符替换、AI内容生成
 */

import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import logger from '../logger';
import { logActivity } from './activityLog';
import { sendEmail } from './email';

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  content: string;
  builder_config: any;
  placeholders_required: string[];
  created_at: string;
  updated_at: string;
}

export interface EmailDraft {
  id: string;
  template_id?: string;
  subject: string;
  content: string;
  rendered_content: string;
  recipient_candidates: Array<{
    resume_id: string;
    email: string;
    name: string;
  }>;
  status: string;
  created_at: string;
}

const EMAIL_RENDER_TIMEOUT_MS = 10000;
const UNRESOLVED_PLACEHOLDER_REGEX = /{{\s*[^}]+\s*}}/g;

/**
 * 获取所有占位符
 */
export function getAllPlaceholders(): any[] {
  try {
    const stmt = db.prepare('SELECT * FROM email_placeholders ORDER BY category, variable_key');
    const rows = stmt.all() as any[];

    return rows.map(row => ({
      ...row,
      sample_value: row.sample_value || '',
    }));
  } catch (error: any) {
    logger.error('获取占位符失败', { error: error.message });
    throw error;
  }
}

/**
 * 从简历数据构建占位符上下文
 */
export function buildPlaceholderContext(resumeData: any, interviewData?: any): Record<string, string> {
  return {
    candidate_name: resumeData.candidate_name || '候选人',
    position: resumeData.position || '职位',
    salary_expectation: `${resumeData.salary_min || 0}-${resumeData.salary_max || 0}`,
    experience_years: String(resumeData.experience_years || 0),
    education: resumeData.education || '未知',
    department: resumeData.department || '部门',
    interview_time: interviewData?.scheduled_at ? new Date(interviewData.scheduled_at).toLocaleString('zh-CN', { hour12: false }) : '待定',
    interview_link: interviewData?.zoom_join_url || interviewData?.meeting_link || resumeData.meeting_link || '',
    interview_duration: interviewData?.duration_minutes ? `${interviewData.duration_minutes}分钟` : '待定',
    evaluation_comment: interviewData?.evaluation_comment || '（暂无评价）',
    company_name: process.env.COMPANY_NAME || 'Hiry',
  };
}

/**
 * 替换文本中的占位符
 */
export function replacePlaceholders(
  content: string,
  context: Record<string, string>
): string {
  try {
    let result = content;

    // 替换系统占位符 {{key}}
    for (const [key, value] of Object.entries(context)) {
      const regex = new RegExp(`{{${key}}}`, 'g');
      result = result.replace(regex, value);
    }

    return result;
  } catch (error: any) {
    logger.error('替换占位符失败', { error: error.message });
    throw error;
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;

  return new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} 超时（>${timeoutMs}ms）`));
    }, timeoutMs);

    promise
      .then((value) => {
        if (timer) clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        if (timer) clearTimeout(timer);
        reject(error);
      });
  });
}

function getUnresolvedPlaceholders(input: string): string[] {
  if (!input) return [];
  const matches = input.match(UNRESOLVED_PLACEHOLDER_REGEX) || [];
  return Array.from(new Set(matches.map((s) => s.trim())));
}

function assertFullyRenderedEmailPart(
  partName: 'subject' | 'content',
  rendered: string,
  recipientEmail: string
): void {
  const unresolved = getUnresolvedPlaceholders(rendered);
  if (unresolved.length === 0) return;

  throw new Error(
    `邮件${partName === 'subject' ? '主题' : '正文'}渲染未完成，已阻止发送（${recipientEmail}）：` +
      unresolved.join(', ')
  );
}

/**
 * 通过 DeepSeek API 生成 AI 内容
 */
export async function generateAiContent(
  prompt: string,
  context: Record<string, string>
): Promise<string> {
  try {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      logger.warn('DEEPSEEK_API_KEY未配置，使用模板回复');
      return prompt; // 回退处理
    }

    const contextStr = Object.entries(context)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');

    const fullPrompt = `根据以下候选人信息，${prompt}

候选人信息：
${contextStr}`;

    const response = await axios.post(
      'https://api.deepseek.com/chat/completions',
      {
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: fullPrompt }],
        temperature: 0.7,
        max_tokens: 500,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        timeout: 10000,
      }
    );

    const content = response.data?.choices?.[0]?.message?.content || prompt;
    logger.info('AI内容生成成功');
    return content;
  } catch (error: any) {
    logger.warn('AI内容生成失败，使用原始提示', { error: error.message });
    return prompt; // 回退处理
  }
}

/**
 * 渲染邮件模板（替换占位符 + AI内容生成）
 */
export async function renderEmailTemplate(
  content: string,
  resumeId: string,
  interviewId?: string
): Promise<string> {
  try {
    // 获取简历数据
    const resume = db.prepare('SELECT * FROM resumes WHERE id = ?').get(resumeId) as any;
    if (!resume) {
      throw new Error(`简历不存在: ${resumeId}`);
    }

    // 获取面试数据（如果有 interviewId 则直接查，否则按 resume_id 查最新面试）
    let interview: any = null;
    if (interviewId) {
      interview = db.prepare(`
        SELECT i.*, e.evaluation_comment 
        FROM interviews i
        LEFT JOIN interview_evaluations e ON i.id = e.interview_id
        WHERE i.id = ?
      `).get(interviewId) as any;
    } else {
      interview = db.prepare(
        `SELECT i.*, e.evaluation_comment 
         FROM interviews i 
         LEFT JOIN interview_evaluations e ON i.id = e.interview_id
         WHERE i.resume_id = ? AND i.status != 'cancelled' 
         ORDER BY i.scheduled_at DESC LIMIT 1`
      ).get(resumeId) as any;
    }

    // 构建占位符上下文
    const context = buildPlaceholderContext(resume, interview);

    // 第一步：替换系统占位符
    let result = replacePlaceholders(content, context);

    // 检查关键占位符是否生成失败（例如 Zoom 链接）
    // 如果模板中包含 {{interview_link}} 或 {{interview_time}}，但上下文中对应值为 "待定" 或空，则视为生成失败
    if (content.includes('{{interview_link}}') && (!context.interview_link || context.interview_link === '')) {
      throw new Error('无法生成邮件：缺少面试链接 (Zoom Link)');
    }
    if (content.includes('{{interview_time}}') && (!context.interview_time || context.interview_time === '待定')) {
      throw new Error('无法生成邮件：缺少面试时间');
    }

    // 第二步：处理 AI 占位符 {{ai:*}}
    const aiPlaceholderRegex = /{{ai:([^}]+)}}/g;
    const aiMatches = Array.from(result.matchAll(aiPlaceholderRegex));

    for (const match of aiMatches) {
      const aiKey = match[1]; // e.g., "introduction", "rejection_reason"
      const aiPrompt = {
        introduction: '请为这位候选人写一份简短的欢迎邮件（2-3句话）',
        rejection_reason: '请为这位候选人写一份礼貌的拒信原因（2-3句话）',
        strengths_summary: '请总结这位候选人的主要优势（2-3个要点）',
      }[aiKey];

      if (aiPrompt) {
        const aiContent = await generateAiContent(aiPrompt, context);
        result = result.replace(match[0], aiContent);
      }
    }

    logger.info(`邮件模板渲染完成: resume=${resumeId}`);
    return result;
  } catch (error: any) {
    logger.error('邮件模板渲染失败', { error: error.message });
    throw error;
  }
}

/**
 * 保存草稿
 */
export function saveDraft(draft: Partial<EmailDraft>): string {
  try {
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO email_drafts (
        template_id, subject, content, rendered_content,
        recipient_candidates, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const info = stmt.run(
      draft.template_id || null,
      draft.subject || '',
      draft.content || '',
      draft.rendered_content || '',
      JSON.stringify(draft.recipient_candidates || []),
      draft.status || 'draft',
      now,
      now
    );

    const id = String(info.lastInsertRowid);

    logActivity({
      action: 'create',
      entity_type: 'email_draft',
      entity_id: id,
      details: `保存邮件草稿`,
    });

    logger.info(`草稿保存成功: ${id}`);
    return id;
  } catch (error: any) {
    logger.error('草稿保存失败', { error: error.message });
    throw error;
  }
}

/**
 * 获取所有草稿
 */
export function getDrafts(
  page: number = 1,
  pageSize: number = 10
): { drafts: EmailDraft[]; total: number } {
  try {
    const offset = (page - 1) * pageSize;

    const countStmt = db.prepare('SELECT COUNT(*) as total FROM email_drafts');
    const { total } = countStmt.get() as { total: number };

    const queryStmt = db.prepare(`
      SELECT * FROM email_drafts
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `);

    const rows = queryStmt.all(pageSize, offset) as any[];

    const drafts = rows.map(row => ({
      ...row,
      recipient_candidates: JSON.parse(row.recipient_candidates || '[]'),
    }));

    return { drafts, total };
  } catch (error: any) {
    logger.error('获取草稿列表失败', { error: error.message });
    throw error;
  }
}

/**
 * 删除草稿
 */
export function deleteDraft(draftId: string): void {
  try {
    const stmt = db.prepare('DELETE FROM email_drafts WHERE id = ?');
    stmt.run(draftId);

    logActivity({
      action: 'delete',
      entity_type: 'email_draft',
      entity_id: draftId,
      details: `删除邮件草稿`,
    });

    logger.info(`草稿删除成功: ${draftId}`);
  } catch (error: any) {
    logger.error('草稿删除失败', { error: error.message });
    throw error;
  }
}

/**
 * 发送邮件给多个候选人
 * resume_id 可选：有则走占位符渲染，无则直接发送原文
 */
export async function sendEmailBatch(
  subject: string,
  contentTemplate: string,
  recipients: Array<{
    resume_id?: string;
    email: string;
    name: string;
    interview_id?: string;
    context?: Record<string, any>;
  }>,
  templateId?: string
): Promise<{ sent: number; failed: number; errors: Array<{ recipient: string; error: string }> }> {
  try {
    const results = {
      sent: 0,
      failed: 0,
      errors: [] as Array<{ recipient: string; error: string }>,
    };

    for (const recipient of recipients) {
      let renderedContent = '';
      let renderedSubject = subject;

      try {
        if (recipient.resume_id) {
          // 有 resume_id 时：主题+正文都必须完成渲染（占位符替换 + AI 生成）后才允许发送
          const interviewId = recipient.interview_id || recipient.context?.interview_id;
          [renderedSubject, renderedContent] = await withTimeout(
            Promise.all([
              renderEmailTemplate(subject, recipient.resume_id, interviewId),
              renderEmailTemplate(contentTemplate, recipient.resume_id, interviewId),
            ]),
            EMAIL_RENDER_TIMEOUT_MS,
            `邮件渲染（subject+content）`
          );
        } else {
          // 无 resume_id 时直接发送原文
          renderedContent = contentTemplate;
          renderedSubject = subject;
        }

        // 严格校验：若仍有未替换占位符，绝不发送
        assertFullyRenderedEmailPart('subject', renderedSubject, recipient.email);
        assertFullyRenderedEmailPart('content', renderedContent, recipient.email);

        // 发送邮件
        await sendEmail({
          to: recipient.email,
          subject: renderedSubject,
          html: renderedContent,
        });

        // 记录发送日志
        const logStmt = db.prepare(`
          INSERT INTO email_sent_logs (
            template_id, recipient_email, recipient_name, subject, content,
            related_entity_type, related_entity_id, status, sent_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `);

        logStmt.run(
          templateId || null,
          recipient.email,
          recipient.name,
          renderedSubject,
          renderedContent,
          recipient.resume_id ? 'resume' : 'email',
          recipient.resume_id || '',
          'sent'
        );

        // 标记对应面试的 email_sent 状态
        if (recipient.resume_id) {
          db.prepare(
            `UPDATE interviews SET email_sent = 1, updated_at = CURRENT_TIMESTAMP WHERE resume_id = ? AND email_sent = 0`
          ).run(recipient.resume_id);
        }

        results.sent++;
        logger.info(`邮件发送成功: ${recipient.email}`);
      } catch (error: any) {
        results.failed++;
        const errorMsg = error.message || '未知错误';
        results.errors.push({ recipient: recipient.email, error: errorMsg });

        // 记录失败日志
        const logStmt = db.prepare(`
          INSERT INTO email_sent_logs (
            template_id, recipient_email, recipient_name, subject, content,
            related_entity_type, related_entity_id, status, error_message, sent_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `);

        logStmt.run(
          templateId || null,
          recipient.email,
          recipient.name,
          renderedSubject || subject,
          '',
          recipient.resume_id ? 'resume' : 'email',
          recipient.resume_id || '',
          'failed',
          errorMsg
        );

        logger.error(`邮件发送失败: ${recipient.email}`, { error: errorMsg });
      }
    }

    logActivity({
      action: 'batch_send',
      entity_type: 'email',
      entity_id: templateId || 'batch',
      details: `批量发送邮件: ${results.sent}成功, ${results.failed}失败`,
    });

    return results;
  } catch (error: any) {
    logger.error('批量发送邮件失败', { error: error.message });
    throw error;
  }
}

/**
 * 获取发送历史
 */
export function getEmailSentLogs(
  recipientEmail?: string,
  page: number = 1,
  pageSize: number = 20
): { logs: any[]; total: number } {
  try {
    const offset = (page - 1) * pageSize;
    const conditions: string[] = [];
    const params: any[] = [];

    if (recipientEmail) {
      conditions.push('recipient_email = ?');
      params.push(recipientEmail);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countStmt = db.prepare(`SELECT COUNT(*) as total FROM email_sent_logs ${whereClause}`);
    const { total } = countStmt.get(...params) as { total: number };

    const queryStmt = db.prepare(`
      SELECT * FROM email_sent_logs
      ${whereClause}
      ORDER BY sent_at DESC
      LIMIT ? OFFSET ?
    `);

    const rows = queryStmt.all(...params, pageSize, offset) as any[];

    return { logs: rows, total };
  } catch (error: any) {
    logger.error('获取发送历史失败', { error: error.message });
    throw error;
  }
}
