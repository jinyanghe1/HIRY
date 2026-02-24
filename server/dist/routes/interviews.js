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
        try {
            zoomData = await (0, zoom_1.createZoomMeeting)(topic, scheduledAt, durationMinutes);
        }
        catch (error) {
            logger_1.default.warn('创建 Zoom 会议失败，面试将不包含 Zoom 链接', { error: error.message });
        }
        const stmt = database_1.default.prepare(`
      INSERT INTO interviews (id, resume_id, candidate_name, candidate_email, scheduled_at,
                              duration_minutes, zoom_meeting_id, zoom_join_url, zoom_start_url,
                              zoom_passcode, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled')
    `);
        stmt.run(id, resumeId, resume.candidate_name, resume.email, scheduledAt, durationMinutes, zoomData.meetingId, zoomData.joinUrl, zoomData.startUrl, zoomData.passcode, notes || '');
        // 更新简历状态
        database_1.default.prepare('UPDATE resumes SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run('interview', resumeId);
        res.json({
            success: true,
            data: { id, ...zoomData },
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
        database_1.default.prepare('UPDATE interviews SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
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