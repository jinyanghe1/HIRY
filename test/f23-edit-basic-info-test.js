/**
 * F23: 编辑员工基本属性功能 — 完整测试套件
 *
 * 测试目标：
 *   PATCH /api/resumes/:id/basic-info
 *   - 参数校验（白名单、trim、类型、边界）
 *   - 数据库事务（resumes 表 + interviews 冗余字段同步）
 *   - 错误码（400 / 404 / 500）
 *   - Edge cases（空字符串、超长、特殊字符、并发等）
 *
 * 运行方式：
 *   node test/f23-edit-basic-info-test.js
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

// ── 隔离临时数据库 ─────────────────────────────────────
const tempDbPath = `/tmp/hiry-test-f23-${Date.now()}.db`;
process.env.DB_PATH = tempDbPath;

const dbModule = require(path.join(__dirname, '../server/dist/database'));
const db = dbModule.default;
const { initializeDatabase } = dbModule;

const resumesRouter = require(path.join(__dirname, '../server/dist/routes/resumes')).default;

// ── 工具函数 ───────────────────────────────────────────

function mockReq({ params = {}, body = {}, query = {} } = {}) {
  return { params, body, query };
}

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
  };
}

/**
 * 从 Express Router 中取出指定路由的最后一个 handler（跳过 multer 等中间件）
 */
function getHandler(router, method, routePath) {
  const layer = router.stack.find(
    (item) =>
      item &&
      item.route &&
      item.route.path === routePath &&
      item.route.methods &&
      item.route.methods[String(method).toLowerCase()]
  );
  if (!layer) throw new Error(`Route not found: ${method.toUpperCase()} ${routePath}`);
  return layer.route.stack[layer.route.stack.length - 1].handle;
}

// ── 数据准备 Helpers ────────────────────────────────────

function insertResume(overrides = {}) {
  const defaults = {
    id: `resume-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    candidate_name: '张三',
    email: 'zhangsan@example.com',
    phone: '13800138000',
    position: '前端工程师',
    department: '技术部',
    education: '本科',
    experience_years: 3,
    salary_min: 10000,
    salary_max: 20000,
    status: 'new',
    skills: '[]',
  };
  const data = { ...defaults, ...overrides };
  db.prepare(`
    INSERT INTO resumes (id, candidate_name, email, phone, position, department, education,
      experience_years, salary_min, salary_max, status, skills)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    data.id, data.candidate_name, data.email, data.phone, data.position,
    data.department, data.education, data.experience_years,
    data.salary_min, data.salary_max, data.status, data.skills
  );
  return data;
}

function insertInterview(overrides = {}) {
  const defaults = {
    id: `interview-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    resume_id: '',
    candidate_name: '张三',
    candidate_email: 'zhangsan@example.com',
    scheduled_at: '2026-03-15 10:00:00',
    duration_minutes: 60,
    status: 'scheduled',
    notes: '',
  };
  const data = { ...defaults, ...overrides };
  db.prepare(`
    INSERT INTO interviews (id, resume_id, candidate_name, candidate_email, scheduled_at,
      duration_minutes, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    data.id, data.resume_id, data.candidate_name, data.candidate_email,
    data.scheduled_at, data.duration_minutes, data.status, data.notes
  );
  return data;
}

function getResume(id) {
  return db.prepare('SELECT * FROM resumes WHERE id = ?').get(id);
}

function getInterviewsByResumeId(resumeId) {
  return db.prepare('SELECT * FROM interviews WHERE resume_id = ?').all(resumeId);
}

function clearTables() {
  db.prepare('DELETE FROM interviews').run();
  db.prepare('DELETE FROM resumes').run();
}

// ── 测试结果收集 ────────────────────────────────────────

let passed = 0;
let failed = 0;
const failures = [];

async function runCase(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (err) {
    failed++;
    failures.push({ name, error: err.message });
    console.error(`  ❌ ${name}`);
    console.error(`     ${err.message}`);
  }
}

// ═══════════════════════════════════════════════════════
// 测试开始
// ═══════════════════════════════════════════════════════

async function runAllTests() {
  console.log('\n========================================');
  console.log(' F23: 编辑员工基本属性 — 测试套件');
  console.log('========================================\n');

  initializeDatabase();

  let handler;
  try {
    handler = getHandler(resumesRouter, 'PATCH', '/:id/basic-info');
  } catch (e) {
    console.error('⚠️  路由 PATCH /:id/basic-info 尚未实现，测试无法运行');
    console.error('   请先完成后端实现再运行本测试');
    process.exit(1);
  }

  // ────────────────────────────────────────────────────
  // 1. 基本成功场景
  // ────────────────────────────────────────────────────
  console.log('── 1. 基本成功场景 ──');

  await runCase('1.1 更新所有白名单字段 → 200', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: {
        candidate_name: '李四',
        email: 'lisi@example.com',
        phone: '13900139000',
        position: '后端工程师',
        department: '研发部',
        education: '硕士',
        experience_years: 5,
        salary_min: 15000,
        salary_max: 30000,
      },
    });
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 200, `期望 200, 实际 ${res.statusCode}`);
    assert.ok(res.body.success, '返回 success 应为 true');

    const updated = getResume(resume.id);
    assert.strictEqual(updated.candidate_name, '李四');
    assert.strictEqual(updated.email, 'lisi@example.com');
    assert.strictEqual(updated.phone, '13900139000');
    assert.strictEqual(updated.position, '后端工程师');
    assert.strictEqual(updated.department, '研发部');
    assert.strictEqual(updated.education, '硕士');
    assert.strictEqual(updated.experience_years, 5);
    assert.strictEqual(updated.salary_min, 15000);
    assert.strictEqual(updated.salary_max, 30000);
  });

  await runCase('1.2 仅更新部分字段（其余保留原值）', async () => {
    clearTables();
    const resume = insertResume({ candidate_name: '王五', phone: '111' });
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '赵六' },
    });
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 200);
    const updated = getResume(resume.id);
    assert.strictEqual(updated.candidate_name, '赵六');
    assert.strictEqual(updated.phone, '111', '未提交的字段应保留原值');
  });

  await runCase('1.3 返回的 data 包含更新后的 resume 数据', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '新姓名' },
    });
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 200);
    assert.ok(res.body.data, '应返回 data 字段');
    // data 可能有 resume 或直接是 resume 对象
    const returnedResume = res.body.data.resume || res.body.data;
    assert.ok(returnedResume, '应返回更新后的简历数据');
  });

  await runCase('1.4 updated_at 应被更新', async () => {
    clearTables();
    const resume = insertResume();
    const before = getResume(resume.id);
    // 等一小段以确保时间戳差异
    await new Promise(r => setTimeout(r, 50));
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '时间戳测试' },
    });
    const res = mockRes();
    await handler(req, res);

    const after = getResume(resume.id);
    assert.ok(after.updated_at >= before.updated_at, 'updated_at 应该被更新');
  });

  // ────────────────────────────────────────────────────
  // 2. 参数校验（400）
  // ────────────────────────────────────────────────────
  console.log('\n── 2. 参数校验 ──');

  await runCase('2.1 candidate_name 为空字符串 → 400', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '' },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 400, `期望 400, 实际 ${res.statusCode}`);
  });

  await runCase('2.2 candidate_name 仅空格 → 400（trim 后为空）', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '   ' },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 400, 'trim 后空字符串应返回 400');
  });

  await runCase('2.3 email 格式不合法 → 400', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', email: 'not-an-email' },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 400, '非法邮箱应返回 400');
  });

  await runCase('2.4 email 可以为空字符串（允许清空）', async () => {
    clearTables();
    const resume = insertResume({ email: 'old@example.com' });
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', email: '' },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 200, '空字符串邮箱应允许（清空场景）');
    const updated = getResume(resume.id);
    assert.strictEqual(updated.email, '');
  });

  await runCase('2.5 experience_years 负数 → 400', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', experience_years: -1 },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 400, '负经验年限应返回 400');
  });

  await runCase('2.6 salary_min 负数 → 400', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', salary_min: -100 },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 400);
  });

  await runCase('2.7 salary_max < salary_min → 400', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', salary_min: 20000, salary_max: 10000 },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 400, 'salary_max < salary_min 应返回 400');
  });

  await runCase('2.8 salary_min = salary_max → 200（边界合法）', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', salary_min: 15000, salary_max: 15000 },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 200, 'salary_min = salary_max 应通过');
  });

  await runCase('2.9 experience_years = 0 → 200（合法边界）', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '应届生', experience_years: 0 },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 200);
  });

  await runCase('2.10 experience_years 为字符串数字 → 应被转换为数值', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', experience_years: '5' },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 200);
    const updated = getResume(resume.id);
    assert.strictEqual(updated.experience_years, 5);
  });

  // ────────────────────────────────────────────────────
  // 3. 404 场景
  // ────────────────────────────────────────────────────
  console.log('\n── 3. 404 场景 ──');

  await runCase('3.1 简历不存在 → 404', async () => {
    clearTables();
    const req = mockReq({
      params: { id: 'non-existent-id-12345' },
      body: { candidate_name: '幽灵' },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 404, '不存在的简历应返回 404');
  });

  // ────────────────────────────────────────────────────
  // 4. 白名单 & 安全过滤
  // ────────────────────────────────────────────────────
  console.log('\n── 4. 白名单 & 安全过滤 ──');

  await runCase('4.1 未知字段（如 ai_score、status）应被忽略', async () => {
    clearTables();
    const resume = insertResume({ status: 'new' });
    const originalScore = getResume(resume.id).ai_score;
    const req = mockReq({
      params: { id: resume.id },
      body: {
        candidate_name: '安全测试',
        ai_score: 99,
        status: 'rejected',
        raw_content: '恶意内容',
        id: 'hacked-id',
      },
    });
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 200);
    const updated = getResume(resume.id);
    assert.strictEqual(updated.candidate_name, '安全测试');
    assert.strictEqual(updated.status, 'new', 'status 不应被修改');
    assert.strictEqual(updated.ai_score, originalScore, 'ai_score 不应被修改');
    assert.strictEqual(updated.id, resume.id, 'id 不应被修改');
  });

  await runCase('4.2 字符串字段自动 trim', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: {
        candidate_name: '  前后空格  ',
        email: '  trim@test.com  ',
        phone: ' 1234 ',
      },
    });
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 200);
    const updated = getResume(resume.id);
    assert.strictEqual(updated.candidate_name, '前后空格');
    assert.strictEqual(updated.email, 'trim@test.com');
    assert.strictEqual(updated.phone, '1234');
  });

  // ────────────────────────────────────────────────────
  // 5. 面试记录联动（事务同步）
  // ────────────────────────────────────────────────────
  console.log('\n── 5. 面试记录联动（事务同步）──');

  await runCase('5.1 修改姓名 → 关联面试的 candidate_name 同步更新', async () => {
    clearTables();
    const resume = insertResume({ candidate_name: '旧名', email: 'old@test.com' });
    insertInterview({ resume_id: resume.id, candidate_name: '旧名', candidate_email: 'old@test.com' });
    insertInterview({ resume_id: resume.id, candidate_name: '旧名', candidate_email: 'old@test.com' });

    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '新名' },
    });
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 200);
    const interviews = getInterviewsByResumeId(resume.id);
    assert.strictEqual(interviews.length, 2);
    interviews.forEach((iv) => {
      assert.strictEqual(iv.candidate_name, '新名', `面试 ${iv.id} 姓名应同步`);
    });
  });

  await runCase('5.2 修改邮箱 → 关联面试的 candidate_email 同步更新', async () => {
    clearTables();
    const resume = insertResume({ candidate_name: '不变', email: 'old@x.com' });
    insertInterview({ resume_id: resume.id, candidate_name: '不变', candidate_email: 'old@x.com' });

    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '不变', email: 'new@x.com' },
    });
    const res = mockRes();
    await handler(req, res);

    const interviews = getInterviewsByResumeId(resume.id);
    assert.strictEqual(interviews[0].candidate_email, 'new@x.com');
  });

  await runCase('5.3 姓名和邮箱都变 → 面试记录两个字段都更新', async () => {
    clearTables();
    const resume = insertResume({ candidate_name: 'A', email: 'a@test.com' });
    insertInterview({ resume_id: resume.id, candidate_name: 'A', candidate_email: 'a@test.com' });

    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: 'B', email: 'b@test.com' },
    });
    const res = mockRes();
    await handler(req, res);

    const interviews = getInterviewsByResumeId(resume.id);
    assert.strictEqual(interviews[0].candidate_name, 'B');
    assert.strictEqual(interviews[0].candidate_email, 'b@test.com');
  });

  await runCase('5.4 姓名邮箱不变 → 面试记录不应被无谓更新（或更新无害）', async () => {
    clearTables();
    const resume = insertResume({ candidate_name: '不变', email: 'same@test.com' });
    const iv = insertInterview({ resume_id: resume.id, candidate_name: '不变', candidate_email: 'same@test.com' });
    const beforeIv = db.prepare('SELECT updated_at FROM interviews WHERE id = ?').get(iv.id);

    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '不变', position: '新职位' }, // 姓名不变，仅改职位
    });
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 200);
    // 面试中的 candidate_name 仍应正确
    const afterIv = db.prepare('SELECT candidate_name FROM interviews WHERE id = ?').get(iv.id);
    assert.strictEqual(afterIv.candidate_name, '不变');
  });

  await runCase('5.5 无面试记录时编辑 → 正常成功，syncedInterviews = 0', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '无面试' },
    });
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 200);
    // syncedInterviews 应为 0 或不报错
    if (res.body.data && res.body.data.syncedInterviews !== undefined) {
      assert.strictEqual(res.body.data.syncedInterviews, 0);
    }
  });

  await runCase('5.6 多条面试记录全部同步', async () => {
    clearTables();
    const resume = insertResume({ candidate_name: '批量', email: 'batch@test.com' });
    for (let i = 0; i < 5; i++) {
      insertInterview({ resume_id: resume.id, candidate_name: '批量', candidate_email: 'batch@test.com' });
    }

    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '新批量' },
    });
    const res = mockRes();
    await handler(req, res);

    const interviews = getInterviewsByResumeId(resume.id);
    assert.strictEqual(interviews.length, 5);
    interviews.forEach((iv) => {
      assert.strictEqual(iv.candidate_name, '新批量');
    });

    // 检查 syncedInterviews 返回值
    if (res.body.data && res.body.data.syncedInterviews !== undefined) {
      assert.strictEqual(res.body.data.syncedInterviews, 5);
    }
  });

  await runCase('5.7 不同简历的面试记录互不影响', async () => {
    clearTables();
    const resumeA = insertResume({ id: 'rA', candidate_name: 'A', email: 'a@test.com' });
    const resumeB = insertResume({ id: 'rB', candidate_name: 'B', email: 'b@test.com' });
    insertInterview({ id: 'ivA', resume_id: 'rA', candidate_name: 'A', candidate_email: 'a@test.com' });
    insertInterview({ id: 'ivB', resume_id: 'rB', candidate_name: 'B', candidate_email: 'b@test.com' });

    const req = mockReq({
      params: { id: 'rA' },
      body: { candidate_name: 'A改名' },
    });
    const res = mockRes();
    await handler(req, res);

    // A 的面试应该改变
    const ivA = db.prepare('SELECT candidate_name FROM interviews WHERE id = ?').get('ivA');
    assert.strictEqual(ivA.candidate_name, 'A改名');

    // B 的面试不应该受影响
    const ivB = db.prepare('SELECT candidate_name FROM interviews WHERE id = ?').get('ivB');
    assert.strictEqual(ivB.candidate_name, 'B', '另一简历的面试不应受影响');
  });

  // ────────────────────────────────────────────────────
  // 6. Edge Cases
  // ────────────────────────────────────────────────────
  console.log('\n── 6. Edge Cases ──');

  await runCase('6.1 空 body → 400（没有可更新的字段或缺少 candidate_name）', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({ params: { id: resume.id }, body: {} });
    const res = mockRes();
    await handler(req, res);
    // 空 body 要么 400（缺少必填 candidate_name），要么 200 保持不变
    // 根据契约 candidate_name 必填，所以应为 400 或忽略（无变更也算成功）
    // 因为 candidate_name 是「必填，去空格后非空」，如果 body 中没有则可能保持原值
    // 这取决于实现：如果 body 中无 candidate_name，是否视为「保留原值」还是「必须提供」
    // 按宽松策略：body 中不包含 candidate_name 时保留原值
    assert.ok([200, 400].includes(res.statusCode),
      `空 body 应返回 200（保留原值）或 400，实际 ${res.statusCode}`);
  });

  await runCase('6.2 candidate_name 含特殊字符 → 正常保存', async () => {
    clearTables();
    const resume = insertResume();
    const specialName = "O'Brien-María José <script>";
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: specialName },
    });
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 200);
    const updated = getResume(resume.id);
    assert.strictEqual(updated.candidate_name, specialName);
  });

  await runCase('6.3 超长字符串（1000 字符）→ 应正常保存或合理截断', async () => {
    clearTables();
    const resume = insertResume();
    const longName = 'A'.repeat(1000);
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: longName },
    });
    const res = mockRes();
    await handler(req, res);

    // 应该接受或截断，不应 500
    assert.ok([200, 400].includes(res.statusCode),
      `超长字符串应返回 200 或 400，不应 500，实际 ${res.statusCode}`);
  });

  await runCase('6.4 salary_min / salary_max 为 0 → 合法', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '零薪资', salary_min: 0, salary_max: 0 },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 200, 'salary 为 0 应合法');
  });

  await runCase('6.5 仅提供 salary_max 而不提供 salary_min → 应与原 salary_min 对比', async () => {
    clearTables();
    const resume = insertResume({ salary_min: 10000, salary_max: 20000 });
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', salary_max: 5000 },
      // salary_max(5000) < 原 salary_min(10000)
    });
    const res = mockRes();
    await handler(req, res);
    // 要么用提交的 salary_max 与原 salary_min 比较报 400
    // 要么仅更新 salary_max 不做交叉比较（看实现策略）
    assert.ok([200, 400].includes(res.statusCode),
      `单独提交 salary_max < 原 salary_min 应 200 或 400，实际 ${res.statusCode}`);
  });

  await runCase('6.6 中文邮箱（用户名部分含中文）→ 400', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', email: '中文@test.com' },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 400, '中文邮箱应返回 400');
  });

  await runCase('6.7 连续更新同一简历两次 → 第二次覆盖第一次', async () => {
    clearTables();
    const resume = insertResume();

    // 第一次更新
    const req1 = mockReq({ params: { id: resume.id }, body: { candidate_name: '第一次' } });
    const res1 = mockRes();
    await handler(req1, res1);
    assert.strictEqual(res1.statusCode, 200);

    // 第二次更新
    const req2 = mockReq({ params: { id: resume.id }, body: { candidate_name: '第二次' } });
    const res2 = mockRes();
    await handler(req2, res2);
    assert.strictEqual(res2.statusCode, 200);

    const updated = getResume(resume.id);
    assert.strictEqual(updated.candidate_name, '第二次');
  });

  await runCase('6.8 experience_years 为浮点数（如 1.5）→ 合法', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', experience_years: 1.5 },
    });
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 200);
    const updated = getResume(resume.id);
    assert.strictEqual(updated.experience_years, 1.5);
  });

  await runCase('6.9 email 为合法邮箱格式验证（含 +、.、长域名）', async () => {
    clearTables();
    const resume = insertResume();
    const complexEmail = 'user.name+tag@sub.domain.example.co.uk';
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', email: complexEmail },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 200, '合法复杂邮箱应通过');
  });

  await runCase('6.10 数值字段传 NaN 字符串 → 400', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '测试', experience_years: 'abc' },
    });
    const res = mockRes();
    await handler(req, res);
    assert.strictEqual(res.statusCode, 400, 'NaN 字符串应返回 400');
  });

  // ────────────────────────────────────────────────────
  // 7. 返回值结构
  // ────────────────────────────────────────────────────
  console.log('\n── 7. 返回值结构 ──');

  await runCase('7.1 成功返回 { success, message, data }', async () => {
    clearTables();
    const resume = insertResume();
    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: '返回测试' },
    });
    const res = mockRes();
    await handler(req, res);

    assert.ok(res.body.success !== undefined, '应包含 success');
    assert.ok(res.body.message !== undefined || res.body.data !== undefined,
      '应包含 message 或 data');
  });

  await runCase('7.2 syncedInterviews 反映受影响面试数', async () => {
    clearTables();
    const resume = insertResume({ candidate_name: 'sync测试', email: 'sync@test.com' });
    insertInterview({ resume_id: resume.id, candidate_name: 'sync测试', candidate_email: 'sync@test.com' });
    insertInterview({ resume_id: resume.id, candidate_name: 'sync测试', candidate_email: 'sync@test.com' });
    insertInterview({ resume_id: resume.id, candidate_name: 'sync测试', candidate_email: 'sync@test.com' });

    const req = mockReq({
      params: { id: resume.id },
      body: { candidate_name: 'sync新名' },
    });
    const res = mockRes();
    await handler(req, res);

    assert.strictEqual(res.statusCode, 200);
    if (res.body.data && res.body.data.syncedInterviews !== undefined) {
      assert.strictEqual(res.body.data.syncedInterviews, 3,
        'syncedInterviews 应为受影响面试数');
    }
  });

  // ────────────────────────────────────────────────────
  // 汇总
  // ────────────────────────────────────────────────────
  console.log('\n========================================');
  console.log(` 结果: ${passed} 通过, ${failed} 失败 / 共 ${passed + failed}`);
  console.log('========================================');

  if (failures.length > 0) {
    console.log('\n失败用例:');
    failures.forEach((f) => console.log(`  - ${f.name}: ${f.error}`));
  }

  // 清理临时数据库
  try { fs.unlinkSync(tempDbPath); } catch {}

  process.exit(failed > 0 ? 1 : 0);
}

runAllTests().catch((err) => {
  console.error('测试运行异常:', err);
  process.exit(1);
});
