/**
 * 批量PDF处理服务 - Task #2
 * 处理PDF上传、解析和简历创建
 */

import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import logger from '../logger';
import { logActivity } from './activityLog';
import { batchSummarize } from './ai';
import { parseResume } from './resume-parser';

const ALLOWED_DEPARTMENTS = [
  '',
  '中国大陆',
  '香港',
  '台湾',
  '新加坡',
  '越南',
  '马来西亚',
  '泰国',
  '印度尼西亚',
  '菲律宾',
  '日本',
  '韩国',
];
const DATA_DIR = process.env.DB_PATH 
  ? path.dirname(path.resolve(process.env.DB_PATH)) 
  : path.resolve('./data');
const PDF_DIR = path.join(DATA_DIR, 'pdfs');

// 确保PDF目录存在
if (!fs.existsSync(PDF_DIR)) {
  fs.mkdirSync(PDF_DIR, { recursive: true });
}

interface BatchJobResult {
  jobId: string;
  status: string;
  totalFiles: number;
  processedFiles: number;
  createdResumes: string[];
  errorMessage: string;
}

/**
 * 验证部门参数
 */
export function validateDepartment(dept: string): boolean {
  return ALLOWED_DEPARTMENTS.includes(dept);
}

/**
 * 创建批处理任务
 */
export function createBatchJob(totalFiles: number, department: string): string {
  const jobId = uuidv4();
  const stmt = db.prepare(`
    INSERT INTO batch_jobs (id, status, total_files, department, created_at, updated_at)
    VALUES (?, 'pending', ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `);
  stmt.run(jobId, totalFiles, department);
  logger.info(`批处理任务创建: ${jobId}, 共${totalFiles}个文件`);
  return jobId;
}

/**
 * 获取批处理任务状态
 */
export function getBatchJobStatus(jobId: string): BatchJobResult | null {
  const stmt = db.prepare('SELECT * FROM batch_jobs WHERE id = ?');
  const job = stmt.get(jobId) as any;
  if (!job) return null;

  return {
    jobId: job.id,
    status: job.status,
    totalFiles: job.total_files,
    processedFiles: job.processed_files,
    createdResumes: JSON.parse(job.created_resumes || '[]'),
    errorMessage: job.error_message,
  };
}

/**
 * 更新批处理任务状态
 */
export function updateBatchJobStatus(
  jobId: string,
  status: string,
  processedFiles?: number,
  createdResumes?: string[],
  errorMessage?: string
): void {
  const updates: string[] = ['updated_at = CURRENT_TIMESTAMP'];
  const params: any[] = [];

  if (status) {
    updates.push('status = ?');
    params.push(status);
  }
  if (processedFiles !== undefined) {
    updates.push('processed_files = ?');
    params.push(processedFiles);
  }
  if (createdResumes !== undefined) {
    updates.push('created_resumes = ?');
    params.push(JSON.stringify(createdResumes));
  }
  if (errorMessage !== undefined) {
    updates.push('error_message = ?');
    params.push(errorMessage);
  }

  params.push(jobId);
  const stmt = db.prepare(`UPDATE batch_jobs SET ${updates.join(', ')} WHERE id = ?`);
  stmt.run(...params);
}

/**
 * 处理上传的PDF文件
 * 提取文本内容并创建简历记录
 */
export async function processPdfFiles(
  jobId: string,
  fileBuffers: Array<{ filename: string; buffer: Buffer }>,
  department: string
): Promise<void> {
  try {
    updateBatchJobStatus(jobId, 'processing');

    const createdResumes: string[] = [];
    let processedCount = 0;

    // 模拟PDF处理 - 实际环境应使用pdf-parse库
    for (const file of fileBuffers) {
      try {
        const resumeId = uuidv4();

        // 保存PDF文件
        const filename = `${resumeId}_${file.filename}`;
        const filepath = path.join(PDF_DIR, filename);
        fs.writeFileSync(filepath, file.buffer);

        // 解析PDF文本与基础结构化信息
        let rawContent = '';
        let candidateName = '';
        let candidateEmail = '';
        let candidatePhone = '';
        try {
          const parsed = await parseResume(filepath, '.pdf');
          rawContent = parsed.rawContent || '';
          candidateName = parsed.name || '';
          candidateEmail = parsed.email || '';
          candidatePhone = parsed.phone || '';
        } catch (parseErr: any) {
          logger.error(`PDF解析失败，使用降级内容: ${file.filename}`, { error: parseErr.message });
          rawContent = `文件: ${file.filename}\n该简历需要手动导入内容`;
        }

        // 创建简历记录
        const stmt = db.prepare(`
          INSERT INTO resumes (
            id, candidate_name, email, phone, raw_content,
            attachment_filename, attachment_path, department,
            status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `);

        stmt.run(
          resumeId,
          candidateName,
          candidateEmail,
          candidatePhone,
          rawContent,
          filename,
          filepath,
          department
        );
        createdResumes.push(resumeId);

        logActivity({
          action: 'pdf_upload',
          entity_type: 'resume',
          entity_id: resumeId,
          entity_name: file.filename,
          details: `批处理Job: ${jobId}, 部门: ${department}`,
        });

        processedCount++;
        updateBatchJobStatus(jobId, 'processing', processedCount, createdResumes);
      } catch (err: any) {
        logger.error(`处理文件失败: ${file.filename}`, { error: err.message });
      }
    }

    // 批量AI摘要处理
    if (createdResumes.length > 0) {
      try {
        logger.info(`开始批量AI摘要: ${createdResumes.length}份简历`);
        await batchSummarize(createdResumes, 3);
      } catch (err: any) {
        logger.error('批量AI摘要失败', { error: err.message });
        // 继续处理，不中断
      }
    }

    // 更新最终状态
    updateBatchJobStatus(jobId, 'completed', createdResumes.length, createdResumes, '');
    logger.info(`批处理完成: ${jobId}, 成功创建${createdResumes.length}份简历`);

    logActivity({
      action: 'batch_upload_complete',
      entity_type: 'batch_job',
      entity_id: jobId,
      details: `成功处理${createdResumes.length}份PDF文件, 部门: ${department}`,
    });
  } catch (err: any) {
    logger.error(`批处理任务失败: ${jobId}`, { error: err.message });
    updateBatchJobStatus(jobId, 'failed', undefined, [], err.message);
  }
}

/**
 * 获取附件文件
 */
export function getAttachmentPath(resumeId: string): string | null {
  const stmt = db.prepare('SELECT attachment_path FROM resumes WHERE id = ?');
  const row = stmt.get(resumeId) as any;
  return row?.attachment_path || null;
}

/**
 * 检查附件是否存在
 */
export function attachmentExists(filepath: string): boolean {
  return !!(filepath && fs.existsSync(filepath));
}
