/**
 * F12 职位库管理路由
 */

import { Request, Response, Router } from 'express';
import logger from '../logger';
import {
    createJobDescription,
    deleteJobDescription,
    getJobDescription,
    getJobDescriptions,
    getMatchedResumesForJD,
    updateJobDescription
} from '../services/job-description';

const router = Router();

// 创建/导入JD
router.post('/import', (req: Request, res: Response) => {
  try {
    const jdData = req.body;

    if (!jdData.title) {
      return res.status(400).json({ success: false, message: '缺少 title 参数' });
    }

    const jdId = createJobDescription(jdData);

    res.json({
      success: true,
      message: 'JD创建成功',
      data: {
        jd_id: jdId,
      },
    });
  } catch (error: any) {
    logger.error('创建JD失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取JD列表
router.get('/', (req: Request, res: Response) => {
  try {
    const status = req.query.status as string | undefined;
    const location = req.query.location as string | undefined;
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;

    const { jds, total } = getJobDescriptions(status, location, page, pageSize);

    res.json({
      success: true,
      data: jds,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error: any) {
    logger.error('获取JD列表失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取JD详情
router.get('/:id', (req: Request, res: Response) => {
  try {
    const jdId = req.params.id;
    const jd = getJobDescription(jdId);

    if (!jd) {
      return res.status(404).json({ success: false, message: 'JD不存在' });
    }

    res.json({
      success: true,
      data: jd,
    });
  } catch (error: any) {
    logger.error('获取JD详情失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 更新JD
router.put('/:id', (req: Request, res: Response) => {
  try {
    const jdId = req.params.id;
    updateJobDescription(jdId, req.body);

    res.json({
      success: true,
      message: 'JD更新成功',
    });
  } catch (error: any) {
    logger.error('更新JD失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 删除JD
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const jdId = req.params.id;
    deleteJobDescription(jdId);

    res.json({
      success: true,
      message: 'JD删除成功',
    });
  } catch (error: any) {
    logger.error('删除JD失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 关闭职位招聘
router.post('/:id/close', (req: Request, res: Response) => {
  try {
    const jdId = req.params.id;
    updateJobDescription(jdId, { status: 'closed' });

    res.json({
      success: true,
      message: '职位已关闭',
    });
  } catch (error: any) {
    logger.error('关闭职位失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取某个JD的匹配候选人列表
router.get('/:jdId/matched-candidates', (req: Request, res: Response) => {
  try {
    const jdId = req.params.jdId;
    const minScore = req.query.minScore ? parseFloat(req.query.minScore as string) : undefined;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;

    const { resumes, total } = getMatchedResumesForJD(jdId, minScore, limit, offset);

    res.json({
      success: true,
      data: resumes,
      pagination: {
        total,
        limit,
        offset,
      },
    });
  } catch (error: any) {
    logger.error('获取匹配候选人失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
