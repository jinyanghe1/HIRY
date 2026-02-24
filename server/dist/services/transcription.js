"use strict";
/**
 * 语音转写服务 - OpenAI Whisper
 * 纪要生成技术方案：Whisper (语音→文字) + DeepSeek (文字→纪要)
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.transcribeAudio = transcribeAudio;
exports.getTranscriptionWithSummary = getTranscriptionWithSummary;
const fs_1 = __importDefault(require("fs"));
const openai_1 = __importDefault(require("openai"));
const uuid_1 = require("uuid");
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const retry_1 = require("../retry");
const anythingllm_1 = require("./anythingllm");
const ai_1 = require("./ai");
const transcriptionCircuitBreaker = new retry_1.CircuitBreaker('whisper', 3, 120000);
function getWhisperClient() {
    const stmt = database_1.default.prepare('SELECT value FROM config WHERE key = ?');
    const row = stmt.get('whisper');
    if (!row)
        return null;
    try {
        const config = JSON.parse(row.value);
        return new openai_1.default({
            apiKey: config.apiKey,
            baseURL: config.baseUrl || 'https://api.openai.com/v1',
        });
    }
    catch {
        return null;
    }
}
/**
 * 上传并转写音频文件 (异步处理)
 */
async function transcribeAudio(interviewId, audioPath) {
    const whisperClient = getWhisperClient();
    if (!whisperClient)
        throw new Error('未配置 Whisper 转写服务，请在设置中配置');
    const transcriptionId = (0, uuid_1.v4)();
    database_1.default.prepare(`INSERT INTO transcriptions (id, interview_id, audio_path, status)
     VALUES (?, ?, ?, 'processing')`).run(transcriptionId, interviewId, audioPath);
    // 异步任务
    (async () => {
        let transcript = '';
        try {
            logger_1.default.info(`[Transcription] 开始后台转写任务`, { transcriptionId });
            // 1. 语音转文字 (Whisper)
            const stats = fs_1.default.statSync(audioPath);
            if (stats.size > 25 * 1024 * 1024) {
                throw new Error('音频文件超过25MB限制');
            }
            transcript = await transcriptionCircuitBreaker.execute(() => (0, retry_1.withRetry)(async () => {
                const audioFile = fs_1.default.createReadStream(audioPath);
                const response = await whisperClient.audio.transcriptions.create({
                    model: 'whisper-1',
                    file: audioFile,
                    language: 'zh',
                    response_format: 'text',
                });
                return response;
            }, 'whisperTranscribe'));
            database_1.default.prepare(`UPDATE transcriptions SET transcript = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`).run(transcript, transcriptionId);
            logger_1.default.info(`[Transcription] 语音转文字完成`, { transcriptionId });
            // 2. 文字生成纪要 (AnythingLLM or DeepSeek)
            const anythingLLMConfig = (0, anythingllm_1.getAnythingLLMConfig)();
            let summary = null;
            const summaryPrompt = `你是一位专业的面试记录员。请根据以下面试转写内容，生成结构化的面试纪要。请返回JSON格式：
      {
        "summary": "面试整体总结（200字以内）",
        "highlights": ["亮点1", "亮点2"],
        "concerns": ["疑虑1", "疑虑2"],
        "key_points": ["要点1", "要点2"],
        "recommendation": "录用建议（推荐/待定/不推荐）",
        "score": 综合评分(1-100)
      }`;
            if (anythingLLMConfig) {
                logger_1.default.info(`[Transcription] 使用 AnythingLLM 生成纪要`, { transcriptionId });
                const workspaceSlug = await (0, anythingllm_1.createWorkspace)(`interview-${transcriptionId}`);
                if (workspaceSlug) {
                    await (0, anythingllm_1.uploadTranscript)(workspaceSlug, transcript, 'transcript.txt');
                    summary = await (0, anythingllm_1.getSummary)(workspaceSlug, summaryPrompt);
                }
            }
            else {
                logger_1.default.info(`[Transcription] 使用 DeepSeek 生成纪要`, { transcriptionId });
                summary = await (0, ai_1.generateInterviewSummary)(transcript);
            }
            if (!summary) {
                throw new Error('纪要生成失败');
            }
            // 3. 保存结果
            database_1.default.prepare(`UPDATE transcriptions SET summary = ?, status = 'completed', updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`).run(summary, transcriptionId);
            logger_1.default.info(`[Transcription] 后台转写与纪要任务全部完成`, { transcriptionId });
        }
        catch (error) {
            logger_1.default.error(`[Transcription] 后台任务失败`, { transcriptionId, error: error.message });
            // 如果转写已完成但纪要失败，仍保存转写
            const finalStatus = transcript ? 'completed' : 'failed';
            const finalErrorMessage = transcript ? `纪要生成失败: ${error.message}` : error.message;
            database_1.default.prepare(`UPDATE transcriptions SET status = ?, error_message = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`).run(finalStatus, finalErrorMessage, transcriptionId);
        }
    })();
    return transcriptionId;
}
/**
 * 获取转写结果（纪要由后台异步生成）
 */
async function getTranscriptionWithSummary(transcriptionId) {
    const stmt = database_1.default.prepare('SELECT *, transcript AS text FROM transcriptions WHERE id = ?');
    const record = stmt.get(transcriptionId);
    if (!record)
        throw new Error('转写记录不存在');
    // 补齐前端需要的字段
    record.duration_seconds = record.duration_seconds || 0;
    record.highlights = [];
    record.summary_parsed = null;
    if (record.summary) {
        try {
            record.summary_parsed = JSON.parse(record.summary);
            record.highlights = record.summary_parsed?.highlights || [];
        }
        catch (e) {
            logger_1.default.warn('解析转写摘要失败', { transcriptionId, error: e.message });
            // 如果解析失败，summary_parsed 保持 null，但提供原始文本
            record.summary_parsed = { summary: record.summary };
        }
    }
    return record;
}
//# sourceMappingURL=transcription.js.map