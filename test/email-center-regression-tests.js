/**
 * 邮件中心回归测试（持久化）
 * 覆盖：
 * 1) 占位符列表数据完整性（唯一 key + 可读名称）
 * 2) 模板创建/查询时 builder_config、placeholders_required 的持久化与返回格式
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

function nowISO() {
  return new Date().toISOString();
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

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
    send(payload) {
      this.body = payload;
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
  if (!layer) throw new Error(`Route not found: ${method.toUpperCase()} ${routePath}`);
  return layer.route.stack[layer.route.stack.length - 1].handle;
}

async function callRoute(router, method, routePath, { body = {}, query = {}, params = {} } = {}) {
  const handler = getRouteHandler(router, method, routePath);
  const req = { body, query, params };
  const res = makeRes();
  const maybePromise = handler(req, res, () => undefined);
  if (maybePromise && typeof maybePromise.then === 'function') await maybePromise;
  return res;
}

async function run() {
  const root = path.resolve(__dirname, '..');
  const reportPath = path.join(root, 'test', 'email-center-report.json');
  const tempDbDir = path.join('/tmp', `hiry-email-center-${Date.now()}`);

  process.env.DB_PATH = tempDbDir;
  ensureDir(tempDbDir);

  const dbModule = require(path.join(root, 'server', 'dist', 'database.js'));
  dbModule.initializeDatabase();
  const db = dbModule.default;

  const routers = {
    emails: require(path.join(root, 'server', 'dist', 'routes', 'emails.js')).default,
    emailTemplates: require(path.join(root, 'server', 'dist', 'routes', 'emailTemplates.js')).default,
  };

  const results = [];

  async function runCase(id, fn) {
    const startedAt = Date.now();
    try {
      const detail = await fn();
      results.push({ id, pass: true, durationMs: Date.now() - startedAt, detail });
    } catch (error) {
      results.push({
        id,
        pass: false,
        durationMs: Date.now() - startedAt,
        detail: { error: error.message || String(error) },
      });
    }
  }

  await runCase('emails.placeholders.unique-and-readable', async () => {
    const res = await callRoute(routers.emails, 'get', '/placeholders');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.data.length > 0);

    const keys = res.body.data.map((x) => x.variable_key);
    const uniqueKeys = new Set(keys);
    assert.equal(uniqueKeys.size, keys.length);
    assert.ok(res.body.data.every((x) => String(x.display_name || '').trim().length > 0));

    return { statusCode: res.statusCode, count: keys.length, unique: uniqueKeys.size };
  });

  await runCase('emailTemplates.builder-config.roundtrip', async () => {
    const builderConfig = [
      {
        id: 'comp-regression-1',
        type: 'paragraph',
        content: '您好，{{candidate_name}}',
        properties: { fontSize: 14, color: '#333333' },
      },
    ];

    const createRes = await callRoute(routers.emailTemplates, 'post', '/', {
      body: {
        templateType: 'interview_invite',
        name: 'Regression Builder Template',
        subject: '面试通知 - {{position}}',
        htmlContent: '<p>fallback html</p>',
        variables: ['candidate_name', 'position'],
        builder_config: builderConfig,
        placeholders_required: ['candidate_name'],
        isActive: false,
      },
    });

    assert.equal(createRes.statusCode, 200);
    assert.equal(createRes.body.success, true);
    const createdId = Number(createRes.body.data.id);
    assert.ok(createdId > 0);

    const rawRow = db
      .prepare('SELECT builder_config, placeholders_required FROM email_templates WHERE id = ?')
      .get(createdId);
    assert.ok(rawRow);
    assert.ok(typeof rawRow.builder_config === 'string');
    assert.ok(typeof rawRow.placeholders_required === 'string');

    const listRes = await callRoute(routers.emailTemplates, 'get', '/');
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.success, true);

    const item = (listRes.body.data || []).find((x) => x.id === createdId);
    assert.ok(item);
    assert.ok(Array.isArray(item.builder_config));
    assert.equal(item.builder_config.length, 1);
    assert.equal(item.builder_config[0].id, 'comp-regression-1');
    assert.deepEqual(item.placeholders_required, ['candidate_name']);

    return { createdId, builderConfigCount: item.builder_config.length };
  });

  const passed = results.filter((r) => r.pass).length;
  const failed = results.length - passed;
  const report = {
    generatedAt: nowISO(),
    totalCases: results.length,
    passed,
    failed,
    success: failed === 0,
    results,
  };

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');

  if (!report.success) {
    console.error(`[Email Center Regression] failed: ${failed}/${results.length}`);
    process.exitCode = 1;
  } else {
    console.log(`[Email Center Regression] passed: ${passed}/${results.length}`);
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});

