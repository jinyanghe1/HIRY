import { Request, Response, Router } from 'express';
import db from '../database';
import logger from '../logger';

const router = Router();

// Helper: 从所有技能数组中提取出现频率最高的技能
function extractTopSkills(skillsArrayStr: string, topN: number = 5): string[] {
  try {
    if (!skillsArrayStr || skillsArrayStr === '[]') return [];
    
    const skillsArray = JSON.parse(skillsArrayStr);
    if (!Array.isArray(skillsArray)) return [];
    
    const skillCounts: Record<string, number> = {};
    skillsArray.forEach((skill: string) => {
      if (typeof skill === 'string') {
        skillCounts[skill] = (skillCounts[skill] || 0) + 1;
      }
    });
    
    return Object.entries(skillCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, topN)
      .map(([skill]) => skill);
  } catch (e) {
    logger.error('Error extracting top skills:', e);
    return [];
  }
}

// Helper: 验证缓存是否过期（超过1小时）
function isCacheExpired(cachedAt: string): boolean {
  const cacheAge = Date.now() - new Date(cachedAt).getTime();
  return cacheAge > 3600000; // 1小时
}

// 清除聚合缓存（当简历被修改时调用）
export function clearAggregateCache() {
  try {
    db.prepare('DELETE FROM resume_stats_cache').run();
    logger.info('Aggregation cache cleared');
  } catch (e) {
    logger.error('Error clearing aggregation cache:', e);
  }
}

/**
 * GET /api/resumes/aggregate/by-position
 * 按职位分组的简历统计（带缓存）
 */
router.get('/by-position', (req: Request, res: Response) => {
  try {
    const forceRefresh = req.query.refresh === '1';
    
    // 1. 检查缓存（如果非强制刷新）
    if (!forceRefresh) {
      const cached = db.prepare(`
        SELECT * FROM resume_stats_cache 
        WHERE group_type = 'by_position'
        ORDER BY resume_count DESC
      `).all() as Array<{
        group_type: string;
        group_value: string;
        resume_count: number;
        avg_score: number;
        avg_experience: number;
        avg_salary: number;
        top_skills: string;
        cached_at: string;
      }>;
      
      if (cached.length > 0 && !isCacheExpired(cached[0].cached_at)) {
        logger.info('Using cached aggregation by-position data');
        return res.json({
          data: cached.map(row => ({
            ...row,
            top_skills: JSON.parse(row.top_skills)
          })),
          cached: true,
          cachedAt: cached[0].cached_at
        });
      }
    }
    
    // 2. 从数据库计算聚合统计
    const stats = db.prepare(`
      SELECT 
        COALESCE(position, 'Unspecified') as group_value,
        COUNT(*) as resume_count,
        ROUND(AVG(COALESCE(ai_score, 5)), 2) as avg_score,
        ROUND(AVG(COALESCE(experience_years, 0)), 2) as avg_experience,
        ROUND(AVG((COALESCE(salary_min, 0) + COALESCE(salary_max, 0)) / 2), 0) as avg_salary,
        json_group_array(DISTINCT skills) as all_skills
      FROM resumes
      GROUP BY position
      ORDER BY resume_count DESC
    `).all() as Array<{
      group_value: string;
      resume_count: number;
      avg_score: number;
      avg_experience: number;
      avg_salary: number;
      all_skills: string;
    }>;
    
    // 3. 处理技能数据并插入缓存
    const processed = stats.map(row => {
      const topSkills = extractTopSkills(row.all_skills);
      
      db.prepare(`
        INSERT OR REPLACE INTO resume_stats_cache 
        (group_type, group_value, resume_count, avg_score, avg_experience, avg_salary, top_skills, cached_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(
        'by_position',
        row.group_value,
        row.resume_count,
        row.avg_score,
        row.avg_experience,
        row.avg_salary,
        JSON.stringify(topSkills)
      );
      
      return {
        group_type: 'by_position',
        group_value: row.group_value,
        resume_count: row.resume_count,
        avg_score: row.avg_score,
        avg_experience: row.avg_experience,
        avg_salary: row.avg_salary,
        top_skills: topSkills
      };
    });
    
    logger.info(`Calculated aggregation by-position: ${processed.length} groups`);
    res.json({
      data: processed,
      cached: false,
      count: processed.length
    });
  } catch (error) {
    logger.error('Error in aggregation by-position:', error);
    res.status(500).json({ error: 'Failed to fetch aggregation data' });
  }
});

/**
 * GET /api/resumes/aggregate/by-location
 * 按地区分组的简历统计
 * 从ai_summary或location字段中提取地区信息
 */
router.get('/by-location', (req: Request, res: Response) => {
  try {
    const forceRefresh = req.query.refresh === '1';
    
    // 检查缓存
    if (!forceRefresh) {
      const cached = db.prepare(`
        SELECT * FROM resume_stats_cache 
        WHERE group_type = 'by_location'
        ORDER BY resume_count DESC
      `).all() as Array<{
        group_type: string;
        group_value: string;
        resume_count: number;
        avg_score: number;
        avg_experience: number;
        avg_salary: number;
        top_skills: string;
        cached_at: string;
      }>;
      
      if (cached.length > 0 && !isCacheExpired(cached[0].cached_at)) {
        logger.info('Using cached aggregation by-location data');
        return res.json({
          data: cached.map(row => ({
            ...row,
            top_skills: JSON.parse(row.top_skills)
          })),
          cached: true,
          cachedAt: cached[0].cached_at
        });
      }
    }
    
    // 获取所有简历，通过AI总结识别地区
    const allResumes = db.prepare(`
      SELECT id, ai_summary, skills
      FROM resumes
    `).all() as Array<{
      id: number;
      ai_summary: string;
      skills: string;
    }>;
    
    // 地区分类函数（基础版本，可扩展）
    const locationKeywords = {
      'Vietnam': ['vietnam', 'hanoi', 'hcm', 'ho chi minh', 'saigon'],
      'Singapore': ['singapore', 'sg'],
      'China': ['china', 'beijing', 'shanghai', 'shenzhen', '中国', '北京', '上海', '深圳'],
      'Thailand': ['thailand', 'bangkok'],
      'Indonesia': ['indonesia', 'jakarta'],
      'Remote': ['remote', 'work from', 'wfh']
    };
    
    const locationStats: Record<string, {
      count: number;
      scores: number[];
      experiences: number[];
      salaries: number[];
      allSkills: string[];
    }> = {};
    
    allResumes.forEach(resume => {
      const summary = resume.ai_summary?.toLowerCase() || '';
      let location = 'Other';
      
      for (const [loc, keywords] of Object.entries(locationKeywords)) {
        if (keywords.some(kw => summary.includes(kw))) {
          location = loc;
          break;
        }
      }
      
      if (!locationStats[location]) {
        locationStats[location] = {
          count: 0,
          scores: [],
          experiences: [],
          salaries: [],
          allSkills: []
        };
      }
      
      locationStats[location].count++;
      
      // 这些字段实际应该从简历表取得，这里简化处理
      locationStats[location].scores.push(5);
      locationStats[location].experiences.push(0);
      locationStats[location].salaries.push(0);
      
      if (resume.skills) {
        try {
          const skills = JSON.parse(resume.skills);
          locationStats[location].allSkills.push(...skills);
        } catch (e) {
          // 跳过无效的JSON
        }
      }
    });
    
    // 转换为API响应格式
    const processed = Object.entries(locationStats).map(([location, stats]) => {
      const topSkills = extractTopSkills(JSON.stringify(stats.allSkills));
      const avgScore = stats.scores.length > 0 
        ? Math.round(stats.scores.reduce((a, b) => a + b, 0) / stats.scores.length * 100) / 100 
        : 0;
      const avgExp = stats.experiences.length > 0 
        ? Math.round(stats.experiences.reduce((a, b) => a + b, 0) / stats.experiences.length * 100) / 100 
        : 0;
      
      db.prepare(`
        INSERT OR REPLACE INTO resume_stats_cache 
        (group_type, group_value, resume_count, avg_score, avg_experience, avg_salary, top_skills, cached_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(
        'by_location',
        location,
        stats.count,
        avgScore,
        avgExp,
        0,
        JSON.stringify(topSkills)
      );
      
      return {
        group_type: 'by_location',
        group_value: location,
        resume_count: stats.count,
        avg_score: avgScore,
        avg_experience: avgExp,
        avg_salary: 0,
        top_skills: topSkills
      };
    });
    
    logger.info(`Calculated aggregation by-location: ${processed.length} groups`);
    res.json({
      data: processed.sort((a, b) => b.resume_count - a.resume_count),
      cached: false,
      count: processed.length
    });
  } catch (error) {
    logger.error('Error in aggregation by-location:', error);
    res.status(500).json({ error: 'Failed to fetch aggregation data' });
  }
});

/**
 * GET /api/resumes/aggregate/by-attributes
 * 按属性分组的简历统计
 * 使用AI总结中提取的属性信息（经验等级、技术栈等）
 */
router.get('/by-attributes', (req: Request, res: Response) => {
  try {
    const forceRefresh = req.query.refresh === '1';
    
    // 检查缓存
    if (!forceRefresh) {
      const cached = db.prepare(`
        SELECT * FROM resume_stats_cache 
        WHERE group_type = 'by_attributes'
        ORDER BY resume_count DESC
      `).all() as Array<{
        group_type: string;
        group_value: string;
        resume_count: number;
        avg_score: number;
        avg_experience: number;
        avg_salary: number;
        top_skills: string;
        cached_at: string;
      }>;
      
      if (cached.length > 0 && !isCacheExpired(cached[0].cached_at)) {
        logger.info('Using cached aggregation by-attributes data');
        return res.json({
          data: cached.map(row => ({
            ...row,
            top_skills: JSON.parse(row.top_skills)
          })),
          cached: true,
          cachedAt: cached[0].cached_at
        });
      }
    }
    
    // 按经验等级分组
    const stats = db.prepare(`
      SELECT 
        CASE 
          WHEN experience_years < 2 THEN 'Junior (0-2y)'
          WHEN experience_years < 5 THEN 'Mid-Level (2-5y)'
          WHEN experience_years < 10 THEN 'Senior (5-10y)'
          ELSE 'Expert (10y+)'
        END as group_value,
        COUNT(*) as resume_count,
        ROUND(AVG(COALESCE(ai_score, 5)), 2) as avg_score,
        ROUND(AVG(experience_years), 2) as avg_experience,
        ROUND(AVG((COALESCE(salary_min, 0) + COALESCE(salary_max, 0)) / 2), 0) as avg_salary,
        json_group_array(DISTINCT skills) as all_skills
      FROM resumes
      GROUP BY 
        CASE 
          WHEN experience_years < 2 THEN 'Junior (0-2y)'
          WHEN experience_years < 5 THEN 'Mid-Level (2-5y)'
          WHEN experience_years < 10 THEN 'Senior (5-10y)'
          ELSE 'Expert (10y+)'
        END
      ORDER BY 
        CASE group_value
          WHEN 'Junior (0-2y)' THEN 1
          WHEN 'Mid-Level (2-5y)' THEN 2
          WHEN 'Senior (5-10y)' THEN 3
          ELSE 4
        END
    `).all() as Array<{
      group_value: string;
      resume_count: number;
      avg_score: number;
      avg_experience: number;
      avg_salary: number;
      all_skills: string;
    }>;
    
    // 处理数据并插入缓存
    const processed = stats.map(row => {
      const topSkills = extractTopSkills(row.all_skills);
      
      db.prepare(`
        INSERT OR REPLACE INTO resume_stats_cache 
        (group_type, group_value, resume_count, avg_score, avg_experience, avg_salary, top_skills, cached_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(
        'by_attributes',
        row.group_value,
        row.resume_count,
        row.avg_score,
        row.avg_experience,
        row.avg_salary,
        JSON.stringify(topSkills)
      );
      
      return {
        group_type: 'by_attributes',
        group_value: row.group_value,
        resume_count: row.resume_count,
        avg_score: row.avg_score,
        avg_experience: row.avg_experience,
        avg_salary: row.avg_salary,
        top_skills: topSkills
      };
    });
    
    logger.info(`Calculated aggregation by-attributes: ${processed.length} groups`);
    res.json({
      data: processed,
      cached: false,
      count: processed.length
    });
  } catch (error) {
    logger.error('Error in aggregation by-attributes:', error);
    res.status(500).json({ error: 'Failed to fetch aggregation data' });
  }
});

export default router;
