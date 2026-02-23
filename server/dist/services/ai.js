"use strict";
/**
 * AI 服务 - DeepSeek 简历摘要 & 面试纪要
 * 支持批量并发、熔断降级和指数退避重试
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.summarizeResume = summarizeResume;
exports.batchSummarize = batchSummarize;
exports.generateInterviewSummary = generateInterviewSummary;
const openai_1 = __importDefault(require("openai"));
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const retry_1 = require("../retry");
const aiCircuitBreaker = new retry_1.CircuitBreaker('deepseek', 5, 120000);
function getDeepSeekModel() {
    const stmt = database_1.default.prepare('SELECT value FROM config WHERE key = ?');
    const row = stmt.get('deepseek');
    if (!row)
        return 'deepseek-chat';
    try {
        return JSON.parse(row.value).model || 'deepseek-chat';
    }
    catch {
        return 'deepseek-chat';
    }
}
function getDeepSeekClient() {
    const stmt = database_1.default.prepare('SELECT value FROM config WHERE key = ?');
    const row = stmt.get('deepseek');
    if (!row)
        return null;
    try {
        const config = JSON.parse(row.value);
        return new openai_1.default({
            apiKey: config.apiKey,
            baseURL: config.baseUrl || 'https://api.deepseek.com',
        });
    }
    catch {
        return null;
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
        const parsed = JSON.parse(result);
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
//# sourceMappingURL=ai.js.map