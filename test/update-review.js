/**
 * 将 test/api-cases.js + test/report.json 动态展示到 REVIEW.md
 */

const fs = require('fs');
const path = require('path');
const { API_CASES } = require('./api-cases');

const START = '<!-- API_UNIT_TEST_REVIEW_START -->';
const END = '<!-- API_UNIT_TEST_REVIEW_END -->';

function renderSection(report) {
  const generatedAt = report?.generatedAt || 'N/A';
  const totalCases = API_CASES.length;
  const executed = report?.executed ?? 0;
  const passed = report?.passed ?? 0;
  const failed = report?.failed ?? 0;
  const success = report?.success === true;
  const resultMap = new Map((report?.results || []).map((item) => [item.id, item]));

  const lines = [];
  lines.push('## API 接口测试动态展示（自动生成）');
  lines.push('');
  lines.push(`- 数据来源：\`test/api-cases.js\` + \`test/report.json\``);
  lines.push(`- 最近执行时间：${generatedAt}`);
  lines.push(`- 用例总数：${totalCases}，已执行：${executed}，通过：${passed}，失败：${failed}，状态：${success ? '通过' : '失败'}`);
  lines.push('');
  lines.push('| 用例ID | 方法 | 路径 | 结果 | 耗时(ms) |');
  lines.push('|------|------|------|------|------|');

  for (const item of API_CASES) {
    const hit = resultMap.get(item.id);
    const status = !hit ? '未执行' : hit.pass ? '通过' : `失败: ${hit.detail?.error || '未知错误'}`;
    const duration = hit?.durationMs ?? '-';
    lines.push(`| ${item.id} | ${item.method} | ${item.path} | ${status} | ${duration} |`);
  }

  return lines.join('\n');
}

function main() {
  const root = path.resolve(__dirname, '..');
  const reviewPath = path.join(root, 'REVIEW.md');
  const reportPath = path.join(root, 'test', 'report.json');

  const review = fs.readFileSync(reviewPath, 'utf-8');
  const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf-8')) : null;
  const section = renderSection(report);

  let next = review;
  if (review.includes(START) && review.includes(END)) {
    const pattern = new RegExp(`${START}[\\s\\S]*?${END}`, 'm');
    next = review.replace(pattern, `${START}\n${section}\n${END}`);
  } else {
    next = `${review.trimEnd()}\n\n${START}\n${section}\n${END}\n`;
  }

  fs.writeFileSync(reviewPath, next, 'utf-8');
  console.log('[REVIEW] dynamic api test section updated');
}

main();

