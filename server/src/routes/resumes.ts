/**
 * 简历路由
 */

import { Request, Response, Router } from 'express';
import db from '../database';
import logger from '../logger';
import { batchSummarize, summarizeResume } from '../services/ai';
import { fetchResumeEmails } from '../services/email';

const router = Router();

// 获取简历列表（分页 + 筛选 + 排序）
router.get('/', (req: Request, res: Response) => {
  try {
    const {
      page = '1',
      pageSize = '20',
      status,
      minExp,
      maxExp,
      minSalary,
      maxSalary,
      skills,
      search,
      sortBy = 'created_at',
      sortOrder = 'desc',
    } = req.query;

    const pageNum = Math.max(1, parseInt(page as string));
    const size = Math.min(100, Math.max(1, parseInt(pageSize as string)));
    const offset = (pageNum - 1) * size;

    let whereConditions: string[] = [];
    let params: any[] = [];

    if (status) {
      whereConditions.push('status = ?');
      params.push(status);
    }
    if (minExp) {
      whereConditions.push('experience_years >= ?');
      params.push(parseFloat(minExp as string));
    }
    if (maxExp) {
      whereConditions.push('experience_years <= ?');
      params.push(parseFloat(maxExp as string));
    }
    if (minSalary) {
      whereConditions.push('salary_max >= ?');
      params.push(parseInt(minSalary as string));
    }
    if (maxSalary) {
      whereConditions.push('salary_min <= ?');
      params.push(parseInt(maxSalary as string));
    }
    if (skills) {
      const skillList = (skills as string).split(',');
      for (const skill of skillList) {
        whereConditions.push('skills LIKE ?');
        params.push(`%${skill.trim()}%`);
      }
    }
    if (search) {
      whereConditions.push('(candidate_name LIKE ? OR email LIKE ? OR position LIKE ? OR raw_content LIKE ?)');
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    const whereClause = whereConditions.length > 0 
      ? `WHERE ${whereConditions.join(' AND ')}` 
      : '';

    // 安全的排序字段
    const allowedSortFields = ['created_at', 'candidate_name', 'experience_years', 'salary_min', 'ai_score', 'status'];
    const safeSortBy = allowedSortFields.includes(sortBy as string) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder === 'asc' ? 'ASC' : 'DESC';

    // 计数
    const countStmt = db.prepare(`SELECT COUNT(*) as total FROM resumes ${whereClause}`);
    const { total } = countStmt.get(...params) as { total: number };

    // 查询数据
    const dataStmt = db.prepare(`
      SELECT id, candidate_name, email, phone, position, salary_min, salary_max,
             experience_years, skills, education, ai_summary, ai_score, status,
             attachment_filename, source_email_subject, created_at, updated_at
      FROM resumes ${whereClause}
      ORDER BY ${safeSortBy} ${safeSortOrder}
      LIMIT ? OFFSET ?
    `);

    const resumes = dataStmt.all(...params, size, offset) as any[];

    // 解析 JSON 字段
    const parsed = resumes.map(r => ({
      ...r,
      skills: JSON.parse(r.skills || '[]'),
      ai_summary: r.ai_summary ? (() => { try { return JSON.parse(r.ai_summary); } catch { return r.ai_summary; } })() : null,
    }));

    res.json({
      success: true,
      data: parsed,
      pagination: {
        page: pageNum,
        pageSize: size,
        total,
        totalPages: Math.ceil(total / size),
      },
    });
  } catch (error: any) {
    logger.error('获取简历列表失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取简历详情
router.get('/:id', (req: Request, res: Response) => {
  try {
    const stmt = db.prepare('SELECT * FROM resumes WHERE id = ?');
    const resume = stmt.get(req.params.id) as any;
    if (!resume) {
      return res.status(404).json({ success: false, message: '简历不存在' });
    }

    resume.skills = JSON.parse(resume.skills || '[]');
    if (resume.ai_summary) {
      try { resume.ai_summary = JSON.parse(resume.ai_summary); } catch {}
    }

    res.json({ success: true, data: resume });
  } catch (error: any) {
    logger.error('获取简历详情失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 手动触发邮件抓取
router.post('/fetch', async (req: Request, res: Response) => {
  try {
    const count = await fetchResumeEmails();
    res.json({ success: true, message: `成功抓取 ${count} 份简历`, data: { count } });
  } catch (error: any) {
    logger.error('抓取简历失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// AI 生成单份简历摘要
router.post('/:id/summarize', async (req: Request, res: Response) => {
  try {
    const result = await summarizeResume(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('生成简历摘要失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 批量 AI 摘要
router.post('/batch-summarize', async (req: Request, res: Response) => {
  try {
    const { ids, concurrency } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: '请提供简历 ID 列表' });
    }

    const result = await batchSummarize(ids, concurrency || 3);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('批量摘要失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 更新简历状态
router.patch('/:id/status', (req: Request, res: Response) => {
  try {
    const { status } = req.body;
    const validStatuses = ['new', 'reviewed', 'shortlisted', 'rejected', 'interview'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: '无效的状态' });
    }

    const stmt = db.prepare('UPDATE resumes SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
    const result = stmt.run(status, req.params.id);
    
    if (result.changes === 0) {
      return res.status(404).json({ success: false, message: '简历不存在' });
    }

    res.json({ success: true, message: '状态已更新' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 删除简历
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const stmt = db.prepare('DELETE FROM resumes WHERE id = ?');
    const result = stmt.run(req.params.id);
    
    if (result.changes === 0) {
      return res.status(404).json({ success: false, message: '简历不存在' });
    }

    res.json({ success: true, message: '简历已删除' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
