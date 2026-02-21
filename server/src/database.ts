import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DB_DIR = path.resolve(process.env.DB_PATH || './data');
const DB_FILE = path.join(DB_DIR, 'hiry.db');

// 确保数据目录存在
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

const db = new Database(DB_FILE);

// 开启 WAL 模式以提高并发读性能
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    -- 用户配置表
    CREATE TABLE IF NOT EXISTS config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- 简历表
    CREATE TABLE IF NOT EXISTS resumes (
      id TEXT PRIMARY KEY,
      candidate_name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT DEFAULT '',
      position TEXT DEFAULT '',
      salary_min INTEGER DEFAULT 0,
      salary_max INTEGER DEFAULT 0,
      experience_years REAL DEFAULT 0,
      skills TEXT DEFAULT '[]',
      education TEXT DEFAULT '',
      raw_content TEXT DEFAULT '',
      ai_summary TEXT DEFAULT '',
      ai_score REAL DEFAULT 0,
      source_email_id TEXT DEFAULT '',
      source_email_subject TEXT DEFAULT '',
      attachment_filename TEXT DEFAULT '',
      attachment_path TEXT DEFAULT '',
      status TEXT DEFAULT 'new' CHECK(status IN ('new', 'reviewed', 'shortlisted', 'rejected', 'interview')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- 面试表
    CREATE TABLE IF NOT EXISTS interviews (
      id TEXT PRIMARY KEY,
      resume_id TEXT NOT NULL,
      candidate_name TEXT NOT NULL,
      candidate_email TEXT NOT NULL,
      scheduled_at DATETIME NOT NULL,
      duration_minutes INTEGER DEFAULT 60,
      zoom_meeting_id TEXT DEFAULT '',
      zoom_join_url TEXT DEFAULT '',
      zoom_start_url TEXT DEFAULT '',
      zoom_passcode TEXT DEFAULT '',
      status TEXT DEFAULT 'scheduled' CHECK(status IN ('scheduled', 'invite_sent', 'confirmed', 'completed', 'cancelled')),
      notes TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE
    );

    -- 转写记录表
    CREATE TABLE IF NOT EXISTS transcriptions (
      id TEXT PRIMARY KEY,
      interview_id TEXT NOT NULL,
      audio_path TEXT DEFAULT '',
      transcript TEXT DEFAULT '',
      summary TEXT DEFAULT '',
      highlights TEXT DEFAULT '[]',
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'processing', 'completed', 'failed')),
      error_message TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (interview_id) REFERENCES interviews(id) ON DELETE CASCADE
    );

    -- 创建索引
    CREATE INDEX IF NOT EXISTS idx_resumes_status ON resumes(status);
    CREATE INDEX IF NOT EXISTS idx_resumes_experience ON resumes(experience_years);
    CREATE INDEX IF NOT EXISTS idx_resumes_salary ON resumes(salary_min, salary_max);
    CREATE INDEX IF NOT EXISTS idx_resumes_created ON resumes(created_at);
    CREATE INDEX IF NOT EXISTS idx_interviews_scheduled ON interviews(scheduled_at);
    CREATE INDEX IF NOT EXISTS idx_interviews_status ON interviews(status);
    CREATE INDEX IF NOT EXISTS idx_transcriptions_interview ON transcriptions(interview_id);
  `);
}

export default db;
