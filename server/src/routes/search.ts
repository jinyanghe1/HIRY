/**
 * F12 全文搜索路由
 */

import { Request, Response, Router } from 'express';
import logger from '../logger';
import { getSearchSuggestions, rebuildFtsIndex, searchResumes } from '../services/search';

const router = Router();

// 全文搜索简历
router.get('/', (req: Request, res: Response) => {
  try {
    const query = req.query.q as string;
    const fields = req.query.fields as string | undefined;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;

    if (!query || query.trim() === '') {
      return res.status(400).json({ success: false, message: '缺少搜索关键词 q' });
    }

    const { results, total } = searchResumes(query, fields, limit, offset);

    res.json({
      success: true,
      data: {
        results,
        total,
        limit,
        offset,
      },
    });
  } catch (error: any) {
    logger.error('搜索简历失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取搜索建议
router.get('/suggestions', (req: Request, res: Response) => {
  try {
    const prefix = req.query.prefix as string;
    const limit = parseInt(req.query.limit as string) || 10;

    if (!prefix || prefix.trim() === '') {
      return res.json({ success: true, data: [] });
    }

    const suggestions = getSearchSuggestions(prefix, limit);

    res.json({
      success: true,
      data: suggestions,
    });
  } catch (error: any) {
    logger.error('获取搜索建议失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 重建FTS索引（维护接口）
router.post('/rebuild-index', (req: Request, res: Response) => {
  try {
    rebuildFtsIndex();

    res.json({
      success: true,
      message: 'FTS索引重建成功',
    });
  } catch (error: any) {
    logger.error('重建FTS索引失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
