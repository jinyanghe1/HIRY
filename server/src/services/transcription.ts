/**
 * 语音转写服务 - OpenAI Whisper
 */

import fs from 'fs';
import OpenAI from 'openai';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import logger from '../logger';
import { CircuitBreaker, withRetry } from '../retry';
import { generateInterviewSummary } from './ai';

const transcriptionCircuitBreaker = new CircuitBreaker('whisper', 3, 120000);

function getOpenAIClient(): OpenAI | null {
  const stmt = db.prepare('SELECT value FROM config WHERE key = ?');
  const row = stmt.get('openai') as { value: string } | undefined;
  if (!row) return null;
  try {
    const config = JSON.parse(row.value);
    return new OpenAI({ apiKey: config.apiKey });
  } catch {
    return null;
  }
}

/**
 * 上传并转写音频文件
 */
export async function transcribeAudio(
  interviewId: string,
  audioPath: string
): Promise<string> {
  const client = getOpenAIClient();
  if (!client) throw new Error('未配置 OpenAI API Key');

  // 创建转写记录
  const transcriptionId = uuidv4();
  const insertStmt = db.prepare(`
    INSERT INTO transcriptions (id, interview_id, audio_path, status)
    VALUES (?, ?, ?, 'processing')
  `);
  insertStmt.run(transcriptionId, interviewId, audioPath);

  try {
    // 检查文件大小，超过25MB需要分片
    const stats = fs.statSync(audioPath);
    const MAX_SIZE = 25 * 1024 * 1024; // 25MB

    let transcript: string;
    
    if (stats.size <= MAX_SIZE) {
      transcript = await transcriptionCircuitBreaker.execute(() =>
        withRetry(async () => {
          const audioFile = fs.createReadStream(audioPath);
          const response = await client.audio.transcriptions.create({
            model: 'whisper-1',
            file: audioFile as any,
            language: 'zh',
            response_format: 'text',
          });
          return response as unknown as string;
        }, 'whisperTranscribe')
      );
    } else {
      // 大文件提示（实际生产环境需要分片处理）
      logger.warn(`音频文件过大 (${(stats.size / 1024 / 1024).toFixed(1)}MB)，建议压缩后重试`);
      throw new Error('音频文件超过25MB限制，请压缩后重试');
    }

    // 更新转写结果
    const updateStmt = db.prepare(`
      UPDATE transcriptions SET transcript = ?, status = 'completed', updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    updateStmt.run(transcript, transcriptionId);

    logger.info(`转写完成`, { transcriptionId, interviewId });
    return transcriptionId;
  } catch (error: any) {
    const updateStmt = db.prepare(`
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
export async function getTranscriptionWithSummary(transcriptionId: string): Promise<any> {
  const stmt = db.prepare('SELECT * FROM transcriptions WHERE id = ?');
  const record = stmt.get(transcriptionId) as any;
  if (!record) throw new Error('转写记录不存在');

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
    const summary = await generateInterviewSummary(record.transcript);
    
    const updateStmt = db.prepare(`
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
