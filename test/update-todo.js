/**
 * 将 test/api-cases.js + test/report.json 动态展示到 TODO.md
 */

const fs = require('fs');
const path = require('path');
const { API_CASES } = require('./api-cases');

const START = '<!-- API_UNIT_TEST_DYNAMIC_START -->';
const END = '<!-- API_UNIT_TEST_DYNAMIC_END -->';
const PDF_START = '<!-- PDF_IMPORT_TEST_DYNAMIC_START -->';
const PDF_END = '<!-- PDF_IMPORT_TEST_DYNAMIC_END -->';
const DESKTOP_START = '<!-- DESKTOP_UNIT_TEST_DYNAMIC_START -->';
const DESKTOP_END = '<!-- DESKTOP_UNIT_TEST_DYNAMIC_END -->';

function renderDynamicSection(report) {
  const summaryLines = [];
  const resultMap = new Map();

  if (report && Array.isArray(report.results)) {
    for (const item of report.results) {
      resultMap.set(item.id, item);
    }
  }

  const generatedAt = report?.generatedAt || 'N/A';
  const passed = report?.passed ?? 0;
  const failed = report?.failed ?? 0;
  const executed = report?.executed ?? 0;

  summaryLines.push('## API 接口单元测试动态展示（自动生成）');
  summaryLines.push('');
  summaryLines.push('- 数据来源：`test/api-cases.js` + `test/report.json`');
  summaryLines.push(`- 最近执行时间：${generatedAt}`);
  summaryLines.push(`- 用例总数：${API_CASES.length}，已执行：${executed}，通过：${passed}，失败：${failed}`);
  summaryLines.push('');
  summaryLines.push('| 用例ID | 方法 | 路径 | 最近结果 |');
  summaryLines.push('|------|------|------|------|');

  for (const item of API_CASES) {
    const hit = resultMap.get(item.id);
    const status = !hit ? '未执行' : hit.pass ? '通过' : `失败: ${hit.detail?.error || '未知错误'}`;
    summaryLines.push(`| ${item.id} | ${item.method} | ${item.path} | ${status} |`);
  }

  return summaryLines.join('\n');
}

function renderPdfSection(report) {
  const generatedAt = report?.generatedAt || 'N/A';
  const total = report?.totalCases ?? 0;
  const passed = report?.passed ?? 0;
  const failed = report?.failed ?? 0;
  const success = report?.success === true;
  const rows = Array.isArray(report?.results) ? report.results : [];

  const lines = [];
  lines.push('## PDF 导入/解析测试动态展示（自动生成）');
  lines.push('');
  lines.push('- 数据来源：`test/pdf-report.json`');
  lines.push(`- 最近执行时间：${generatedAt}`);
  lines.push(`- 用例总数：${total}，通过：${passed}，失败：${failed}，状态：${success ? '通过' : '失败'}`);
  lines.push('');
  lines.push('| 用例ID | 结果 | 说明 |');
  lines.push('|------|------|------|');

  if (rows.length === 0) {
    lines.push('| N/A | 未执行 | 尚未生成 PDF 测试报告 |');
  } else {
    for (const item of rows) {
      const status = item.pass ? '通过' : '失败';
      const detail = item.pass
        ? JSON.stringify(item.detail || {})
        : (item.detail?.error || '未知错误');
      lines.push(`| ${item.id} | ${status} | ${detail} |`);
    }
  }

  return lines.join('\n');
}

function renderDesktopSection(report) {
  const generatedAt = report?.generatedAt || 'N/A';
  const total = report?.totalCases ?? 0;
  const passed = report?.passed ?? 0;
  const failed = report?.failed ?? 0;
  const success = report?.success === true;
  const rows = Array.isArray(report?.results) ? report.results : [];

  const lines = [];
  lines.push('## 桌面打包/更新单元测试动态展示（自动生成）');
  lines.push('');
  lines.push('- 数据来源：`test/desktop-report.json`');
  lines.push(`- 最近执行时间：${generatedAt}`);
  lines.push(`- 用例总数：${total}，通过：${passed}，失败：${failed}，状态：${success ? '通过' : '失败'}`);
  lines.push('');
  lines.push('| 用例ID | 结果 | 说明 |');
  lines.push('|------|------|------|');

  if (rows.length === 0) {
    lines.push('| N/A | 未执行 | 尚未生成桌面测试报告 |');
  } else {
    for (const item of rows) {
      const status = item.pass ? '通过' : '失败';
      const detail = item.pass
        ? JSON.stringify(item.detail || {})
        : (item.detail?.error || '未知错误');
      lines.push(`| ${item.id} | ${status} | ${detail} |`);
    }
  }

  return lines.join('\n');
}

function main() {
  const root = path.resolve(__dirname, '..');
  const todoPath = path.join(root, 'TODO.md');
  const reportPath = path.join(root, 'test', 'report.json');
  const pdfReportPath = path.join(root, 'test', 'pdf-report.json');
  const desktopReportPath = path.join(root, 'test', 'desktop-report.json');

  const todo = fs.readFileSync(todoPath, 'utf-8');
  const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf-8')) : null;
  const pdfReport = fs.existsSync(pdfReportPath) ? JSON.parse(fs.readFileSync(pdfReportPath, 'utf-8')) : null;
  const desktopReport = fs.existsSync(desktopReportPath) ? JSON.parse(fs.readFileSync(desktopReportPath, 'utf-8')) : null;
  const section = renderDynamicSection(report);
  const pdfSection = renderPdfSection(pdfReport);
  const desktopSection = renderDesktopSection(desktopReport);

  let next;
  if (todo.includes(START) && todo.includes(END)) {
    const pattern = new RegExp(`${START}[\\s\\S]*?${END}`, 'm');
    next = todo.replace(pattern, `${START}\n${section}\n${END}`);
  } else {
    next = `${todo}\n\n${START}\n${section}\n${END}\n`;
  }

  if (next.includes(PDF_START) && next.includes(PDF_END)) {
    const pdfPattern = new RegExp(`${PDF_START}[\\s\\S]*?${PDF_END}`, 'm');
    next = next.replace(pdfPattern, `${PDF_START}\n${pdfSection}\n${PDF_END}`);
  } else {
    next = `${next}\n${PDF_START}\n${pdfSection}\n${PDF_END}\n`;
  }

  if (next.includes(DESKTOP_START) && next.includes(DESKTOP_END)) {
    const desktopPattern = new RegExp(`${DESKTOP_START}[\\s\\S]*?${DESKTOP_END}`, 'm');
    next = next.replace(desktopPattern, `${DESKTOP_START}\n${desktopSection}\n${DESKTOP_END}`);
  } else {
    next = `${next}\n${DESKTOP_START}\n${desktopSection}\n${DESKTOP_END}\n`;
  }

  fs.writeFileSync(todoPath, next, 'utf-8');
  console.log('[TODO] dynamic api/pdf/desktop test sections updated');
}

main();
