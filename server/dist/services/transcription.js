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
 * 上传并转写音频文件
 */
async function transcribeAudio(interviewId, audioPath) {
    const client = getWhisperClient();
    if (!client)
        throw new Error('未配置 Whisper 转写服务，请在设置中配置');
    // 创建转写记录
    const transcriptionId = (0, uuid_1.v4)();
    const insertStmt = database_1.default.prepare(`
    INSERT INTO transcriptions (id, interview_id, audio_path, status)
    VALUES (?, ?, ?, 'processing')
  `);
    insertStmt.run(transcriptionId, interviewId, audioPath);
    try {
        // 检查文件大小，超过25MB需要分片
        const stats = fs_1.default.statSync(audioPath);
        const MAX_SIZE = 25 * 1024 * 1024; // 25MB
        let transcript;
        if (stats.size <= MAX_SIZE) {
            transcript = await transcriptionCircuitBreaker.execute(() => (0, retry_1.withRetry)(async () => {
                const audioFile = fs_1.default.createReadStream(audioPath);
                const response = await client.audio.transcriptions.create({
                    model: 'whisper-1',
                    file: audioFile,
                    language: 'zh',
                    response_format: 'text',
                });
                return response;
            }, 'whisperTranscribe'));
        }
        else {
            // 大文件提示（实际生产环境需要分片处理）
            logger_1.default.warn(`音频文件过大 (${(stats.size / 1024 / 1024).toFixed(1)}MB)，建议压缩后重试`);
            throw new Error('音频文件超过25MB限制，请压缩后重试');
        }
        // 更新转写结果
        const updateStmt = database_1.default.prepare(`
      UPDATE transcriptions SET transcript = ?, status = 'completed', updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
        updateStmt.run(transcript, transcriptionId);
        logger_1.default.info(`转写完成`, { transcriptionId, interviewId });
        return transcriptionId;
    }
    catch (error) {
        const updateStmt = database_1.default.prepare(`
      UPDATE transcriptions SET status = 'failed', error_message = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
        updateStmt.run(error.message, transcriptionId);
        throw error;
    }
}
/**
 * 获取转写结果并生成面试纪要
 */
async function getTranscriptionWithSummary(transcriptionId) {
    const stmt = database_1.default.prepare('SELECT *, transcript AS text FROM transcriptions WHERE id = ?');
    const record = stmt.get(transcriptionId);
    if (!record)
        throw new Error('转写记录不存在');
    // 补齐前端需要的字段
    record.duration_seconds = record.duration_seconds || 0;
    // 如果已有纪要，直接返回
    if (record.summary) {
        return {
            ...record,
            highlights: JSON.parse(record.highlights || '[]'),
            summary_parsed: JSON.parse(record.summary),
        };
    }
    // 如果转写完成但没有纪要，生成纪要
    if (record.status === 'completed' && record.transcript) {
        const summary = await (0, ai_1.generateInterviewSummary)(record.transcript);
        const updateStmt = database_1.default.prepare(`
      UPDATE transcriptions SET summary = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `);
        updateStmt.run(summary, transcriptionId);
        return {
            ...record,
            summary,
            highlights: JSON.parse(record.highlights || '[]'),
        };
    }
    return record;
}
//# sourceMappingURL=transcription.js.map