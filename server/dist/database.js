"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeDatabase = initializeDatabase;
exports.getInterviewsNotEnteredSecondRound = getInterviewsNotEnteredSecondRound;
exports.getInterviewWithEvaluation = getInterviewWithEvaluation;
exports.getBatchInterviewCCInfo = getBatchInterviewCCInfo;
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
/**
 * 获取数据库文件路径
 * - 优先使用 Electron 主进程传入的环境变量（绝对路径）
 * - 回退到开发环境的相对路径
 */
function getDatabasePath() {
    const dbPathEnv = process.env.DB_PATH;
    // 情况 1：从 Electron 主进程获取（绝对路径）
    if (dbPathEnv && path_1.default.isAbsolute(dbPathEnv)) {
        return dbPathEnv;
    }
    // 情况 2：相对路径（开发环境）
    if (dbPathEnv) {
        return path_1.default.resolve(dbPathEnv);
    }
    // 情况 3：默认值（开发环境，Electron 外运行）
    const defaultPath = path_1.default.join(__dirname, '../../data', 'hiry.db');
    // 在 Electron 环境中必须有 DB_PATH
    if (process.env.ELECTRON_RUN_AS_NODE) {
        console.warn('[数据库] Electron 应用建议通过 DB_PATH 环境变量指定数据库路径。\n' +
            '当前使用默认路径，数据可能在升级时丢失。');
    }
    return defaultPath;
}
// 获取数据库路径
const DB_FILE = getDatabasePath();
const DB_DIR = path_1.default.dirname(DB_FILE);
// 确保数据目录存在
if (!fs_1.default.existsSync(DB_DIR)) {
    fs_1.default.mkdirSync(DB_DIR, { recursive: true });
}
console.log(`[数据库] 位置: ${DB_FILE}`);
console.log(`[数据库] 目录: ${DB_DIR}`);
console.log(`[数据库] 是否绝对路径: ${path_1.default.isAbsolute(DB_FILE)}`);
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
      location TEXT DEFAULT '',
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
      entered_second_round INTEGER DEFAULT 0,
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
    // F22: 数据库迁移 - 为interviews表添加entered_second_round字段
    const interviewSecondRoundCols = db.prepare("PRAGMA table_info(interviews)").all();
    if (!interviewSecondRoundCols.some((col) => col.name === 'entered_second_round')) {
        console.log('[DB Migration] 正在为interviews表添加entered_second_round字段...');
        db.exec('ALTER TABLE interviews ADD COLUMN entered_second_round INTEGER DEFAULT 0');
        console.log('[DB Migration] entered_second_round字段添加成功');
    }
    // F22: 数据库迁移 - 创建interview_evaluations表
    const evalCheck = db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='interview_evaluations'")
        .all();
    if (evalCheck.length === 0) {
        console.log('[DB Migration] 正在创建interview_evaluations表...');
        db.exec(`
      CREATE TABLE interview_evaluations (
        id TEXT PRIMARY KEY,
        interview_id TEXT NOT NULL,
        evaluator_name TEXT DEFAULT '',
        evaluation_comment TEXT DEFAULT '',
        rating INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (interview_id) REFERENCES interviews(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_evaluations_interview_id ON interview_evaluations(interview_id);
    `);
        console.log('[DB Migration] interview_evaluations表创建成功');
    }
    // F11: 数据库迁移 - 为resumes表添加department字段
    const columns = db.prepare("PRAGMA table_info(resumes)").all();
    if (!columns.some((col) => col.name === 'department')) {
        console.log('[DB Migration] 正在为resumes表添加department字段...');
        db.exec(`ALTER TABLE resumes ADD COLUMN department TEXT DEFAULT ''`);
        db.exec(`CREATE INDEX idx_resumes_department ON resumes(department)`);
        console.log('[DB Migration] department字段添加成功');
    }
    // F24: 数据库迁移 - 为resumes表添加location字段
    if (!columns.some((col) => col.name === 'location')) {
        console.log('[DB Migration] 正在为resumes表添加location字段...');
        db.exec(`ALTER TABLE resumes ADD COLUMN location TEXT DEFAULT ''`);
        db.exec(`CREATE INDEX idx_resumes_location ON resumes(location)`);
        console.log('[DB Migration] location字段添加成功');
    }
    // F19: 数据库迁移 - 为resumes表添加meeting_link字段（会议链接与简历一一对应）
    if (!columns.some((col) => col.name === 'meeting_link')) {
        console.log('[DB Migration] 正在为resumes表添加meeting_link字段...');
        db.exec(`ALTER TABLE resumes ADD COLUMN meeting_link TEXT DEFAULT ''`);
        console.log('[DB Migration] meeting_link字段添加成功');
    }
    // F19: 数据库迁移 - 为interviews表添加email_sent字段（标记是否已发送邮件）
    const interviewCols = db.prepare("PRAGMA table_info(interviews)").all();
    if (!interviewCols.some((col) => col.name === 'email_sent')) {
        console.log('[DB Migration] 正在为interviews表添加email_sent字段...');
        db.exec(`ALTER TABLE interviews ADD COLUMN email_sent INTEGER DEFAULT 0`);
        console.log('[DB Migration] email_sent字段添加成功');
    }
    // F11: 数据库迁移 - 为批处理PDF上传创建batch_jobs表
    const existingTables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='batch_jobs'").all();
    if (existingTables.length === 0) {
        console.log('[DB Migration] 正在创建batch_jobs表...');
        db.exec(`
      CREATE TABLE batch_jobs (
        id TEXT PRIMARY KEY,
        status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'processing', 'completed', 'failed')),
        total_files INTEGER DEFAULT 0,
        processed_files INTEGER DEFAULT 0,
        department TEXT DEFAULT '',
        created_resumes TEXT DEFAULT '[]',
        error_message TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX idx_batch_jobs_status ON batch_jobs(status);
      CREATE INDEX idx_batch_jobs_created ON batch_jobs(created_at);
    `);
        console.log('[DB Migration] batch_jobs表创建成功');
    }
    // F12: 数据库迁移 - 为全文搜索创建FTS5虚拟表
    const ftsCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='resumes_fts'").all();
    let shouldCreateFts = ftsCheck.length === 0;
    if (!shouldCreateFts) {
        const ftsColumns = db.prepare('PRAGMA table_info(resumes_fts)').all();
        const hasResumeId = ftsColumns.some((col) => col.name === 'resume_id');
        if (!hasResumeId) {
            console.log('[DB Migration] 发现旧版FTS5表结构，正在重建...');
            db.exec(`
        DROP TRIGGER IF EXISTS resumes_ai;
        DROP TRIGGER IF EXISTS resumes_ad;
        DROP TRIGGER IF EXISTS resumes_au;
        DROP TABLE IF EXISTS resumes_fts;
      `);
            shouldCreateFts = true;
        }
    }
    if (shouldCreateFts) {
        console.log('[DB Migration] 正在创建FTS5虚拟表...');
        db.exec(`
      CREATE VIRTUAL TABLE resumes_fts USING fts5(
        resume_id UNINDEXED,
        candidate_name,
        position,
        skills,
        education,
        raw_content
      );
      
      CREATE TRIGGER resumes_ai AFTER INSERT ON resumes BEGIN
        INSERT INTO resumes_fts(resume_id, candidate_name, position, skills, education, raw_content)
        VALUES (new.id, new.candidate_name, new.position, new.skills, new.education, new.raw_content);
      END;
      
      CREATE TRIGGER resumes_ad AFTER DELETE ON resumes BEGIN
        DELETE FROM resumes_fts WHERE resume_id = old.id;
      END;
      
      CREATE TRIGGER resumes_au AFTER UPDATE ON resumes BEGIN
        DELETE FROM resumes_fts WHERE resume_id = old.id;
        INSERT INTO resumes_fts(resume_id, candidate_name, position, skills, education, raw_content)
        VALUES (new.id, new.candidate_name, new.position, new.skills, new.education, new.raw_content);
      END;
    `);
        console.log('[DB Migration] FTS5虚拟表创建成功');
    }
    // F12: 数据库迁移 - 创建职位库表
    const jdCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='job_descriptions'").all();
    if (jdCheck.length === 0) {
        console.log('[DB Migration] 正在创建job_descriptions表...');
        db.exec(`
      CREATE TABLE job_descriptions (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        required_skills TEXT DEFAULT '[]',
        preferred_skills TEXT DEFAULT '[]',
        min_experience_years REAL DEFAULT 0,
        max_experience_years REAL DEFAULT 999,
        salary_min INTEGER DEFAULT 0,
        salary_max INTEGER DEFAULT 999999,
        location TEXT DEFAULT '',
        department TEXT DEFAULT '',
        status TEXT DEFAULT 'active' CHECK(status IN ('active', 'closed', 'archived')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX idx_jd_location ON job_descriptions(location);
      CREATE INDEX idx_jd_department ON job_descriptions(department);
      CREATE INDEX idx_jd_status ON job_descriptions(status);
    `);
        console.log('[DB Migration] job_descriptions表创建成功');
    }
    // JD增强字段迁移（AI描述 + 源文件映射）
    const jdColumns = db.prepare("PRAGMA table_info(job_descriptions)").all();
    const addJdColumn = (name, sql) => {
        if (!jdColumns.some((col) => col.name === name)) {
            console.log(`[DB Migration] 正在为job_descriptions添加${name}字段...`);
            db.exec(sql);
            console.log(`[DB Migration] ${name}字段添加成功`);
        }
    };
    addJdColumn('ai_description', `ALTER TABLE job_descriptions ADD COLUMN ai_description TEXT DEFAULT ''`);
    addJdColumn('keywords', `ALTER TABLE job_descriptions ADD COLUMN keywords TEXT DEFAULT '[]'`);
    addJdColumn('source_file_name', `ALTER TABLE job_descriptions ADD COLUMN source_file_name TEXT DEFAULT ''`);
    addJdColumn('source_file_path', `ALTER TABLE job_descriptions ADD COLUMN source_file_path TEXT DEFAULT ''`);
    addJdColumn('source_file_type', `ALTER TABLE job_descriptions ADD COLUMN source_file_type TEXT DEFAULT ''`);
    // F12: 数据库迁移 - 创建简历与JD匹配度表
    const matchingCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='resume_jd_matching'").all();
    if (matchingCheck.length === 0) {
        console.log('[DB Migration] 正在创建resume_jd_matching表...');
        db.exec(`
      CREATE TABLE resume_jd_matching (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        resume_id TEXT NOT NULL,
        jd_id TEXT NOT NULL,
        skill_match_score REAL DEFAULT 0,
        experience_match_score REAL DEFAULT 0,
        salary_match_score REAL DEFAULT 0,
        overall_score REAL DEFAULT 0,
        matching_details TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE,
        FOREIGN KEY (jd_id) REFERENCES job_descriptions(id) ON DELETE CASCADE,
        UNIQUE(resume_id, jd_id)
      );
      CREATE INDEX idx_matching_resume ON resume_jd_matching(resume_id);
      CREATE INDEX idx_matching_jd ON resume_jd_matching(jd_id);
      CREATE INDEX idx_matching_score ON resume_jd_matching(overall_score DESC);
    `);
        console.log('[DB Migration] resume_jd_matching表创建成功');
    }
    // F13: 数据库迁移 - 创建邮件占位符定义表
    const placeholderCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='email_placeholders'").all();
    if (placeholderCheck.length === 0) {
        console.log('[DB Migration] 正在创建email_placeholders表...');
        db.exec(`
      CREATE TABLE email_placeholders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        variable_key TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        category TEXT DEFAULT 'system',
        description TEXT DEFAULT '',
        sample_value TEXT DEFAULT '',
        requires_context TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
        // 插入预定义占位符
        const placeholders = [
            ['candidate_name', '候选人姓名', 'system', '从resumes.candidate_name获取', '张三', 'resume'],
            ['position', '应聘职位', 'system', '从resumes.position获取', '技术总监', 'resume'],
            ['salary_expectation', '期望薪资', 'system', '从resumes.salary_min/max获取', '30K-50K', 'resume'],
            ['experience_years', '工作年限', 'system', '从resumes.experience_years获取', '5年', 'resume'],
            ['education', '学历', 'system', '从resumes.education获取', '本科', 'resume'],
            ['department', '部门', 'system', '从resumes.department获取', '越南', 'resume'],
            ['interview_time', '面试时间', 'system', '从interviews.scheduled_at获取', '2026-02-25 14:00', 'interview'],
            ['interview_link', '面试链接', 'system', '从interviews.zoom_join_url获取', 'https://zoom.us/...', 'interview'],
            ['interview_duration', '面试时长', 'system', '从interviews.duration_minutes获取', '60分钟', 'interview'],
            ['evaluation_comment', '面试评价意见', 'system', '从interview_evaluations获取', '表现优秀，技术扎实', 'interview'],
            ['company_name', '公司名称', 'system', '从config获取', 'XX科技公司', ''],
            ['ai:introduction', 'AI生成的人物介绍', 'ai', '基于简历内容生成', '张三是一位...', 'resume'],
            ['ai:rejection_reason', 'AI生成的拒绝原因', 'ai', '生成友好的拒绝文案', '感谢您...', 'resume'],
            ['ai:strengths_summary', 'AI生成的优势总结', 'ai', '提取简历优势', '候选人具有...', 'resume'],
        ];
        const insertStmt = db.prepare(`
      INSERT INTO email_placeholders (variable_key, display_name, category, description, sample_value, requires_context)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
        for (const ph of placeholders) {
            insertStmt.run(...ph);
        }
        console.log('[DB Migration] email_placeholders表创建成功，已插入默认占位符');
    }
    // F13: 数据库迁移 - 扩展email_templates表
    const templatesColumns = db.prepare("PRAGMA table_info(email_templates)").all();
    if (!templatesColumns.some((col) => col.name === 'builder_config')) {
        console.log('[DB Migration] 正在扩展email_templates表...');
        db.exec(`
      ALTER TABLE email_templates ADD COLUMN builder_config TEXT DEFAULT '[]';
      ALTER TABLE email_templates ADD COLUMN placeholders_required TEXT DEFAULT '[]';
    `);
        console.log('[DB Migration] email_templates表扩展成功');
    }
    // F13: 数据库迁移 - 创建邮件发送记录表
    const logsCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='email_sent_logs'").all();
    if (logsCheck.length === 0) {
        console.log('[DB Migration] 正在创建email_sent_logs表...');
        db.exec(`
      CREATE TABLE email_sent_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        template_id INTEGER DEFAULT NULL,
        recipient_email TEXT NOT NULL,
        recipient_name TEXT DEFAULT '',
        subject TEXT NOT NULL,
        content TEXT NOT NULL,
        related_entity_type TEXT DEFAULT '',
        related_entity_id TEXT DEFAULT '',
        status TEXT DEFAULT 'sent' CHECK(status IN ('draft', 'sent', 'failed', 'bounced')),
        error_message TEXT DEFAULT '',
        sent_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX idx_email_logs_recipient ON email_sent_logs(recipient_email);
      CREATE INDEX idx_email_logs_entity ON email_sent_logs(related_entity_type, related_entity_id);
      CREATE INDEX idx_email_logs_sent_at ON email_sent_logs(sent_at);
    `);
        console.log('[DB Migration] email_sent_logs表创建成功');
    }
    // F13: 数据库迁移 - 创建邮件草稿表
    const draftsCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='email_drafts'").all();
    if (draftsCheck.length === 0) {
        console.log('[DB Migration] 正在创建email_drafts表...');
        db.exec(`
      CREATE TABLE email_drafts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        template_id INTEGER DEFAULT NULL,
        subject TEXT NOT NULL,
        content TEXT NOT NULL,
        rendered_content TEXT DEFAULT '',
        recipient_candidates TEXT DEFAULT '[]',
        status TEXT DEFAULT 'draft',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
        console.log('[DB Migration] email_drafts表创建成功');
    }
    // F12: 数据库迁移 - 创建简历聚合缓存表
    const statsCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='resume_stats_cache'").all();
    if (statsCheck.length === 0) {
        console.log('[DB Migration] 正在创建resume_stats_cache表...');
        db.exec(`
      CREATE TABLE resume_stats_cache (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        group_type TEXT NOT NULL,
        group_value TEXT NOT NULL,
        resume_count INTEGER DEFAULT 0,
        avg_score REAL DEFAULT 0,
        avg_experience REAL DEFAULT 0,
        avg_salary REAL DEFAULT 0,
        top_skills TEXT DEFAULT '[]',
        cached_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(group_type, group_value)
      );
      CREATE INDEX idx_stats_type ON resume_stats_cache(group_type);
      CREATE INDEX idx_stats_cached ON resume_stats_cache(cached_at);
    `);
        console.log('[DB Migration] resume_stats_cache表创建成功');
    }
}
/**
 * F22: 获取所有未进入二轮的面试记录
 */
function getInterviewsNotEnteredSecondRound() {
    return db.prepare(`
    SELECT * FROM interviews 
    WHERE status = 'completed' AND entered_second_round = 0
  `).all();
}
/**
 * F22: 获取带评价信息的面试记录
 */
function getInterviewWithEvaluation(interviewId) {
    return db.prepare(`
    SELECT i.*, e.evaluation_comment, e.rating
    FROM interviews i
    LEFT JOIN interview_evaluations e ON i.id = e.interview_id
    WHERE i.id = ?
  `).get(interviewId);
}
/**
 * F22: 获取批量CC邮件所需的信息
 */
function getBatchInterviewCCInfo(interviewIds) {
    if (interviewIds.length === 0)
        return [];
    const placeholders = interviewIds.map(() => '?').join(',');
    return db.prepare(`
    SELECT 
      i.id as interview_id,
      i.candidate_name,
      i.candidate_email,
      i.scheduled_at,
      r.position,
      r.department,
      COALESCE(e.evaluation_comment, '') as evaluation_comment,
      COALESCE(e.rating, 0) as rating
    FROM interviews i
    LEFT JOIN resumes r ON i.resume_id = r.id
    LEFT JOIN interview_evaluations e ON i.id = e.interview_id
    WHERE i.id IN (${placeholders})
    ORDER BY i.scheduled_at DESC
  `).all(...interviewIds);
}
// 立即执行初始化和迁移
initializeDatabase();
exports.default = db;
//# sourceMappingURL=database.js.map