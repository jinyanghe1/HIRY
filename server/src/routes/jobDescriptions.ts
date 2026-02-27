/**
 * JD 路由
 * 支持文本粘贴创建、doc/docx/pdf/txt 批量导入、历史管理和候选人匹配。
 */

import fs from 'fs';
import mammoth from 'mammoth';
import multer from 'multer';
import path from 'path';
import pdfParse from 'pdf-parse';
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import logger from '../logger';
import { generateJobDescriptionFromContent } from '../services/ai';
import {
  calculateMatchingScore,
  createJobDescription,
  deleteJobDescription,
  getJobDescription,
  getMatchedResumesForJD,
} from '../services/job-description';
import { expandSkillAliases } from '../services/skill-norm';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 20 },
});

const DATA_DIR = process.env.DB_PATH 
  ? path.dirname(path.resolve(process.env.DB_PATH)) 
  : path.resolve('./data');
const JD_UPLOAD_DIR = path.join(DATA_DIR, 'jd_uploads');

if (!fs.existsSync(JD_UPLOAD_DIR)) {
  fs.mkdirSync(JD_UPLOAD_DIR, { recursive: true });
}

function parseJsonArray(input: any): string[] {
  try {
    const parsed = JSON.parse(input || '[]');
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function normalizeTitle(input: any, fallback: string): string {
  const text = String(input || '').trim();
  return text || fallback;
}

function toTimestamp(v: any): number {
  const t = new Date(v || 0).getTime();
  return Number.isFinite(t) ? t : 0;
}

function parseBoolQuery(v: any): boolean {
  const text = String(v ?? '').trim().toLowerCase();
  return text === '1' || text === 'true' || text === 'yes' || text === 'on';
}

function parseWeightQuery(v: any, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(0.8, n));
}

async function extractTextFromFile(file: Express.Multer.File): Promise<string> {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext === '.txt' || ext === '.md') {
    return file.buffer.toString('utf-8');
  }
  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return result.value || '';
  }
  if (ext === '.doc') {
    try {
      const result = await mammoth.extractRawText({ buffer: file.buffer });
      return result.value || '';
    } catch {
      return file.buffer.toString('utf-8');
    }
  }
  if (ext === '.pdf') {
    const result = await pdfParse(file.buffer);
    return result.text || '';
  }
  throw new Error(`不支持的文件类型: ${ext || '未知'}`);
}

function persistSourceFile(file: Express.Multer.File): string {
  const ext = path.extname(file.originalname);
  const filename = `${uuidv4()}${ext}`;
  const filepath = path.join(JD_UPLOAD_DIR, filename);
  fs.writeFileSync(filepath, file.buffer);
  return filepath;
}

async function createJdRecord(params: {
  title: string;
  content: string;
  sourceFileName?: string;
  sourceFilePath?: string;
  sourceFileType?: string;
}) {
  const ai = await generateJobDescriptionFromContent(params.content, params.title);

  const id = createJobDescription({
    title: params.title,
    description: params.content,
    required_skills: ai.required_skills,
    preferred_skills: ai.preferred_skills,
    min_experience_years: ai.min_experience_years,
    max_experience_years: ai.max_experience_years,
    salary_min: ai.salary_min,
    salary_max: ai.salary_max,
    location: ai.location,
    department: ai.department,
    status: 'active',
  });

  db.prepare(`
    UPDATE job_descriptions
    SET ai_description = ?, keywords = ?, source_file_name = ?, source_file_path = ?, source_file_type = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    ai.ai_description,
    JSON.stringify(ai.keywords || []),
    params.sourceFileName || '',
    params.sourceFilePath || '',
    params.sourceFileType || '',
    id
  );

  return { id, ai };
}

// 文本粘贴创建 JD
router.post('/', async (req, res) => {
  try {
    const content = String(req.body.content || '').trim();
    const title = normalizeTitle(req.body.title, '未命名JD');
    if (!content) {
      return res.status(400).json({ success: false, message: 'JD内容不能为空' });
    }

    const { id } = await createJdRecord({
      title,
      content,
      sourceFileName: '',
      sourceFilePath: '',
      sourceFileType: 'text',
    });

    res.json({ success: true, message: 'JD创建成功', data: { id } });
  } catch (error: any) {
    logger.error('创建JD失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 批量导入文件创建 JD
router.post('/import', upload.array('files', 20), async (req, res) => {
  try {
    const files = (req.files || []) as Express.Multer.File[];
    if (files.length === 0) {
      return res.status(400).json({ success: false, message: '请上传至少一个文件' });
    }

    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];
    const ids: string[] = [];

    for (const file of files) {
      try {
        const content = (await extractTextFromFile(file)).trim();
        if (!content) {
          skipped++;
          errors.push(`${file.originalname}: 内容为空`);
          continue;
        }

        const filepath = persistSourceFile(file);
        const filename = file.originalname;
        const title = path.basename(filename, path.extname(filename));

        const { id } = await createJdRecord({
          title,
          content,
          sourceFileName: filename,
          sourceFilePath: filepath,
          sourceFileType: path.extname(filename).toLowerCase().replace('.', ''),
        });

        ids.push(id);
        imported++;
      } catch (e: any) {
        skipped++;
        errors.push(`${file.originalname}: ${e.message || '导入失败'}`);
      }
    }

    res.json({
      success: true,
      message: `JD导入完成: ${imported} 成功, ${skipped} 跳过`,
      data: { imported, skipped, ids, errors: errors.slice(0, 20) },
    });
  } catch (error: any) {
    logger.error('导入JD失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// JD 列表
router.get('/', (req, res) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1')));
    const pageSize = Math.min(100, Math.max(1, parseInt(String(req.query.pageSize || '20'))));
    const offset = (page - 1) * pageSize;
    const search = String(req.query.search || '').trim();

    const where = search
      ? `WHERE title LIKE ? OR description LIKE ? OR ai_description LIKE ?`
      : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];

    const total = (db.prepare(`SELECT COUNT(*) as count FROM job_descriptions ${where}`).get(...params) as any).count;
    const rows = db.prepare(`
      SELECT *
      FROM job_descriptions
      ${where}
      ORDER BY updated_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, pageSize, offset) as any[];

    const data = rows.map((row) => ({
      ...row,
      required_skills: parseJsonArray(row.required_skills),
      preferred_skills: parseJsonArray(row.preferred_skills),
      keywords: parseJsonArray(row.keywords),
    }));

    res.json({
      success: true,
      data,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error: any) {
    logger.error('获取JD列表失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// JD 详情
router.get('/:id', (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM job_descriptions WHERE id = ?').get(req.params.id) as any;
    if (!row) return res.status(404).json({ success: false, message: 'JD不存在' });

    res.json({
      success: true,
      data: {
        ...row,
        required_skills: parseJsonArray(row.required_skills),
        preferred_skills: parseJsonArray(row.preferred_skills),
        keywords: parseJsonArray(row.keywords),
      },
    });
  } catch (error: any) {
    logger.error('获取JD详情失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 修改 JD
router.put('/:id', async (req, res) => {
  try {
    const row = getJobDescription(req.params.id) as any;
    if (!row) return res.status(404).json({ success: false, message: 'JD不存在' });

    const nextTitle = normalizeTitle(req.body.title, row.title || '未命名JD');
    const nextContent = String(req.body.content ?? row.description ?? '').trim();
    if (!nextContent) {
      return res.status(400).json({ success: false, message: 'JD内容不能为空' });
    }

    const ai = await generateJobDescriptionFromContent(nextContent, nextTitle);

    db.prepare(`
      UPDATE job_descriptions
      SET title = ?, description = ?, required_skills = ?, preferred_skills = ?,
          min_experience_years = ?, max_experience_years = ?, salary_min = ?, salary_max = ?,
          location = ?, department = ?, ai_description = ?, keywords = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      nextTitle,
      nextContent,
      JSON.stringify(ai.required_skills || []),
      JSON.stringify(ai.preferred_skills || []),
      ai.min_experience_years,
      ai.max_experience_years,
      ai.salary_min,
      ai.salary_max,
      ai.location || '',
      ai.department || '',
      ai.ai_description || '',
      JSON.stringify(ai.keywords || []),
      req.params.id
    );

    res.json({ success: true, message: 'JD更新成功' });
  } catch (error: any) {
    logger.error('更新JD失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 删除 JD
router.delete('/:id', (req, res) => {
  try {
    const row = db.prepare('SELECT source_file_path FROM job_descriptions WHERE id = ?').get(req.params.id) as any;
    if (!row) return res.status(404).json({ success: false, message: 'JD不存在' });

    deleteJobDescription(req.params.id);
    if (row.source_file_path && fs.existsSync(row.source_file_path)) {
      try { fs.unlinkSync(row.source_file_path); } catch { /* ignore */ }
    }

    res.json({ success: true, message: 'JD已删除' });
  } catch (error: any) {
    logger.error('删除JD失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 计算并返回匹配候选人
router.get('/:id/matches', (req, res) => {
  try {
    const jdId = req.params.id;
    const jd = db.prepare('SELECT * FROM job_descriptions WHERE id = ?').get(jdId) as any;
    if (!jd) return res.status(404).json({ success: false, message: 'JD不存在' });

    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'))));
    const minScore = req.query.minScore !== undefined ? Number(req.query.minScore) : undefined;
    const scoringModeParam = String(req.query.scoringMode || req.query.mode || '').trim().toLowerCase();
    const useCosine = scoringModeParam === 'hybrid' || parseBoolQuery(req.query.useCosine);
    const cosineWeight = useCosine ? parseWeightQuery(req.query.cosineWeight, 0.25) : 0;
    const scoringMode = useCosine ? 'hybrid' : 'rule';

    // F24: 使用归一化词典扩展关键词，提升跨语言召回
    const rawKeywords = [
      ...parseJsonArray(jd.keywords),
      ...parseJsonArray(jd.required_skills),
      ...parseJsonArray(jd.preferred_skills),
    ];
    
    const expandedKeywordsSet = new Set<string>();
    rawKeywords.forEach(k => {
      const expanded = expandSkillAliases(k);
      expanded.forEach(ek => expandedKeywordsSet.add(ek));
    });
    
    const keywords = Array.from(expandedKeywordsSet).slice(0, 15); // 稍微增加上限，提升跨语言覆盖

    let candidates: any[] = [];
    if (keywords.length > 0) {
      const clauses: string[] = [];
      const params: any[] = [];
      for (const k of keywords) {
        clauses.push('(skills LIKE ? OR raw_content LIKE ? OR position LIKE ?)');
        const like = `%${k}%`;
        params.push(like, like, like);
      }
      candidates = db.prepare(`
        SELECT id, updated_at
        FROM resumes
        WHERE status != 'rejected' AND (${clauses.join(' OR ')})
        ORDER BY updated_at DESC
        LIMIT 150
      `).all(...params) as any[];
    } 
    
    // F24: 降级策略 - 如果关键词预筛结果为 0，回退到最近 100 条非拒绝简历
    if (candidates.length === 0) {
      candidates = db.prepare(`
        SELECT id, updated_at
        FROM resumes
        WHERE status != 'rejected'
        ORDER BY updated_at DESC
        LIMIT 100
      `).all() as any[];
    }

    if (candidates.length > 0) {
      const placeholders = candidates.map(() => '?').join(',');
      const existing = db.prepare(`
        SELECT resume_id, updated_at, matching_details
        FROM resume_jd_matching
        WHERE jd_id = ? AND resume_id IN (${placeholders})
      `).all(jdId, ...candidates.map((c) => c.id)) as any[];
      const existingMap = new Map<string, {
        updatedAt: number;
        scoringMode: 'rule' | 'hybrid';
        cosineWeight: number;
      }>();
      for (const item of existing) {
        let parsed: any = {};
        try {
          parsed = JSON.parse(item.matching_details || '{}');
        } catch {
          parsed = {};
        }
        const mode = parsed?.scoring_mode === 'hybrid' ? 'hybrid' : 'rule';
        const parsedWeight = Number(parsed?.cosine_weight);
        existingMap.set(item.resume_id, {
          updatedAt: toTimestamp(item.updated_at),
          scoringMode: mode,
          cosineWeight: Number.isFinite(parsedWeight) ? parsedWeight : 0,
        });
      }
      const jdUpdatedAt = toTimestamp(jd.updated_at);

      for (const candidate of candidates) {
        const cached = existingMap.get(candidate.id);
        const cachedAt = cached?.updatedAt || 0;
        const resumeUpdatedAt = toTimestamp(candidate.updated_at);
        const modeMismatch = (cached?.scoringMode || 'rule') !== scoringMode;
        const weightMismatch = useCosine && Math.abs((cached?.cosineWeight || 0) - cosineWeight) > 1e-6;
        if (cachedAt < jdUpdatedAt || cachedAt < resumeUpdatedAt || modeMismatch || weightMismatch) {
          calculateMatchingScore(candidate.id, jdId, {
            enableCosine: useCosine,
            cosineWeight,
          });
        }
      }
    }

    const result = getMatchedResumesForJD(jdId, minScore, limit, 0);
    res.json({
      success: true,
      data: result.resumes,
      pagination: { total: result.total, limit },
      scoring: {
        mode: scoringMode,
        cosineWeight: useCosine ? cosineWeight : undefined,
      },
    });
  } catch (error: any) {
    logger.error('获取JD匹配候选人失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
