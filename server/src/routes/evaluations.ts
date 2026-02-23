/**
 * 候选人评价路由 (F7)
 */
import { Request, Response, Router } from 'express';
import db from '../database';
import logger from '../logger';
import { logActivity } from '../services/activityLog';

const router = Router();

// 获取某候选人的所有评价
router.get('/:resumeId', (req: Request, res: Response) => {
  try {
    const { resumeId } = req.params;

    const evaluations = db.prepare(
      'SELECT * FROM evaluations WHERE resume_id = ? ORDER BY created_at DESC'
    ).all(resumeId);

    // 计算各维度平均分
    const dimensions: Record<string, { total: number; count: number }> = {};
    for (const ev of evaluations as any[]) {
      if (!dimensions[ev.dimension]) {
        dimensions[ev.dimension] = { total: 0, count: 0 };
      }
      dimensions[ev.dimension].total += ev.score;
      dimensions[ev.dimension].count += 1;
    }

    const dimensionAvg = Object.entries(dimensions).map(([dim, data]) => ({
      dimension: dim,
      average: +(data.total / data.count).toFixed(1),
      count: data.count,
    }));

    const overallAvg = evaluations.length > 0
      ? +((evaluations as any[]).reduce((s, e) => s + e.score, 0) / evaluations.length).toFixed(1)
      : 0;

    res.json({
      success: true,
      data: {
        evaluations,
        dimensionAvg,
        overallAvg,
        totalCount: evaluations.length,
      },
    });
  } catch (error: any) {
    logger.error('获取评价失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 添加评价
router.post('/:resumeId', (req: Request, res: Response) => {
  try {
    const { resumeId } = req.params;
    const { evaluatorName, score, comment, dimension } = req.body;

    if (!score || score < 1 || score > 5) {
      return res.status(400).json({ success: false, message: '评分必须在 1-5 之间' });
    }

    // 检查候选人是否存在
    const resume = db.prepare('SELECT candidate_name FROM resumes WHERE id = ?').get(resumeId) as any;
    if (!resume) {
      return res.status(404).json({ success: false, message: '候选人不存在' });
    }

    const result = db.prepare(
      'INSERT INTO evaluations (resume_id, evaluator_name, score, comment, dimension) VALUES (?, ?, ?, ?, ?)'
    ).run(
      resumeId,
      evaluatorName || 'HR',
      score,
      comment || '',
      dimension || '综合'
    );

    logActivity({
      action: 'create',
      entity_type: 'resume',
      entity_id: resumeId,
      entity_name: resume.candidate_name,
      details: `添加评价: ${dimension || '综合'} ${score}分 - ${evaluatorName || 'HR'}`,
    });

    res.json({ success: true, message: '评价添加成功', data: { id: result.lastInsertRowid } });
  } catch (error: any) {
    logger.error('添加评价失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 删除评价
router.delete('/item/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const ev = db.prepare('SELECT * FROM evaluations WHERE id = ?').get(id) as any;
    if (!ev) {
      return res.status(404).json({ success: false, message: '评价不存在' });
    }

    db.prepare('DELETE FROM evaluations WHERE id = ?').run(id);
    res.json({ success: true, message: '评价已删除' });
  } catch (error: any) {
    logger.error('删除评价失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取所有候选人的评价统计
router.get('/', (req: Request, res: Response) => {
  try {
    const stats = db.prepare(`
      SELECT 
        e.resume_id,
        r.candidate_name,
        r.position,
        r.status,
        COUNT(*) as eval_count,
        ROUND(AVG(e.score), 1) as avg_score,
        MIN(e.score) as min_score,
        MAX(e.score) as max_score
      FROM evaluations e
      JOIN resumes r ON r.id = e.resume_id
      GROUP BY e.resume_id
      ORDER BY avg_score DESC
    `).all();

    res.json({ success: true, data: stats });
  } catch (error: any) {
    logger.error('获取评价统计失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
