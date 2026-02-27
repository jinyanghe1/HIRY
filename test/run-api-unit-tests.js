/**
 * API 单元测试执行脚本
 * 设计目标：
 * 1) 不启动 HTTP 端口，直接调用 Express route handler（单元测试粒度）
 * 2) 覆盖 server/src/routes 下所有已实现接口
 * 3) 输出 test/report.json，供 TODO.md 动态展示脚本读取
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { API_CASES } = require('./api-cases');

function nowISO() {
  return new Date().toISOString();
}

function makeRes() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    sent: undefined,
    downloadedFilePath: '',
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(key, value) {
      this.headers[key] = value;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    send(payload) {
      this.sent = payload;
      return this;
    },
    download(filePath, filename, cb) {
      this.downloadedFilePath = filePath;
      this.setHeader('Content-Disposition', `attachment; filename=${filename}`);
      this.sent = fs.readFileSync(filePath);
      if (typeof cb === 'function') cb();
      return this;
    },
  };
}

function getRouteHandler(router, method, routePath) {
  const layer = router.stack.find(
    (item) =>
      item &&
      item.route &&
      item.route.path === routePath &&
      item.route.methods &&
      item.route.methods[String(method).toLowerCase()]
  );
  if (!layer) {
    throw new Error(`Route not found: ${method.toUpperCase()} ${routePath}`);
  }
  // 取最后一个 handler，跳过 multer 等中间件
  return layer.route.stack[layer.route.stack.length - 1].handle;
}

async function callRoute(router, method, routePath, { body = {}, query = {}, params = {}, file, files } = {}) {
  const handler = getRouteHandler(router, method, routePath);
  const req = { body, query, params, file, files };
  const res = makeRes();
  const maybePromise = handler(req, res, () => undefined);
  if (maybePromise && typeof maybePromise.then === 'function') {
    await maybePromise;
  }
  return res;
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

async function run() {
  const root = path.resolve(__dirname, '..');
  const reportPath = path.join(root, 'test', 'report.json');
  const tempDbDir = path.join('/tmp', `hiry-api-unit-${Date.now()}`);
  ensureDir(tempDbDir);
  const dbPath = path.join(tempDbDir, 'test.db');
  process.env.DB_PATH = dbPath;

  const dbModule = require(path.join(root, 'server', 'dist', 'database.js'));
  const db = dbModule.default;
  dbModule.initializeDatabase();

  const routers = {
    config: require(path.join(root, 'server', 'dist', 'routes', 'config.js')).default,
    resumes: require(path.join(root, 'server', 'dist', 'routes', 'resumes.js')).default,
    interviews: require(path.join(root, 'server', 'dist', 'routes', 'interviews.js')).default,
    transcription: require(path.join(root, 'server', 'dist', 'routes', 'transcription.js')).default,
    search: require(path.join(root, 'server', 'dist', 'routes', 'search.js')).default,
    aggregate: require(path.join(root, 'server', 'dist', 'routes', 'aggregate.js')).default,
    dashboard: require(path.join(root, 'server', 'dist', 'routes', 'dashboard.js')).default,
    activityLog: require(path.join(root, 'server', 'dist', 'routes', 'activityLog.js')).default,
    system: require(path.join(root, 'server', 'dist', 'routes', 'system.js')).default,
    skillTags: require(path.join(root, 'server', 'dist', 'routes', 'skillTags.js')).default,
    evaluations: require(path.join(root, 'server', 'dist', 'routes', 'evaluations.js')).default,
    emailTemplates: require(path.join(root, 'server', 'dist', 'routes', 'emailTemplates.js')).default,
    emails: require(path.join(root, 'server', 'dist', 'routes', 'emails.js')).default,
    jobDescriptions: require(path.join(root, 'server', 'dist', 'routes', 'jobDescriptions.js')).default,
  };

  const emailService = require(path.join(root, 'server', 'dist', 'services', 'email.js'));

  const ids = {
    resume1: '1001',
    resume2: '1002',
    interview1: '',
    interview2: 'interview_unit_2',
    transcription1: 'transcription_unit_1',
    skillTag1: 0,
    evaluation1: 0,
    template1: 0,
    batchJob1: '',
    jd1: '',
    jd2: '',
    highLoadResumeIds: [],
  };

  // 准备基础数据
  db.prepare(`
    INSERT INTO resumes (
      id, candidate_name, email, phone, position, salary_min, salary_max, experience_years,
      skills, education, raw_content, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `).run(
    ids.resume1,
    '单元测试候选人A',
    'a@example.com',
    '13800138000',
    '前端工程师',
    20000,
    30000,
    4,
    JSON.stringify(['React', 'TypeScript']),
    '本科',
    '测试简历A内容',
    'new'
  );
  db.prepare(`
    INSERT INTO resumes (
      id, candidate_name, email, phone, position, salary_min, salary_max, experience_years,
      skills, education, raw_content, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `).run(
    ids.resume2,
    '单元测试候选人B',
    'b@example.com',
    '13900139000',
    '后端工程师',
    25000,
    35000,
    5,
    JSON.stringify(['Node.js', 'SQL']),
    '硕士',
    '测试简历B内容',
    'new'
  );

  db.prepare(`
    INSERT INTO interviews (
      id, resume_id, candidate_name, candidate_email, scheduled_at, duration_minutes, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    ids.interview2,
    ids.resume1,
    '单元测试候选人A',
    'a@example.com',
    new Date(Date.now() + 3600_000).toISOString(),
    60,
    'completed',
    '用于转写接口测试'
  );

  db.prepare(`
    INSERT INTO transcriptions (
      id, interview_id, audio_path, transcript, summary, highlights, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `).run(
    ids.transcription1,
    ids.interview2,
    '/tmp/mock-audio.wav',
    '这是一段测试转写内容',
    JSON.stringify({ summary: '测试纪要', recommendation: '待定' }),
    JSON.stringify([]),
    'completed'
  );

  const testResults = [];

  async function runCase(id, fn) {
    const startedAt = Date.now();
    try {
      const detail = await fn();
      testResults.push({
        id,
        pass: true,
        durationMs: Date.now() - startedAt,
        detail,
      });
    } catch (error) {
      testResults.push({
        id,
        pass: false,
        durationMs: Date.now() - startedAt,
        detail: { error: error.message || String(error) },
      });
    }
  }

  async function runConcurrent(times, worker) {
    const tasks = Array.from({ length: times }, (_, index) => worker(index));
    return Promise.all(tasks);
  }

  // config
  await runCase('config.get', async () => {
    const res = await callRoute(routers.config, 'get', '/');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode };
  });

  await runCase('config.testEmail', async () => {
    const res = await callRoute(routers.config, 'post', '/test-email');
    assert.equal(res.statusCode, 200);
    assert.equal(typeof res.body.success, 'boolean');
    return { statusCode: res.statusCode, success: res.body.success };
  });

  await runCase('config.testZoom', async () => {
    const res = await callRoute(routers.config, 'post', '/test-zoom');
    assert.equal(res.statusCode, 200);
    assert.equal(typeof res.body.success, 'boolean');
    return { statusCode: res.statusCode, success: res.body.success };
  });

  await runCase('config.putEmail', async () => {
    const res = await callRoute(routers.config, 'put', '/email', {
      body: {
        imapHost: 'imap.example.com',
        imapPort: 993,
        imapUser: 'hr@example.com',
        imapPassword: 'secret',
        smtpHost: 'smtp.example.com',
        smtpPort: 587,
        smtpUser: 'hr@example.com',
        smtpPassword: 'secret',
      },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode };
  });

  await runCase('config.putZoom', async () => {
    const res = await callRoute(routers.config, 'put', '/zoom', {
      body: {
        accountId: 'acc-001',
        clientId: 'cid-001',
        clientSecret: 'csecret-001',
        userId: 'me',
      },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode };
  });

  await runCase('config.putDeepseek', async () => {
    const res = await callRoute(routers.config, 'put', '/deepseek', {
      body: { apiKey: 'sk-mock-deepseek', model: 'deepseek-chat', baseUrl: 'https://api.deepseek.com' },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  await runCase('config.putDeepseek.missingKey', async () => {
    const res = await callRoute(routers.config, 'put', '/deepseek', {
      body: { model: 'deepseek-chat' },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('config.putWhisper', async () => {
    const res = await callRoute(routers.config, 'put', '/whisper', {
      body: { apiKey: 'sk-mock-openai', baseUrl: 'https://api.openai.com/v1' },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  await runCase('config.putAnythingLLM', async () => {
    const res = await callRoute(routers.config, 'put', '/anythingllm', {
      body: { apiKey: 'sk-mock-anythingllm', baseUrl: 'http://127.0.0.1:3002' },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode };
  });

  await runCase('config.testAnythingLLM', async () => {
    // 使用一个不可达地址触发可控失败（不依赖外部服务）
    db.prepare(`UPDATE config SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = 'anythingllm'`).run(
      JSON.stringify({ apiKey: 'sk-mock-anythingllm', baseUrl: 'http://127.0.0.1:1' })
    );
    const res = await callRoute(routers.config, 'post', '/test-anythingllm');
    assert.equal(res.statusCode, 200);
    assert.equal(typeof res.body.success, 'boolean');
    return { statusCode: res.statusCode, success: res.body.success, message: res.body.message };
  });

  // Zoom OAuth routes
  await runCase('config.zoomOAuthUrl', async () => {
    const res = await callRoute(routers.config, 'get', '/zoom/oauth-url', {
      query: { clientId: 'test_cid', redirectUri: 'http://localhost:3000/callback' },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.url.includes('zoom.us/oauth/authorize'));
    return { statusCode: res.statusCode, url: res.body.data.url.substring(0, 50) + '...' };
  });

  await runCase('config.zoomOAuthUrl.missingParams', async () => {
    const res = await callRoute(routers.config, 'get', '/zoom/oauth-url', { query: {} });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('config.zoomExchangeToken', async () => {
    // 缺少 code 应返回 400
    const res = await callRoute(routers.config, 'post', '/zoom/exchange-token', {
      body: {},
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('config.zoomDisconnect', async () => {
    const res = await callRoute(routers.config, 'post', '/zoom/disconnect');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode };
  });

  await runCase('config.zoomStatus', async () => {
    const res = await callRoute(routers.config, 'get', '/zoom/status');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok('mode' in res.body.data);
    assert.ok('connected' in res.body.data);
    return { statusCode: res.statusCode, data: res.body.data };
  });

  // resumes
  await runCase('resumes.list', async () => {
    const res = await callRoute(routers.resumes, 'get', '/', { query: { page: '1', pageSize: '10' } });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    return { statusCode: res.statusCode, count: res.body.data.length };
  });

  await runCase('resumes.list.invalidPagination', async () => {
    const res = await callRoute(routers.resumes, 'get', '/', {
      query: { page: '-9', pageSize: '999', sortBy: 'drop_table', sortOrder: 'invalid' },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.pagination.page, 1);
    assert.equal(res.body.pagination.pageSize, 100);
    return { statusCode: res.statusCode, page: res.body.pagination.page, pageSize: res.body.pagination.pageSize };
  });

  await runCase('resumes.detail', async () => {
    const res = await callRoute(routers.resumes, 'get', '/:id', { params: { id: ids.resume1 } });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode, id: res.body.data.id };
  });

  await runCase('resumes.fetch', async () => {
    // 为避免真实网络调用，清理 email 配置，触发可控失败路径
    db.prepare(`DELETE FROM config WHERE key = 'email'`).run();
    const res = await callRoute(routers.resumes, 'post', '/fetch');
    assert.equal(res.statusCode, 500);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('resumes.summarize', async () => {
    // 清理 deepseek 配置，触发可控失败路径（不发起外部请求）
    db.prepare(`DELETE FROM config WHERE key = 'deepseek'`).run();
    const res = await callRoute(routers.resumes, 'post', '/:id/summarize', { params: { id: ids.resume1 } });
    assert.equal(res.statusCode, 500);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('resumes.batchSummarize', async () => {
    const res = await callRoute(routers.resumes, 'post', '/batch-summarize', {
      body: { ids: [ids.resume1, ids.resume2] },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data.failed));
    return { statusCode: res.statusCode, failed: res.body.data.failed.length };
  });

  await runCase('resumes.batchUploadPdf', async () => {
    const res = await callRoute(routers.resumes, 'post', '/batch-upload-pdf', {
      body: { department: '越南' },
      files: {
        files: [
          {
            originalname: 'resume-a.pdf',
            buffer: Buffer.from('%PDF-1.4 fake-a'),
            mimetype: 'application/pdf',
          },
          {
            originalname: 'resume-b.pdf',
            buffer: Buffer.from('%PDF-1.4 fake-b'),
            mimetype: 'application/pdf',
          },
        ]
      },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.jobId);
    ids.batchJob1 = res.body.data.jobId;
    return { statusCode: res.statusCode, jobId: ids.batchJob1, totalFiles: res.body.data.totalFiles };
  });

  await runCase('resumes.batchUploadPdf.fileFieldAlias', async () => {
    const res = await callRoute(routers.resumes, 'post', '/batch-upload-pdf', {
      body: { department: '越南' },
      files: {
        file: [
          {
            originalname: 'resume-c.pdf',
            buffer: Buffer.from('%PDF-1.4 fake-c'),
            mimetype: 'application/pdf',
          },
        ]
      },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.totalFiles, 1);
    return { statusCode: res.statusCode, totalFiles: res.body.data.totalFiles };
  });

  await runCase('resumes.batchUploadPdf.fileFieldBracketAlias', async () => {
    const res = await callRoute(routers.resumes, 'post', '/batch-upload-pdf', {
      body: { department: '越南' },
      files: {
        'files[]': [
          {
            originalname: 'resume-d.pdf',
            buffer: Buffer.from('%PDF-1.4 fake-d'),
            mimetype: 'application/pdf',
          },
        ]
      },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.totalFiles, 1);
    return { statusCode: res.statusCode, totalFiles: res.body.data.totalFiles };
  });

  await runCase('resumes.batchUploadPdf.unexpectedField', async () => {
    // 这里的测试验证 handler 的 fallback 逻辑（空文件列表）
    // 真实的 MulterError 是由 middleware 抛出的，这里因为跳过了 middleware 所以测试的是
    // "如果没有正确字段名的文件传递给 handler，handler 应报错 '请上传至少一个PDF文件'"
    const res = await callRoute(routers.resumes, 'post', '/batch-upload-pdf', {
      body: { department: '越南' },
      files: {
        upload: [
          {
            originalname: 'resume-e.pdf',
            buffer: Buffer.from('%PDF-1.4 fake-e'),
            mimetype: 'application/pdf',
          },
        ]
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('resumes.batchUploadPdf.invalidDepartment', async () => {
    const res = await callRoute(routers.resumes, 'post', '/batch-upload-pdf', {
      body: { department: '火星基地' },
      files: {
        files: [
          {
            originalname: 'resume-x.pdf',
            buffer: Buffer.from('%PDF-1.4 fake-x'),
            mimetype: 'application/pdf',
          },
        ]
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('resumes.batchUploadPdf.emptyFiles', async () => {
    const res = await callRoute(routers.resumes, 'post', '/batch-upload-pdf', {
      body: { department: '越南' },
      files: { files: [] },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('resumes.jobStatus', async () => {
    const res = await callRoute(routers.resumes, 'get', '/job/:jobId/status', {
      params: { jobId: ids.batchJob1 },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.jobId, ids.batchJob1);
    return { statusCode: res.statusCode, status: res.body.data.status };
  });

  await runCase('resumes.jobStatus.notFound', async () => {
    const res = await callRoute(routers.resumes, 'get', '/job/:jobId/status', {
      params: { jobId: 'job-not-exists' },
    });
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('resumes.attachment', async () => {
    const attachmentPath = path.join('/tmp', `resume-attachment-${Date.now()}.pdf`);
    const attachmentBuffer = Buffer.from('%PDF-1.4 unit-attachment');
    fs.writeFileSync(attachmentPath, attachmentBuffer);
    db.prepare(`
      UPDATE resumes
      SET attachment_filename = ?, attachment_path = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run('unit-attachment.pdf', attachmentPath, ids.resume1);

    const res = await callRoute(routers.resumes, 'get', '/:id/attachment', {
      params: { id: ids.resume1 },
    });
    assert.equal(res.statusCode, 200);
    assert.ok(Buffer.isBuffer(res.sent));
    assert.ok(res.sent.length > 0);
    return { statusCode: res.statusCode, bytes: res.sent.length };
  });

  await runCase('resumes.updateStatus', async () => {
    const res = await callRoute(routers.resumes, 'patch', '/:id/status', {
      params: { id: ids.resume1 },
      body: { status: 'reviewed' },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  await runCase('resumes.exportExcel', async () => {
    const res = await callRoute(routers.resumes, 'get', '/export/excel');
    assert.equal(res.statusCode, 200);
    assert.ok(Buffer.isBuffer(res.sent));
    return { statusCode: res.statusCode, bytes: res.sent.length };
  });

  await runCase('resumes.compare', async () => {
    const res = await callRoute(routers.resumes, 'post', '/compare', {
      body: { ids: [ids.resume1, ids.resume2] },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode, candidates: res.body.data.candidates.length };
  });

  await runCase('resumes.compare.invalidCount', async () => {
    const res = await callRoute(routers.resumes, 'post', '/compare', {
      body: { ids: [ids.resume1] },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('resumes.import', async () => {
    const fileData = Buffer.from(
      JSON.stringify([
        {
          姓名: '导入候选人',
          邮箱: 'import@example.com',
          职位: '测试工程师',
          工作年限: 2,
          技能: 'Test,Automation',
        },
      ]),
      'utf-8'
    );
    const res = await callRoute(routers.resumes, 'post', '/import', {
      file: { originalname: 'mock.json', buffer: fileData },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode, imported: res.body.data.imported };
  });

  await runCase('resumes.import.unsupportedFormat', async () => {
    const res = await callRoute(routers.resumes, 'post', '/import', {
      file: { originalname: 'mock.unsupported', buffer: Buffer.from('binary-data', 'utf-8') },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('resumes.delete', async () => {
    const res = await callRoute(routers.resumes, 'delete', '/:id', {
      params: { id: ids.resume2 },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  // interviews
  await runCase('interviews.list', async () => {
    const res = await callRoute(routers.interviews, 'get', '/');
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode, total: res.body.pagination.total };
  });

  await runCase('interviews.create.missingRequired', async () => {
    const res = await callRoute(routers.interviews, 'post', '/', {
      body: { resumeId: ids.resume1 },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('interviews.create', async () => {
    // 清理 zoom 配置，避免外部请求；路由会降级继续创建
    db.prepare(`DELETE FROM config WHERE key = 'zoom'`).run();
    const res = await callRoute(routers.interviews, 'post', '/', {
      body: {
        resumeId: ids.resume1,
        scheduledAt: new Date(Date.now() + 7200_000).toISOString(),
        durationMinutes: 45,
        notes: 'unit-test',
      },
    });
    assert.equal(res.statusCode, 200);
    ids.interview1 = res.body.data.id;
    assert.ok(ids.interview1);
    return { statusCode: res.statusCode, interviewId: ids.interview1 };
  });

  await runCase('interviews.sendInvite', async () => {
    // 清理 email 配置，触发可控失败路径
    db.prepare(`DELETE FROM config WHERE key = 'email'`).run();
    const res = await callRoute(routers.interviews, 'post', '/:id/send-invite', {
      params: { id: ids.interview1 },
    });
    assert.equal(res.statusCode, 500);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('interviews.update', async () => {
    const res = await callRoute(routers.interviews, 'put', '/:id', {
      params: { id: ids.interview1 },
      body: { status: 'completed', notes: 'updated-by-unit-test' },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  await runCase('interviews.update.emptyPayload', async () => {
    const res = await callRoute(routers.interviews, 'put', '/:id', {
      params: { id: ids.interview2 },
      body: {},
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('interviews.delete', async () => {
    const res = await callRoute(routers.interviews, 'delete', '/:id', {
      params: { id: ids.interview1 },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  await runCase('interviews.delete.notFound', async () => {
    const res = await callRoute(routers.interviews, 'delete', '/:id', {
      params: { id: 'interview-not-found' },
    });
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('interviews.batchEnterSecondRound', async () => {
    const res = await callRoute(routers.interviews, 'patch', '/batch-enter-second-round', {
      body: { interview_ids: [ids.interview2] },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.updated_count, 1);
    return { statusCode: res.statusCode, updatedCount: res.body.updated_count };
  });

  await runCase('interviews.evaluation.post', async () => {
    const res = await callRoute(routers.interviews, 'post', '/:id/evaluation', {
      params: { id: ids.interview2 },
      body: { evaluator_name: 'Unit Tester', evaluation_comment: '表现出色', rating: 5 },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode, evaluationId: res.body.evaluation.id };
  });

  await runCase('interviews.evaluation.get', async () => {
    const res = await callRoute(routers.interviews, 'get', '/:id/evaluation', {
      params: { id: ids.interview2 },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.evaluation.evaluation_comment, '表现出色');
    return { statusCode: res.statusCode };
  });

  await runCase('interviews.batchInfoForCC', async () => {
    const res = await callRoute(routers.interviews, 'get', '/batch-info-for-cc', {
      query: { interview_ids: ids.interview2 },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.equal(res.body.data[0].interview_id, ids.interview2);
    assert.equal(res.body.data[0].evaluation_comment, '表现出色');
    return { statusCode: res.statusCode, count: res.body.data.length };
  });

  await runCase('interviews.batchDeleteNonSecondRound', async () => {
    // 准备一个新鲜的简历
    const resume3 = 'resume_unit_3';
    db.prepare(`
      INSERT INTO resumes (id, candidate_name, email, status)
      VALUES (?, ?, ?, ?)
    `).run(resume3, '候选人C', 'c@example.com', 'interview');

    // 准备一个未进入二轮的已完成面试
    const interview3 = 'interview_unit_3';
    db.prepare(`
      INSERT INTO interviews (
        id, resume_id, candidate_name, candidate_email, scheduled_at, status, entered_second_round
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(interview3, resume3, '候选人C', 'c@example.com', new Date().toISOString(), 'completed', 0);

    const res = await callRoute(routers.interviews, 'post', '/batch-delete-non-second-round');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.deleted_count >= 1);
    
    // 检查简历状态是否变为 rejected
    const resume = db.prepare('SELECT status FROM resumes WHERE id = ?').get(resume3);
    assert.equal(resume.status, 'rejected');
    
    return { statusCode: res.statusCode, deletedCount: res.body.deleted_count };
  });

  // transcription
  await runCase('transcription.upload', async () => {
    const audioPath = path.join('/tmp', `mock-audio-${Date.now()}.wav`);
    fs.writeFileSync(audioPath, Buffer.from([0x52, 0x49, 0x46, 0x46]));
    
    db.prepare(`
      INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
    `).run('whisper', JSON.stringify({ apiKey: 'sk-invalid-key', baseUrl: 'http://127.0.0.1:1' }));
    
    const res = await callRoute(routers.transcription, 'post', '/upload', {
      body: { interviewId: ids.interview2 },
      file: { path: audioPath, originalname: 'unit.wav' },
    });

    assert.equal(res.statusCode, 200);
    assert.ok(res.body.data.transcriptionId, 'Should return a transcriptionId');
    
    let record;
    for (let i = 0; i < 20; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      record = db.prepare('SELECT * FROM transcriptions WHERE id = ?').get(res.body.data.transcriptionId);
      if (record && record.status === 'failed') break;
    }
    
    assert.equal(record.status, 'failed', 'Transcription should fail');
    assert.ok(record.error_message, 'Error message should not be empty');

    return { statusCode: res.statusCode, finalStatus: record.status };
  });

  await runCase('transcription.uploadWithAnythingLLM', async () => {
    const audioPath = path.join('/tmp', `mock-audio-allm-${Date.now()}.wav`);
    fs.writeFileSync(audioPath, Buffer.from('RIFFdataWAVEfmt '));
    
    db.prepare(`
      INSERT OR REPLACE INTO config (key, value, updated_at) VALUES 
      ('whisper', ?, CURRENT_TIMESTAMP),
      ('anythingllm', ?, CURRENT_TIMESTAMP)
    `).run(
      JSON.stringify({ apiKey: 'sk-invalid-key', baseUrl: 'http://127.0.0.1:1' }),
      JSON.stringify({ baseUrl: 'http://127.0.0.1:1' })
    );

    const res = await callRoute(routers.transcription, 'post', '/upload', {
      body: { interviewId: ids.interview2 },
      file: { path: audioPath, originalname: 'unit-allm.wav' },
    });

    assert.equal(res.statusCode, 200);
    const transcriptionId = res.body.data.transcriptionId;
    assert.ok(transcriptionId);

    let record;
    for (let i = 0; i < 20; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      record = db.prepare('SELECT * FROM transcriptions WHERE id = ?').get(transcriptionId);
      if (record && record.status !== 'processing') break;
    }

    assert.equal(record.status, 'failed', 'Task should fail if dependent services fail');
    assert.ok(record.error_message, 'Error message should be populated on failure');
    
    return { statusCode: res.statusCode, finalStatus: record.status };
  });

  await runCase('transcription.get', async () => {
    const res = await callRoute(routers.transcription, 'get', '/:id', {
      params: { id: ids.transcription1 },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  await runCase('transcription.byInterview', async () => {
    const res = await callRoute(routers.transcription, 'get', '/interview/:interviewId', {
      params: { interviewId: ids.interview2 },
    });
    assert.equal(res.statusCode, 200);
    assert.ok(Array.isArray(res.body.data));
    return { statusCode: res.statusCode, count: res.body.data.length };
  });

  await runCase('transcription.summary', async () => {
    const res = await callRoute(routers.transcription, 'post', '/:id/summary', {
      params: { id: ids.transcription1 },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  // search (F12)
  await runCase('search.query.missingQ', async () => {
    const res = await callRoute(routers.search, 'get', '/', {
      query: {},
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('search.suggestions.emptyPrefix', async () => {
    const res = await callRoute(routers.search, 'get', '/suggestions', {
      query: { prefix: '' },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    return { statusCode: res.statusCode, count: res.body.data.length };
  });

  await runCase('search.rebuildIndex', async () => {
    const res = await callRoute(routers.search, 'post', '/rebuild-index');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode, success: true, message: res.body?.message || '' };
  });

  // aggregate (F12)
  await runCase('aggregate.byPosition', async () => {
    const res = await callRoute(routers.aggregate, 'get', '/by-position', {
      query: { refresh: '1' },
    });
    assert.equal(res.statusCode, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.equal(res.body.cached, false);
    return { statusCode: res.statusCode, count: res.body.data.length, cached: res.body.cached };
  });

  await runCase('aggregate.byPosition.cacheHit', async () => {
    const res = await callRoute(routers.aggregate, 'get', '/by-position');
    assert.equal(res.statusCode, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.equal(typeof res.body.cached, 'boolean');
    return { statusCode: res.statusCode, count: res.body.data.length, cached: res.body.cached };
  });

  await runCase('aggregate.byLocation', async () => {
    const res = await callRoute(routers.aggregate, 'get', '/by-location');
    assert.equal(res.statusCode, 200);
    assert.ok(Array.isArray(res.body.data));
    return { statusCode: res.statusCode, count: res.body.data.length, cached: !!res.body.cached };
  });

  await runCase('aggregate.byAttributes.refresh', async () => {
    const res = await callRoute(routers.aggregate, 'get', '/by-attributes', {
      query: { refresh: '1' },
    });
    assert.equal(res.statusCode, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.equal(res.body.cached, false);
    return { statusCode: res.statusCode, count: res.body.data.length, cached: res.body.cached };
  });

  // dashboard / logs
  await runCase('dashboard.stats', async () => {
    const res = await callRoute(routers.dashboard, 'get', '/stats');
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode, totalResumes: res.body.data.resumes.total };
  });

  await runCase('activity.logs', async () => {
    const res = await callRoute(routers.activityLog, 'get', '/');
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode, total: res.body.pagination.total };
  });

  await runCase('system.version', async () => {
    const res = await callRoute(routers.system, 'get', '/version');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.appVersion);
    assert.ok(res.body.data.updateChannel);
    return { statusCode: res.statusCode, appVersion: res.body.data.appVersion };
  });

  // skill tags
  await runCase('skillTags.list', async () => {
    const res = await callRoute(routers.skillTags, 'get', '/');
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  await runCase('skillTags.create', async () => {
    const res = await callRoute(routers.skillTags, 'post', '/', {
      body: { name: 'UnitSkill', category: '后端', weight: 3, color: 'blue' },
    });
    assert.equal(res.statusCode, 200);
    ids.skillTag1 = Number(res.body.data.id);
    return { statusCode: res.statusCode, id: ids.skillTag1 };
  });

  await runCase('skillTags.batch', async () => {
    const res = await callRoute(routers.skillTags, 'post', '/batch', {
      body: { tags: ['BatchSkillA', { name: 'BatchSkillB', category: '前端', weight: 2, color: 'green' }] },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode, created: res.body.data.created };
  });

  await runCase('skillTags.extract', async () => {
    const res = await callRoute(routers.skillTags, 'post', '/extract');
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode, created: res.body.data.created };
  });

  await runCase('skillTags.update', async () => {
    const res = await callRoute(routers.skillTags, 'put', '/:id', {
      params: { id: String(ids.skillTag1) },
      body: { name: 'UnitSkillUpdated', color: 'red' },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  await runCase('skillTags.delete', async () => {
    const res = await callRoute(routers.skillTags, 'delete', '/:id', {
      params: { id: String(ids.skillTag1) },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  // evaluations
  await runCase('evaluations.add', async () => {
    const res = await callRoute(routers.evaluations, 'post', '/:resumeId', {
      params: { resumeId: ids.resume1 },
      body: { evaluatorName: 'UnitTester', score: 4, comment: '评价测试', dimension: '综合' },
    });
    assert.equal(res.statusCode, 200);
    ids.evaluation1 = Number(res.body.data.id);
    return { statusCode: res.statusCode, id: ids.evaluation1 };
  });

  await runCase('evaluations.getByResume', async () => {
    const res = await callRoute(routers.evaluations, 'get', '/:resumeId', {
      params: { resumeId: ids.resume1 },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode, totalCount: res.body.data.totalCount };
  });

  await runCase('evaluations.stats', async () => {
    const res = await callRoute(routers.evaluations, 'get', '/');
    assert.equal(res.statusCode, 200);
    assert.ok(Array.isArray(res.body.data));
    return { statusCode: res.statusCode, count: res.body.data.length };
  });

  await runCase('evaluations.deleteItem', async () => {
    const res = await callRoute(routers.evaluations, 'delete', '/item/:id', {
      params: { id: String(ids.evaluation1) },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  // emails (F13)
  await runCase('emails.placeholders.list', async () => {
    const res = await callRoute(routers.emails, 'get', '/placeholders');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    return { statusCode: res.statusCode, count: res.body.data.length };
  });

  await runCase('emails.placeholders.list.uniqueKeys', async () => {
    const res = await callRoute(routers.emails, 'get', '/placeholders');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));

    const keys = res.body.data.map((item) => item.variable_key);
    const uniqueKeys = new Set(keys);
    assert.equal(uniqueKeys.size, keys.length);
    assert.ok(res.body.data.every((item) => String(item.display_name || '').trim().length > 0));

    return { statusCode: res.statusCode, count: keys.length, unique: uniqueKeys.size };
  });

  await runCase('emails.placeholders.preview.missingTemplate', async () => {
    const res = await callRoute(routers.emails, 'post', '/placeholders/preview', {
      body: {},
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('emails.placeholders.preview', async () => {
    const res = await callRoute(routers.emails, 'post', '/placeholders/preview', {
      body: {
        template_content: 'Hi {{candidate_name}}, 职位: {{position}}',
        context: {
          resume: { candidate_name: 'EdgeUser', position: 'Backend Engineer' },
        },
      },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(String(res.body.data.rendered_content).includes('EdgeUser'));
    return { statusCode: res.statusCode, rendered: res.body.data.rendered_content };
  });

  await runCase('emails.render.missingResumeId', async () => {
    // resume_id 现在可选：无 resume_id 时返回 200（纯 HTML 预览模式）
    const res = await callRoute(routers.emails, 'post', '/render', {
      body: { content: 'Hello {{candidate_name}}' },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.rendered_content);
    return { statusCode: res.statusCode, rendered: res.body.data.rendered_content };
  });

  await runCase('emails.aiGenerate.unsupported', async () => {
    // 现在支持任意 key，使用回退 prompt 生成内容
    const res = await callRoute(routers.emails, 'post', '/ai-generate', {
      body: { placeholder_key: 'ai:unknown' },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode };
  });

  await runCase('emails.send.missingRecipients', async () => {
    const res = await callRoute(routers.emails, 'post', '/send', {
      body: { subject: 'unit', content: 'unit' },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('emails.drafts.list', async () => {
    const res = await callRoute(routers.emails, 'get', '/drafts', {
      query: { page: '1', pageSize: '20' },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data.drafts));
    return { statusCode: res.statusCode, total: res.body.data.total };
  });

  await runCase('emails.draft.detail.invalidId', async () => {
    const res = await callRoute(routers.emails, 'get', '/drafts/:draftId', {
      params: { draftId: 'invalid-id' },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('emails.draft.send.notFound', async () => {
    const res = await callRoute(routers.emails, 'post', '/drafts/:draftId/send', {
      params: { draftId: '999999' },
    });
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('emails.sent.list', async () => {
    const res = await callRoute(routers.emails, 'get', '/sent', {
      query: { page: '1', pageSize: '10' },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data.logs));
    return { statusCode: res.statusCode, total: res.body.data.total };
  });

  // email templates
  await runCase('emailTemplates.list', async () => {
    const res = await callRoute(routers.emailTemplates, 'get', '/');
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode, count: res.body.data.length };
  });

  await runCase('emailTemplates.importMock', async () => {
    const res = await callRoute(routers.emailTemplates, 'post', '/import-mock');
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode, imported: res.body.data.imported };
  });

  await runCase('emailTemplates.import', async () => {
    const res = await callRoute(routers.emailTemplates, 'post', '/import', {
      body: {
        templates: [
          {
            templateType: 'interview_invite',
            name: 'UnitImportInvite',
            subject: 'Unit {{position}}',
            htmlContent: '<div>{{candidateName}}</div>',
            variables: ['candidateName', 'position'],
            isActive: false,
          },
        ],
      },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode, imported: res.body.data.imported };
  });

  await runCase('emailTemplates.create', async () => {
    const res = await callRoute(routers.emailTemplates, 'post', '/', {
      body: {
        templateType: 'offer',
        name: 'UnitOffer',
        subject: 'Offer - {{position}}',
        htmlContent: '<div>Hi {{candidateName}}</div>',
        variables: ['candidateName', 'position'],
        isActive: false,
      },
    });
    assert.equal(res.statusCode, 200);
    ids.template1 = Number(res.body.data.id);
    return { statusCode: res.statusCode, id: ids.template1 };
  });

  await runCase('emailTemplates.create.withBuilderConfig', async () => {
    const builderConfig = [
      {
        id: 'comp-1',
        type: 'paragraph',
        content: '您好，{{candidate_name}}',
        properties: { fontSize: 14, color: '#333333' },
      },
    ];
    const placeholdersRequired = ['candidate_name'];

    const createRes = await callRoute(routers.emailTemplates, 'post', '/', {
      body: {
        templateType: 'interview_invite',
        name: 'UnitBuilderConfig',
        subject: '面试通知 - {{position}}',
        htmlContent: '<p>fallback html</p>',
        variables: ['candidate_name', 'position'],
        builder_config: builderConfig,
        placeholders_required: placeholdersRequired,
        isActive: false,
      },
    });

    assert.equal(createRes.statusCode, 200);
    const createdId = Number(createRes.body.data.id);
    assert.ok(createdId > 0);

    const dbRow = db.prepare('SELECT builder_config, placeholders_required FROM email_templates WHERE id = ?').get(createdId);
    assert.ok(dbRow);

    const storedBuilderConfig = JSON.parse(dbRow.builder_config || '[]');
    const storedPlaceholdersRequired = JSON.parse(dbRow.placeholders_required || '[]');
    assert.ok(Array.isArray(storedBuilderConfig));
    assert.equal(storedBuilderConfig.length, 1);
    assert.equal(storedBuilderConfig[0].id, 'comp-1');
    assert.deepEqual(storedPlaceholdersRequired, placeholdersRequired);

    const listRes = await callRoute(routers.emailTemplates, 'get', '/');
    assert.equal(listRes.statusCode, 200);
    const created = (listRes.body.data || []).find((item) => item.id === createdId);
    assert.ok(created);
    assert.ok(Array.isArray(created.builder_config));
    assert.equal(created.builder_config.length, 1);
    assert.deepEqual(created.placeholders_required, placeholdersRequired);

    return { statusCode: createRes.statusCode, id: createdId, builderConfigCount: created.builder_config.length };
  });

  await runCase('emailTemplates.update', async () => {
    const res = await callRoute(routers.emailTemplates, 'put', '/:id', {
      params: { id: String(ids.template1) },
      body: { subject: 'Offer Updated - {{position}}', htmlContent: '<div>Updated {{candidateName}}</div>', isActive: true },
    });
    assert.equal(res.statusCode, 200);
    return { statusCode: res.statusCode };
  });

  // job descriptions
  await runCase('jobDescriptions.create', async () => {
    const res = await callRoute(routers.jobDescriptions, 'post', '/', {
      body: {
        title: '前端工程师JD',
        content: '负责 React 与 TypeScript 开发，要求3年以上经验，熟悉工程化。',
      },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    ids.jd1 = res.body.data.id;
    assert.ok(ids.jd1);
    return { statusCode: res.statusCode, id: ids.jd1 };
  });

  await runCase('jobDescriptions.create.emptyContent', async () => {
    const res = await callRoute(routers.jobDescriptions, 'post', '/', {
      body: {
        title: '空内容JD',
        content: '   ',
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('jobDescriptions.import', async () => {
    const res = await callRoute(routers.jobDescriptions, 'post', '/import', {
      files: [
        {
          originalname: 'backend-jd.txt',
          buffer: Buffer.from('负责 Node.js 和 SQL 开发，5年以上经验，熟悉分布式系统。', 'utf-8'),
          mimetype: 'text/plain',
        },
      ],
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.imported >= 1);
    ids.jd2 = (res.body.data.ids && res.body.data.ids[0]) || '';
    return { statusCode: res.statusCode, imported: res.body.data.imported };
  });

  await runCase('jobDescriptions.import.noFiles', async () => {
    const res = await callRoute(routers.jobDescriptions, 'post', '/import', {
      files: [],
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('jobDescriptions.list', async () => {
    const res = await callRoute(routers.jobDescriptions, 'get', '/', {
      query: { page: '1', pageSize: '20' },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    return { statusCode: res.statusCode, count: res.body.data.length };
  });

  await runCase('jobDescriptions.detail', async () => {
    const res = await callRoute(routers.jobDescriptions, 'get', '/:id', {
      params: { id: ids.jd1 },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode, id: res.body.data.id };
  });

  await runCase('jobDescriptions.update', async () => {
    const res = await callRoute(routers.jobDescriptions, 'put', '/:id', {
      params: { id: ids.jd1 },
      body: {
        title: '高级前端工程师JD',
        content: '负责 React/TypeScript/Node.js 全栈开发，5年以上经验优先。',
      },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode };
  });

  await runCase('jobDescriptions.update.emptyContent', async () => {
    const res = await callRoute(routers.jobDescriptions, 'put', '/:id', {
      params: { id: ids.jd1 },
      body: {
        title: '高级前端工程师JD',
        content: '   ',
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('jobDescriptions.matches', async () => {
    const res = await callRoute(routers.jobDescriptions, 'get', '/:id/matches', {
      params: { id: ids.jd1 },
      query: { limit: '10' },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    return { statusCode: res.statusCode, count: res.body.data.length };
  });

  await runCase('jobDescriptions.matches.notFound', async () => {
    const res = await callRoute(routers.jobDescriptions, 'get', '/:id/matches', {
      params: { id: 'jd-not-found' },
      query: { limit: '10' },
    });
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.success, false);
    return { statusCode: res.statusCode, message: res.body.message };
  });

  await runCase('jobDescriptions.delete', async () => {
    const res = await callRoute(routers.jobDescriptions, 'delete', '/:id', {
      params: { id: ids.jd1 },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    return { statusCode: res.statusCode };
  });

  // high access / concurrency
  await runCase('load.resumes.list.concurrent50', async () => {
    const startedAt = Date.now();
    const responses = await runConcurrent(50, () =>
      callRoute(routers.resumes, 'get', '/', {
        query: { page: '1', pageSize: '20' },
      })
    );
    assert.equal(responses.length, 50);
    assert.ok(responses.every((res) => res.statusCode === 200 && res.body.success === true));
    return { requests: responses.length, elapsedMs: Date.now() - startedAt };
  });

  await runCase('load.resumes.status.concurrent20', async () => {
    const toCreate = Array.from({ length: 20 }, (_, index) => {
      return {
        id: `load-resume-${index + 1}-${Date.now()}`,
        name: `并发候选人-${index + 1}`,
        status: index % 2 === 0 ? 'reviewed' : 'shortlisted',
      };
    });

    const insertStmt = db.prepare(`
      INSERT INTO resumes (
        id, candidate_name, email, phone, position, salary_min, salary_max, experience_years,
        skills, education, raw_content, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `);

    const insertTx = db.transaction((rows) => {
      for (const row of rows) {
        insertStmt.run(
          row.id,
          row.name,
          `${row.id}@example.com`,
          '',
          '并发测试工程师',
          10000,
          20000,
          2,
          JSON.stringify(['JS']),
          '本科',
          '并发测试数据'
        );
      }
    });
    insertTx(toCreate);
    ids.highLoadResumeIds = toCreate.map((row) => row.id);

    const responses = await Promise.all(
      toCreate.map((row) =>
        callRoute(routers.resumes, 'patch', '/:id/status', {
          params: { id: row.id },
          body: { status: row.status },
        })
      )
    );

    assert.equal(responses.length, 20);
    assert.ok(responses.every((res) => res.statusCode === 200));

    const rows = db.prepare(`
      SELECT id, status FROM resumes
      WHERE id IN (${ids.highLoadResumeIds.map(() => '?').join(',')})
    `).all(...ids.highLoadResumeIds);

    const statusMap = new Map(rows.map((row) => [row.id, row.status]));
    assert.equal(rows.length, 20);
    for (const row of toCreate) {
      assert.equal(statusMap.get(row.id), row.status);
    }

    return { requests: responses.length, updated: rows.length };
  });

  await runCase('load.jobDescriptions.list.concurrent30', async () => {
    const startedAt = Date.now();
    const responses = await runConcurrent(30, () =>
      callRoute(routers.jobDescriptions, 'get', '/', {
        query: { page: '1', pageSize: '20' },
      })
    );
    assert.equal(responses.length, 30);
    assert.ok(responses.every((res) => res.statusCode === 200 && res.body.success === true));
    return { requests: responses.length, elapsedMs: Date.now() - startedAt };
  });

  await runCase('load.activity.logs.concurrent30', async () => {
    const startedAt = Date.now();
    const responses = await runConcurrent(30, () =>
      callRoute(routers.activityLog, 'get', '/', {
        query: { page: '1', pageSize: '10' },
      })
    );
    assert.equal(responses.length, 30);
    assert.ok(responses.every((res) => res.statusCode === 200));
    return { requests: responses.length, elapsedMs: Date.now() - startedAt };
  });

  // 覆盖检查
  const caseIdSet = new Set(API_CASES.map((item) => item.id));
  const executedIdSet = new Set(testResults.map((item) => item.id));
  const missingCases = [...caseIdSet].filter((id) => !executedIdSet.has(id));
  if (missingCases.length > 0) {
    testResults.push({
      id: '__coverage__',
      pass: false,
      durationMs: 0,
      detail: { error: `Missing test implementations: ${missingCases.join(', ')}` },
    });
  }

  const passed = testResults.filter((item) => item.pass).length;
  const failed = testResults.length - passed;
  const report = {
    generatedAt: nowISO(),
    dbPath: tempDbDir,
    totalCases: API_CASES.length,
    executed: testResults.length,
    passed,
    failed,
    success: failed === 0,
    results: testResults,
  };

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');

  if (!report.success) {
    console.error(`[API Unit] failed: ${failed}/${report.executed}`);
    process.exitCode = 1;
  } else {
    console.log(`[API Unit] passed: ${passed}/${report.executed}`);
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
