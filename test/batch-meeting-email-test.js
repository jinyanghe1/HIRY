
const assert = require('assert');
const fs = require('fs');
const path = require('path');

// --- Mocking Helpers ---

// Mock Request/Response objects for Express handlers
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

// Helper to call route handlers
async function callRoute(router, method, routePath, reqData = {}) {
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
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;
  const req = { ...reqData, query: reqData.query || {}, params: reqData.params || {}, body: reqData.body || {} };
  const res = makeRes();
  
  await handler(req, res, () => {});
  return res;
}

// --- Main Test Script ---

async function run() {
  console.log('🚀 Starting Batch Meeting & Email Test...');

  // 1. Setup Environment
  const root = path.resolve(__dirname, '..');
  const tempDbDir = path.join('/tmp', `hiry-batch-test-${Date.now()}`);
  if (!fs.existsSync(tempDbDir)) fs.mkdirSync(tempDbDir, { recursive: true });
  process.env.DB_PATH = tempDbDir;
  
  // Fake config for services
  process.env.DEEPSEEK_API_KEY = 'sk-mock-key'; 

  // Initialize DB
  const dbModule = require(path.join(root, 'server', 'dist', 'database.js'));
  const db = dbModule.default;
  dbModule.initializeDatabase();

  // 2. Mocks
  
  // Mock Axios for Zoom API
  const axios = require(path.join(root, 'server', 'node_modules', 'axios'));
  let mockZoomMeetingCounter = 0;
  
  // We intercept axios.post to mock Zoom meeting creation
  const originalAxiosPost = axios.post;
  axios.post = async (url, data, config) => {
    if (url.includes('zoom.us')) {
        if (url.includes('oauth/token')) {
            return { data: { access_token: 'mock-access-token', expires_in: 3600 } };
        }
        if (url.includes('/meetings')) {
            mockZoomMeetingCounter++;
            const meetingId = `999000${mockZoomMeetingCounter}`;
            return {
                data: {
                    id: meetingId,
                    join_url: `https://zoom.us/j/${meetingId}?pwd=mock`,
                    start_url: `https://zoom.us/s/${meetingId}?pwd=mock`,
                    password: '123'
                }
            };
        }
    }
    // Fallback for AI calls if any
    if (url.includes('deepseek')) {
        return { data: { choices: [{ message: { content: 'AI Content' } }] } };
    }
    return originalAxiosPost(url, data, config);
  };
  
  // Mock Axios GET for Zoom User validation (if needed by createZoomMeeting)
  axios.get = async (url, config) => {
      if (url.includes('zoom.us')) {
          return { data: { id: 'mock-user-id', email: 'host@example.com' } };
      }
      return { data: {} };
  }

  // Mock Nodemailer for Email Sending
  const nodemailer = require(path.join(root, 'server', 'node_modules', 'nodemailer'));
  const sentEmails = [];
  nodemailer.createTransport = () => ({
    sendMail: async (options) => {
      sentEmails.push(options);
      return { messageId: `msg-${Date.now()}` };
    },
    verify: async () => true
  });

  // Inject Zoom Config into DB (S2S mode)
  db.prepare(`INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)`).run(
    'zoom',
    JSON.stringify({
        accountId: 'mock-account',
        clientId: 'mock-client',
        clientSecret: 'mock-secret',
        userId: 'host@example.com'
    })
  );
  
  // Inject Email Config into DB
  db.prepare(`INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)`).run(
    'email',
    JSON.stringify({
        imapHost: 'imap.mock.com', imapUser: 'hr@mock.com', imapPassword: 'pwd',
        smtpHost: 'smtp.mock.com', smtpUser: 'hr@mock.com', smtpPassword: 'pwd'
    })
  );

  // Load Routers (After mocks are set)
  const interviewsRouter = require(path.join(root, 'server', 'dist', 'routes', 'interviews.js')).default;
  const emailsRouter = require(path.join(root, 'server', 'dist', 'routes', 'emails.js')).default;

  // 3. Create Batch Data (Candidates)
  const candidates = [
      { name: 'Alice', email: 'alice@test.com', position: 'Frontend Dev' },
      { name: 'Bob', email: 'bob@test.com', position: 'Backend Dev' }
  ];
  
  const resumeIds = [];
  
  console.log('--> Creating Resumes...');
  const insertResume = db.prepare(`
    INSERT INTO resumes (id, candidate_name, email, position, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'new', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `);
  
  candidates.forEach((c, i) => {
      const id = `resume-${i + 1}`;
      insertResume.run(id, c.name, c.email, c.position);
      resumeIds.push(id);
  });

  // 4. Batch Create Meetings (via Interviews API)
  console.log('--> Batch Creating Interviews (Zoom Meetings)...');
  
  const interviewTimes = [
      '2026-03-10T10:00:00Z',
      '2026-03-10T14:00:00Z'
  ];
  
  for (let i = 0; i < resumeIds.length; i++) {
      const res = await callRoute(interviewsRouter, 'post', '/', {
          body: {
              resumeId: resumeIds[i],
              scheduledAt: interviewTimes[i],
              durationMinutes: 45,
              notes: 'Batch Test'
          }
      });
      
      assert.equal(res.statusCode, 200);
      assert.ok(res.body.data.meetingId, `Zoom meeting should be created for ${candidates[i].name}`);
      console.log(`   [${candidates[i].name}] Interview Created. Zoom ID: ${res.body.data.meetingId}`);
  }

  // Verify DB state
  const interviews = db.prepare('SELECT * FROM interviews').all();
  assert.equal(interviews.length, 2);
  interviews.forEach(iv => {
      assert.ok(iv.zoom_join_url.includes('zoom.us'), 'DB should have Zoom link');
  });

  // 5. Batch Send Emails
  console.log('--> Batch Sending Emails with Dynamic Links...');
  
  const templateContent = `
Hi {{candidate_name}},

We are excited to invite you to an interview for the {{position}} role.

Time: {{interview_time}}
Duration: {{interview_duration}}
Join Zoom Meeting: {{interview_link}}

See you soon!
  `;
  
  const recipients = resumeIds.map((rid, i) => {
      // Find the interview for this resume
      const interview = interviews.find(iv => iv.resume_id === rid);
      return {
          resume_id: rid,
          interview_id: interview ? interview.id : undefined,
          email: candidates[i].email,
          name: candidates[i].name
      };
  });

  const emailRes = await callRoute(emailsRouter, 'post', '/send', {
      body: {
          subject: 'Interview Invitation',
          content: templateContent,
          recipients: recipients
      }
  });

  assert.equal(emailRes.statusCode, 200);
  assert.equal(emailRes.body.data.sent_count, 2);
  
  // 6. Verify Sent Emails (Content Match)
  console.log('--> Verifying Sent Emails...');
  assert.equal(sentEmails.length, 2);

  // Check Email 1 (Alice)
  const aliceEmail = sentEmails.find(e => e.to === 'alice@test.com');
  assert.ok(aliceEmail, 'Alice should receive email');
  assert.ok(aliceEmail.html.includes('Alice'), 'Email should contain candidate name');
  // Zoom mock counter 1 -> 9990001
  assert.ok(aliceEmail.html.includes('https://zoom.us/j/9990001'), 'Email should contain correct Zoom link for Alice');
  // Check time formatting (simple check, might vary by locale config in code, but ensuring placeholder replaced)
  assert.ok(!aliceEmail.html.includes('{{interview_time}}'), 'Time placeholder should be replaced');

  // Check Email 2 (Bob)
  const bobEmail = sentEmails.find(e => e.to === 'bob@test.com');
  assert.ok(bobEmail, 'Bob should receive email');
  assert.ok(bobEmail.html.includes('Bob'), 'Email should contain candidate name');
  // Zoom mock counter 2 -> 9990002
  assert.ok(bobEmail.html.includes('https://zoom.us/j/9990002'), 'Email should contain correct Zoom link for Bob');

  console.log('✅ All Tests Passed!');
}

run().catch(err => {
  console.error('❌ Test Failed:', err);
  process.exit(1);
});
