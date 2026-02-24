/**
 * 后端 mount smoke tests
 * 验证路由挂载顺序与 404 兜底行为
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function resolveFromServer(root, mod) {
  return require.resolve(mod, {
    paths: [path.join(root, 'server', 'node_modules'), path.join(root, 'server')],
  });
}

async function requestJson(baseUrl, pathName) {
  if (typeof fetch !== 'function') {
    throw new Error('Global fetch is not available. Use Node 18+ to run this test.');
  }
  const res = await fetch(`${baseUrl}${pathName}`);
  const text = await res.text();
  let data = text;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    // keep raw
  }
  return { status: res.status, data };
}

async function main() {
  const root = path.resolve(__dirname, '..');
  const express = require(resolveFromServer(root, 'express'));
  const dbPath = path.join('/tmp', `hiry-mount-test-${Date.now()}`);
  process.env.DB_PATH = dbPath;
  ensureDir(dbPath);

  const dbModule = require(path.join(root, 'server', 'dist', 'database.js'));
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
    jd: require(path.join(root, 'server', 'dist', 'routes', 'jd.js')).default,
    jobDescriptions: require(path.join(root, 'server', 'dist', 'routes', 'jobDescriptions.js')).default,
  };

  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api/config', routers.config);
  app.use('/api/resumes/search', routers.search);
  app.use('/api/resumes/aggregate', routers.aggregate);
  app.use('/api/resumes', routers.resumes);
  app.use('/api/interviews', routers.interviews);
  app.use('/api/transcription', routers.transcription);
  app.use('/api/dashboard', routers.dashboard);
  app.use('/api/activity-logs', routers.activityLog);
  app.use('/api/skill-tags', routers.skillTags);
  app.use('/api/evaluations', routers.evaluations);
  app.use('/api/email-templates', routers.emailTemplates);
  app.use('/api/emails', routers.emails);
  app.use('/api/jd', routers.jd);
  app.use('/api/job-descriptions', routers.jobDescriptions);
  app.use('/api/system', routers.system);

  app.all('/api/*', (req, res) => {
    res.status(404).json({ success: false, message: 'API 接口不存在' });
  });

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance));
  });

  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const jobDescriptionsRes = await requestJson(baseUrl, '/api/job-descriptions');
    assert.equal(jobDescriptionsRes.status, 200);
    assert.equal(jobDescriptionsRes.data.success, true);

    const jdAliasRes = await requestJson(baseUrl, '/api/jd');
    assert.equal(jdAliasRes.status, 200);
    assert.equal(jdAliasRes.data.success, true);

    const aggregateRes = await requestJson(baseUrl, '/api/resumes/aggregate/by-position?refresh=1');
    assert.equal(aggregateRes.status, 200);
    assert.ok(Array.isArray(aggregateRes.data.data));

    const notFoundRes = await requestJson(baseUrl, '/api/nonexistent');
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundRes.data.success, false);

    console.log('[Mount Smoke Test] passed: 4/4');
  } finally {
    server.close();
  }
}

main().catch((error) => {
  console.error('[Mount Smoke Test] failed:', error.message || error);
  process.exit(1);
});
