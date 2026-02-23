import axios from 'axios';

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
  getAll: () => api.get('/config'),
  updateEmail: (data: any) => api.put('/config/email', data),
  updateZoom: (data: any) => api.put('/config/zoom', data),
  updateDeepSeek: (data: any) => api.put('/config/deepseek', data),
  updateWhisper: (data: any) => api.put('/config/whisper', data),
  updateAnythingLLM: (data: any) => api.put('/config/anythingllm', data),
  testEmail: () => api.post('/config/test-email'),
  testZoom: () => api.post('/config/test-zoom'),
  testAnythingLLM: () => api.post('/config/test-anythingllm'),
};

// ========== 简历 API ==========
export const resumeApi = {
  getList: (params?: any) => api.get('/resumes', { params }),
  getDetail: (id: string) => api.get(`/resumes/${id}`),
  fetch: () => api.post('/resumes/fetch'),
  summarize: (id: string) => api.post(`/resumes/${id}/summarize`),
  batchSummarize: (ids: string[], concurrency?: number) => 
    api.post('/resumes/batch-summarize', { ids, concurrency }),
  updateStatus: (id: string, status: string) => 
    api.patch(`/resumes/${id}/status`, { status }),
  delete: (id: string) => api.delete(`/resumes/${id}`),
  exportExcel: (params?: any) =>
    api.get('/resumes/export/excel', {
      params,
      responseType: 'blob',
      headers: { Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    } as any),
  compare: (ids: string[]) => api.post('/resumes/compare', { ids }),
  import: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/resumes/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  batchUploadPdf: (files: File[], department: string = '') => {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    if (department) formData.append('department', department);
    return api.post('/resumes/batch-upload-pdf', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 180000,
    });
  },
};

// ========== 面试 API ==========
export const interviewApi = {
  getList: (params?: any) => api.get('/interviews', { params }),
  create: (data: any) => api.post('/interviews', data),
  update: (id: string, data: any) => api.put(`/interviews/${id}`, data),
  sendInvite: (id: string) => api.post(`/interviews/${id}/send-invite`),
  delete: (id: string) => api.delete(`/interviews/${id}`),
};

// ========== 转写 API ==========
export const transcriptionApi = {
  upload: (interviewId: string, file: File) => {
    const formData = new FormData();
    formData.append('interviewId', interviewId);
    formData.append('audio', file);
    return api.post('/transcription/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000, // 2分钟超时
    });
  },
  get: (id: string) => api.get(`/transcription/${id}`),
  getByInterview: (interviewId: string) => api.get(`/transcription/interview/${interviewId}`),
  generateSummary: (id: string) => api.post(`/transcription/${id}/summary`),
};

// ========== 仪表盘 API ==========
export const dashboardApi = {
  getStats: () => api.get('/dashboard/stats'),
};

// ========== JD API ==========
export const jobDescriptionApi = {
  getList: (params?: any) => api.get('/job-descriptions', { params }),
  getDetail: (id: string) => api.get(`/job-descriptions/${id}`),
  createByText: (data: { title: string; content: string }) => api.post('/job-descriptions', data),
  importFiles: (files: File[]) => {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    return api.post('/job-descriptions/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 180000,
    });
  },
  update: (id: string, data: { title?: string; content?: string }) => api.put(`/job-descriptions/${id}`, data),
  delete: (id: string) => api.delete(`/job-descriptions/${id}`),
  getMatches: (id: string, params?: any) => api.get(`/job-descriptions/${id}/matches`, { params }),
};

// ========== 活动日志 API ==========
export const activityLogApi = {
  getList: (params?: any) => api.get('/activity-logs', { params }),
};

// ========== 技能标签 API (F6) ==========
export const skillTagApi = {
  getAll: (params?: any) => api.get('/skill-tags', { params }),
  create: (data: any) => api.post('/skill-tags', data),
  batchCreate: (tags: any[]) => api.post('/skill-tags/batch', { tags }),
  extract: () => api.post('/skill-tags/extract'),
  update: (id: number, data: any) => api.put(`/skill-tags/${id}`, data),
  delete: (id: number) => api.delete(`/skill-tags/${id}`),
};

// ========== 候选人评价 API (F7) ==========
export const evaluationApi = {
  getByResume: (resumeId: string) => api.get(`/evaluations/${resumeId}`),
  getStats: () => api.get('/evaluations'),
  add: (resumeId: string, data: any) => api.post(`/evaluations/${resumeId}`, data),
  delete: (id: number) => api.delete(`/evaluations/item/${id}`),
};

// ========== 邮件模板 API (F8) ==========
export const emailTemplateApi = {
  getList: (params?: any) => api.get('/email-templates', { params }),
  create: (data: any) => api.post('/email-templates', data),
  update: (id: number, data: any) => api.put(`/email-templates/${id}`, data),
  import: (templates: any[]) => api.post('/email-templates/import', { templates }),
  importMock: () => api.post('/email-templates/import-mock'),
};

export default api;
