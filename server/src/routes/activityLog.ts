/**
 * 活动日志路由
 */
import { Request, Response, Router } from 'express';
import db from '../database';

const router = Router();

// 获取活动日志列表（分页 + 筛选）
router.get('/', (req: Request, res: Response) => {
  try {
    const {
      page = '1',
      pageSize = '30',
      entity_type,
      entity_id,
    } = req.query;

    const offset = (parseInt(page as string) - 1) * parseInt(pageSize as string);
    const limit = parseInt(pageSize as string);

    let whereConditions: string[] = [];
    let params: any[] = [];

    if (entity_type) {
      whereConditions.push('entity_type = ?');
      params.push(entity_type);
    }
    if (entity_id) {
      whereConditions.push('entity_id = ?');
      params.push(entity_id);
    }

    const where = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const total = (db.prepare(`SELECT COUNT(*) as count FROM activity_logs ${where}`).get(...params) as any).count;
    const logs = db.prepare(`
      SELECT * FROM activity_logs ${where}
      ORDER BY created_at DESC LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    res.json({
      success: true,
      data: logs,
      pagination: {
        total,
        page: parseInt(page as string),
        pageSize: limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
