/**
 * 职位库管理服务及简历匹配服务 - F12
 */

import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import logger from '../logger';
import { logActivity } from './activityLog';
import { calculateCosineSimilarity } from './cosine-similarity';
import { matchSkillSets } from './skill-norm';

export interface JobDescription {
  id: string;
  title: string;
  description: string;
  required_skills: string[];
  preferred_skills: string[];
  min_experience_years: number;
  max_experience_years: number;
  salary_min: number;
  salary_max: number;
  location: string;
  department: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface MatchingScore {
  resume_id: string;
  jd_id: string;
  skill_match_score: number;
  experience_match_score: number;
  salary_match_score: number;
  overall_score: number;
  matching_details: {
    matched_skills: string[];
    missing_skills: string[];
    fit_reason: string;
    scoring_mode?: 'rule' | 'hybrid';
    rule_overall_score?: number;
    cosine_score?: number;
    cosine_weight?: number;
    blended_overall_score?: number;
    cosine_overlap_terms?: string[];
  };
}

export interface MatchingCalculationOptions {
  enableCosine?: boolean;
  cosineWeight?: number;
}

function parseStringArray(input: any): string[] {
  try {
    const parsed = JSON.parse(input || '[]');
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function buildJdSemanticText(jd: any, requiredSkills: string[], preferredSkills: string[]): string {
  const keywords = parseStringArray(jd.keywords);
  const parts = [
    jd.title,
    jd.description,
    jd.ai_description,
    ...requiredSkills,
    ...preferredSkills,
    ...keywords,
  ];
  return parts.map((item) => String(item || '').trim()).filter(Boolean).join('\n');
}

function buildResumeSemanticText(resume: any, resumeSkills: string[]): string {
  const parts = [
    resume.candidate_name,
    resume.position,
    resume.department,
    resume.education,
    resume.raw_content,
    ...resumeSkills,
  ];
  return parts.map((item) => String(item || '').trim()).filter(Boolean).join('\n');
}

/**
 * 创建职位
 */
export function createJobDescription(jd: Partial<JobDescription>): string {
  try {
    const id = uuidv4();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO job_descriptions (
        id, title, description, required_skills, preferred_skills,
        min_experience_years, max_experience_years, salary_min, salary_max,
        location, department, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      jd.title || '',
      jd.description || '',
      JSON.stringify(jd.required_skills || []),
      JSON.stringify(jd.preferred_skills || []),
      jd.min_experience_years || 0,
      jd.max_experience_years || 999,
      jd.salary_min || 0,
      jd.salary_max || 999999,
      jd.location || '',
      jd.department || '',
      jd.status || 'active',
      now,
      now
    );

    logActivity({
      action: 'create',
      entity_type: 'job_description',
      entity_id: id,
      entity_name: jd.title,
      details: `创建职位: ${jd.title}`,
    });

    logger.info(`职位创建成功: ${id}`);
    return id;
  } catch (error: any) {
    logger.error('职位创建失败', { error: error.message });
    throw error;
  }
}

/**
 * 获取职位列表
 */
export function getJobDescriptions(
  status?: string,
  location?: string,
  page: number = 1,
  pageSize: number = 20
): { jds: JobDescription[]; total: number } {
  try {
    const offset = (page - 1) * pageSize;
    const conditions: string[] = [];
    const params: any[] = [];

    if (status) {
      conditions.push('status = ?');
      params.push(status);
    }
    if (location) {
      conditions.push('location = ?');
      params.push(location);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 计数
    const countStmt = db.prepare(`SELECT COUNT(*) as total FROM job_descriptions ${whereClause}`);
    const { total } = countStmt.get(...params) as { total: number };

    // 查询
    const queryStmt = db.prepare(`
      SELECT * FROM job_descriptions
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `);

    const rows = queryStmt.all(...params, pageSize, offset) as any[];

    const jds: JobDescription[] = rows.map(row => ({
      ...row,
      required_skills: JSON.parse(row.required_skills || '[]'),
      preferred_skills: JSON.parse(row.preferred_skills || '[]'),
    }));

    return { jds, total };
  } catch (error: any) {
    logger.error('获取职位列表失败', { error: error.message });
    throw error;
  }
}

/**
 * 获取单个职位详情
 */
export function getJobDescription(jdId: string): JobDescription | null {
  try {
    const stmt = db.prepare('SELECT * FROM job_descriptions WHERE id = ?');
    const row = stmt.get(jdId) as any;

    if (!row) return null;

    return {
      ...row,
      required_skills: JSON.parse(row.required_skills || '[]'),
      preferred_skills: JSON.parse(row.preferred_skills || '[]'),
    };
  } catch (error: any) {
    logger.error('获取职位详情失败', { error: error.message });
    throw error;
  }
}

/**
 * 更新职位
 */
export function updateJobDescription(jdId: string, updates: Partial<JobDescription>): void {
  try {
    const updateFields: string[] = [];
    const params: any[] = [];

    for (const [key, value] of Object.entries(updates)) {
      if (key === 'id' || key === 'created_at') continue;

      if (Array.isArray(value)) {
        updateFields.push(`${key} = ?`);
        params.push(JSON.stringify(value));
      } else {
        updateFields.push(`${key} = ?`);
        params.push(value);
      }
    }

    updateFields.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(jdId);

    const stmt = db.prepare(`
      UPDATE job_descriptions SET ${updateFields.join(', ')} WHERE id = ?
    `);

    stmt.run(...params);

    logActivity({
      action: 'update',
      entity_type: 'job_description',
      entity_id: jdId,
      details: `更新职位信息`,
    });

    logger.info(`职位更新成功: ${jdId}`);
  } catch (error: any) {
    logger.error('职位更新失败', { error: error.message });
    throw error;
  }
}

/**
 * 删除职位
 */
export function deleteJobDescription(jdId: string): void {
  try {
    const stmt = db.prepare('DELETE FROM job_descriptions WHERE id = ?');
    stmt.run(jdId);

    logActivity({
      action: 'delete',
      entity_type: 'job_description',
      entity_id: jdId,
      details: `删除职位`,
    });

    logger.info(`职位删除成功: ${jdId}`);
  } catch (error: any) {
    logger.error('职位删除失败', { error: error.message });
    throw error;
  }
}

/**
 * 计算匹配度
 */
export function calculateMatchingScore(
  resumeId: string,
  jdId: string,
  options?: MatchingCalculationOptions
): MatchingScore {
  try {
    const resume = db.prepare('SELECT * FROM resumes WHERE id = ?').get(resumeId) as any;
    const jd = db.prepare('SELECT * FROM job_descriptions WHERE id = ?').get(jdId) as any;

    if (!resume || !jd) {
      throw new Error('简历或职位不存在');
    }

    const resumeSkills = JSON.parse(resume.skills || '[]') as string[];
    const requiredSkills = JSON.parse(jd.required_skills || '[]') as string[];
    const preferredSkills = JSON.parse(jd.preferred_skills || '[]') as string[];

    // 技能匹配度 (40%) - 使用 F24 归一化匹配
    // 逻辑：Required 权重 80%, Preferred 权重 20%
    const requiredMatch = matchSkillSets(requiredSkills, resumeSkills);
    const preferredMatch = matchSkillSets(preferredSkills, resumeSkills);

    const requiredScore = requiredSkills.length > 0
      ? (requiredMatch.matched.length / requiredSkills.length) * 100
      : 100;
    
    const preferredScore = preferredSkills.length > 0
      ? (preferredMatch.matched.length / preferredSkills.length) * 100
      : 100;

    const skillMatchScore = Math.min(100, (requiredScore * 0.8) + (preferredScore * 0.2));

    // 经验匹配度 (30%)
    const experienceYears = resume.experience_years || 0;
    const jdMinExp = jd.min_experience_years || 0;
    const jdMaxExp = jd.max_experience_years || 999;
    const midExp = (jdMinExp + jdMaxExp) / 2;
    const experienceMatchScore = Math.max(0, Math.min(100, 100 - Math.abs(experienceYears - midExp) * 10));

    // 薪资匹配度 (20%)
    const resumeSalaryMid = (resume.salary_min + resume.salary_max) / 2;
    const salaryMatchScore =
      resumeSalaryMid >= jd.salary_min && resumeSalaryMid <= jd.salary_max ? 100 : 0;

    // 地点匹配度 (10%)
    const locationMatchScore = resume.location === jd.location ? 100 : 0;

    const ruleOverallScore =
      skillMatchScore * 0.4 +
      experienceMatchScore * 0.3 +
      salaryMatchScore * 0.2 +
      locationMatchScore * 0.1;

    const useCosine = options?.enableCosine === true;
    const rawCosineWeight = Number(options?.cosineWeight);
    const cosineWeight = useCosine
      ? (Number.isFinite(rawCosineWeight) ? Math.max(0, Math.min(0.8, rawCosineWeight)) : 0.25)
      : 0;

    const cosineResult = useCosine
      ? calculateCosineSimilarity(
          buildJdSemanticText(jd, requiredSkills, preferredSkills),
          buildResumeSemanticText(resume, resumeSkills)
        )
      : null;

    const overallScore = useCosine && cosineResult
      ? ruleOverallScore * (1 - cosineWeight) + cosineResult.score * cosineWeight
      : ruleOverallScore;

    // 生成匹配原因
    const matchedSkills = [...requiredMatch.matched, ...preferredMatch.matched];
    const missingSkills = requiredMatch.missing;

    const fitReasons = [
      `技能分${Math.round(skillMatchScore)} (必选命中${requiredMatch.matched.length}/${requiredSkills.length})`,
      `经验分${Math.round(experienceMatchScore)} (候选人${experienceYears}年 vs JD要求${jdMinExp}-${jdMaxExp}年)`,
      missingSkills.length > 0 ? `缺少关键技能: ${missingSkills.slice(0, 3).join(', ')}${missingSkills.length > 3 ? '...' : ''}` : '技能完整覆盖'
    ];
    if (useCosine && cosineResult) {
      fitReasons.push(`余弦分${Math.round(cosineResult.score)} (权重${Math.round(cosineWeight * 100)}%)`);
    }
    const fit_reason = fitReasons.join('; ');

    const matchingDetails: MatchingScore['matching_details'] = {
      matched_skills: matchedSkills,
      missing_skills: missingSkills,
      fit_reason: fit_reason,
    };
    if (useCosine && cosineResult) {
      matchingDetails.scoring_mode = 'hybrid';
      matchingDetails.rule_overall_score = ruleOverallScore;
      matchingDetails.cosine_score = cosineResult.score;
      matchingDetails.cosine_weight = cosineWeight;
      matchingDetails.blended_overall_score = overallScore;
      matchingDetails.cosine_overlap_terms = cosineResult.overlapTerms;
    } else {
      matchingDetails.scoring_mode = 'rule';
      matchingDetails.rule_overall_score = ruleOverallScore;
    }

    // 保存或更新匹配度记录
    const existing = db
      .prepare('SELECT id FROM resume_jd_matching WHERE resume_id = ? AND jd_id = ?')
      .get(resumeId, jdId) as any;

    if (existing) {
      const updateStmt = db.prepare(`
        UPDATE resume_jd_matching SET
          skill_match_score = ?,
          experience_match_score = ?,
          salary_match_score = ?,
          overall_score = ?,
          matching_details = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE resume_id = ? AND jd_id = ?
      `);
      updateStmt.run(
        skillMatchScore,
        experienceMatchScore,
        salaryMatchScore,
        overallScore,
        JSON.stringify(matchingDetails),
        resumeId,
        jdId
      );
    } else {
      const insertStmt = db.prepare(`
        INSERT INTO resume_jd_matching (
          resume_id, jd_id, skill_match_score, experience_match_score,
          salary_match_score, overall_score, matching_details, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `);
      insertStmt.run(
        resumeId,
        jdId,
        skillMatchScore,
        experienceMatchScore,
        salaryMatchScore,
        overallScore,
        JSON.stringify(matchingDetails)
      );
    }

    logger.info(`匹配度计算完成: resume=${resumeId}, jd=${jdId}, score=${overallScore.toFixed(2)}`);

    return {
      resume_id: resumeId,
      jd_id: jdId,
      skill_match_score: skillMatchScore,
      experience_match_score: experienceMatchScore,
      salary_match_score: salaryMatchScore,
      overall_score: overallScore,
      matching_details: matchingDetails,
    };
  } catch (error: any) {
    logger.error('匹配度计算失败', { error: error.message });
    throw error;
  }
}

/**
 * 为某个JD获取所有匹配的简历（按综合评分排序）
 */
export function getMatchedResumesForJD(
  jdId: string,
  minScore?: number,
  limit: number = 20,
  offset: number = 0
): { resumes: any[]; total: number } {
  try {
    const conditions = ['m.jd_id = ?'];
    const params: any[] = [jdId];

    if (minScore !== undefined) {
      conditions.push('m.overall_score >= ?');
      params.push(minScore);
    }

    const whereClause = conditions.join(' AND ');

    // 计数
    const countStmt = db.prepare(`
      SELECT COUNT(*) as total FROM resume_jd_matching m
      WHERE ${whereClause}
    `);
    const { total } = countStmt.get(...params) as { total: number };

    // 查询
    params.push(limit, offset);
    const queryStmt = db.prepare(`
      SELECT
        r.id, r.candidate_name, r.email, r.phone, r.position,
        r.salary_min, r.salary_max, r.experience_years, r.education,
        r.ai_score,
        m.overall_score, m.matching_details, m.created_at
      FROM resume_jd_matching m
      JOIN resumes r ON m.resume_id = r.id
      WHERE ${whereClause}
      ORDER BY m.overall_score DESC, r.created_at DESC
      LIMIT ? OFFSET ?
    `);

    const rows = queryStmt.all(...params) as any[];

    const resumes = rows.map(row => ({
      ...row,
      matching_details: JSON.parse(row.matching_details || '{}'),
    }));

    return { resumes, total };
  } catch (error: any) {
    logger.error('获取匹配简历失败', { error: error.message });
    throw error;
  }
}
