
const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Mock request/response helpers
function makeRes() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

async function callRoute(router, method, routePath, { body = {}, query = {}, params = {} } = {}) {
  // Find the layer matching the route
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
  // Get the last handler (skip middlewares if any, simplified for test)
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;
  
  const req = { body, query, params };
  const res = makeRes();
  
  const maybePromise = handler(req, res, () => undefined);
  if (maybePromise && typeof maybePromise.then === 'function') {
    await maybePromise;
  }
  return res;
}

async function run() {
  console.log('--- Starting Email Placeholder Complex Test ---');

  // 1. Setup Environment & DB
  const root = path.resolve(__dirname, '..');
  const tempDbDir = path.join('/tmp', `hiry-email-test-${Date.now()}`);
  if (!fs.existsSync(tempDbDir)) fs.mkdirSync(tempDbDir, { recursive: true });
  process.env.DB_PATH = tempDbDir;

  const dbModule = require(path.join(root, 'server', 'dist', 'database.js'));
  const db = dbModule.default;
  dbModule.initializeDatabase();

  // Mock AI generation by intercepting axios
  // We need to require axios from the same location the app uses
  const axios = require(path.join(root, 'server', 'node_modules', 'axios'));
  
  // Set fake API key to bypass the "missing key" check in generateAiContent
  process.env.DEEPSEEK_API_KEY = 'sk-fake-key-for-test';

  // Mock axios.post
  const originalAxiosPost = axios.post;
  axios.post = async (url, data, config) => {
    // console.log(`[MockAxios] POST ${url}`, data);
    if (url.includes('deepseek')) {
        const content = data.messages[0].content;
        if (content.includes('欢迎邮件')) {
            return { data: { choices: [{ message: { content: '[AI生成的欢迎语: 欢迎 李四]' } }] } };
        }
    }
    return { data: { choices: [{ message: { content: '[AI Default Content]' } }] } };
  };

  // Load router AFTER mocking
  const emailsRouter = require(path.join(root, 'server', 'dist', 'routes', 'emails.js')).default;
  const emailAdvancedService = require(path.join(root, 'server', 'dist', 'services', 'email-advanced.js'));

  // 2. Insert Mock Data
  const resumeId = 'resume-complex-001';
  const interviewId = 'interview-complex-001';

  db.prepare(`
    INSERT INTO resumes (
      id, candidate_name, email, phone, position, salary_min, salary_max, experience_years,
      skills, education, raw_content, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `).run(
    resumeId,
    '李四',
    'lisi@example.com',
    '13900000000',
    '高级架构师',
    40000,
    60000,
    10,
    JSON.stringify(['Java', 'Go', 'Microservices']),
    '博士',
    '资深架构师简历内容...',
    'interview'
  );

  db.prepare(`
    INSERT INTO interviews (
      id, resume_id, candidate_name, candidate_email, scheduled_at, duration_minutes, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    interviewId,
    resumeId,
    '李四',
    'lisi@example.com',
    '2026-03-01T10:00:00Z',
    90,
    'scheduled',
    '技术终面'
  );

  // 3. Define Template with various placeholders
  const templateContent = `
尊敬的 {{candidate_name}}：

感谢您应聘 {{company_name}} 的 {{position}} 职位。
您的期望薪资是 {{salary_expectation}}，工作经验 {{experience_years}} 年。

面试安排：
时间：{{interview_time}}
时长：{{interview_duration}}

{{ai:introduction}}

祝好，
HR Team
  `;

  // 4. Test Rendering via /api/emails/render
  console.log('Testing /api/emails/render with resumeId...');
  
  // NOTE: render route expects { content: "...", resume_id: "..." } or similar
  // Let's verify the route handler logic in emails.ts if needed, but assuming standard payload.
  
  // We need to inject 'interview_id' context if the route supports it.
  // Looking at email-advanced.ts: renderEmailTemplate(content, resumeId, interviewId)
  // Looking at emails.ts (inferred): usually takes context or infers interview from resume?
  // Actually, 'renderEmailTemplate' in 'email-advanced.ts' takes optional interviewId.
  // But the route '/render' might only accept resume_id.
  // Let's check emails.ts content via read_file to be sure about the route params.
  
  // For now, let's assume the router might not expose interviewId directly in /render body,
  // or maybe it does. If not, we might only test resume placeholders via route.
  // BUT, we can call the SERVICE function directly to test the full complexity including interviewId.
  
  // Let's first try calling the Service Function directly for the "Complex" test logic
  // to ensure we cover the logic regardless of API exposure.
  
  console.log('--> Testing Service: renderEmailTemplate');
  const rendered = await emailAdvancedService.renderEmailTemplate(
    templateContent,
    resumeId,
    interviewId
  );

  console.log('--- Rendered Output ---');
  console.log(rendered);
  console.log('-----------------------');

  // 5. Assertions
  assert.ok(rendered.includes('尊敬的 李四'), 'Candidate name placeholder failed');
  assert.ok(rendered.includes('高级架构师'), 'Position placeholder failed');
  assert.ok(rendered.includes('40000-60000'), 'Salary placeholder failed');
  assert.ok(rendered.includes('10 年'), 'Experience years placeholder failed (check formatting string vs int)'); 
  // Wait, buildPlaceholderContext says: String(resumeData.experience_years || 0)
  // So it should be just "10", the "年" is in my template text? No, template has "年".
  // Actually context value is "10". Template: "{{experience_years}} 年". Result: "10 年".
  
  assert.ok(rendered.includes('90分钟'), 'Interview duration placeholder failed');
  // Context builds: `${interviewData.duration}分钟`. So "90分钟".
  
  assert.ok(rendered.includes('[AI生成的欢迎语: 欢迎 李四]'), 'AI placeholder failed');

  console.log('✅ Service Level Test Passed');

  // 6. Test via API Route (Mocking request)
  console.log('--> Testing API Route: POST /api/emails/render');
  // The route typically uses the body to get content and resume_id.
  // It probably doesn't support interview_id explicitly unless recently added.
  
  const apiRes = await callRoute(emailsRouter, 'post', '/render', {
    body: {
      content: 'Hello {{candidate_name}}',
      resume_id: resumeId
    }
  });

  assert.equal(apiRes.statusCode, 200);
  assert.ok(apiRes.body.data.rendered_content.includes('Hello 李四'));
  console.log('✅ API Route Test Passed');

  console.log('--- All Tests Passed ---');
}

run().catch(err => {
  console.error('❌ Test Failed:', err);
  process.exit(1);
});
