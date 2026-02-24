#!/usr/bin/env node
/*
  Bulk JD import (10 files, ~1000 chars each) + PDF resume batch import
  (100 files, ~500 chars each) with polling and match checks.
*/

const http = require('http');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3001';
const API_PREFIX = '/api';

const JD_COUNT = 10;
const JD_TARGET_LEN = 1000;
const PDF_COUNT = 100;
const PDF_TARGET_LEN = 500;
const PDF_BATCH_SIZE = 20;
const PDF_DEPARTMENT = '';

const WAIT_BETWEEN_POLLS_MS = 1000;
const POLL_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestJson(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(API_PREFIX + path, BASE_URL);
    const data = body ? JSON.stringify(body) : null;
    const req = http.request(
      url,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: raw ? JSON.parse(raw) : {} });
          } catch (err) {
            resolve({ status: res.statusCode, data: raw });
          }
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function requestForm(path, formData) {
  if (typeof fetch !== 'function') {
    throw new Error('Global fetch is not available. Use Node 18+ to run this test.');
  }
  const url = new URL(API_PREFIX + path, BASE_URL);
  const res = await fetch(url, {
    method: 'POST',
    body: formData,
  });
  const text = await res.text();
  let data = text;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    // keep raw
  }
  return { status: res.status, data };
}

function generateText(targetLen, seed) {
  const base = `Responsibilities: build UI, optimize performance, improve UX, collaborate cross-team. Skills: React, Vue, TS, Node. Seed:${seed}. `;
  let text = '';
  while (text.length < targetLen) {
    text += base;
  }
  return text.slice(0, targetLen);
}

function wrapText(text, maxLen) {
  const lines = [];
  let i = 0;
  while (i < text.length) {
    lines.push(text.slice(i, i + maxLen));
    i += maxLen;
  }
  return lines;
}

function escapePdfText(text) {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function createSimplePdfBuffer(text) {
  const lines = wrapText(text, 80).map(escapePdfText);
  let content = 'BT /F1 12 Tf 72 720 Td\n';
  lines.forEach((line, idx) => {
    content += `(${line}) Tj`;
    if (idx < lines.length - 1) {
      content += '\n0 -14 Td\n';
    }
  });
  content += '\nET';

  const contentLength = Buffer.byteLength(content, 'utf8');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${contentLength} >>\nstream\n${content}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');

  pdf += `xref\n0 ${offsets.length}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += 'trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\n';
  pdf += 'startxref\n' + xrefOffset + '\n%%EOF\n';

  return Buffer.from(pdf, 'utf8');
}

function newFormData() {
  if (typeof FormData !== 'function' || typeof Blob !== 'function') {
    throw new Error('FormData/Blob not available. Use Node 18+ to run this test.');
  }
  return new FormData();
}

async function importJds() {
  log('\n== JD bulk import (10 files) ==', 'blue');
  const form = newFormData();

  for (let i = 0; i < JD_COUNT; i++) {
    const title = `jd_long_${String(i + 1).padStart(2, '0')}`;
    const content = generateText(JD_TARGET_LEN, `JD-${i + 1}`);
    const buffer = Buffer.from(content, 'utf8');
    const blob = new Blob([buffer], { type: 'text/plain' });
    form.append('files', blob, `${title}.txt`);
  }

  const start = Date.now();
  const res = await requestForm('/job-descriptions/import', form);
  const ms = Date.now() - start;

  if (res.status !== 200 || !res.data || res.data.success !== true) {
    throw new Error(`JD import failed: HTTP ${res.status} ${JSON.stringify(res.data)}`);
  }

  const { imported = 0, skipped = 0, ids = [], errors = [] } = res.data.data || {};
  log(`Imported: ${imported}, Skipped: ${skipped}, Time: ${ms}ms`, 'green');
  if (errors.length) {
    log(`Errors (first ${errors.length}): ${errors.join(' | ')}`, 'yellow');
  }

  return ids;
}

async function checkMatches(jdIds) {
  log('\n== JD match checks ==', 'blue');
  const results = [];
  for (const id of jdIds) {
    const start = Date.now();
    const res = await requestJson('GET', `/job-descriptions/${id}/matches?limit=5`);
    const ms = Date.now() - start;

    if (res.status !== 200 || !res.data || res.data.success !== true) {
      throw new Error(`Match check failed for ${id}: HTTP ${res.status} ${JSON.stringify(res.data)}`);
    }

    const candidates = res.data.data || res.data.candidates || [];
    results.push({ id, count: candidates.length, ms });
    log(`JD ${id} -> candidates: ${candidates.length}, ${ms}ms`, 'cyan');
  }
  return results;
}

async function uploadPdfBatch(batchIndex, count) {
  const form = newFormData();
  for (let i = 0; i < count; i++) {
    const seq = batchIndex * PDF_BATCH_SIZE + i + 1;
    const text = generateText(PDF_TARGET_LEN, `PDF-${seq}`);
    const pdfBuffer = createSimplePdfBuffer(text);
    const blob = new Blob([pdfBuffer], { type: 'application/pdf' });
    form.append('files', blob, `resume_${String(seq).padStart(3, '0')}.pdf`);
  }
  form.append('department', PDF_DEPARTMENT);

  const start = Date.now();
  const res = await requestForm('/resumes/batch-upload-pdf', form);
  const ms = Date.now() - start;

  if (res.status !== 200 || !res.data || res.data.success !== true) {
    throw new Error(`PDF batch upload failed: HTTP ${res.status} ${JSON.stringify(res.data)}`);
  }

  const jobId = res.data.data && res.data.data.jobId;
  if (!jobId) {
    throw new Error(`Missing jobId: ${JSON.stringify(res.data)}`);
  }

  log(`Batch ${batchIndex + 1}: jobId=${jobId}, ${ms}ms`, 'green');
  return jobId;
}

async function pollJob(jobId) {
  const start = Date.now();
  while (true) {
    const res = await requestJson('GET', `/resumes/job/${jobId}/status`);
    if (res.status !== 200 || !res.data || res.data.success !== true) {
      throw new Error(`Job status failed: HTTP ${res.status} ${JSON.stringify(res.data)}`);
    }
    const data = res.data.data || {};
    const status = data.status;
    const progress = data.progress || {};
    log(`Job ${jobId}: status=${status}, ${progress.completed || 0}/${progress.total || 0} (${progress.percentage || 0}%)`, 'cyan');

    if (status === 'completed') {
      return data;
    }
    if (status === 'failed') {
      throw new Error(`Job failed: ${data.errorMessage || 'unknown error'}`);
    }

    if (Date.now() - start > POLL_TIMEOUT_MS) {
      throw new Error(`Job timeout after ${POLL_TIMEOUT_MS}ms`);
    }
    await sleep(WAIT_BETWEEN_POLLS_MS);
  }
}

async function run() {
  log('Bulk JD + PDF deep test', 'blue');

  const jdIds = await importJds();
  if (jdIds.length === 0) {
    log('No JD IDs returned, skipping match checks.', 'yellow');
  } else {
    await checkMatches(jdIds);
  }

  log('\n== PDF resume batch upload (100 files) ==', 'blue');
  const batchCount = Math.ceil(PDF_COUNT / PDF_BATCH_SIZE);
  const jobIds = [];

  for (let i = 0; i < batchCount; i++) {
    const remaining = PDF_COUNT - i * PDF_BATCH_SIZE;
    const currentBatchSize = Math.min(PDF_BATCH_SIZE, remaining);
    const jobId = await uploadPdfBatch(i, currentBatchSize);
    jobIds.push(jobId);
  }

  let totalCreated = 0;
  for (const jobId of jobIds) {
    const result = await pollJob(jobId);
    totalCreated += (result.createdResumes || []).length;
  }

  log(`\nPDF batch upload completed. Total created resumes: ${totalCreated}`, 'green');

  log('\n== Sample resume list ==', 'blue');
  const list = await requestJson('GET', '/resumes?page=1&pageSize=5');
  if (list.status === 200 && list.data && list.data.success) {
    const rows = list.data.data || [];
    log(`Resumes page 1 size 5 -> ${rows.length} rows`, 'cyan');
  } else {
    log(`Failed to list resumes: HTTP ${list.status}`, 'yellow');
  }

  log('\nAll tests finished.', 'green');
}

run().catch((err) => {
  log(`\nTest failed: ${err.message}`, 'red');
  process.exit(1);
});
