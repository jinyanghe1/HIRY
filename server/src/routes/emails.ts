/**
 * F13 高级邮件发送路由
 * 支持占位符替换、AI内容生成、草稿管理等
 */

import axios from 'axios';
import { Request, Response, Router } from 'express';
import db from '../database';
import logger from '../logger';
import { logActivity } from '../services/activityLog';
import {
    buildPlaceholderContext,
    deleteDraft,
    generateAiContent,
    getAllPlaceholders,
    getDrafts,
    getEmailSentLogs,
    renderEmailTemplate,
    replacePlaceholders,
    saveDraft,
    sendEmailBatch,
} from '../services/email-advanced';

const router = Router();

// 获取所有可用占位符
router.get('/placeholders', (req: Request, res: Response) => {
  try {
    const placeholders = getAllPlaceholders();
    res.json({
      success: true,
      data: placeholders,
    });
  } catch (error: any) {
    logger.error('获取占位符列表失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 预览占位符值
router.post('/placeholders/preview', async (req: Request, res: Response) => {
  try {
    const { template_content, context } = req.body;

    if (!template_content) {
      return res.status(400).json({ success: false, message: '缺少 template_content 参数' });
    }

    // 构建占位符上下文
    const resumeData = context?.resume || {};
    const interviewData = context?.interview || {};
    const placeholderContext = buildPlaceholderContext(resumeData, interviewData);

    // 替换占位符
    const renderedContent = replacePlaceholders(template_content, placeholderContext);

    res.json({
      success: true,
      data: {
        rendered_content: renderedContent,
        placeholders_used: Object.keys(placeholderContext),
      },
    });
  } catch (error: any) {
    logger.error('预览占位符失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 完整渲染邮件内容（包含AI生成）
// resume_id 可选：有则走占位符替换+AI生成，无则纯HTML预览
router.post('/render', async (req: Request, res: Response) => {
  try {
    const { content, template_content, resume_id, interview_id } = req.body;
    const emailContent = content || template_content;

    if (!emailContent) {
      return res.status(400).json({ success: false, message: '缺少 content 参数' });
    }

    // 有 resume_id 时走完整渲染（占位符+AI），否则纯 HTML 预览
    let renderedContent: string;
    if (resume_id) {
      renderedContent = await renderEmailTemplate(emailContent, resume_id, interview_id);
    } else {
      renderedContent = emailContent;
    }

    res.json({
      success: true,
      data: {
        rendered_content: renderedContent,
      },
    });
  } catch (error: any) {
    logger.error('渲染邮件内容失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 为某个AI占位符生成内容
// 兼容两种请求格式：
//   1) { placeholder_key, context }  — 占位符模式
//   2) { component_type, context, current_content } — 编辑器组件模式
router.post('/ai-generate', async (req: Request, res: Response) => {
  try {
    const { placeholder_key, component_type, context, current_content } = req.body;

    const resumeData = context?.resume || context || {};
    const interviewData = context?.interview || {};
    const placeholderContext = buildPlaceholderContext(resumeData, interviewData);

    // 根据 placeholder_key 或 component_type 确定 prompt
    const prompts: Record<string, string> = {
      'ai:introduction': '请为这位候选人写一份简短的欢迎邮件（2-3句话）',
      'ai:rejection_reason': '请为这位候选人写一份礼貌的拒信原因（2-3句话）',
      'ai:strengths_summary': '请总结这位候选人的主要优势（2-3个要点）',
      // 编辑器组件类型映射
      'paragraph': '请为邮件写一段专业的正文内容（2-3句话）',
      'heading': '请为邮件写一个简洁的标题',
      'button': '请为邮件按钮写一个行动号召文案（3-5个字）',
    };

    const key = placeholder_key || component_type;
    if (!key) {
      return res.status(400).json({ success: false, message: '缺少 placeholder_key 或 component_type 参数' });
    }

    let prompt = prompts[key];
    if (!prompt) {
      prompt = `请为邮件的${key}部分生成合适的内容`;
    }

    // 如果有当前内容，加入上下文
    if (current_content) {
      prompt += `\n当前内容参考: ${current_content}`;
    }

    const aiContent = await generateAiContent(prompt, placeholderContext);

    res.json({
      success: true,
      data: aiContent,
    });
  } catch (error: any) {
    logger.error('AI生成内容失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// AI 润色邮件内容（HTML 模式）
router.post('/ai-polish', async (req: Request, res: Response) => {
  try {
    const { content, language, custom_language } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: '缺少邮件内容' });
    }

    const langLabel =
      language === 'zh' ? '中文' :
      language === 'en' ? 'English' :
      custom_language || language || '中文';

    const systemPrompt = `你是一位专业的邮件润色助手。请对用户提供的邮件内容进行润色优化，遵循以下规则：

1. **格式优化**：输出必须是格式规范的 HTML 邮件，使用 inline style，确保邮件客户端兼容性良好。结构清晰，段落分明，适当使用标题、列表、分割线等元素提升可读性。
2. **占位符保留**：内容中的 {{xxx}} 占位符（如 {{candidate_name}}、{{interview_link}}、{{interview_time}} 等）必须原样保留，不得翻译、删除或修改。
3. **语气调整**：使用专业、礼貌、正式的商务邮件语气。
4. **语言要求**：输出语言为 ${langLabel}。如果原文是其他语言，请翻译为 ${langLabel} 后再润色。
5. **只返回 HTML 内容**：不要包含任何解释、注释或 markdown 代码块标记，直接返回纯 HTML。`;

    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ success: false, message: 'DEEPSEEK_API_KEY 未配置' });
    }

    const response = await axios.post(
      'https://api.deepseek.com/chat/completions',
      {
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `请润色以下邮件内容：\n\n${content}` },
        ],
        temperature: 0.7,
        max_tokens: 4000,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        timeout: 30000,
      }
    );

    let polished = response.data?.choices?.[0]?.message?.content || '';

    // 清理可能的 markdown 代码块包裹
    polished = polished.replace(/^```html?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();

    logger.info('AI润色完成', { language: langLabel, inputLength: content.length, outputLength: polished.length });

    res.json({
      success: true,
      data: {
        polished_content: polished,
        language: langLabel,
      },
    });
  } catch (error: any) {
    logger.error('AI润色失败', { error: error.message });
    res.status(500).json({ success: false, message: 'AI润色失败: ' + error.message });
  }
});

// 发送邮件（核心接口）
// 兼容 content / html_content 字段名
router.post('/send', async (req: Request, res: Response) => {
  try {
    const {
      template_id,
      recipients,
      subject,
      content,
      html_content,
      related_entity_type,
      related_entity_id,
    } = req.body;

    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({ success: false, message: '缺少 recipients 参数' });
    }

    const emailContent = content || html_content;
    if (!subject || !emailContent) {
      return res.status(400).json({ success: false, message: '缺少 subject 或 content 参数' });
    }

    const result = await sendEmailBatch(subject, emailContent, recipients, template_id);

    logActivity({
      action: 'send_email',
      entity_type: related_entity_type || 'email',
      entity_id: related_entity_id || '',
      details: `发送邮件: ${result.sent}成功, ${result.failed}失败`,
    });

    res.json({
      success: true,
      message: `已发送${result.sent}封邮件，失败${result.failed}封`,
      data: {
        sent_count: result.sent,
        failed_count: result.failed,
        errors: result.errors,
      },
    });
  } catch (error: any) {
    logger.error('发送邮件失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 保存草稿
router.post('/drafts', (req: Request, res: Response) => {
  try {
    const {
      template_id,
      subject,
      content,
      rendered_content,
      recipient_candidates,
    } = req.body;

    if (!subject || !content) {
      return res.status(400).json({ success: false, message: '缺少 subject 或 content 参数' });
    }

    const draftId = saveDraft({
      template_id,
      subject,
      content,
      rendered_content,
      recipient_candidates,
    });

    logActivity({
      action: 'create',
      entity_type: 'email_draft',
      entity_id: draftId,
      details: `保存邮件草稿`,
    });

    res.json({
      success: true,
      message: '草稿保存成功',
      data: {
        draft_id: draftId,
      },
    });
  } catch (error: any) {
    logger.error('保存草稿失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取草稿列表
router.get('/drafts', (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;

    const { drafts, total } = getDrafts(page, pageSize);

    res.json({
      success: true,
      data: {
        drafts,
        total,
        page,
        pageSize,
      },
    });
  } catch (error: any) {
    logger.error('获取草稿列表失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取单个草稿
router.get('/drafts/:draftId', (req: Request, res: Response) => {
  try {
    const draftId = parseInt(req.params.draftId);

    if (isNaN(draftId)) {
      return res.status(400).json({ success: false, message: 'draft_id 无效' });
    }

    const stmt = db.prepare('SELECT * FROM email_drafts WHERE id = ?');
    const draft = stmt.get(draftId) as any;

    if (!draft) {
      return res.status(404).json({ success: false, message: '草稿不存在' });
    }

    res.json({
      success: true,
      data: {
        ...draft,
        recipient_candidates: JSON.parse(draft.recipient_candidates || '[]'),
      },
    });
  } catch (error: any) {
    logger.error('获取草稿详情失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 编辑草稿
router.put('/drafts/:draftId', (req: Request, res: Response) => {
  try {
    const draftId = parseInt(req.params.draftId);

    if (isNaN(draftId)) {
      return res.status(400).json({ success: false, message: 'draft_id 无效' });
    }

    const {
      subject,
      content,
      rendered_content,
      recipient_candidates,
    } = req.body;

    const updates: string[] = ['updated_at = CURRENT_TIMESTAMP'];
    const params: any[] = [];

    if (subject !== undefined) {
      updates.push('subject = ?');
      params.push(subject);
    }
    if (content !== undefined) {
      updates.push('content = ?');
      params.push(content);
    }
    if (rendered_content !== undefined) {
      updates.push('rendered_content = ?');
      params.push(rendered_content);
    }
    if (recipient_candidates !== undefined) {
      updates.push('recipient_candidates = ?');
      params.push(JSON.stringify(recipient_candidates));
    }

    params.push(draftId);

    const stmt = db.prepare(`UPDATE email_drafts SET ${updates.join(', ')} WHERE id = ?`);
    const result = stmt.run(...params);

    if (result.changes === 0) {
      return res.status(404).json({ success: false, message: '草稿不存在' });
    }

    logActivity({
      action: 'update',
      entity_type: 'email_draft',
      entity_id: String(draftId),
      details: `更新邮件草稿`,
    });

    res.json({
      success: true,
      message: '草稿更新成功',
    });
  } catch (error: any) {
    logger.error('更新草稿失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 删除草稿
router.delete('/drafts/:draftId', (req: Request, res: Response) => {
  try {
    const draftId = parseInt(req.params.draftId);

    if (isNaN(draftId)) {
      return res.status(400).json({ success: false, message: 'draft_id 无效' });
    }

    deleteDraft(String(draftId));

    res.json({
      success: true,
      message: '草稿删除成功',
    });
  } catch (error: any) {
    logger.error('删除草稿失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 从草稿发送邮件
router.post('/drafts/:draftId/send', async (req: Request, res: Response) => {
  try {
    const draftId = parseInt(req.params.draftId);

    if (isNaN(draftId)) {
      return res.status(400).json({ success: false, message: 'draft_id 无效' });
    }

    const stmt = db.prepare('SELECT * FROM email_drafts WHERE id = ?');
    const draft = stmt.get(draftId) as any;

    if (!draft) {
      return  res.status(404).json({ success: false, message: '草稿不存在' });
    }

    const recipients = JSON.parse(draft.recipient_candidates || '[]');

    if (!recipients || recipients.length === 0) {
      return res.status(400).json({ success: false, message: '草稿中没有收件人' });
    }

    const result = await sendEmailBatch(
      draft.subject,
      draft.content,
      recipients,
      draft.template_id
    );

    // 发送成功后删除草稿
    deleteDraft(String(draftId));

    logActivity({
      action: 'send_from_draft',
      entity_type: 'email_draft',
      entity_id: String(draftId),
      details: `从草稿发送邮件: ${result.sent}成功, ${result.failed}失败`,
    });

    res.json({
      success: true,
      message: `已发送${result.sent}封邮件，失败${result.failed}封`,
      data: {
        sent_count: result.sent,
        failed_count: result.failed,
        errors: result.errors,
      },
    });
  } catch (error: any) {
    logger.error('从草稿发送邮件失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取发送历史
router.get('/sent', (req: Request, res: Response) => {
  try {
    const recipient_email = req.query.recipient_email as string | undefined;
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;

    const { logs, total } = getEmailSentLogs(recipient_email, page, pageSize);

    res.json({
      success: true,
      data: {
        logs,
        total,
        page,
        pageSize,
      },
    });
  } catch (error: any) {
    logger.error('获取发送历史失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
