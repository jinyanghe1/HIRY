/**
 * 简历路由
 */

import { Request, Response, Router } from 'express';
import multer from 'multer';
import path from 'path';
import * as XLSX from 'xlsx';
import db from '../database';
import logger from '../logger';
import { logActivity } from '../services/activityLog';
import { batchSummarize, summarizeResume } from '../services/ai';
import {
  attachmentExists,
  createBatchJob,
  getAttachmentPath,
  getBatchJobStatus,
  processPdfFiles,
  validateDepartment,
} from '../services/batch-pdf-processor';
import { fetchResumeEmails } from '../services/email';
import { clearAggregateCache } from './aggregate';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB for PDFs
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('只支持PDF文件'));
    }
  },
});

// ========== F11: 批量PDF上传 - Task #2 ==========

// POST /batch-upload-pdf - 批量上传PDF并创建简历
router.post('/batch-upload-pdf', 
  (req, res, next) => {
    pdfUpload.fields([
      { name: 'files', maxCount: 20 },
      { name: 'file', maxCount: 20 },
      { name: 'files[]', maxCount: 20 }
    ])(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({
            success: false,
            message: `上传字段名错误: '${err.field}'。支持的字段名: files, file, files[]`
          });
        }
        return res.status(400).json({ success: false, message: `上传错误: ${err.message}` });
      } else if (err) {
        return res.status(400).json({ success: false, message: err.message });
      }
      next();
    });
  },
  async (req: Request, res: Response) => {
  try {
    const rawFiles = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    const files = [
      ...(rawFiles?.['files'] || []),
      ...(rawFiles?.['file'] || []),
      ...(rawFiles?.['files[]'] || [])
    ];

    if (files.length === 0) {
      return res.status(400).json({ success: false, message: '请上传至少一个PDF文件' });
    }

    const { department = '' } = req.body;
    
    // 验证部门参数
    if (!validateDepartment(department)) {
      return res.status(400).json({
        success: false,
        message: '无效的部门/地区参数',
      });
    }

    // 创建批处理任务
    const jobId = createBatchJob(files.length, department);

    // 准备文件数据
    const fileBuffers = files.map(f => ({
      filename: f.originalname,
      buffer: f.buffer,
    }));

    // 异步处理PDF（不阻塞响应）
    (async () => {
      try {
        await processPdfFiles(jobId, fileBuffers, department);
      } catch (err: any) {
        logger.error(`后台处理批处理任务失败: ${jobId}`, { error: err.message });
      }
    })().catch(() => {
      // 忽略未捕获的异步错误
    });

    res.json({
      success: true,
      message: '批处理任务已创建，正在处理中...',
      data: { jobId, totalFiles: files.length },
    });
  } catch (error: any) {
    logger.error('批量上传PDF失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /job/:jobId/status - 获取批处理任务状态
router.get('/job/:jobId/status', (req: Request, res: Response) => {
  try {
    const jobStatus = getBatchJobStatus(req.params.jobId);
    if (!jobStatus) {
      return res.status(404).json({ success: false, message: '批处理任务不存在' });
    }

    res.json({
      success: true,
      data: {
        jobId: jobStatus.jobId,
        status: jobStatus.status,
        progress: {
          total: jobStatus.totalFiles,
          completed: jobStatus.processedFiles,
          percentage: jobStatus.totalFiles > 0 ? Math.round((jobStatus.processedFiles / jobStatus.totalFiles) * 100) : 0,
        },
        createdResumes: jobStatus.createdResumes,
        errorMessage: jobStatus.errorMessage,
      },
    });
  } catch (error: any) {
    logger.error('获取批处理状态失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /:id/attachment - 下载简历附件
router.get('/:id/attachment', (req: Request, res: Response) => {
  try {
    const attachmentPath = getAttachmentPath(req.params.id);
    
    if (!attachmentPath || !attachmentExists(attachmentPath)) {
      return res.status(404).json({ success: false, message: '附件不存在' });
    }

    const filename = path.basename(attachmentPath);
    res.download(attachmentPath, filename, (err) => {
      if (err && res.headersSent === false) {
        logger.error(`下载附件失败: ${req.params.id}`, { error: err.message });
        res.status(500).json({ success: false, message: '下载失败' });
      }
    });
  } catch (error: any) {
    logger.error('获取附件失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// ========== 结束 F11: 批量PDF上传 - Task #2 ==========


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
      jdId,
      sortBy,
      sortOrder = 'desc',
    } = req.query;

    const pageNum = parseInt(page as string);
    const size = parseInt(pageSize as string);
    const validPage = isNaN(pageNum) || pageNum < 1 ? 1 : pageNum;
    const validSize = isNaN(size) || size < 1 ? 20 : Math.min(100, size);
    const offset = (validPage - 1) * validSize;

    let whereConditions: string[] = [];
    let params: any[] = [];
    let tableClause = 'resumes';
    let selectFields = `
      resumes.id, resumes.candidate_name, resumes.email, resumes.phone, resumes.position, 
      resumes.salary_min, resumes.salary_max, resumes.experience_years, resumes.skills, 
      resumes.education, resumes.ai_summary, resumes.ai_score, resumes.status,
      resumes.attachment_filename, resumes.source_email_subject, resumes.department, 
      resumes.created_at, resumes.updated_at
    `;

    if (jdId) {
      tableClause = 'resumes JOIN resume_jd_matching ON resumes.id = resume_jd_matching.resume_id';
      whereConditions.push('resume_jd_matching.jd_id = ?');
      params.push(jdId);
      selectFields += ', resume_jd_matching.overall_score as match_score';
    }

    if (status) {
      whereConditions.push('resumes.status = ?');
      params.push(status);
    }
    if (minExp) {
      whereConditions.push('resumes.experience_years >= ?');
      params.push(parseFloat(minExp as string));
    }
    if (maxExp) {
      whereConditions.push('resumes.experience_years <= ?');
      params.push(parseFloat(maxExp as string));
    }
    if (minSalary) {
      whereConditions.push('resumes.salary_max >= ?');
      params.push(parseInt(minSalary as string));
    }
    if (maxSalary) {
      whereConditions.push('resumes.salary_min <= ?');
      params.push(parseInt(maxSalary as string));
    }
    if (skills) {
      const skillList = (skills as string).split(',');
      for (const skill of skillList) {
        whereConditions.push('resumes.skills LIKE ?');
        params.push(`%${skill.trim()}%`);
      }
    }
    if (search) {
      whereConditions.push('(resumes.candidate_name LIKE ? OR resumes.email LIKE ? OR resumes.position LIKE ? OR resumes.raw_content LIKE ?)');
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    const whereClause = whereConditions.length > 0 
      ? `WHERE ${whereConditions.join(' AND ')}` 
      : '';

    // 安全的排序字段
    const allowedSortFields = ['created_at', 'candidate_name', 'experience_years', 'salary_min', 'ai_score', 'status', 'match_score'];
    let safeSortBy = 'resumes.created_at';
    
    if (sortBy && allowedSortFields.includes(sortBy as string)) {
      safeSortBy = sortBy === 'match_score' ? 'match_score' : `resumes.${sortBy}`;
    } else if (jdId) {
      safeSortBy = 'match_score';
    }

    const safeSortOrder = sortOrder === 'asc' ? 'ASC' : 'DESC';

    // 计数
    const countStmt = db.prepare(`SELECT COUNT(*) as total FROM ${tableClause} ${whereClause}`);
    const { total } = countStmt.get(...params) as { total: number };

    // 查询数据
    const dataStmt = db.prepare(`
      SELECT ${selectFields}
      FROM ${tableClause} ${whereClause}
      ORDER BY ${safeSortBy} ${safeSortOrder}
      LIMIT ? OFFSET ?
    `);

    const resumes = dataStmt.all(...params, validSize, offset) as any[];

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
        page: validPage,
        pageSize: validSize,
        total,
        totalPages: Math.ceil(total / validSize),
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

    const resume = db.prepare('SELECT candidate_name FROM resumes WHERE id = ?').get(req.params.id) as any;
    logActivity({ action: 'status_change', entity_type: 'resume', entity_id: req.params.id, entity_name: resume?.candidate_name, details: `状态变更为 ${status}` });
    clearAggregateCache(); // 清除聚合缓存
    res.json({ success: true, message: '状态已更新' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// F23: 编辑员工基本属性
router.patch('/:id/basic-info', (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // 1. 确认简历存在
    const existing = db.prepare('SELECT * FROM resumes WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ success: false, message: '简历不存在' });
    }

    // 2. 白名单字段提取
    const whitelist = [
      'candidate_name', 'email', 'phone', 'position',
      'department', 'education', 'experience_years',
      'salary_min', 'salary_max',
    ] as const;
    const body = req.body || {};
    const updates: Record<string, any> = {};

    for (const field of whitelist) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    // 3. 字符串字段 trim
    const stringFields = ['candidate_name', 'email', 'phone', 'position', 'department', 'education'];
    for (const f of stringFields) {
      if (updates[f] !== undefined && typeof updates[f] === 'string') {
        updates[f] = updates[f].trim();
      }
    }

    // 4. 校验 candidate_name（必填，trim 后非空）
    if (updates.candidate_name !== undefined && updates.candidate_name === '') {
      return res.status(400).json({ success: false, message: '姓名不能为空' });
    }

    // 5. 校验 email（可空，非空时须合法）
    if (updates.email !== undefined && updates.email !== '') {
      const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
      if (!emailRegex.test(updates.email)) {
        return res.status(400).json({ success: false, message: '邮箱格式不合法' });
      }
    }

    // 6. 数值字段类型转换与边界校验
    if (updates.experience_years !== undefined) {
      updates.experience_years = Number(updates.experience_years);
      if (isNaN(updates.experience_years)) {
        return res.status(400).json({ success: false, message: '工作年限必须为数字' });
      }
      if (updates.experience_years < 0) {
        return res.status(400).json({ success: false, message: '工作年限不能为负数' });
      }
    }
    if (updates.salary_min !== undefined) {
      updates.salary_min = Number(updates.salary_min);
      if (isNaN(updates.salary_min) || updates.salary_min < 0) {
        return res.status(400).json({ success: false, message: '最低薪资不能为负数' });
      }
    }
    if (updates.salary_max !== undefined) {
      updates.salary_max = Number(updates.salary_max);
      if (isNaN(updates.salary_max) || updates.salary_max < 0) {
        return res.status(400).json({ success: false, message: '最高薪资不能为负数' });
      }
    }

    // salary_max >= salary_min 交叉校验（合并已提交值与原值）
    const finalMin = updates.salary_min !== undefined ? updates.salary_min : existing.salary_min;
    const finalMax = updates.salary_max !== undefined ? updates.salary_max : existing.salary_max;
    if (finalMax < finalMin) {
      return res.status(400).json({ success: false, message: '最高薪资不能小于最低薪资' });
    }

    // 7. 合并：未提交的字段保留原值
    const merged: Record<string, any> = {};
    for (const field of whitelist) {
      merged[field] = updates[field] !== undefined ? updates[field] : existing[field];
    }

    // 8. 事务：更新 resumes + 同步 interviews 冗余字段
    const nameChanged = merged.candidate_name !== existing.candidate_name;
    const emailChanged = merged.email !== existing.email;

    const updateTx = db.transaction(() => {
      // Step 1: 更新 resumes
      db.prepare(`
        UPDATE resumes SET
          candidate_name = ?, email = ?, phone = ?, position = ?,
          department = ?, education = ?, experience_years = ?,
          salary_min = ?, salary_max = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        merged.candidate_name, merged.email, merged.phone, merged.position,
        merged.department, merged.education, merged.experience_years,
        merged.salary_min, merged.salary_max, id
      );

      // Step 2: 同步 interviews 冗余字段
      let syncedInterviews = 0;
      if (nameChanged || emailChanged) {
        const result = db.prepare(
          'UPDATE interviews SET candidate_name = ?, candidate_email = ?, updated_at = CURRENT_TIMESTAMP WHERE resume_id = ?'
        ).run(merged.candidate_name, merged.email, id);
        syncedInterviews = result.changes;
      }

      return syncedInterviews;
    });

    const syncedInterviews = updateTx();

    // 9. 后置动作
    logActivity({
      action: 'update',
      entity_type: 'resume',
      entity_id: id,
      entity_name: merged.candidate_name,
      details: `编辑基本信息${syncedInterviews > 0 ? `，同步 ${syncedInterviews} 条面试记录` : ''}`,
    });
    clearAggregateCache();

    // 10. 查询最新数据返回
    const updatedResume = db.prepare('SELECT * FROM resumes WHERE id = ?').get(id) as any;
    if (updatedResume.skills) {
      try { updatedResume.skills = JSON.parse(updatedResume.skills); } catch {}
    }
    if (updatedResume.ai_summary) {
      try { updatedResume.ai_summary = JSON.parse(updatedResume.ai_summary); } catch {}
    }

    res.json({
      success: true,
      message: `基本信息已更新${syncedInterviews > 0 ? `，已同步 ${syncedInterviews} 条面试记录` : ''}`,
      data: { resume: updatedResume, syncedInterviews },
    });
  } catch (error: any) {
    logger.error('编辑基本信息失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 批量删除简历
router.post('/batch-delete', (req: Request, res: Response) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: '请提供要删除的简历 ID 列表' });
    }

    const deleteTx = db.transaction((resumeIds: string[]) => {
      const stmt = db.prepare('DELETE FROM resumes WHERE id = ?');
      let deletedCount = 0;
      for (const id of resumeIds) {
        // 先查询以便记录日志 (可选，为了性能可以简化日志)
        const resume = db.prepare('SELECT candidate_name FROM resumes WHERE id = ?').get(id) as any;
        const result = stmt.run(id);
        if (result.changes > 0) {
          deletedCount++;
          logActivity({ 
            action: 'delete', 
            entity_type: 'resume', 
            entity_id: id, 
            entity_name: resume?.candidate_name, 
            details: '批量删除简历' 
          });
        }
      }
      return deletedCount;
    });

    const count = deleteTx(ids);
    clearAggregateCache();
    res.json({ success: true, message: `成功删除 ${count} 份简历` });
  } catch (error: any) {
    logger.error('批量删除简历失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 删除简历
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const toDelete = db.prepare('SELECT candidate_name FROM resumes WHERE id = ?').get(req.params.id) as any;
    const stmt = db.prepare('DELETE FROM resumes WHERE id = ?');
    const result = stmt.run(req.params.id);
    
    if (result.changes === 0) {
      return res.status(404).json({ success: false, message: '简历不存在' });
    }

    logActivity({ action: 'delete', entity_type: 'resume', entity_id: req.params.id, entity_name: toDelete?.candidate_name, details: '删除简历' });
    clearAggregateCache(); // 清除聚合缓存
    res.json({ success: true, message: '简历已删除' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 导出简历 Excel
router.get('/export/excel', (req: Request, res: Response) => {
  try {
    const { status, minExp, maxExp, minSalary, maxSalary, search, ids } = req.query;
    let whereConditions: string[] = [];
    let params: any[] = [];

    if (ids) {
      const idList = (ids as string).split(',');
      whereConditions.push(`id IN (${idList.map(() => '?').join(',')})`);
      params.push(...idList);
    }
    if (status) { whereConditions.push('status = ?'); params.push(status); }
    if (minExp) { whereConditions.push('experience_years >= ?'); params.push(parseFloat(minExp as string)); }
    if (maxExp) { whereConditions.push('experience_years <= ?'); params.push(parseFloat(maxExp as string)); }
    if (minSalary) { whereConditions.push('salary_max >= ?'); params.push(parseInt(minSalary as string)); }
    if (maxSalary) { whereConditions.push('salary_min <= ?'); params.push(parseInt(maxSalary as string)); }
    if (search) {
      whereConditions.push('(candidate_name LIKE ? OR position LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const where = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
    const resumes = db.prepare(`
      SELECT candidate_name, email, phone, position, salary_min, salary_max,
             experience_years, skills, education, ai_score, status, created_at
      FROM resumes ${where} ORDER BY created_at DESC
    `).all(...params) as any[];

    const statusLabels: Record<string, string> = {
      new: '新简历', reviewed: '已查看', shortlisted: '入选', rejected: '已拒绝', interview: '面试中'
    };

    const data = resumes.map(r => ({
      '姓名': r.candidate_name,
      '邮箱': r.email,
      '电话': r.phone,
      '应聘职位': r.position,
      '最低薪资': r.salary_min,
      '最高薪资': r.salary_max,
      '工作年限': r.experience_years,
      '技能': JSON.parse(r.skills || '[]').join(', '),
      '学历': r.education,
      'AI评分': r.ai_score || '-',
      '状态': statusLabels[r.status] || r.status,
      '收到时间': r.created_at,
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    
    // 设置列宽
    ws['!cols'] = [
      { wch: 12 }, { wch: 25 }, { wch: 15 }, { wch: 20 },
      { wch: 10 }, { wch: 10 }, { wch: 8 }, { wch: 35 },
      { wch: 25 }, { wch: 8 }, { wch: 8 }, { wch: 20 }
    ];
    
    XLSX.utils.book_append_sheet(wb, ws, '候选人简历');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    logActivity({ action: 'export', entity_type: 'resume', details: `导出 ${resumes.length} 份简历为 Excel` });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=HIRY_Resumes_${new Date().toISOString().slice(0, 10)}.xlsx`);
    res.send(buf);
  } catch (error: any) {
    logger.error('导出Excel失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 候选人对比
router.post('/compare', (req: Request, res: Response) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length < 2 || ids.length > 5) {
      return res.status(400).json({ success: false, message: '请选择 2-5 位候选人进行对比' });
    }

    const placeholders = ids.map(() => '?').join(',');
    const stmt = db.prepare(`
      SELECT id, candidate_name, email, phone, position, salary_min, salary_max,
             experience_years, skills, education, ai_summary, ai_score, status, created_at
      FROM resumes WHERE id IN (${placeholders})
    `);
    const resumes = stmt.all(...ids) as any[];

    const parsed = resumes.map(r => ({
      ...r,
      skills: JSON.parse(r.skills || '[]'),
      ai_summary: r.ai_summary ? (() => { try { return JSON.parse(r.ai_summary); } catch { return r.ai_summary; } })() : null,
    }));

    // 计算共同技能和差异技能
    const allSkills = new Set<string>();
    parsed.forEach(r => r.skills.forEach((s: string) => allSkills.add(s)));
    
    const skillMatrix: Record<string, boolean[]> = {};
    allSkills.forEach(skill => {
      skillMatrix[skill] = parsed.map(r => r.skills.includes(skill));
    });

    res.json({
      success: true,
      data: {
        candidates: parsed,
        skillMatrix,
        dimensions: {
          avgScore: parsed.reduce((s, r) => s + (r.ai_score || 0), 0) / parsed.length,
          avgExperience: parsed.reduce((s, r) => s + (r.experience_years || 0), 0) / parsed.length,
          avgSalary: parsed.reduce((s, r) => s + ((r.salary_min + r.salary_max) / 2 || 0), 0) / parsed.length,
        },
      },
    });
  } catch (error: any) {
    logger.error('候选人对比失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 数据导入（CSV/Excel/JSON）
router.post('/import', upload.single('file'), (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: '请上传文件' });
    }

    const ext = req.file.originalname.split('.').pop()?.toLowerCase();
    let records: any[] = [];

    if (ext === 'json') {
      const jsonData = JSON.parse(req.file.buffer.toString('utf-8'));
      records = Array.isArray(jsonData) ? jsonData : (jsonData.candidates || jsonData.data || [jsonData]);
    } else if (ext === 'csv' || ext === 'xlsx' || ext === 'xls') {
      const wb = XLSX.read(req.file.buffer, { type: 'buffer', codepage: 65001 });
      const ws = wb.Sheets[wb.SheetNames[0]];
      records = XLSX.utils.sheet_to_json(ws);
    } else {
      return res.status(400).json({ success: false, message: '不支持的文件格式，请使用 CSV、Excel 或 JSON' });
    }

    if (records.length === 0) {
      return res.status(400).json({ success: false, message: '文件中没有数据' });
    }

    // 字段映射: 支持中英文
    const fieldMap: Record<string, string> = {
      '姓名': 'candidate_name', 'candidate_name': 'candidate_name', 'name': 'candidate_name',
      '邮箱': 'email', 'email': 'email',
      '电话': 'phone', 'phone': 'phone',
      '职位': 'position', 'position': 'position', '应聘职位': 'position',
      '最低薪资': 'salary_min', 'salary_min': 'salary_min',
      '最高薪资': 'salary_max', 'salary_max': 'salary_max',
      '工作年限': 'experience_years', 'experience_years': 'experience_years',
      '技能': 'skills', 'skills': 'skills',
      '学历': 'education', 'education': 'education',
    };

    const stmt = db.prepare(`
      INSERT INTO resumes (id, candidate_name, email, phone, position, salary_min, salary_max,
        experience_years, skills, education, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', datetime('now'))
    `);

    const { v4: uuidv4 } = require('uuid');
    let imported = 0, skipped = 0;
    const errors: string[] = [];

    const insertMany = db.transaction(() => {
      for (const raw of records) {
        try {
          const row: any = {};
          Object.entries(raw).forEach(([key, value]) => {
            const mapped = fieldMap[key.trim()];
            if (mapped) row[mapped] = value;
          });

          if (!row.candidate_name) {
            skipped++;
            errors.push(`跳过: 缺少姓名字段`);
            return;
          }

          let skills = '[]';
          if (row.skills) {
            if (Array.isArray(row.skills)) skills = JSON.stringify(row.skills);
            else if (typeof row.skills === 'string') skills = JSON.stringify(row.skills.split(/[,，、;；|\s]+/).filter(Boolean));
          }

          stmt.run(
            uuidv4(),
            row.candidate_name || '',
            row.email || '',
            row.phone || '',
            row.position || '',
            parseInt(row.salary_min) || 0,
            parseInt(row.salary_max) || 0,
            parseFloat(row.experience_years) || 0,
            skills,
            row.education || '',
          );
          imported++;
        } catch (e: any) {
          skipped++;
          errors.push(e.message);
        }
      }
    });

    insertMany();

    logger.info('数据导入完成', { imported, skipped });
    logActivity({ action: 'import', entity_type: 'resume', details: `导入 ${imported} 份简历 (${skipped} 跳过)` });
    res.json({
      success: true,
      message: `导入完成: ${imported} 成功, ${skipped} 跳过`,
      data: { imported, skipped, errors: errors.slice(0, 10) },
    });
  } catch (error: any) {
    logger.error('数据导入失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
