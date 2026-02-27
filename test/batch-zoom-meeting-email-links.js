#!/usr/bin/env node
/**
 * Batch Zoom meeting + email link test
 * Requirements:
 * 1) Create meetings in batch with resume mapping and timestamps
 * 2) Send emails in batch and ensure per-candidate meeting links
 * 3) Failure analysis: identify render failure vs link generation failure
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

async function callRoute(router, method, routePath, { body = {}, query = {}, params = {} } = {}) {
  const layer = router.stack.find(
    (item) =>
      item &&
      item.route &&
      item.route.path === routePath &&
      item.route.methods &&
      item.route.methods[String(method).toLowerCase()]
  );
  if (!layer) throw new Error(`Route not found: ${method.toUpperCase()} ${routePath}`);
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;
  const req = { body, query, params };
  const res = makeRes();
  const maybePromise = handler(req, res, () => undefined);
  if (maybePromise && typeof maybePromise.then === 'function') await maybePromise;
  return res;
}

function classifyRenderFailure(errorMessage) {
  if (!errorMessage) return 'render_failed';
  if (errorMessage.includes('缺少面试链接') || errorMessage.includes('缺少面试时间')) {
    return 'placeholder_missing';
  }
  return 'render_failed';
}

function findInterviewByResume(db, resumeId) {
  return db.prepare('SELECT * FROM interviews WHERE resume_id = ?').get(resumeId);
}

async function run() {
  console.log('Batch Zoom meeting + email link test: start');

  const root = path.resolve(__dirname, '..');
  const tempDbDir = path.join('/tmp', `hiry-batch-zoom-${Date.now()}`);
  process.env.DB_PATH = tempDbDir;
  ensureDir(tempDbDir);

  // Initialize DB
  const dbModule = require(path.join(root, 'server', 'dist', 'database.js'));
  dbModule.initializeDatabase();
  const db = dbModule.default;

  // Mock Zoom API and AI calls
  const axios = require(path.join(root, 'server', 'node_modules', 'axios'));
  const originalAxiosPost = axios.post;
  const originalAxiosGet = axios.get;
  let meetingCounter = 0;

  axios.post = async (url, data, config) => {
    if (url.includes('zoom.us/oauth/token')) {
      return { data: { access_token: 'mock-access-token', expires_in: 3600 } };
    }
    if (url.includes('zoom.us') && url.includes('/meetings')) {
      meetingCounter += 1;
      const meetingId = `999000${meetingCounter}`;
      return {
        data: {
          id: meetingId,
          join_url: `https://zoom.us/j/${meetingId}?pwd=mock`,
          start_url: `https://zoom.us/s/${meetingId}?pwd=mock`,
          password: '123',
        },
      };
    }
    if (url.includes('deepseek')) {
      return { data: { choices: [{ message: { content: 'AI Content' } }] } };
    }
    return originalAxiosPost(url, data, config);
  };

  axios.get = async (url, config) => {
    if (url.includes('zoom.us')) {
      return { data: { id: 'mock-user-id', email: 'host@example.com' } };
    }
    return originalAxiosGet(url, config);
  };

  // Mock nodemailer
  const nodemailer = require(path.join(root, 'server', 'node_modules', 'nodemailer'));
  const sentEmails = [];
  nodemailer.createTransport = () => ({
    sendMail: async (options) => {
      sentEmails.push(options);
      return { messageId: `msg-${Date.now()}` };
    },
    verify: async () => true,
  });

  // Seed configs
  db.prepare('INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)').run(
    'zoom',
    JSON.stringify({
      accountId: 'mock-account',
      clientId: 'mock-client',
      clientSecret: 'mock-secret',
      userId: 'host@example.com',
    })
  );

  db.prepare('INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)').run(
    'email',
    JSON.stringify({
      imapHost: 'imap.mock.com',
      imapUser: 'hr@mock.com',
      imapPassword: 'pwd',
      smtpHost: 'smtp.mock.com',
      smtpUser: 'hr@mock.com',
      smtpPassword: 'pwd',
    })
  );

  const interviewsRouter = require(path.join(root, 'server', 'dist', 'routes', 'interviews.js')).default;
  const emailsRouter = require(path.join(root, 'server', 'dist', 'routes', 'emails.js')).default;

  const candidates = [
    { name: 'Alice', email: 'alice@test.com', position: 'Frontend Dev' },
    { name: 'Bob', email: 'bob@test.com', position: 'Backend Dev' },
    { name: 'Cindy', email: 'cindy@test.com', position: 'Data Analyst' },
  ];

  const resumeIds = [];
  const insertResume = db.prepare(`
    INSERT INTO resumes (id, candidate_name, email, position, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'new', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `);

  candidates.forEach((c, i) => {
    const id = `resume-${i + 1}`;
    insertResume.run(id, c.name, c.email, c.position);
    resumeIds.push(id);
  });

  // Step 1: batch create interviews (with timestamps)
  const interviewResults = [];
  const baseTime = Date.now() + 3600_000;

  for (let i = 0; i < resumeIds.length; i++) {
    const scheduledAt = new Date(baseTime + i * 3600_000).toISOString();
    const res = await callRoute(interviewsRouter, 'post', '/', {
      body: {
        resumeId: resumeIds[i],
        scheduledAt,
        durationMinutes: 45,
        notes: 'Batch Zoom Test',
      },
    });

    assert.equal(res.statusCode, 200);
    assert.ok(res.body.data.meetingId, `Missing meetingId for ${candidates[i].name}`);
    assert.ok(res.body.data.joinUrl, `Missing joinUrl for ${candidates[i].name}`);

    interviewResults.push({
      resumeId: resumeIds[i],
      interviewId: res.body.data.id,
      meetingId: res.body.data.meetingId,
      joinUrl: res.body.data.joinUrl,
      scheduledAt,
    });
  }

  // Ensure each resume maps to one interview
  const interviews = db.prepare('SELECT * FROM interviews').all();
  assert.equal(interviews.length, resumeIds.length, 'Interview count should match resume count');

  // Step 2: render and send emails in batch with per-candidate link
  const templateContent = [
    'Hello {{candidate_name}},',
    '',
    'Interview for {{position}} role',
    'Time: {{interview_time}}',
    'Duration: {{interview_duration}}',
    'Join: {{interview_link}}',
  ].join('\n');

  const failures = [];

  for (let i = 0; i < resumeIds.length; i++) {
    const resumeId = resumeIds[i];
    const interview = findInterviewByResume(db, resumeId);

    // Render content for this candidate
    let renderedContent = '';
    try {
      const renderRes = await callRoute(emailsRouter, 'post', '/render', {
        body: {
          content: templateContent,
          resume_id: resumeId,
          interview_id: interview?.id,
        },
      });

      if (renderRes.statusCode !== 200 || !renderRes.body?.success) {
        failures.push({
          stage: 'render',
          candidate: candidates[i].name,
          reason: renderRes.body?.message || 'render_failed',
          type: 'render_failed',
        });
        continue;
      }

      renderedContent = renderRes.body.data.rendered_content || '';

      if (renderedContent.includes('{{interview_link}}')) {
        failures.push({
          stage: 'render',
          candidate: candidates[i].name,
          reason: 'interview_link placeholder not replaced',
          type: 'link_missing',
        });
        continue;
      }

      if (!renderedContent.includes('zoom.us')) {
        failures.push({
          stage: 'render',
          candidate: candidates[i].name,
          reason: 'meeting link not generated',
          type: 'link_missing',
        });
        continue;
      }
    } catch (error) {
      failures.push({
        stage: 'render',
        candidate: candidates[i].name,
        reason: error.message || String(error),
        type: classifyRenderFailure(error.message || ''),
      });
      continue;
    }

    // Send email for this candidate (batch mode per candidate to preserve unique link)
    try {
      const sendRes = await callRoute(emailsRouter, 'post', '/send', {
        body: {
          subject: 'Interview Invitation',
          content: renderedContent,
          recipients: [{
            email: candidates[i].email,
            name: candidates[i].name,
          }],
        },
      });

      if (sendRes.statusCode !== 200 || !sendRes.body?.success) {
        failures.push({
          stage: 'send',
          candidate: candidates[i].name,
          reason: sendRes.body?.message || 'send_failed',
          type: 'send_failed',
        });
        continue;
      }
    } catch (error) {
      failures.push({
        stage: 'send',
        candidate: candidates[i].name,
        reason: error.message || String(error),
        type: 'send_failed',
      });
      continue;
    }
  }

  // Verify emails captured
  assert.equal(sentEmails.length, resumeIds.length, 'Email count should match candidate count');

  // Verify per-candidate link mapping
  sentEmails.forEach((email) => {
    const recipient = candidates.find((c) => c.email === email.to);
    assert.ok(recipient, 'Recipient should be in candidate list');
    const interview = findInterviewByResume(db, `resume-${candidates.indexOf(recipient) + 1}`);
    assert.ok(interview, 'Interview record should exist');
    assert.ok(email.html.includes(interview.zoom_join_url), 'Email should include correct Zoom link');
  });

  if (failures.length > 0) {
    console.error('Test failed with failures:');
    failures.forEach((f) => {
      console.error(`- [${f.stage}] ${f.candidate}: ${f.type} (${f.reason})`);
    });
    console.error('Failure analysis summary:');
    const summary = failures.reduce((acc, f) => {
      acc[f.type] = (acc[f.type] || 0) + 1;
      return acc;
    }, {});
    Object.entries(summary).forEach(([type, count]) => {
      console.error(`  ${type}: ${count}`);
    });
    process.exit(1);
  }

  console.log('Batch Zoom meeting + email link test: PASS');
}

run().catch((error) => {
  console.error('Batch Zoom meeting + email link test: FAIL');
  console.error(error);
  process.exit(1);
});
