/**
 * Feature Test: Resume JD Filter
 */
const assert = require('assert');
const path = require('path');
const fs = require('fs');

const tempDbPath = `/tmp/hiry-test-jd-filter-${Date.now()}.db`;
process.env.DB_PATH = tempDbPath;

const dbModule = require(path.join(__dirname, '../server/dist/database'));
const db = dbModule.default;
const { initializeDatabase } = dbModule;
const resumesRouter = require(path.join(__dirname, '../server/dist/routes/resumes')).default;

function mockReqRes(query = {}) {
  const req = { query };
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; }
  };
  return { req, res };
}

function getListHandler(router) {
  const layer = router.stack.find(r => r.route && r.route.path === '/' && r.route.methods.get);
  return layer.route.stack[0].handle;
}

async function runTest() {
  console.log('--- Start Test: JD Filter ---');
  initializeDatabase();

  // 1. Create resumes and JDs
  db.prepare(`INSERT INTO resumes (id, candidate_name, status) VALUES ('r1', 'Match High', 'new')`).run();
  db.prepare(`INSERT INTO resumes (id, candidate_name, status) VALUES ('r2', 'Match Low', 'new')`).run();
  db.prepare(`INSERT INTO resumes (id, candidate_name, status) VALUES ('r3', 'No Match', 'new')`).run();

  db.prepare(`INSERT INTO job_descriptions (id, title) VALUES ('jd1', 'Test JD')`).run();

  // 2. Create matching records
  db.prepare(`INSERT INTO resume_jd_matching (resume_id, jd_id, overall_score) VALUES ('r1', 'jd1', 90)`).run();
  db.prepare(`INSERT INTO resume_jd_matching (resume_id, jd_id, overall_score) VALUES ('r2', 'jd1', 50)`).run();

  // 3. Call list with jdId
  const handler = getListHandler(resumesRouter);
  const { req, res } = mockReqRes({ jdId: 'jd1' });
  
  await handler(req, res, () => {});

  // 4. Verify response
  assert.strictEqual(res.statusCode, 200);
  assert.ok(res.body.success);
  
  const data = res.body.data;
  assert.strictEqual(data.length, 2, 'Should return 2 matching resumes');
  assert.strictEqual(data[0].id, 'r1', 'Highest score should be first');
  assert.strictEqual(data[0].match_score, 90, 'Should return match_score');
  assert.strictEqual(data[1].id, 'r2');
  assert.strictEqual(data[1].match_score, 50);

  console.log('--- Test Passed ---');
}

runTest().catch(err => {
  console.error(err);
  process.exit(1);
});
