/**
 * HIRY 后端服务入口
 */

import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import rateLimit from 'express-rate-limit';
import cron from 'node-cron';
import path from 'path';

import { initializeDatabase } from './database';
import logger from './logger';
import activityLogRouter from './routes/activityLog';
import configRouter from './routes/config';
import dashboardRouter from './routes/dashboard';
import emailTemplateRouter from './routes/emailTemplates';
import emailsRouter from './routes/emails';
import evaluationRouter from './routes/evaluations';
import interviewRouter from './routes/interviews';
import jdRouter from './routes/jd';
import jobDescriptionRouter from './routes/jobDescriptions';
import resumeRouter from './routes/resumes';
import searchRouter from './routes/search';
import skillTagRouter from './routes/skillTags';
import systemRouter from './routes/system';
import transcriptionRouter from './routes/transcription';
import { fetchResumeEmails } from './services/email';

// 加载环境变量
const envFilePath = process.env.ENV_FILE_PATH;
if (envFilePath) {
  dotenv.config({ path: envFilePath });
} else {
  dotenv.config();
}

const app = express();
const PORT = process.env.PORT || 3001;

// 中间件
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// API 速率限制
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 分钟
  max: 100,
  message: { success: false, message: '请求过于频繁，请稍后再试' },
});
app.use('/api/', apiLimiter);

// 静态文件（前端构建产物）
app.use(express.static(path.join(__dirname, '../../client/dist')));

// API 路由
app.use('/api/config', configRouter);
app.use('/api/resumes', resumeRouter);
app.use('/api/interviews', interviewRouter);
app.use('/api/transcription', transcriptionRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/activity-logs', activityLogRouter);
app.use('/api/skill-tags', skillTagRouter);
app.use('/api/evaluations', evaluationRouter);
app.use('/api/email-templates', emailTemplateRouter);
app.use('/api/emails', emailsRouter);
app.use('/api/jd', jdRouter);
app.use('/api/job-descriptions', jobDescriptionRouter);
app.use('/api/resumes/search', searchRouter);
app.use('/api/system', systemRouter);

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ 
    success: true, 
    message: 'HIRY 服务运行中',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// API 404 处理
app.all('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API 接口不存在' });
});

// 前端路由回退（SPA）
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../../client/dist/index.html'));
});

// 全局错误处理
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('未捕获的错误', { error: err.message, stack: err.stack });
  res.status(500).json({ success: false, message: '服务器内部错误' });
});

// 初始化数据库并启动服务
try {
  initializeDatabase();
  logger.info('数据库初始化完成');
} catch (error: any) {
  logger.error('数据库初始化失败', { error: error.message });
  process.exit(1);
}

// 定时任务：每天早上8点抓取邮件
cron.schedule('0 8 * * *', async () => {
  logger.info('定时任务：开始抓取邮件');
  try {
    const count = await fetchResumeEmails();
    logger.info(`定时任务：抓取完成，共 ${count} 份简历`);
  } catch (error: any) {
    logger.error('定时任务：抓取邮件失败', { error: error.message });
  }
});

app.listen(PORT, () => {
  logger.info(`🚀 HIRY 服务已启动: http://localhost:${PORT}`);
});

export default app;
