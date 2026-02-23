/**
 * 转写路由
 */

import { Request, Response, Router } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import db from '../database';
import logger from '../logger';
import { getTranscriptionWithSummary, transcribeAudio } from '../services/transcription';

const router = Router();

// 配置文件上传
const uploadDir = path.resolve('./data/audio');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
    },
  }),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.mp3', '.mp4', '.wav', '.m4a', '.webm', '.ogg', '.flac'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`不支持的音频格式: ${ext}`));
    }
  },
});

// 上传录音并转写
router.post('/upload', upload.single('audio'), async (req: Request, res: Response) => {
  try {
    const { interviewId } = req.body;
    if (!interviewId) {
      return res.status(400).json({ success: false, message: '缺少面试 ID' });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: '未上传录音文件' });
    }

    const transcriptionId = await transcribeAudio(interviewId, req.file.path);
    res.json({ 
      success: true, 
      data: { transcriptionId },
      message: '转写任务已启动' 
    });
  } catch (error: any) {
    logger.error('上传转写失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取转写结果
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const result = await getTranscriptionWithSummary(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('获取转写结果失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取面试的所有转写记录
router.get('/interview/:interviewId', (req: Request, res: Response) => {
  try {
    const stmt = db.prepare('SELECT *, transcript AS text FROM transcriptions WHERE interview_id = ? ORDER BY created_at DESC');
    const records = (stmt.all(req.params.interviewId) as any[]).map(r => ({
      ...r,
      duration_seconds: r.duration_seconds || 0
    }));
    res.json({ success: true, data: records });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 生成面试纪要
router.post('/:id/summary', async (req: Request, res: Response) => {
  try {
    const result = await getTranscriptionWithSummary(req.params.id);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('生成面试纪要失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
