"use strict";
/**
 * AI 服务 - DeepSeek 简历摘要 & 面试纪要
 * 支持批量并发、熔断降级和指数退避重试
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveDeepSeekRuntimeConfig = resolveDeepSeekRuntimeConfig;
exports.classifyEmail = classifyEmail;
exports.summarizeResume = summarizeResume;
exports.batchSummarize = batchSummarize;
exports.generateInterviewSummary = generateInterviewSummary;
exports.generateJobDescriptionFromContent = generateJobDescriptionFromContent;
const openai_1 = __importDefault(require("openai"));
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const retry_1 = require("../retry");
const aiCircuitBreaker = new retry_1.CircuitBreaker('deepseek', 5, 120000);
const DEFAULT_DEEPSEEK_MODEL = 'deepseek-chat';
const DEFAULT_DEEPSEEK_BASE_URL = 'https://api.deepseek.com';
function readDeepSeekConfigFromDb() {
    const stmt = database_1.default.prepare('SELECT value FROM config WHERE key = ?');
    const row = stmt.get('deepseek');
    if (!row)
        return {};
    try {
        const parsed = JSON.parse(row.value);
        return {
            apiKey: typeof parsed?.apiKey === 'string' ? parsed.apiKey.trim() : '',
            model: typeof parsed?.model === 'string' ? parsed.model.trim() : '',
            baseUrl: typeof parsed?.baseUrl === 'string' ? parsed.baseUrl.trim() : '',
        };
    }
    catch {
        return {};
    }
}
function readDeepSeekConfigFromEnv() {
    return {
        apiKey: String(process.env.DEEPSEEK_API_KEY || '').trim(),
        model: String(process.env.DEEPSEEK_MODEL || '').trim(),
        baseUrl: String(process.env.DEEPSEEK_BASE_URL || '').trim(),
    };
}
function resolveDeepSeekRuntimeConfig() {
    const dbConfig = readDeepSeekConfigFromDb();
    const envConfig = readDeepSeekConfigFromEnv();
    const mergedApiKey = dbConfig.apiKey || envConfig.apiKey || '';
    if (!mergedApiKey)
        return null;
    return {
        apiKey: mergedApiKey,
        model: dbConfig.model || envConfig.model || DEFAULT_DEEPSEEK_MODEL,
        baseUrl: dbConfig.baseUrl || envConfig.baseUrl || DEFAULT_DEEPSEEK_BASE_URL,
        source: dbConfig.apiKey ? 'db' : 'env',
    };
}
function getDeepSeekModel() {
    const runtimeConfig = resolveDeepSeekRuntimeConfig();
    return runtimeConfig?.model || DEFAULT_DEEPSEEK_MODEL;
}
function getDeepSeekClient() {
    const runtimeConfig = resolveDeepSeekRuntimeConfig();
    if (!runtimeConfig)
        return null;
    return new openai_1.default({
        apiKey: runtimeConfig.apiKey,
        baseURL: runtimeConfig.baseUrl,
    });
}
function normalizeJsonPayload(input) {
    const trimmed = String(input || '').trim();
    if (!trimmed)
        return '';
    const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    if (fenceMatch)
        return fenceMatch[1].trim();
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        return trimmed.slice(firstBrace, lastBrace + 1);
    }
    return trimmed;
}
/**
 * AI 判定邮件是否为简历/求职相关
 * 返回 { isResume: boolean, reason: string }
 */
async function classifyEmail(subject, bodySnippet, hasResumeAttachment) {
    // 快速路径：有简历类附件(.pdf/.docx/.doc)直接判定为简历邮件
    if (hasResumeAttachment) {
        return { isResume: true, reason: '包含简历类附件' };
    }
    const client = getDeepSeekClient();
    if (!client) {
        // 无 API Key 时保守处理：放行
        logger_1.default.warn('classifyEmail: 未配置 DeepSeek，跳过分类，默认放行');
        return { isResume: true, reason: 'DeepSeek 未配置，默认放行' };
    }
    const prompt = `你是一位 HR 邮件分类助手。请判断以下邮件是否为 求职/简历投递 相关邮件。

判断标准：
- 求职简历：候选人发来的求职信、简历、自我介绍、应聘申请 → 是
- 招聘平台通知：来自 LinkedIn、Boss直聘、猎聘、拉勾 等平台的候选人推送 → 是
- 其他所有邮件：会议通知、广告、内部沟通、订阅邮件、系统通知 → 否

请只返回 JSON（不要 markdown 包裹）：
{"is_resume": true或false, "reason": "一句话理由"}

邮件主题：${subject || '(无主题)'}
邮件正文前500字：
${(bodySnippet || '(无正文)').substring(0, 500)}`;
    try {
        const result = await aiCircuitBreaker.execute(() => (0, retry_1.withRetry)(async () => {
            const completion = await client.chat.completions.create({
                model: getDeepSeekModel(),
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.1,
                max_tokens: 100,
            });
            return completion.choices[0]?.message?.content || '';
        }, 'classifyEmail'));
        const parsed = JSON.parse(normalizeJsonPayload(result));
        return {
            isResume: !!parsed.is_resume,
            reason: parsed.reason || '',
        };
    }
    catch (e) {
        // 分类失败时保守处理：放行
        logger_1.default.warn('classifyEmail 失败，默认放行', { error: e.message });
        return { isResume: true, reason: '分类失败，默认放行' };
    }
}
/**
 * AI 生成简历摘要
 */
async function summarizeResume(resumeId) {
    const stmt = database_1.default.prepare('SELECT * FROM resumes WHERE id = ?');
    const resume = stmt.get(resumeId);
    if (!resume)
        throw new Error('简历不存在');
    if (!resume.raw_content)
        throw new Error('简历内容为空');
    const client = getDeepSeekClient();
    if (!client)
        throw new Error('未配置 DeepSeek API Key，请在设置中配置');
    const prompt = `你是一位专业的HR助手。请分析以下简历内容，生成结构化的摘要报告。

请返回JSON格式（不要markdown包裹），包含以下字段：
{
  "name": "候选人姓名",
  "summary": "50字以内的简要评价",
  "experience_years": 工作年限(数字),
  "salary_min": 期望薪资下限(数字,月薪,单位元,未知为0),
  "salary_max": 期望薪资上限(数字,月薪,单位元,未知为0),
  "skills": ["技能1", "技能2"],
  "education": "最高学历",
  "highlights": ["亮点1", "亮点2"],
  "score": 综合评分(1-100),
  "detailed_summary": "200字以内的详细评价，包含工作经历、技能特长、教育背景分析"
}

简历内容：
${resume.raw_content.substring(0, 4000)}`;
    const result = await aiCircuitBreaker.execute(() => (0, retry_1.withRetry)(async () => {
        const completion = await client.chat.completions.create({
            model: getDeepSeekModel(),
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3,
            max_tokens: 1000,
        });
        return completion.choices[0]?.message?.content || '';
    }, 'summarizeResume'));
    // 解析AI返回的JSON
    try {
        const parsed = JSON.parse(normalizeJsonPayload(result));
        const updateStmt = database_1.default.prepare(`
      UPDATE resumes SET 
        candidate_name = CASE WHEN candidate_name = '' OR candidate_name = '未知' THEN ? ELSE candidate_name END,
        experience_years = ?,
        salary_min = ?,
        salary_max = ?,
        skills = ?,
        education = ?,
        ai_summary = ?,
        ai_score = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
        updateStmt.run(parsed.name || resume.candidate_name, parsed.experience_years || 0, parsed.salary_min || 0, parsed.salary_max || 0, JSON.stringify(parsed.skills || []), parsed.education || '', JSON.stringify(parsed), parsed.score || 0, resumeId);
        return result;
    }
    catch (e) {
        // JSON解析失败时仍保存原始内容
        const updateStmt = database_1.default.prepare(`
      UPDATE resumes SET ai_summary = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `);
        updateStmt.run(result, resumeId);
        return result;
    }
}
/**
 * 批量 AI 摘要 - 并发控制
 */
async function batchSummarize(resumeIds, concurrency = 3) {
    const succeeded = [];
    const failed = [];
    // 分批并发处理
    for (let i = 0; i < resumeIds.length; i += concurrency) {
        const batch = resumeIds.slice(i, i + concurrency);
        const results = await Promise.allSettled(batch.map(id => summarizeResume(id)));
        results.forEach((result, index) => {
            const id = batch[index];
            if (result.status === 'fulfilled') {
                const resume = database_1.default.prepare('SELECT ai_score, ai_summary FROM resumes WHERE id = ?').get(id);
                succeeded.push({
                    id,
                    ai_score: resume?.ai_score || 0,
                    ai_summary: JSON.parse(resume?.ai_summary || '{}')
                });
            }
            else {
                failed.push({ id, error: result.reason?.message || '未知错误' });
            }
        });
    }
    logger_1.default.info(`批量摘要完成: ${succeeded.length}成功, ${failed.length}失败`);
    return { succeeded, failed };
}
/**
 * AI 生成面试纪要
 */
async function generateInterviewSummary(transcript) {
    const client = getDeepSeekClient();
    if (!client)
        throw new Error('未配置 DeepSeek API Key，请在设置中配置');
    const prompt = `你是一位专业的面试记录员。请根据以下面试转写内容，生成结构化的面试纪要。

请返回JSON格式：
{
  "summary": "面试整体总结（200字以内）",
  "highlights": ["亮点1", "亮点2"],
  "concerns": ["疑虑1", "疑虑2"],
  "key_points": ["要点1", "要点2"],
  "recommendation": "录用建议（推荐/待定/不推荐）",
  "score": 综合评分(1-100)
}

面试转写内容：
${transcript.substring(0, 8000)}`;
    return aiCircuitBreaker.execute(() => (0, retry_1.withRetry)(async () => {
        const completion = await client.chat.completions.create({
            model: getDeepSeekModel(),
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3,
            max_tokens: 1500,
        });
        return completion.choices[0]?.message?.content || '';
    }, 'interviewSummary'));
}
function extractKeywordsFromText(content) {
    const stopWords = new Set([
        '我们', '负责', '工作', '岗位', '以及', '相关', '优先', '要求', '经验', '能力',
        'the', 'and', 'for', 'with', 'will', 'are', 'you', 'job', 'role', 'years',
    ]);
    const tokens = content
        .toLowerCase()
        .split(/[^a-zA-Z0-9\u4e00-\u9fa5+#.]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2 && !stopWords.has(t));
    const freq = new Map();
    for (const token of tokens)
        freq.set(token, (freq.get(token) || 0) + 1);
    return [...freq.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([word]) => word);
}
function fallbackGenerateJobDescription(content, title) {
    const keywords = extractKeywordsFromText(content);
    const description = content.replace(/\s+/g, ' ').slice(0, 260);
    return {
        ai_description: `职位概述：${title || '未命名职位'}。${description}`,
        keywords,
        required_skills: keywords.slice(0, Math.min(6, keywords.length)),
        preferred_skills: keywords.slice(6, Math.min(10, keywords.length)),
        min_experience_years: 0,
        max_experience_years: 999,
        salary_min: 0,
        salary_max: 999999,
        location: '',
        department: '',
    };
}
async function generateJobDescriptionFromContent(content, title) {
    const safeContent = String(content || '').trim();
    if (!safeContent) {
        throw new Error('JD 内容不能为空');
    }
    const client = getDeepSeekClient();
    if (!client)
        return fallbackGenerateJobDescription(safeContent, title);
    const prompt = `你是招聘专家。请根据以下JD文本，提取结构化职位信息并输出JSON（不要markdown代码块）。
注意：为了更好的简历匹配，技能词(required_skills/preferred_skills)请尽量使用英文标准术语或“中文(英文)”双语形式。

JSON 结构：
{
  "ai_description": "200字以内的职位概述",
  "keywords": ["关键词1", "关键词2"],
  "required_skills": ["硬性技能1", "硬性技能2"],
  "preferred_skills": ["加分技能1", "加分技能2"],
  "min_experience_years": 0,
  "max_experience_years": 10,
  "salary_min": 0,
  "salary_max": 999999,
  "location": "",
  "department": ""
}

职位标题：${title || '未提供'}
JD文本：
${safeContent.slice(0, 6000)}`;
    try {
        const raw = await aiCircuitBreaker.execute(() => (0, retry_1.withRetry)(async () => {
            const completion = await client.chat.completions.create({
                model: getDeepSeekModel(),
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.2,
                max_tokens: 1200,
            });
            return completion.choices[0]?.message?.content || '';
        }, 'generateJobDescription'));
        const parsed = JSON.parse(raw);
        return {
            ai_description: String(parsed.ai_description || '').trim() || fallbackGenerateJobDescription(safeContent, title).ai_description,
            keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map(String).filter(Boolean) : [],
            required_skills: Array.isArray(parsed.required_skills) ? parsed.required_skills.map(String).filter(Boolean) : [],
            preferred_skills: Array.isArray(parsed.preferred_skills) ? parsed.preferred_skills.map(String).filter(Boolean) : [],
            min_experience_years: Number(parsed.min_experience_years) || 0,
            max_experience_years: Number(parsed.max_experience_years) || 999,
            salary_min: Number(parsed.salary_min) || 0,
            salary_max: Number(parsed.salary_max) || 999999,
            location: String(parsed.location || ''),
            department: String(parsed.department || ''),
        };
    }
    catch {
        return fallbackGenerateJobDescription(safeContent, title);
    }
}
//# sourceMappingURL=ai.js.map