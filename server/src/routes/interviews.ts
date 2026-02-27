/**
 * 面试路由
 */

import { Request, Response, Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import logger from '../logger';
import { sendInterviewInvite } from '../services/email';
import { createZoomMeeting } from '../services/zoom';

const router = Router();

// 批量标记进入二轮（2.1）
router.patch('/batch-enter-second-round', (req: Request, res: Response) => {
  try {
    const { interview_ids } = req.body;
    if (!interview_ids || !Array.isArray(interview_ids) || interview_ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: '请提供一个非空的interview_ids数组'
      });
    }
    const updateTx = db.transaction(() => {
      const stmt = db.prepare('UPDATE interviews SET entered_second_round = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
      let updated_count = 0;
      for (const id of interview_ids) {
        const result = stmt.run(id);
        if (result.changes > 0) {
          updated_count++;
        }
      }
      return updated_count;
    });
    const updated_count = updateTx();
    res.json({
      success: true,
      message: `${updated_count}个面试已标记进入二轮`,
      updated_count
    });
  } catch (error: any) {
    logger.error('批量标记进入二轮失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 删除已完成但未进入二轮的面试（2.2）
router.post('/batch-delete-non-second-round', (req: Request, res: Response) => {
  try {
    const deleteTx = db.transaction(() => {
      const toDelete = db.prepare(
        "SELECT id, resume_id FROM interviews WHERE status = 'completed' AND entered_second_round = 0"
      ).all() as any[];
      if (toDelete.length === 0) {
        return { deleted_count: 0, affected_resumes: 0, deleted_ids: [], resume_ids: [] };
      }
      const deleted_ids = toDelete.map(r => r.id);
      const resume_ids = toDelete.map(r => r.resume_id);
      const deletion_log = {
        timestamp: new Date().toISOString(),
        deleted_count: deleted_ids.length,
        deleted_ids,
        resume_ids
      };
      const deleteResumeStmt = db.prepare("UPDATE resumes SET status = 'rejected', updated_at = CURRENT_TIMESTAMP WHERE id = ?");
      for (const resume_id of new Set(resume_ids)) {
        deleteResumeStmt.run(resume_id);
      }
      
      const deleteTransStmt = db.prepare('DELETE FROM transcriptions WHERE interview_id = ?');
      const deleteEvalStmt = db.prepare('DELETE FROM interview_evaluations WHERE interview_id = ?');
      const deleteOneInterviewStmt = db.prepare('DELETE FROM interviews WHERE id = ?');
      
      for (const id of deleted_ids) {
        deleteTransStmt.run(id);
        deleteEvalStmt.run(id);
        deleteOneInterviewStmt.run(id);
      }
      
      return {
        deleted_count: deleted_ids.length,
        affected_resumes: new Set(resume_ids).size,
        deleted_ids,
        deletion_log
      };
    });
    const result = deleteTx();
    res.json({
      success: true,
      message: `已删除${result.deleted_count}个面试，${result.affected_resumes}份简历标记为拒绝`,
      deleted_count: result.deleted_count,
      affected_resumes: result.affected_resumes,
      deletion_log: result.deletion_log
    });
  } catch (error: any) {
    logger.error('批量删除未进入二轮的面试失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 创建或更新评价（2.3）
router.post('/:id/evaluation', (req: Request, res: Response) => {
  try {
    const { evaluator_name, evaluation_comment, rating = 0 } = req.body;
    const interview_id = req.params.id;
    const interview = db.prepare('SELECT id FROM interviews WHERE id = ?').get(interview_id) as any;
    if (!interview) {
      return res.status(404).json({ success: false, message: '面试不存在' });
    }
    if (!evaluation_comment || evaluation_comment.trim() === '') {
      return res.status(400).json({ success: false, message: '评价意见不能为空' });
    }
    const saveTx = db.transaction(() => {
      const existing = db.prepare('SELECT id FROM interview_evaluations WHERE interview_id = ?').get(interview_id) as any;
      if (existing) {
        db.prepare(
          'UPDATE interview_evaluations SET evaluator_name = ?, evaluation_comment = ?, rating = ?, updated_at = CURRENT_TIMESTAMP WHERE interview_id = ?'
        ).run(evaluator_name || '', evaluation_comment, rating, interview_id);
        return existing.id;
      } else {
        const id = uuidv4();
        db.prepare(
          'INSERT INTO interview_evaluations (id, interview_id, evaluator_name, evaluation_comment, rating, created_at, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)'
        ).run(id, interview_id, evaluator_name || '', evaluation_comment, rating);
        return id;
      }
    });
    const evaluation_id = saveTx();
    const evaluation = db.prepare('SELECT * FROM interview_evaluations WHERE id = ?').get(evaluation_id) as any;
    res.json({
      success: true,
      message: '评价已保存',
      evaluation
    });
  } catch (error: any) {
    logger.error('保存评价失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取评价（2.4）
router.get('/:id/evaluation', (req: Request, res: Response) => {
  try {
    const evaluation = db.prepare('SELECT * FROM interview_evaluations WHERE interview_id = ?').get(req.params.id) as any;
    res.json({
      success: true,
      evaluation: evaluation || null
    });
  } catch (error: any) {
    logger.error('获取评价失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 批量获取CC邮件所需的结构化信息（2.5）
router.get('/batch-info-for-cc', (req: Request, res: Response) => {
  try {
    const { interview_ids } = req.query;
    if (!interview_ids || typeof interview_ids !== 'string' || interview_ids.trim() === '') {
      return res.status(400).json({
        success: false,
        message: '请提供interview_ids查询参数（逗号分隔）'
      });
    }
    const ids = interview_ids.split(',').filter(id => id.trim() !== '');
    if (ids.length === 0) {
      return res.json({ success: true, data: [] });
    }
    const placeholders = ids.map(() => '?').join(',');
    const sql = `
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
    `;
    const data = db.prepare(sql).all(...ids) as any[];
    res.json({
      success: true,
      data
    });
  } catch (error: any) {
    logger.error('获取CC邮件信息失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取面试列表
router.get('/', (req: Request, res: Response) => {
  try {
    const { status, page = '1', pageSize = '20' } = req.query;
    const pageNum = Math.max(1, parseInt(page as string));
    const size = Math.min(100, Math.max(1, parseInt(pageSize as string)));
    const offset = (pageNum - 1) * size;

    let whereClause = '';
    const params: any[] = [];
    if (status) {
      whereClause = 'WHERE i.status = ?';
      params.push(status);
    }

    const countStmt = db.prepare(`SELECT COUNT(*) as total FROM interviews i ${whereClause}`);
    const { total } = countStmt.get(...params) as { total: number };

    const stmt = db.prepare(`
      SELECT i.*, r.position, r.ai_score
      FROM interviews i
      LEFT JOIN resumes r ON i.resume_id = r.id
      ${whereClause}
      ORDER BY i.scheduled_at ASC
      LIMIT ? OFFSET ?
    `);

    const interviews = stmt.all(...params, size, offset);

    res.json({
      success: true,
      data: interviews,
      pagination: {
        page: pageNum,
        pageSize: size,
        total,
        totalPages: Math.ceil(total / size),
      },
    });
  } catch (error: any) {
    logger.error('获取面试列表失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 创建面试（自动创建 Zoom 会议）
router.post('/', async (req: Request, res: Response) => {
  try {
    const { resumeId, scheduledAt, durationMinutes = 60, notes } = req.body;

    if (!resumeId || !scheduledAt) {
      return res.status(400).json({ success: false, message: '缺少必填字段' });
    }

    // 获取简历信息
    const resume = db.prepare('SELECT * FROM resumes WHERE id = ?').get(resumeId) as any;
    if (!resume) {
      return res.status(404).json({ success: false, message: '简历不存在' });
    }

    const id = uuidv4();
    const topic = `面试 - ${resume.candidate_name} - ${resume.position || ''}`;

    // 尝试创建 Zoom 会议
    let zoomData = { meetingId: '', joinUrl: '', startUrl: '', passcode: '' };
    let zoomError = '';
    try {
      zoomData = await createZoomMeeting(topic, scheduledAt, durationMinutes);
    } catch (error: any) {
      zoomError = error.message || 'Zoom 会议创建失败';
      logger.warn('创建 Zoom 会议失败，面试将不包含 Zoom 链接', { error: zoomError });
    }

    const stmt = db.prepare(`
      INSERT INTO interviews (id, resume_id, candidate_name, candidate_email, scheduled_at,
                              duration_minutes, zoom_meeting_id, zoom_join_url, zoom_start_url,
                              zoom_passcode, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled')
    `);

    stmt.run(
      id, resumeId, resume.candidate_name, resume.email, scheduledAt,
      durationMinutes, zoomData.meetingId, zoomData.joinUrl,
      zoomData.startUrl, zoomData.passcode, notes || ''
    );

    // 更新简历状态，同时写入 meeting_link（会议链接与简历一一对应）
    db.prepare('UPDATE resumes SET status = ?, meeting_link = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run('interview', zoomData.joinUrl || '', resumeId);

    res.json({
      success: true,
      data: { id, ...zoomData, zoomError },
      message: zoomData.meetingId ? '面试已创建（含Zoom会议）' : '面试已创建（未创建Zoom会议）'
    });
  } catch (error: any) {
    logger.error('创建面试失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 发送面试邀请
router.post('/:id/send-invite', async (req: Request, res: Response) => {
  try {
    const interview = db.prepare('SELECT * FROM interviews WHERE id = ?').get(req.params.id) as any;
    if (!interview) {
      return res.status(404).json({ success: false, message: '面试不存在' });
    }

    const resume = db.prepare('SELECT position FROM resumes WHERE id = ?').get(interview.resume_id) as any;

    await sendInterviewInvite(
      interview.candidate_email,
      interview.candidate_name,
      new Date(interview.scheduled_at).toLocaleString('zh-CN'),
      interview.zoom_join_url,
      interview.zoom_passcode,
      resume?.position || ''
    );

    db.prepare('UPDATE interviews SET status = ?, email_sent = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run('invite_sent', req.params.id);

    res.json({ success: true, message: '邀请邮件已发送' });
  } catch (error: any) {
    logger.error('发送邀请失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 更新面试信息
router.put('/:id', (req: Request, res: Response) => {
  try {
    const { scheduledAt, durationMinutes, notes, status } = req.body;
    const updates: string[] = [];
    const params: any[] = [];

    if (scheduledAt) { updates.push('scheduled_at = ?'); params.push(scheduledAt); }
    if (durationMinutes) { updates.push('duration_minutes = ?'); params.push(durationMinutes); }
    if (notes !== undefined) { updates.push('notes = ?'); params.push(notes); }
    if (status) { updates.push('status = ?'); params.push(status); }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: '没有要更新的字段' });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(req.params.id);

    const stmt = db.prepare(`UPDATE interviews SET ${updates.join(', ')} WHERE id = ?`);
    const result = stmt.run(...params);

    if (result.changes === 0) {
      return res.status(404).json({ success: false, message: '面试不存在' });
    }

    res.json({ success: true, message: '面试已更新' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 删除面试
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const interview = db.prepare('SELECT resume_id FROM interviews WHERE id = ?').get(req.params.id) as any;
    if (!interview) {
      return res.status(404).json({ success: false, message: '面试不存在' });
    }

    const deleteTx = db.transaction(() => {
      // 删除面试记录
      db.prepare('DELETE FROM interviews WHERE id = ?').run(req.params.id);

      // 检查该候选人是否还有其他面试
      const otherInterviews = db.prepare('SELECT COUNT(*) as count FROM interviews WHERE resume_id = ?').get(interview.resume_id) as any;
      
      if (otherInterviews.count === 0) {
        // 如果没有其他面试，将简历状态回滚到 'shortlisted'
        db.prepare("UPDATE resumes SET status = 'shortlisted', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'interview'")
          .run(interview.resume_id);
      }
    });

    deleteTx();

    res.json({ success: true, message: '面试已取消' });
  } catch (error: any) {
    logger.error('取消面试失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
