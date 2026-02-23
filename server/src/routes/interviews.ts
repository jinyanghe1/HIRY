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
    try {
      zoomData = await createZoomMeeting(topic, scheduledAt, durationMinutes);
    } catch (error: any) {
      logger.warn('创建 Zoom 会议失败，面试将不包含 Zoom 链接', { error: error.message });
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

    // 更新简历状态
    db.prepare('UPDATE resumes SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run('interview', resumeId);

    res.json({ 
      success: true, 
      data: { id, ...zoomData },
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

    db.prepare('UPDATE interviews SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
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
