/**
 * 活动日志服务 - 记录系统中的所有关键操作
 */
import db from '../database';

export type EntityType = 'resume' | 'interview' | 'transcription' | 'config' | 'system' | 'batch_job' | 'job_description' | 'email_draft' | 'email';

export interface LogEntry {
  action: string;
  entity_type: EntityType;
  entity_id?: string;
  entity_name?: string;
  details?: string;
}

let logStmt: any;

function getLogStmt() {
  if (!logStmt) {
    logStmt = db.prepare(`
      INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
    `);
  }
  return logStmt;
}

export function logActivity(entry: LogEntry): void {
  try {
    getLogStmt().run(
      entry.action,
      entry.entity_type,
      entry.entity_id || '',
      entry.entity_name || '',
      entry.details || '',
    );
  } catch {
    // 日志写入失败不应阻断主流程
  }
}
