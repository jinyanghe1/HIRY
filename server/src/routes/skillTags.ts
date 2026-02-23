/**
 * 技能标签管理路由 (F6)
 */
import { Request, Response, Router } from 'express';
import db from '../database';
import logger from '../logger';
import { logActivity } from '../services/activityLog';

const router = Router();

// 获取所有技能标签（支持分类筛选）
router.get('/', (req: Request, res: Response) => {
  try {
    const { category } = req.query;
    let sql = 'SELECT * FROM skill_tags';
    const params: any[] = [];

    if (category) {
      sql += ' WHERE category = ?';
      params.push(category);
    }
    sql += ' ORDER BY category, weight DESC, name';

    const tags = db.prepare(sql).all(...params);

    // 统计每个技能在简历中出现的次数
    const allSkills = db.prepare("SELECT skills FROM resumes WHERE skills != '[]'").all() as any[];
    const skillCount: Record<string, number> = {};
    for (const row of allSkills) {
      try {
        const skills = JSON.parse(row.skills);
        for (const skill of skills) {
          skillCount[skill.toLowerCase()] = (skillCount[skill.toLowerCase()] || 0) + 1;
        }
      } catch {}
    }

    const enrichedTags = (tags as any[]).map(tag => ({
      ...tag,
      resumeCount: skillCount[tag.name.toLowerCase()] || 0,
    }));

    // 获取所有分类
    const categories = db.prepare('SELECT DISTINCT category FROM skill_tags ORDER BY category').all();

    res.json({
      success: true,
      data: {
        tags: enrichedTags,
        categories: (categories as any[]).map(c => c.category),
      },
    });
  } catch (error: any) {
    logger.error('获取技能标签失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 创建技能标签
router.post('/', (req: Request, res: Response) => {
  try {
    const { name, category, weight, color } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: '标签名不能为空' });
    }

    const stmt = db.prepare(
      'INSERT INTO skill_tags (name, category, weight, color) VALUES (?, ?, ?, ?)'
    );
    const result = stmt.run(
      name.trim(),
      category || '通用',
      weight || 1,
      color || 'blue'
    );

    logActivity({
      action: 'create',
      entity_type: 'system',
      entity_id: String(result.lastInsertRowid),
      entity_name: name.trim(),
      details: `创建技能标签: ${name.trim()} (${category || '通用'})`,
    });

    res.json({ success: true, message: '标签创建成功', data: { id: result.lastInsertRowid } });
  } catch (error: any) {
    if (error.message?.includes('UNIQUE')) {
      return res.status(409).json({ success: false, message: '该标签已存在' });
    }
    logger.error('创建技能标签失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 批量创建技能标签
router.post('/batch', (req: Request, res: Response) => {
  try {
    const { tags } = req.body;
    if (!Array.isArray(tags) || tags.length === 0) {
      return res.status(400).json({ success: false, message: '请提供标签列表' });
    }

    const stmt = db.prepare(
      'INSERT OR IGNORE INTO skill_tags (name, category, weight, color) VALUES (?, ?, ?, ?)'
    );
    const insertMany = db.transaction((items: any[]) => {
      let created = 0;
      for (const item of items) {
        const result = stmt.run(
          (typeof item === 'string' ? item : item.name).trim(),
          (typeof item === 'string' ? '通用' : item.category) || '通用',
          (typeof item === 'string' ? 1 : item.weight) || 1,
          (typeof item === 'string' ? 'blue' : item.color) || 'blue'
        );
        if (result.changes > 0) created++;
      }
      return created;
    });

    const created = insertMany(tags);

    logActivity({
      action: 'import',
      entity_type: 'system',
      entity_name: '技能标签',
      details: `批量导入 ${created} 个技能标签`,
    });

    res.json({ success: true, message: `成功创建 ${created} 个标签`, data: { created } });
  } catch (error: any) {
    logger.error('批量创建标签失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 从现有简历中提取技能标签
router.post('/extract', (req: Request, res: Response) => {
  try {
    const allSkills = db.prepare("SELECT skills FROM resumes WHERE skills != '[]'").all() as any[];
    const skillSet = new Set<string>();

    for (const row of allSkills) {
      try {
        const skills = JSON.parse(row.skills);
        for (const skill of skills) {
          if (skill && skill.trim()) skillSet.add(skill.trim());
        }
      } catch {}
    }

    const stmt = db.prepare(
      'INSERT OR IGNORE INTO skill_tags (name, category, weight, color) VALUES (?, ?, ?, ?)'
    );
    const insertMany = db.transaction((skills: string[]) => {
      let created = 0;
      for (const skill of skills) {
        const result = stmt.run(skill, '通用', 1, 'blue');
        if (result.changes > 0) created++;
      }
      return created;
    });

    const created = insertMany([...skillSet]);

    logActivity({
      action: 'import',
      entity_type: 'system',
      entity_name: '技能标签',
      details: `从简历中提取 ${created} 个新技能标签`,
    });

    res.json({
      success: true,
      message: `发现 ${skillSet.size} 个技能，新增 ${created} 个标签`,
      data: { total: skillSet.size, created },
    });
  } catch (error: any) {
    logger.error('提取技能标签失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 更新技能标签
router.put('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, category, weight, color } = req.body;

    const existing = db.prepare('SELECT * FROM skill_tags WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: '标签不存在' });
    }

    db.prepare(
      'UPDATE skill_tags SET name = ?, category = ?, weight = ?, color = ? WHERE id = ?'
    ).run(
      name || (existing as any).name,
      category || (existing as any).category,
      weight ?? (existing as any).weight,
      color || (existing as any).color,
      id
    );

    res.json({ success: true, message: '标签更新成功' });
  } catch (error: any) {
    if (error.message?.includes('UNIQUE')) {
      return res.status(409).json({ success: false, message: '该标签名已存在' });
    }
    logger.error('更新技能标签失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 删除技能标签
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tag = db.prepare('SELECT * FROM skill_tags WHERE id = ?').get(id) as any;
    if (!tag) {
      return res.status(404).json({ success: false, message: '标签不存在' });
    }

    db.prepare('DELETE FROM skill_tags WHERE id = ?').run(id);

    logActivity({
      action: 'delete',
      entity_type: 'system',
      entity_id: String(id),
      entity_name: tag.name,
      details: `删除技能标签: ${tag.name}`,
    });

    res.json({ success: true, message: '标签已删除' });
  } catch (error: any) {
    logger.error('删除技能标签失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
