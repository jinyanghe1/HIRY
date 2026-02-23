"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * 候选人评价路由 (F7)
 */
const express_1 = require("express");
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const activityLog_1 = require("../services/activityLog");
const router = (0, express_1.Router)();
// 获取某候选人的所有评价
router.get('/:resumeId', (req, res) => {
    try {
        const { resumeId } = req.params;
        const evaluations = database_1.default.prepare('SELECT * FROM evaluations WHERE resume_id = ? ORDER BY created_at DESC').all(resumeId);
        // 计算各维度平均分
        const dimensions = {};
        for (const ev of evaluations) {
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
            ? +(evaluations.reduce((s, e) => s + e.score, 0) / evaluations.length).toFixed(1)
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
    }
    catch (error) {
        logger_1.default.error('获取评价失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 添加评价
router.post('/:resumeId', (req, res) => {
    try {
        const { resumeId } = req.params;
        const { evaluatorName, score, comment, dimension } = req.body;
        if (!score || score < 1 || score > 5) {
            return res.status(400).json({ success: false, message: '评分必须在 1-5 之间' });
        }
        // 检查候选人是否存在
        const resume = database_1.default.prepare('SELECT candidate_name FROM resumes WHERE id = ?').get(resumeId);
        if (!resume) {
            return res.status(404).json({ success: false, message: '候选人不存在' });
        }
        const result = database_1.default.prepare('INSERT INTO evaluations (resume_id, evaluator_name, score, comment, dimension) VALUES (?, ?, ?, ?, ?)').run(resumeId, evaluatorName || 'HR', score, comment || '', dimension || '综合');
        (0, activityLog_1.logActivity)({
            action: 'create',
            entity_type: 'resume',
            entity_id: resumeId,
            entity_name: resume.candidate_name,
            details: `添加评价: ${dimension || '综合'} ${score}分 - ${evaluatorName || 'HR'}`,
        });
        res.json({ success: true, message: '评价添加成功', data: { id: result.lastInsertRowid } });
    }
    catch (error) {
        logger_1.default.error('添加评价失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 删除评价
router.delete('/item/:id', (req, res) => {
    try {
        const { id } = req.params;
        const ev = database_1.default.prepare('SELECT * FROM evaluations WHERE id = ?').get(id);
        if (!ev) {
            return res.status(404).json({ success: false, message: '评价不存在' });
        }
        database_1.default.prepare('DELETE FROM evaluations WHERE id = ?').run(id);
        res.json({ success: true, message: '评价已删除' });
    }
    catch (error) {
        logger_1.default.error('删除评价失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 获取所有候选人的评价统计
router.get('/', (req, res) => {
    try {
        const stats = database_1.default.prepare(`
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
    }
    catch (error) {
        logger_1.default.error('获取评价统计失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=evaluations.js.map