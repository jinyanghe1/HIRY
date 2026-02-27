"use strict";
/**
 * 面试路由
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const uuid_1 = require("uuid");
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const email_1 = require("../services/email");
const zoom_1 = require("../services/zoom");
const router = (0, express_1.Router)();
// 批量标记进入二轮（2.1）
router.patch('/batch-enter-second-round', (req, res) => {
    try {
        const { interview_ids } = req.body;
        if (!interview_ids || !Array.isArray(interview_ids) || interview_ids.length === 0) {
            return res.status(400).json({
                success: false,
                message: '请提供一个非空的interview_ids数组'
            });
        }
        const updateTx = database_1.default.transaction(() => {
            const stmt = database_1.default.prepare('UPDATE interviews SET entered_second_round = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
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
    }
    catch (error) {
        logger_1.default.error('批量标记进入二轮失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 删除已完成但未进入二轮的面试（2.2）
router.post('/batch-delete-non-second-round', (req, res) => {
    try {
        const deleteTx = database_1.default.transaction(() => {
            const toDelete = database_1.default.prepare("SELECT id, resume_id FROM interviews WHERE status = 'completed' AND entered_second_round = 0").all();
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
            const deleteResumeStmt = database_1.default.prepare("UPDATE resumes SET status = 'rejected', updated_at = CURRENT_TIMESTAMP WHERE id = ?");
            for (const resume_id of new Set(resume_ids)) {
                deleteResumeStmt.run(resume_id);
            }
            const deleteTransStmt = database_1.default.prepare('DELETE FROM transcriptions WHERE interview_id = ?');
            const deleteEvalStmt = database_1.default.prepare('DELETE FROM interview_evaluations WHERE interview_id = ?');
            const deleteOneInterviewStmt = database_1.default.prepare('DELETE FROM interviews WHERE id = ?');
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
    }
    catch (error) {
        logger_1.default.error('批量删除未进入二轮的面试失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 创建或更新评价（2.3）
router.post('/:id/evaluation', (req, res) => {
    try {
        const { evaluator_name, evaluation_comment, rating = 0 } = req.body;
        const interview_id = req.params.id;
        const interview = database_1.default.prepare('SELECT id FROM interviews WHERE id = ?').get(interview_id);
        if (!interview) {
            return res.status(404).json({ success: false, message: '面试不存在' });
        }
        if (!evaluation_comment || evaluation_comment.trim() === '') {
            return res.status(400).json({ success: false, message: '评价意见不能为空' });
        }
        const saveTx = database_1.default.transaction(() => {
            const existing = database_1.default.prepare('SELECT id FROM interview_evaluations WHERE interview_id = ?').get(interview_id);
            if (existing) {
                database_1.default.prepare('UPDATE interview_evaluations SET evaluator_name = ?, evaluation_comment = ?, rating = ?, updated_at = CURRENT_TIMESTAMP WHERE interview_id = ?').run(evaluator_name || '', evaluation_comment, rating, interview_id);
                return existing.id;
            }
            else {
                const id = (0, uuid_1.v4)();
                database_1.default.prepare('INSERT INTO interview_evaluations (id, interview_id, evaluator_name, evaluation_comment, rating, created_at, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)').run(id, interview_id, evaluator_name || '', evaluation_comment, rating);
                return id;
            }
        });
        const evaluation_id = saveTx();
        const evaluation = database_1.default.prepare('SELECT * FROM interview_evaluations WHERE id = ?').get(evaluation_id);
        res.json({
            success: true,
            message: '评价已保存',
            evaluation
        });
    }
    catch (error) {
        logger_1.default.error('保存评价失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 获取评价（2.4）
router.get('/:id/evaluation', (req, res) => {
    try {
        const evaluation = database_1.default.prepare('SELECT * FROM interview_evaluations WHERE interview_id = ?').get(req.params.id);
        res.json({
            success: true,
            evaluation: evaluation || null
        });
    }
    catch (error) {
        logger_1.default.error('获取评价失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 批量获取CC邮件所需的结构化信息（2.5）
router.get('/batch-info-for-cc', (req, res) => {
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
        const data = database_1.default.prepare(sql).all(...ids);
        res.json({
            success: true,
            data
        });
    }
    catch (error) {
        logger_1.default.error('获取CC邮件信息失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 获取面试列表
router.get('/', (req, res) => {
    try {
        const { status, page = '1', pageSize = '20' } = req.query;
        const pageNum = Math.max(1, parseInt(page));
        const size = Math.min(100, Math.max(1, parseInt(pageSize)));
        const offset = (pageNum - 1) * size;
        let whereClause = '';
        const params = [];
        if (status) {
            whereClause = 'WHERE i.status = ?';
            params.push(status);
        }
        const countStmt = database_1.default.prepare(`SELECT COUNT(*) as total FROM interviews i ${whereClause}`);
        const { total } = countStmt.get(...params);
        const stmt = database_1.default.prepare(`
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
    }
    catch (error) {
        logger_1.default.error('获取面试列表失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 创建面试（自动创建 Zoom 会议）
router.post('/', async (req, res) => {
    try {
        const { resumeId, scheduledAt, durationMinutes = 60, notes } = req.body;
        if (!resumeId || !scheduledAt) {
            return res.status(400).json({ success: false, message: '缺少必填字段' });
        }
        // 获取简历信息
        const resume = database_1.default.prepare('SELECT * FROM resumes WHERE id = ?').get(resumeId);
        if (!resume) {
            return res.status(404).json({ success: false, message: '简历不存在' });
        }
        const id = (0, uuid_1.v4)();
        const topic = `面试 - ${resume.candidate_name} - ${resume.position || ''}`;
        // 尝试创建 Zoom 会议
        let zoomData = { meetingId: '', joinUrl: '', startUrl: '', passcode: '' };
        let zoomError = '';
        try {
            zoomData = await (0, zoom_1.createZoomMeeting)(topic, scheduledAt, durationMinutes);
        }
        catch (error) {
            zoomError = error.message || 'Zoom 会议创建失败';
            logger_1.default.warn('创建 Zoom 会议失败，面试将不包含 Zoom 链接', { error: zoomError });
        }
        const stmt = database_1.default.prepare(`
      INSERT INTO interviews (id, resume_id, candidate_name, candidate_email, scheduled_at,
                              duration_minutes, zoom_meeting_id, zoom_join_url, zoom_start_url,
                              zoom_passcode, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled')
    `);
        stmt.run(id, resumeId, resume.candidate_name, resume.email, scheduledAt, durationMinutes, zoomData.meetingId, zoomData.joinUrl, zoomData.startUrl, zoomData.passcode, notes || '');
        // 更新简历状态，同时写入 meeting_link（会议链接与简历一一对应）
        database_1.default.prepare('UPDATE resumes SET status = ?, meeting_link = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run('interview', zoomData.joinUrl || '', resumeId);
        res.json({
            success: true,
            data: { id, ...zoomData, zoomError },
            message: zoomData.meetingId ? '面试已创建（含Zoom会议）' : '面试已创建（未创建Zoom会议）'
        });
    }
    catch (error) {
        logger_1.default.error('创建面试失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 发送面试邀请
router.post('/:id/send-invite', async (req, res) => {
    try {
        const interview = database_1.default.prepare('SELECT * FROM interviews WHERE id = ?').get(req.params.id);
        if (!interview) {
            return res.status(404).json({ success: false, message: '面试不存在' });
        }
        const resume = database_1.default.prepare('SELECT position FROM resumes WHERE id = ?').get(interview.resume_id);
        await (0, email_1.sendInterviewInvite)(interview.candidate_email, interview.candidate_name, new Date(interview.scheduled_at).toLocaleString('zh-CN'), interview.zoom_join_url, interview.zoom_passcode, resume?.position || '');
        database_1.default.prepare('UPDATE interviews SET status = ?, email_sent = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run('invite_sent', req.params.id);
        res.json({ success: true, message: '邀请邮件已发送' });
    }
    catch (error) {
        logger_1.default.error('发送邀请失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 更新面试信息
router.put('/:id', (req, res) => {
    try {
        const { scheduledAt, durationMinutes, notes, status } = req.body;
        const updates = [];
        const params = [];
        if (scheduledAt) {
            updates.push('scheduled_at = ?');
            params.push(scheduledAt);
        }
        if (durationMinutes) {
            updates.push('duration_minutes = ?');
            params.push(durationMinutes);
        }
        if (notes !== undefined) {
            updates.push('notes = ?');
            params.push(notes);
        }
        if (status) {
            updates.push('status = ?');
            params.push(status);
        }
        if (updates.length === 0) {
            return res.status(400).json({ success: false, message: '没有要更新的字段' });
        }
        updates.push('updated_at = CURRENT_TIMESTAMP');
        params.push(req.params.id);
        const stmt = database_1.default.prepare(`UPDATE interviews SET ${updates.join(', ')} WHERE id = ?`);
        const result = stmt.run(...params);
        if (result.changes === 0) {
            return res.status(404).json({ success: false, message: '面试不存在' });
        }
        res.json({ success: true, message: '面试已更新' });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
// 删除面试
router.delete('/:id', (req, res) => {
    try {
        const interview = database_1.default.prepare('SELECT resume_id FROM interviews WHERE id = ?').get(req.params.id);
        if (!interview) {
            return res.status(404).json({ success: false, message: '面试不存在' });
        }
        const deleteTx = database_1.default.transaction(() => {
            // 删除面试记录
            database_1.default.prepare('DELETE FROM interviews WHERE id = ?').run(req.params.id);
            // 检查该候选人是否还有其他面试
            const otherInterviews = database_1.default.prepare('SELECT COUNT(*) as count FROM interviews WHERE resume_id = ?').get(interview.resume_id);
            if (otherInterviews.count === 0) {
                // 如果没有其他面试，将简历状态回滚到 'shortlisted'
                database_1.default.prepare("UPDATE resumes SET status = 'shortlisted', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'interview'")
                    .run(interview.resume_id);
            }
        });
        deleteTx();
        res.json({ success: true, message: '面试已取消' });
    }
    catch (error) {
        logger_1.default.error('取消面试失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=interviews.js.map