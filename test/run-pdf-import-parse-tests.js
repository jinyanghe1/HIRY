/**
 * PDF 导入/解析测试
 * 覆盖点：
 * 1) parseResume 对 PDF 文件的解析与字段提取
 * 2) processEmail 对 PDF 附件的导入入库流程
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

function resolveFromServer(root, mod) {
  return require.resolve(mod, {
    paths: [path.join(root, 'server', 'node_modules'), path.join(root, 'server')],
  });
}

function mockPdfParse(root, text) {
  const pdfParsePath = resolveFromServer(root, 'pdf-parse');
  const fakePdfParse = async () => ({ text });
  require.cache[pdfParsePath] = {
    id: pdfParsePath,
    filename: pdfParsePath,
    loaded: true,
    exports: fakePdfParse,
  };
}

async function main() {
  const root = path.resolve(__dirname, '..');
  const reportPath = path.join(root, 'test', 'pdf-report.json');
  const dbPath = path.join('/tmp', `hiry-pdf-test-${Date.now()}`);
  process.env.DB_PATH = dbPath;
  ensureDir(dbPath);

  const mockedPdfText = [
    '张三',
    '前端工程师',
    '电话: 13800138000',
    '邮箱: zhangsan@example.com',
    '技能: React TypeScript',
  ].join('\n');

  mockPdfParse(root, mockedPdfText);

  const dbModule = require(path.join(root, 'server', 'dist', 'database.js'));
  dbModule.initializeDatabase();
  const db = dbModule.default;

  const resumeParser = require(path.join(root, 'server', 'dist', 'services', 'resume-parser.js'));
  const batchProcessor = require(path.join(root, 'server', 'dist', 'services', 'batch-pdf-processor.js'));
  const emailService = require(path.join(root, 'server', 'dist', 'services', 'email.js'));

  const results = [];

  async function runCase(id, fn) {
    const start = Date.now();
    try {
      const detail = await fn();
      results.push({ id, pass: true, durationMs: Date.now() - start, detail });
    } catch (error) {
      results.push({
        id,
        pass: false,
        durationMs: Date.now() - start,
        detail: { error: error.message || String(error) },
      });
    }
  }

  await runCase('pdf.parseResume', async () => {
    const filePath = path.join('/tmp', `resume-${Date.now()}.pdf`);
    fs.writeFileSync(filePath, Buffer.from('%PDF-1.4 mock binary'));

    const parsed = await resumeParser.parseResume(filePath, '.pdf');
    assert.ok(parsed.rawContent.includes('张三'));
    assert.equal(parsed.name, '张三');
    assert.equal(parsed.phone, '13800138000');
    assert.equal(parsed.email, 'zhangsan@example.com');

    return {
      name: parsed.name,
      phone: parsed.phone,
      email: parsed.email,
    };
  });

  await runCase('pdf.importViaEmailAttachment', async () => {
    assert.equal(typeof emailService.processEmail, 'function');

    const parsedMail = {
      from: { value: [{ name: '投递人', address: 'sender@example.com' }] },
      subject: '应聘前端工程师',
      messageId: `pdf-msg-${Date.now()}`,
      text: '',
      attachments: [
        {
          filename: 'candidate_resume.pdf',
          content: Buffer.from('%PDF-1.4 fake attachment'),
        },
      ],
    };

    const imported = await emailService.processEmail(parsedMail);
    assert.equal(imported, 1);

    const row = db.prepare(`
      SELECT candidate_name, email, phone, raw_content, status, attachment_filename, source_email_id
      FROM resumes
      WHERE source_email_id = ?
      ORDER BY created_at DESC
      LIMIT 1
    `).get(parsedMail.messageId);

    assert.ok(row, '未找到导入后的简历记录');
    assert.equal(row.candidate_name, '张三');
    assert.equal(row.email, 'sender@example.com');
    assert.equal(row.phone, '13800138000');
    assert.equal(row.status, 'new');
    assert.equal(row.attachment_filename, 'candidate_resume.pdf');
    assert.ok(row.raw_content.includes('React'));

    return {
      imported,
      candidate_name: row.candidate_name,
      phone: row.phone,
    };
  });

  await runCase('pdf.batchImport.parsedFields', async () => {
    assert.equal(typeof batchProcessor.createBatchJob, 'function');
    assert.equal(typeof batchProcessor.processPdfFiles, 'function');

    const jobId = batchProcessor.createBatchJob(1, '');
    const fileBuffers = [
      {
        filename: `batch_resume_${Date.now()}.pdf`,
        buffer: Buffer.from('%PDF-1.4 fake batch attachment'),
      },
    ];

    await batchProcessor.processPdfFiles(jobId, fileBuffers, '');

    const row = db.prepare(`
      SELECT candidate_name, email, phone, raw_content, attachment_filename
      FROM resumes
      WHERE attachment_filename LIKE 'batch_resume_%'
      ORDER BY created_at DESC
      LIMIT 1
    `).get();

    assert.ok(row, '未找到批量导入后的简历记录');
    assert.equal(row.candidate_name, '张三');
    assert.equal(row.email, 'zhangsan@example.com');
    assert.equal(row.phone, '13800138000');
    assert.ok(row.raw_content.includes('React'));

    return {
      candidate_name: row.candidate_name,
      email: row.email,
      phone: row.phone,
    };
  });

  const passed = results.filter((item) => item.pass).length;
  const failed = results.length - passed;
  const report = {
    generatedAt: nowISO(),
    dbPath,
    totalCases: results.length,
    passed,
    failed,
    success: failed === 0,
    results,
  };

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');

  if (!report.success) {
    console.error(`[PDF Test] failed: ${failed}/${results.length}`);
    process.exitCode = 1;
  } else {
    console.log(`[PDF Test] passed: ${passed}/${results.length}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

