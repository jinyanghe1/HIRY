#!/usr/bin/env node

/**
 * 邮件渲染完成性保护 - 行为测试
 *
 * 覆盖目标：
 * 1) 主题占位符也必须渲染完成（未完成 -> 不发送）
 * 2) 正文占位符未渲染完成 -> 不发送
 * 3) 内置 3 类模板（interview_invite / rejection / offer）全部验证一遍
 * 4) 前端发送结果策略：有失败时弹窗提示 + 停留草稿阶段（不关闭）
 */

const fs = require('fs');
const path = require('path');

const {
  assert,
  createTsModuleLoader,
  ensureDir,
  runCases,
  printReport,
} = require('./helpers/f21-test-utils');

function nowISO() {
  return new Date().toISOString();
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
  if (maybePromise && typeof maybePromise.then === 'function') {
    await maybePromise;
  }
  return res;
}

async function main() {
  const root = path.resolve(__dirname, '..');
  const reportPath = path.join(root, 'test', 'email-render-send-guard-report.json');
  const tempDbDir = path.join('/tmp', `hiry-email-send-guard-${Date.now()}`);
  const tempDbFile = path.join(tempDbDir, 'hiry.db');

  process.env.DB_PATH = tempDbFile;
  ensureDir(tempDbDir);

  const dbModule = require(path.join(root, 'server', 'dist', 'database.js'));
  dbModule.initializeDatabase();
  const db = dbModule.default;

  // 准备简历 / 面试上下文
  const resumeId = `resume-${Date.now()}`;
  const interviewId = `interview-${Date.now()}`;
  db.prepare(`
    INSERT INTO resumes (
      id, candidate_name, email, position, salary_min, salary_max, experience_years, education, department, meeting_link
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    resumeId,
    '张三',
    'zhangsan@example.com',
    '前端工程师',
    25000,
    35000,
    5,
    '本科',
    '研发',
    'https://zoom.example/join/abc'
  );

  db.prepare(`
    INSERT INTO interviews (
      id, resume_id, candidate_name, candidate_email, scheduled_at, duration_minutes,
      zoom_join_url, zoom_start_url, zoom_passcode, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    interviewId,
    resumeId,
    '张三',
    'zhangsan@example.com',
    new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    60,
    'https://zoom.example/join/abc',
    'https://zoom.example/start/abc',
    '123456',
    'scheduled',
    'test interview'
  );

  // 加载并导入内置模板（3类）
  const emailTemplatesRouter = require(path.join(root, 'server', 'dist', 'routes', 'emailTemplates.js')).default;
  const importMockRes = await callRoute(emailTemplatesRouter, 'post', '/import-mock');
  if (importMockRes.statusCode !== 200) {
    throw new Error(`import-mock failed: ${JSON.stringify(importMockRes.body)}`);
  }
  const listTemplatesRes = await callRoute(emailTemplatesRouter, 'get', '/');
  const allTemplates = (listTemplatesRes.body && listTemplatesRes.body.data) || [];
  const mockTemplates = allTemplates.filter((t) => t.source === 'mock');

  // patch sendEmail，确保测试不会真正发信，并可断言“未发送”
  const emailService = require(path.join(root, 'server', 'dist', 'services', 'email.js'));
  const sendCalls = [];
  const originalSendEmail = emailService.sendEmail;
  emailService.sendEmail = async (payload) => {
    sendCalls.push(payload);
  };

  const emailAdvanced = require(path.join(root, 'server', 'dist', 'services', 'email-advanced.js'));
  const sendEmailBatch = emailAdvanced.sendEmailBatch;

  const uiPolicyLoader = createTsModuleLoader(root);
  const uiPolicy = uiPolicyLoader.loadTsModule('client/src/utils/email-send-guard.ts');

  const cases = [];

  cases.push({
    id: 'guard.timeout.config',
    name: '服务端渲染超时配置为 10000ms（源码合同）',
    run: async () => {
      const source = fs.readFileSync(path.join(root, 'server', 'src', 'services', 'email-advanced.ts'), 'utf-8');
      assert.ok(source.includes('EMAIL_RENDER_TIMEOUT_MS = 10000'));
      return { timeoutMs: 10000 };
    },
  });

  cases.push({
    id: 'guard.subject.unresolved.blocks-send',
    name: '主题存在未渲染占位符时：不发送邮件并记录失败',
    run: async () => {
      const beforeCalls = sendCalls.length;
      const result = await sendEmailBatch(
        '主题 {{ai:unknown_subject_part}}',
        '<p>正文已完成</p>',
        [{ email: 'user1@example.com', name: 'User1', resume_id: resumeId, interview_id: interviewId }],
        'subject-test'
      );

      assert.equal(result.sent, 0);
      assert.equal(result.failed, 1);
      assert.equal(sendCalls.length, beforeCalls, '不应调用 sendEmail');
      assert.ok(result.errors[0].error.includes('主题渲染未完成'));

      const row = db.prepare(`
        SELECT status, error_message FROM email_sent_logs
        WHERE recipient_email = ?
        ORDER BY id DESC LIMIT 1
      `).get('user1@example.com');
      assert.ok(row);
      assert.equal(row.status, 'failed');
      assert.ok(String(row.error_message || '').includes('主题渲染未完成'));

      return { result };
    },
  });

  cases.push({
    id: 'guard.content.unresolved.blocks-send',
    name: '正文存在未渲染占位符时：不发送邮件并记录失败',
    run: async () => {
      const beforeCalls = sendCalls.length;
      const result = await sendEmailBatch(
        '主题已完成',
        '<p>正文 {{ai:unknown_body_part}}</p>',
        [{ email: 'user2@example.com', name: 'User2', resume_id: resumeId, interview_id: interviewId }],
        'content-test'
      );

      assert.equal(result.sent, 0);
      assert.equal(result.failed, 1);
      assert.equal(sendCalls.length, beforeCalls, '不应调用 sendEmail');
      assert.ok(result.errors[0].error.includes('正文渲染未完成'));

      return { result };
    },
  });

  cases.push({
    id: 'guard.mock-templates.all-covered',
    name: '内置 3 类模板全部验证：未渲染完成时不发送（行为回归）',
    run: async () => {
      const expectedTypes = ['interview_invite', 'offer', 'rejection'].sort();
      const foundTypes = Array.from(new Set(mockTemplates.map((t) => t.template_type))).sort();
      assert.deepEqual(foundTypes, expectedTypes);

      const perTemplate = [];
      for (const tpl of mockTemplates) {
        const recipient = {
          email: `mock-${tpl.template_type}@example.com`,
          name: tpl.template_type,
          resume_id: resumeId,
          interview_id: interviewId,
        };

        const beforeCalls = sendCalls.length;
        const result = await sendEmailBatch(
          tpl.subject,
          tpl.html_content,
          [recipient],
          String(tpl.id)
        );

        assert.equal(result.sent, 0, `${tpl.template_type} should not send`);
        assert.equal(result.failed, 1, `${tpl.template_type} should fail`);
        assert.equal(sendCalls.length, beforeCalls, `${tpl.template_type} should not call sendEmail`);
        assert.ok(
          /渲染未完成/.test(result.errors[0].error),
          `${tpl.template_type} error should mention 渲染未完成`
        );

        perTemplate.push({
          template_type: tpl.template_type,
          error: result.errors[0].error,
        });
      }

      return {
        templatesTested: perTemplate.length,
        perTemplate,
      };
    },
  });

  cases.push({
    id: 'ui.policy.failed-stays-draft',
    name: '前端行为策略：failed_count>0 时弹失败提示并停留草稿阶段',
    run: async () => {
      const feedback = uiPolicy.getSendEmailFeedback({
        success: true,
        data: {
          sent_count: 0,
          failed_count: 1,
          errors: [
            {
              recipient: 'user@example.com',
              error: '邮件正文渲染未完成，已阻止发送（user@example.com）：{{ai:strengths_summary}}',
            },
          ],
        },
      });

      assert.equal(feedback.isError, true);
      assert.equal(feedback.shouldCloseDraft, false);
      assert.ok(feedback.alertMessage.startsWith('发送失败:'));
      assert.ok(feedback.alertMessage.includes('渲染未完成'));

      return feedback;
    },
  });

  cases.push({
    id: 'ui.policy.success-closes-draft',
    name: '前端行为策略：全部成功时允许关闭草稿页',
    run: async () => {
      const feedback = uiPolicy.getSendEmailFeedback({
        success: true,
        data: {
          sent_count: 2,
          failed_count: 0,
          errors: [],
        },
      });

      assert.equal(feedback.isError, false);
      assert.equal(feedback.shouldCloseDraft, true);
      assert.ok(feedback.alertMessage.startsWith('发送完成:'));
      return feedback;
    },
  });

  cases.push({
    id: 'ui.component.contract',
    name: 'EmailTemplateBuilder 使用发送结果策略并对 onSuccess 加保护（源码合同）',
    run: async () => {
      const source = fs.readFileSync(path.join(root, 'client', 'src', 'components', 'EmailTemplateBuilder.tsx'), 'utf-8');
      assert.ok(source.includes("getSendEmailFeedback"), 'component should use getSendEmailFeedback');
      assert.ok(source.includes("alert(feedback.alertMessage)"), 'component should alert feedback message');
      assert.ok(
        source.includes("if (!feedback.isError && feedback.shouldCloseDraft)"),
        'component should guard onSuccess by feedback policy'
      );
      return { contract: 'ok' };
    },
  });

  const report = await runCases({
    suiteName: 'Email Render Guard Behavior Tests (Server + UI Policy)',
    cases,
    reportPath,
  });

  printReport(report);

  // restore
  emailService.sendEmail = originalSendEmail;

  process.exitCode = report.success ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
