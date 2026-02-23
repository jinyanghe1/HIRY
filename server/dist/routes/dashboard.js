"use strict";
/**
 * 仪表盘路由
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = __importDefault(require("../database"));
const router = (0, express_1.Router)();
router.get('/stats', (req, res) => {
    try {
        const totalResumes = database_1.default.prepare('SELECT COUNT(*) as count FROM resumes').get().count;
        const newResumes = database_1.default.prepare("SELECT COUNT(*) as count FROM resumes WHERE status = 'new'").get().count;
        const shortlisted = database_1.default.prepare("SELECT COUNT(*) as count FROM resumes WHERE status = 'shortlisted'").get().count;
        const interviewCount = database_1.default.prepare("SELECT COUNT(*) as count FROM resumes WHERE status = 'interview'").get().count;
        const rejected = database_1.default.prepare("SELECT COUNT(*) as count FROM resumes WHERE status = 'rejected'").get().count;
        const totalInterviews = database_1.default.prepare('SELECT COUNT(*) as count FROM interviews').get().count;
        const scheduledInterviews = database_1.default.prepare("SELECT COUNT(*) as count FROM interviews WHERE status = 'scheduled'").get().count;
        const completedInterviews = database_1.default.prepare("SELECT COUNT(*) as count FROM interviews WHERE status = 'completed'").get().count;
        // 最近7天新增简历趋势
        const trend = database_1.default.prepare(`
      SELECT DATE(created_at) as date, COUNT(*) as count
      FROM resumes
      WHERE created_at >= datetime('now', '-7 days')
      GROUP BY DATE(created_at)
      ORDER BY date
    `).all();
        // 技能分布 TOP 10
        const allSkills = database_1.default.prepare('SELECT skills FROM resumes WHERE skills != \'[]\'').all();
        const skillCount = {};
        for (const row of allSkills) {
            try {
                const skills = JSON.parse(row.skills);
                for (const skill of skills) {
                    skillCount[skill] = (skillCount[skill] || 0) + 1;
                }
            }
            catch { }
        }
        const topSkills = Object.entries(skillCount)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([skill, count]) => ({ skill, count }));
        res.json({
            success: true,
            data: {
                resumes: { total: totalResumes, new: newResumes, shortlisted, interview: interviewCount, rejected },
                interviews: { total: totalInterviews, scheduled: scheduledInterviews, completed: completedInterviews },
                trend,
                topSkills,
                // 招聘漏斗数据 (F9)
                funnel: [
                    { stage: '收到简历', count: totalResumes, color: '#3B82F6' },
                    { stage: '通过筛选', count: shortlisted + interviewCount, color: '#8B5CF6' },
                    { stage: '安排面试', count: totalInterviews, color: '#F59E0B' },
                    { stage: '完成面试', count: completedInterviews, color: '#10B981' },
                ],
                // 转化率
                conversionRates: {
                    screenToShortlist: totalResumes > 0 ? +((shortlisted + interviewCount) / totalResumes * 100).toFixed(1) : 0,
                    shortlistToInterview: (shortlisted + interviewCount) > 0 ? +(totalInterviews / (shortlisted + interviewCount) * 100).toFixed(1) : 0,
                    interviewToComplete: totalInterviews > 0 ? +(completedInterviews / totalInterviews * 100).toFixed(1) : 0,
                    overall: totalResumes > 0 ? +(completedInterviews / totalResumes * 100).toFixed(1) : 0,
                },
            },
        });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=dashboard.js.map