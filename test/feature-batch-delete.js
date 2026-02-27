/**
 * Feature Test: Batch Delete Resumes
 */
const assert = require('assert');
const path = require('path');
const fs = require('fs');

const tempDbPath = `/tmp/hiry-test-batch-delete-${Date.now()}.db`;
process.env.DB_PATH = tempDbPath;

const dbModule = require(path.join(__dirname, '../server/dist/database'));
const db = dbModule.default;
const { initializeDatabase } = dbModule;
const resumesRouter = require(path.join(__dirname, '../server/dist/routes/resumes')).default;

function mockReqRes(body = {}) {
  const req = { body };
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; }
  };
  return { req, res };
}

function getBatchDeleteHandler(router) {
  const layer = router.stack.find(r => r.route && r.route.path === '/batch-delete' && r.route.methods.post);
  return layer.route.stack[0].handle;
}

async function runTest() {
  console.log('--- Start Test: Batch Delete ---');
  initializeDatabase();

  // 1. Create resumes
  db.prepare(`INSERT INTO resumes (id, candidate_name, status) VALUES ('id-1', 'Name 1', 'new')`).run();
  db.prepare(`INSERT INTO resumes (id, candidate_name, status) VALUES ('id-2', 'Name 2', 'new')`).run();
  db.prepare(`INSERT INTO resumes (id, candidate_name, status) VALUES ('id-3', 'Name 3', 'new')`).run();

  let count = db.prepare('SELECT COUNT(*) as count FROM resumes').get().count;
  assert.strictEqual(count, 3, 'Should have 3 resumes');

  // 2. Call batch delete for id-1 and id-2
  const handler = getBatchDeleteHandler(resumesRouter);
  const { req, res } = mockReqRes({ ids: ['id-1', 'id-2'] });
  
  await handler(req, res, () => {});

  // 3. Verify response
  assert.strictEqual(res.statusCode, 200);
  assert.ok(res.body.success);
  console.log(res.body.message);

  // 4. Verify DB
  count = db.prepare('SELECT COUNT(*) as count FROM resumes').get().count;
  assert.strictEqual(count, 1, 'Should have 1 resume left');
  
  const remaining = db.prepare('SELECT id FROM resumes').get();
  assert.strictEqual(remaining.id, 'id-3', 'id-3 should remain');

  console.log('--- Test Passed ---');
}

runTest().catch(err => {
  console.error(err);
  process.exit(1);
});
