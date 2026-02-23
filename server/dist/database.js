"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeDatabase = initializeDatabase;
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const DB_DIR = path_1.default.resolve(process.env.DB_PATH || './data');
const DB_FILE = path_1.default.join(DB_DIR, 'hiry.db');
// 确保数据目录存在
if (!fs_1.default.existsSync(DB_DIR)) {
    fs_1.default.mkdirSync(DB_DIR, { recursive: true });
}
const db = new better_sqlite3_1.default(DB_FILE);
// 开启 WAL 模式以提高并发读性能
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');
function initializeDatabase() {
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

    -- 活动日志表
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT DEFAULT '',
      entity_name TEXT DEFAULT '',
      details TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_entity ON activity_logs(entity_type, entity_id);

    -- 技能标签表（F6）
    CREATE TABLE IF NOT EXISTS skill_tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT DEFAULT '通用',
      weight INTEGER DEFAULT 1 CHECK(weight >= 1 AND weight <= 5),
      color TEXT DEFAULT 'blue',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_skill_tags_category ON skill_tags(category);

    -- 候选人评价表（F7）
    CREATE TABLE IF NOT EXISTS evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resume_id TEXT NOT NULL,
      evaluator_name TEXT NOT NULL DEFAULT 'HR',
      score INTEGER NOT NULL CHECK(score >= 1 AND score <= 5),
      comment TEXT DEFAULT '',
      dimension TEXT DEFAULT '综合',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_evaluations_resume ON evaluations(resume_id);

    -- 邮件模板表（F8）
    CREATE TABLE IF NOT EXISTS email_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      template_type TEXT NOT NULL CHECK(template_type IN ('interview_invite', 'rejection', 'offer')),
      name TEXT NOT NULL,
      subject TEXT NOT NULL,
      html_content TEXT NOT NULL,
      variables TEXT DEFAULT '[]',
      is_active INTEGER DEFAULT 1 CHECK(is_active IN (0, 1)),
      source TEXT DEFAULT 'custom' CHECK(source IN ('custom', 'mock', 'imported')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(template_type, name)
    );
    CREATE INDEX IF NOT EXISTS idx_email_templates_type ON email_templates(template_type);
    CREATE INDEX IF NOT EXISTS idx_email_templates_active ON email_templates(template_type, is_active);
  `);
}
exports.default = db;
//# sourceMappingURL=database.js.map