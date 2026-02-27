import axios from 'axios';
import { API_ROUTES } from './api-routes';

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// 响应拦截器
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.message || error.message || '请求失败';
    return Promise.reject(new Error(message));
  }
);

// ========== 配置 API ==========
export const configApi = {
  getAll: () => api.get(API_ROUTES.CONFIG),
  updateEmail: (data: any) => api.put(`${API_ROUTES.CONFIG}/email`, data),
  updateZoom: (data: any) => api.put(`${API_ROUTES.CONFIG}/zoom`, data),
  updateDeepSeek: (data: any) => api.put(`${API_ROUTES.CONFIG}/deepseek`, data),
  updateWhisper: (data: any) => api.put(`${API_ROUTES.CONFIG}/whisper`, data),
  updateAnythingLLM: (data: any) => api.put(`${API_ROUTES.CONFIG}/anythingllm`, data),
  testEmail: () => api.post(`${API_ROUTES.CONFIG}/test-email`),
  testZoom: () => api.post(`${API_ROUTES.CONFIG}/test-zoom`),
  testAnythingLLM: () => api.post(`${API_ROUTES.CONFIG}/test-anythingllm`),
  getZoomOAuthUrl: (params: { clientId: string; redirectUri: string }) =>
    api.get(`${API_ROUTES.CONFIG}/zoom/oauth-url`, { params }),
  exchangeZoomToken: (data: { code: string }) =>
    api.post(`${API_ROUTES.CONFIG}/zoom/exchange-token`, data),
  disconnectZoom: () => api.post(`${API_ROUTES.CONFIG}/zoom/disconnect`),
  getZoomStatus: () => api.get(`${API_ROUTES.CONFIG}/zoom/status`),
};

// ========== 简历 API ==========
export const resumeApi = {
  getList: (params?: any) => api.get(API_ROUTES.RESUMES, { params }),
  getDetail: (id: string) => api.get(`${API_ROUTES.RESUMES}/${id}`),
  fetch: () => api.post(`${API_ROUTES.RESUMES}/fetch`),
  summarize: (id: string) => api.post(`${API_ROUTES.RESUMES}/${id}/summarize`),
  batchSummarize: (ids: string[], concurrency?: number) =>
    api.post(`${API_ROUTES.RESUMES}/batch-summarize`, { ids, concurrency }),
  updateStatus: (id: string, status: string) =>
    api.patch(`${API_ROUTES.RESUMES}/${id}/status`, { status }),
  delete: (id: string) => api.delete(`${API_ROUTES.RESUMES}/${id}`),
  batchDelete: (ids: string[]) => api.post(`${API_ROUTES.RESUMES}/batch-delete`, { ids }),
  exportExcel: (params?: any) =>
    api.get(`${API_ROUTES.RESUMES}/export/excel`, {
      params,
      responseType: 'blob',
      headers: { Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    } as any),
  compare: (ids: string[]) => api.post(`${API_ROUTES.RESUMES}/compare`, { ids }),
  import: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`${API_ROUTES.RESUMES}/import`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  updateBasicInfo: (id: string, data: {
    candidate_name?: string;
    email?: string;
    phone?: string;
    position?: string;
    department?: string;
    education?: string;
    experience_years?: number;
    salary_min?: number;
    salary_max?: number;
  }) => api.patch(`${API_ROUTES.RESUMES}/${id}/basic-info`, data),
  batchUploadPdf: (files: File[], department: string = '') => {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    if (department) formData.append('department', department);
    return api.post(`${API_ROUTES.RESUMES}/batch-upload-pdf`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 180000,
    });
  },
};

// ========== 面试 API ==========
export const interviewApi = {
  getList: (params?: any) => api.get(API_ROUTES.INTERVIEWS.ROOT, { params }),
  create: (data: any) => api.post(API_ROUTES.INTERVIEWS.ROOT, data),
  update: (id: string, data: any) => api.put(`${API_ROUTES.INTERVIEWS.ROOT}/${id}`, data),
  sendInvite: (id: string) => api.post(`${API_ROUTES.INTERVIEWS.ROOT}/${id}/send-invite`),
  delete: (id: string) => api.delete(`${API_ROUTES.INTERVIEWS.ROOT}/${id}`),
  // F22: 二轮入选与评价相关的新 API
  batchEnterSecondRound: (interview_ids: string[]) =>
    api.patch(API_ROUTES.INTERVIEWS.BATCH_ENTER_SECOND_ROUND, { interview_ids }),
  batchDeleteNonSecondRound: () =>
    api.post(API_ROUTES.INTERVIEWS.BATCH_DELETE_NON_SECOND_ROUND),
  getEvaluation: (id: string) =>
    api.get(`${API_ROUTES.INTERVIEWS.ROOT}/${id}/evaluation`),
  saveEvaluation: (id: string, data: any) =>
    api.post(`${API_ROUTES.INTERVIEWS.ROOT}/${id}/evaluation`, data),
  getBatchCCInfo: (interview_ids: string[]) =>
    api.get(API_ROUTES.INTERVIEWS.BATCH_CC_INFO, {
      params: { interview_ids: interview_ids.join(',') }
    }),
};

// ========== 转写 API ==========
export const transcriptionApi = {
  upload: (interviewId: string, file: File) => {
    const formData = new FormData();
    formData.append('interviewId', interviewId);
    formData.append('audio', file);
    return api.post(`${API_ROUTES.TRANSCRIPTION}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000, // 2分钟超时
    });
  },
  get: (id: string) => api.get(`${API_ROUTES.TRANSCRIPTION}/${id}`),
  getByInterview: (interviewId: string) => api.get(`${API_ROUTES.TRANSCRIPTION}/interview/${interviewId}`),
  generateSummary: (id: string) => api.post(`${API_ROUTES.TRANSCRIPTION}/${id}/summary`),
};

// ========== 仪表盘 API ==========
export const dashboardApi = {
  getStats: () => api.get(`${API_ROUTES.DASHBOARD}/stats`),
};

// ========== JD API ==========
export const jobDescriptionApi = {
  getList: (params?: any) => api.get(API_ROUTES.JOB_DESCRIPTIONS, { params }),
  getDetail: (id: string) => api.get(`${API_ROUTES.JOB_DESCRIPTIONS}/${id}`),
  createByText: (data: { title: string; content: string }) => api.post(API_ROUTES.JOB_DESCRIPTIONS, data),
  importFiles: (files: File[]) => {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    return api.post(`${API_ROUTES.JOB_DESCRIPTIONS}/import`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 180000,
    });
  },
  update: (id: string, data: { title?: string; content?: string }) => api.put(`${API_ROUTES.JOB_DESCRIPTIONS}/${id}`, data),
  delete: (id: string) => api.delete(`${API_ROUTES.JOB_DESCRIPTIONS}/${id}`),
  getMatches: (id: string, params?: any) => api.get(`${API_ROUTES.JOB_DESCRIPTIONS}/${id}/matches`, { params }),
};

// ========== 活动日志 API ==========
export const activityLogApi = {
  getList: (params?: any) => api.get(API_ROUTES.ACTIVITY_LOGS, { params }),
};

// ========== 技能标签 API (F6) ==========
export const skillTagApi = {
  getAll: (params?: any) => api.get(API_ROUTES.SKILL_TAGS, { params }),
  create: (data: any) => api.post(API_ROUTES.SKILL_TAGS, data),
  batchCreate: (tags: any[]) => api.post(`${API_ROUTES.SKILL_TAGS}/batch`, { tags }),
  extract: () => api.post(`${API_ROUTES.SKILL_TAGS}/extract`),
  update: (id: number, data: any) => api.put(`${API_ROUTES.SKILL_TAGS}/${id}`, data),
  delete: (id: number) => api.delete(`${API_ROUTES.SKILL_TAGS}/${id}`),
};

// ========== 候选人评价 API (F7) ==========
export const evaluationApi = {
  getByResume: (resumeId: string) => api.get(`${API_ROUTES.EVALUATIONS}/${resumeId}`),
  getStats: () => api.get(API_ROUTES.EVALUATIONS),
  add: (resumeId: string, data: any) => api.post(`${API_ROUTES.EVALUATIONS}/${resumeId}`, data),
  delete: (id: number) => api.delete(`${API_ROUTES.EVALUATIONS}/item/${id}`),
};

// ========== 邮件模板 API (F8) ==========
export const emailTemplateApi = {
  getList: (params?: any) => api.get(API_ROUTES.EMAIL_TEMPLATES, { params }),
  create: (data: any) => api.post(API_ROUTES.EMAIL_TEMPLATES, data),
  update: (id: number, data: any) => api.put(`${API_ROUTES.EMAIL_TEMPLATES}/${id}`, data),
  import: (templates: any[]) => api.post(`${API_ROUTES.EMAIL_TEMPLATES}/import`, { templates }),
  importMock: () => api.post(`${API_ROUTES.EMAIL_TEMPLATES}/import-mock`),
};

export default api;
