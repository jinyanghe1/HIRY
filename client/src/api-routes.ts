/**
 * API 路径常量 - 单一事实源
 * 所有后端 API 路径统一在此定义，避免硬编码字符串散落各组件。
 */

export const API_ROUTES = {
  CONFIG: '/config',
  RESUMES: '/resumes',
  INTERVIEWS: '/interviews',
  TRANSCRIPTION: '/transcription',
  DASHBOARD: '/dashboard',
  JOB_DESCRIPTIONS: '/job-descriptions',
  ACTIVITY_LOGS: '/activity-logs',
  SKILL_TAGS: '/skill-tags',
  EVALUATIONS: '/evaluations',
  EMAIL_TEMPLATES: '/email-templates',
  EMAILS: '/emails',
  AGGREGATE: '/resumes/aggregate',
} as const;
