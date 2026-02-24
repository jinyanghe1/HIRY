/**
 * API 路由挂载清单 - 单一事实源
 * 新增接口只需在此清单中添加一行，server/src/index.ts 负责加载与中间件。
 *
 * ⚠️ 顺序重要：具体路径（如 /api/resumes/search）必须在通配路径（如 /api/resumes）之前，
 *    否则动态参数 /:id 会拦截后续子路径。
 */

import { RequestHandler, Router } from 'express';
import logger from '../logger';

import activityLogRouter from './activityLog';
import aggregateRouter from './aggregate';
import configRouter from './config';
import dashboardRouter from './dashboard';
import emailTemplateRouter from './emailTemplates';
import emailsRouter from './emails';
import evaluationRouter from './evaluations';
import interviewRouter from './interviews';
import jdRouter from './jd';
import jobDescriptionRouter from './jobDescriptions';
import resumeRouter from './resumes';
import searchRouter from './search';
import skillTagRouter from './skillTags';
import systemRouter from './system';
import transcriptionRouter from './transcription';

interface RouteEntry {
  path: string;
  router: Router;
  middleware?: RequestHandler[];
  deprecated?: boolean;
}

const jdDeprecationMiddleware: RequestHandler = (req, _res, next) => {
  logger.warn(`Deprecated: /api/jd${req.path} → use /api/job-descriptions${req.path}`);
  next();
};

/**
 * API 路由挂载清单（按挂载顺序排列）
 */
export const API_MOUNT_TABLE: RouteEntry[] = [
  { path: '/api/config',              router: configRouter },
  // resumes 子路径必须在 /api/resumes 之前
  { path: '/api/resumes/search',      router: searchRouter },
  { path: '/api/resumes/aggregate',   router: aggregateRouter },
  { path: '/api/resumes',             router: resumeRouter },
  { path: '/api/interviews',          router: interviewRouter },
  { path: '/api/transcription',       router: transcriptionRouter },
  { path: '/api/dashboard',           router: dashboardRouter },
  { path: '/api/activity-logs',       router: activityLogRouter },
  { path: '/api/skill-tags',          router: skillTagRouter },
  { path: '/api/evaluations',         router: evaluationRouter },
  { path: '/api/email-templates',     router: emailTemplateRouter },
  { path: '/api/emails',              router: emailsRouter },
  { path: '/api/jd',                  router: jdRouter, middleware: [jdDeprecationMiddleware], deprecated: true },
  { path: '/api/job-descriptions',    router: jobDescriptionRouter },
  { path: '/api/system',              router: systemRouter },
];

export default API_MOUNT_TABLE;
