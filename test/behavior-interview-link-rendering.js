/**
 * 行为测试: 面试链接的创建、存储与模板渲染
 * 
 * 场景:
 * 1. 创建简历
 * 2. 创建面试 (使用 MOCK_ZOOM=true) -> 验证 meeting_link 写入 resumes 表
 * 3. 渲染邮件模版 -> 验证 {{interview_link}} 占位符正确解析
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

// 设置环境变量
process.env.MOCK_ZOOM = 'true';
// 使用临时数据库路径
const tempDbPath = `/tmp/hiry-test-behavior-${Date.now()}.db`;
process.env.DB_PATH = tempDbPath;

// 引入模块 (必须在设置 DB_PATH 之后)
const dbModule = require(path.join(__dirname, '../server/dist/database'));
const db = dbModule.default;
const { initializeDatabase } = dbModule;
const interviewRouter = require(path.join(__dirname, '../server/dist/routes/interviews')).default;
const emailAdvancedService = require(path.join(__dirname, '../server/dist/services/email-advanced'));

// 模拟 Express req/res
function mockReqRes(body = {}, params = {}) {
  const req = { body, params };
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; }
  };
  return { req, res };
}

// 找到 route handler
function getPostHandler(router) {
  const layer = router.stack.find(r => r.route && r.route.path === '/' && r.route.methods.post);
  return layer.route.stack[0].handle;
}

async function runTest() {
  console.log('--- 开始测试: 面试链接与模板渲染 ---');

  // 1. 初始化数据库
  initializeDatabase();
  console.log('1. 数据库初始化完成');

  // 2. 创建测试简历
  const resumeId = 'test-resume-101';
  db.prepare(`
    INSERT INTO resumes (id, candidate_name, email, position, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `).run(resumeId, '测试候选人', 'test@example.com', '高级工程师', 'new');
  console.log('2. 测试简历已创建');

  // 3. 创建面试 (模拟 MOCK Zoom)
  const scheduledAt = new Date(Date.now() + 86400000).toISOString(); // 明天
  const createInterviewHandler = getPostHandler(interviewRouter);
  
  const { req, res } = mockReqRes({
    resumeId,
    scheduledAt,
    durationMinutes: 60,
    notes: 'Behavior Test'
  });

  await createInterviewHandler(req, res, () => {});
  
  assert.strictEqual(res.statusCode, 200, '创建面试接口应返回 200');
  assert.ok(res.body.success, '创建面试应成功');
  const interviewId = res.body.data.id;
  const mockJoinUrl = res.body.data.joinUrl;

  console.log('3. 面试创建成功:', { interviewId, mockJoinUrl });
  assert.ok(mockJoinUrl && mockJoinUrl.includes('mock-meeting'), '应生成 Mock Zoom 链接');

  // 4. 验证 resumes 表中的 meeting_link
  const resume = db.prepare('SELECT meeting_link, status FROM resumes WHERE id = ?').get(resumeId);
  console.log('4. 验证简历表数据:', resume);
  
  assert.strictEqual(resume.meeting_link, mockJoinUrl, 'Resumes 表应存储 mockJoinUrl');
  assert.strictEqual(resume.status, 'interview', '简历状态应更新为 interview');

  // 5. 测试邮件模版渲染 (带有 {{interview_link}})
  const templateContent = '你好 {{candidate_name}}，面试链接是: {{interview_link}}';
  
  // 场景 A: 传入 interviewId (显式关联)
  // renderEmailTemplate(content: string, resumeId: string, interviewId?: string)
  
  // 让我们测试 `renderEmailTemplate` 的自动查找逻辑 (隐式关联)
  // 当 context 中没有 interview 信息，但有 resumeId 时，应该自动查找最新的面试链接
  
  const renderResult = await emailAdvancedService.renderEmailTemplate(
    templateContent, 
    resumeId // 传入 resume_id 字符串
  );

  console.log('5. 渲染结果:', renderResult);
  
  assert.ok(renderResult.includes(mockJoinUrl), '渲染内容应包含 Mock Zoom 链接');
  assert.ok(renderResult.includes('测试候选人'), '渲染内容应包含候选人姓名');

  console.log('--- 测试通过! All checks passed. ---');
}

runTest().catch(err => {
  console.error('Test Failed:', err);
  process.exit(1);
});
