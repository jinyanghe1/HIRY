/**
 * API 接口单元测试用例清单
 * 该文件会被 test/update-todo.js 读取并动态写入 TODO.md
 */

const API_CASES = [
  { id: 'config.get', method: 'GET', path: '/api/config', module: 'config', routePath: '/' },
  { id: 'config.testEmail', method: 'POST', path: '/api/config/test-email', module: 'config', routePath: '/test-email' },
  { id: 'config.testZoom', method: 'POST', path: '/api/config/test-zoom', module: 'config', routePath: '/test-zoom' },
  { id: 'config.putEmail', method: 'PUT', path: '/api/config/email', module: 'config', routePath: '/email' },
  { id: 'config.putZoom', method: 'PUT', path: '/api/config/zoom', module: 'config', routePath: '/zoom' },
  { id: 'config.putDeepseek', method: 'PUT', path: '/api/config/deepseek', module: 'config', routePath: '/deepseek' },
  { id: 'config.putWhisper', method: 'PUT', path: '/api/config/whisper', module: 'config', routePath: '/whisper' },
  { id: 'config.putAnythingLLM', method: 'PUT', path: '/api/config/anythingllm', module: 'config', routePath: '/anythingllm' },
  { id: 'config.testAnythingLLM', method: 'POST', path: '/api/config/test-anythingllm', module: 'config', routePath: '/test-anythingllm' },

  { id: 'resumes.list', method: 'GET', path: '/api/resumes', module: 'resumes', routePath: '/' },
  { id: 'resumes.detail', method: 'GET', path: '/api/resumes/:id', module: 'resumes', routePath: '/:id' },
  { id: 'resumes.fetch', method: 'POST', path: '/api/resumes/fetch', module: 'resumes', routePath: '/fetch' },
  { id: 'resumes.summarize', method: 'POST', path: '/api/resumes/:id/summarize', module: 'resumes', routePath: '/:id/summarize' },
  { id: 'resumes.batchSummarize', method: 'POST', path: '/api/resumes/batch-summarize', module: 'resumes', routePath: '/batch-summarize' },
  { id: 'resumes.batchUploadPdf', method: 'POST', path: '/api/resumes/batch-upload-pdf', module: 'resumes', routePath: '/batch-upload-pdf' },
  { id: 'resumes.jobStatus', method: 'GET', path: '/api/resumes/job/:jobId/status', module: 'resumes', routePath: '/job/:jobId/status' },
  { id: 'resumes.attachment', method: 'GET', path: '/api/resumes/:id/attachment', module: 'resumes', routePath: '/:id/attachment' },
  { id: 'resumes.updateStatus', method: 'PATCH', path: '/api/resumes/:id/status', module: 'resumes', routePath: '/:id/status' },
  { id: 'resumes.delete', method: 'DELETE', path: '/api/resumes/:id', module: 'resumes', routePath: '/:id' },
  { id: 'resumes.exportExcel', method: 'GET', path: '/api/resumes/export/excel', module: 'resumes', routePath: '/export/excel' },
  { id: 'resumes.compare', method: 'POST', path: '/api/resumes/compare', module: 'resumes', routePath: '/compare' },
  { id: 'resumes.import', method: 'POST', path: '/api/resumes/import', module: 'resumes', routePath: '/import' },

  { id: 'interviews.list', method: 'GET', path: '/api/interviews', module: 'interviews', routePath: '/' },
  { id: 'interviews.create', method: 'POST', path: '/api/interviews', module: 'interviews', routePath: '/' },
  { id: 'interviews.sendInvite', method: 'POST', path: '/api/interviews/:id/send-invite', module: 'interviews', routePath: '/:id/send-invite' },
  { id: 'interviews.update', method: 'PUT', path: '/api/interviews/:id', module: 'interviews', routePath: '/:id' },
  { id: 'interviews.delete', method: 'DELETE', path: '/api/interviews/:id', module: 'interviews', routePath: '/:id' },

  { id: 'transcription.upload', method: 'POST', path: '/api/transcription/upload', module: 'transcription', routePath: '/upload' },
  { id: 'transcription.get', method: 'GET', path: '/api/transcription/:id', module: 'transcription', routePath: '/:id' },
  { id: 'transcription.byInterview', method: 'GET', path: '/api/transcription/interview/:interviewId', module: 'transcription', routePath: '/interview/:interviewId' },
  { id: 'transcription.summary', method: 'POST', path: '/api/transcription/:id/summary', module: 'transcription', routePath: '/:id/summary' },
  { id: 'transcription.uploadWithAnythingLLM', method: 'POST', path: '/api/transcription/upload', module: 'transcription', routePath: '/upload' },

  { id: 'dashboard.stats', method: 'GET', path: '/api/dashboard/stats', module: 'dashboard', routePath: '/stats' },
  { id: 'activity.logs', method: 'GET', path: '/api/activity-logs', module: 'activityLog', routePath: '/' },
  { id: 'system.version', method: 'GET', path: '/api/system/version', module: 'system', routePath: '/version' },

  { id: 'skillTags.list', method: 'GET', path: '/api/skill-tags', module: 'skillTags', routePath: '/' },
  { id: 'skillTags.create', method: 'POST', path: '/api/skill-tags', module: 'skillTags', routePath: '/' },
  { id: 'skillTags.batch', method: 'POST', path: '/api/skill-tags/batch', module: 'skillTags', routePath: '/batch' },
  { id: 'skillTags.extract', method: 'POST', path: '/api/skill-tags/extract', module: 'skillTags', routePath: '/extract' },
  { id: 'skillTags.update', method: 'PUT', path: '/api/skill-tags/:id', module: 'skillTags', routePath: '/:id' },
  { id: 'skillTags.delete', method: 'DELETE', path: '/api/skill-tags/:id', module: 'skillTags', routePath: '/:id' },

  { id: 'evaluations.getByResume', method: 'GET', path: '/api/evaluations/:resumeId', module: 'evaluations', routePath: '/:resumeId' },
  { id: 'evaluations.add', method: 'POST', path: '/api/evaluations/:resumeId', module: 'evaluations', routePath: '/:resumeId' },
  { id: 'evaluations.deleteItem', method: 'DELETE', path: '/api/evaluations/item/:id', module: 'evaluations', routePath: '/item/:id' },
  { id: 'evaluations.stats', method: 'GET', path: '/api/evaluations', module: 'evaluations', routePath: '/' },

  { id: 'emailTemplates.list', method: 'GET', path: '/api/email-templates', module: 'emailTemplates', routePath: '/' },
  { id: 'emailTemplates.create', method: 'POST', path: '/api/email-templates', module: 'emailTemplates', routePath: '/' },
  { id: 'emailTemplates.update', method: 'PUT', path: '/api/email-templates/:id', module: 'emailTemplates', routePath: '/:id' },
  { id: 'emailTemplates.import', method: 'POST', path: '/api/email-templates/import', module: 'emailTemplates', routePath: '/import' },
  { id: 'emailTemplates.importMock', method: 'POST', path: '/api/email-templates/import-mock', module: 'emailTemplates', routePath: '/import-mock' },

  { id: 'jobDescriptions.create', method: 'POST', path: '/api/job-descriptions', module: 'jobDescriptions', routePath: '/' },
  { id: 'jobDescriptions.import', method: 'POST', path: '/api/job-descriptions/import', module: 'jobDescriptions', routePath: '/import' },
  { id: 'jobDescriptions.list', method: 'GET', path: '/api/job-descriptions', module: 'jobDescriptions', routePath: '/' },
  { id: 'jobDescriptions.detail', method: 'GET', path: '/api/job-descriptions/:id', module: 'jobDescriptions', routePath: '/:id' },
  { id: 'jobDescriptions.update', method: 'PUT', path: '/api/job-descriptions/:id', module: 'jobDescriptions', routePath: '/:id' },
  { id: 'jobDescriptions.matches', method: 'GET', path: '/api/job-descriptions/:id/matches', module: 'jobDescriptions', routePath: '/:id/matches' },
  { id: 'jobDescriptions.delete', method: 'DELETE', path: '/api/job-descriptions/:id', module: 'jobDescriptions', routePath: '/:id' },
];

module.exports = { API_CASES };
