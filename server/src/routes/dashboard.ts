/**
 * 仪表盘路由
 */

import { Request, Response, Router } from 'express';
import db from '../database';

const router = Router();

router.get('/stats', (req: Request, res: Response) => {
  try {
    const totalResumes = (db.prepare('SELECT COUNT(*) as count FROM resumes').get() as any).count;
    const newResumes = (db.prepare("SELECT COUNT(*) as count FROM resumes WHERE status = 'new'").get() as any).count;
    const shortlisted = (db.prepare("SELECT COUNT(*) as count FROM resumes WHERE status = 'shortlisted'").get() as any).count;
    const interviewCount = (db.prepare("SELECT COUNT(*) as count FROM resumes WHERE status = 'interview'").get() as any).count;
    const rejected = (db.prepare("SELECT COUNT(*) as count FROM resumes WHERE status = 'rejected'").get() as any).count;

    const totalInterviews = (db.prepare('SELECT COUNT(*) as count FROM interviews').get() as any).count;
    const scheduledInterviews = (db.prepare("SELECT COUNT(*) as count FROM interviews WHERE status = 'scheduled'").get() as any).count;
    const completedInterviews = (db.prepare("SELECT COUNT(*) as count FROM interviews WHERE status = 'completed'").get() as any).count;

    // 最近7天新增简历趋势
    const trend = db.prepare(`
      SELECT DATE(created_at) as date, COUNT(*) as count
      FROM resumes
      WHERE created_at >= datetime('now', '-7 days')
      GROUP BY DATE(created_at)
      ORDER BY date
    `).all();

    // 技能分布 TOP 10
    const allSkills = db.prepare('SELECT skills FROM resumes WHERE skills != \'[]\'').all() as any[];
    const skillCount: Record<string, number> = {};
    for (const row of allSkills) {
      try {
        const skills = JSON.parse(row.skills);
        for (const skill of skills) {
          skillCount[skill] = (skillCount[skill] || 0) + 1;
        }
      } catch {}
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
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
