/**
 * 全文搜索服务 - F12
 * 使用SQLite FTS5进行高效的全文搜索
 */

import db from '../database';
import logger from '../logger';

export interface SearchResult {
  id: string;
  candidate_name: string;
  email: string;
  phone: string;
  position: string;
  salary_min: number;
  salary_max: number;
  experience_years: number;
  skills: any[];
  education: string;
  ai_score: number;
  status: string;
  created_at: string;
  relevance_score: number; // FTS5 BM25 值
}

/**
 * 全文搜索简历
 * @param query 搜索关键词
 * @param fields 搜索字段（可选，默认所有）
 * @param limit 返回数量
 * @param offset 分页偏移
 */
export function searchResumes(
  query: string,
  fields?: string,
  limit: number = 20,
  offset: number = 0
): { results: SearchResult[]; total: number } {
  try {
    if (!query || query.trim() === '') {
      return { results: [], total: 0 };
    }

    // 构建FTS5查询语句
    const fieldsList = fields ? fields.split(',').map(f => f.trim()).join(' ') : '';
    const ftsQuery = fieldsList ? `${fieldsList}:${query}` : query;

    // 计算总数
    const countStmt = db.prepare(`
      SELECT COUNT(*) as total FROM resumes_fts
      WHERE resumes_fts MATCH ?
    `);
    const { total } = countStmt.get(ftsQuery) as { total: number };

    // 执行FTS5搜索并按relevance排序
    const searchStmt = db.prepare(`
      SELECT 
        r.id,
        r.candidate_name,
        r.email,
        r.phone,
        r.position,
        r.salary_min,
        r.salary_max,
        r.experience_years,
        r.skills,
        r.education,
        r.ai_score,
        r.status,
        r.created_at,
        resumes_fts.rank as relevance_score
      FROM resumes_fts
      JOIN resumes r ON resumes_fts.resume_id = r.id
      WHERE resumes_fts MATCH ?
      ORDER BY resumes_fts.rank, r.created_at DESC
      LIMIT ? OFFSET ?
    `);

    const rows = searchStmt.all(ftsQuery, limit, offset) as any[];

    const results: SearchResult[] = rows.map(row => ({
      ...row,
      skills: JSON.parse(row.skills || '[]'),
      relevance_score: Math.abs(row.relevance_score), // FTS5 rank 是负值，取绝对值
    }));

    logger.info(`全文搜索完成: 查询词="${query}", 结果数=${results.length}, 总数=${total}`);

    return { results, total };
  } catch (error: any) {
    logger.error('全文搜索失败', { error: error.message, query });
    throw error;
  }
}

/**
 * 获取搜索建议（热门搜索关键词）
 */
export function getSearchSuggestions(
  prefix: string,
  limit: number = 10
): string[] {
  try {
    // 从历史搜索或候选人名字中获取建议
    const stmt = db.prepare(`
      SELECT DISTINCT candidate_name FROM resumes
      WHERE candidate_name LIKE ?
      ORDER BY created_at DESC
      LIMIT ?
    `);

    const rows = stmt.all(`${prefix}%`, limit) as any[];
    return rows.map(r => r.candidate_name);
  } catch (error: any) {
    logger.error('获取搜索建议失败', { error: error.message });
    return [];
  }
}

/**
 * 重新索引FTS5表（用于数据维护）
 */
export function rebuildFtsIndex(): void {
  try {
    logger.info('开始重建FTS5索引...');

    // 清空旧索引
    db.exec(`DELETE FROM resumes_fts`);

    // 重新插入所有简历
    const resumes = db.prepare(`SELECT id, candidate_name, position, skills, education, raw_content FROM resumes`).all() as Array<{
      id: string;
      candidate_name: string;
      position: string;
      skills: string;
      education: string;
      raw_content: string;
    }>;

    const insertStmt = db.prepare(`
      INSERT INTO resumes_fts(resume_id, candidate_name, position, skills, education, raw_content)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const r of resumes) {
      insertStmt.run(r.id, r.candidate_name, r.position, r.skills, r.education, r.raw_content);
    }

    logger.info(`FTS5索引重建完成，共${resumes.length}条记录`);
  } catch (error: any) {
    logger.error('FTS5索引重建失败', { error: error.message });
    throw error;
  }
}
