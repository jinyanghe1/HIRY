/**
 * 前端路由常量 - 单一事实源
 * 所有页面路由路径统一在此定义，避免硬编码字符串散落各组件。
 */

export const APP_ROUTES = {
  ROOT: '/',
  DASHBOARD: '/dashboard',
  RESUMES: '/resumes',
  RESUME_DETAIL: (id: string) => `/resumes/${id}`,
  RESUME_DETAIL_PATTERN: '/resumes/:id',
  INTERVIEWS: '/interviews',
  MEETING_NOTES: '/meeting-notes',
  SKILL_TAGS: '/skill-tags',
  EMAIL_SEND: '/email/send',
  EMAIL_SEND_ALIAS: '/emails/send',
  SETTINGS: '/settings',
  ZOOM_CALLBACK: '/settings/zoom/callback',
  NOT_FOUND: '*',
} as const;

export const APP_ROUTE_PATHS = [
  APP_ROUTES.ROOT,
  APP_ROUTES.DASHBOARD,
  APP_ROUTES.RESUMES,
  APP_ROUTES.RESUME_DETAIL_PATTERN,
  APP_ROUTES.INTERVIEWS,
  APP_ROUTES.MEETING_NOTES,
  APP_ROUTES.SKILL_TAGS,
  APP_ROUTES.SETTINGS,
  APP_ROUTES.ZOOM_CALLBACK,
  APP_ROUTES.EMAIL_SEND,
  APP_ROUTES.EMAIL_SEND_ALIAS,
  APP_ROUTES.NOT_FOUND,
] as const;

export function toRelativePath(path: string): string {
  return path.startsWith('/') ? path.slice(1) : path;
}
