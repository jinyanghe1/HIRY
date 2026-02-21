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
  updateOpenAI: (data: any) => api.put('/config/openai', data),
  testEmail: () => api.post('/config/test-email'),
  testZoom: () => api.post('/config/test-zoom'),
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

export default api;
