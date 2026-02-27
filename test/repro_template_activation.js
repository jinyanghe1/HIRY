
const assert = require('assert');
const path = require('path');
const fs = require('fs');

// Set up temp DB
const tempDbPath = `/tmp/hiry-repro-${Date.now()}.db`;
process.env.DB_PATH = tempDbPath;

// Import modules
const dbModule = require(path.join(__dirname, '../server/dist/database'));
const db = dbModule.default;
const { initializeDatabase } = dbModule;
const emailTemplatesRouter = require(path.join(__dirname, '../server/dist/routes/emailTemplates')).default;

// Mock Express objects
function mockReqRes(params = {}, body = {}) {
  const req = { params, body };
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; }
  };
  return { req, res };
}

// Find PUT handler
function getPutHandler(router) {
  const layer = router.stack.find(r => r.route && r.route.path === '/:id' && r.route.methods.put);
  return layer.route.stack[0].handle;
}

async function runTest() {
  console.log('--- Start Reproduction Test ---');
  initializeDatabase();

  // 1. Setup Data: Template A (Active), Template B (Inactive)
  const type = 'offer';
  const insert = db.prepare(`
    INSERT INTO email_templates (template_type, name, subject, html_content, is_active)
    VALUES (?, ?, ?, ?, ?)
  `);
  
  const idA = insert.run(type, 'Template A', 'Sub A', 'Content A', 1).lastInsertRowid; // Active
  const idB = insert.run(type, 'Template B', 'Sub B', 'Content B', 0).lastInsertRowid; // Inactive

  console.log(`Created Template A (ID=${idA}, Active)`);
  console.log(`Created Template B (ID=${idB}, Inactive)`);

  // Verify initial state
  let rowA = db.prepare('SELECT is_active FROM email_templates WHERE id = ?').get(idA);
  let rowB = db.prepare('SELECT is_active FROM email_templates WHERE id = ?').get(idB);
  assert.strictEqual(rowA.is_active, 1);
  assert.strictEqual(rowB.is_active, 0);

  // 2. Execute PUT to Activate B
  console.log('Activating Template B...');
  const handler = getPutHandler(emailTemplatesRouter);
  const { req, res } = mockReqRes({ id: idB }, {
    name: 'Template B',
    subject: 'Sub B',
    htmlContent: 'Content B',
    isActive: true 
  });

  await handler(req, res, () => {});

  if (res.statusCode !== 200) {
    console.error('PUT request failed:', res.body);
    process.exit(1);
  }

  // 3. Verify Final State
  rowA = db.prepare('SELECT is_active FROM email_templates WHERE id = ?').get(idA);
  rowB = db.prepare('SELECT is_active FROM email_templates WHERE id = ?').get(idB);

  console.log(`Final State: A=${rowA.is_active}, B=${rowB.is_active}`);

  if (rowB.is_active !== 1) {
    console.error('FAIL: Template B should be active');
  } else if (rowA.is_active !== 0) {
    console.error('FAIL: Template A should be inactive (deactivated by logic)');
  } else {
    console.log('SUCCESS: Logic works as expected.');
  }
}

runTest().catch(console.error);
