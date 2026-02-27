/**
 * F24 轻量余弦相似度服务单元测试
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

const cosineServicePath = path.join(__dirname, '../server/dist/services/cosine-similarity.js');
if (!fs.existsSync(cosineServicePath)) {
  console.error('请先执行 npm run build:server');
  process.exit(1);
}

const { calculateCosineSimilarity, extractExpandedTerms } = require(cosineServicePath);

async function runTest() {
  console.log('开始 F24 余弦相似度服务测试...');

  // 1) 中英混合：应有有效得分
  console.log('  - 测试中英混合文本匹配...');
  const jdCn = '岗位要求：负责报关、货运代理、供应链协同。';
  const cvEn = '5 years in customs clearance and freight forwarding with strong SCM background.';
  const mixedResult = calculateCosineSimilarity(jdCn, cvEn);
  assert.ok(mixedResult.score > 0, `中英混合文本分数应大于0，实际=${mixedResult.score}`);
  assert.ok(mixedResult.cosine > 0, `中英混合文本余弦值应大于0，实际=${mixedResult.cosine}`);

  // 2) 空文本：应稳定返回0
  console.log('  - 测试空文本兜底...');
  const emptyResult = calculateCosineSimilarity('', 'Node.js React');
  assert.strictEqual(emptyResult.score, 0);
  assert.strictEqual(emptyResult.cosine, 0);

  // 3) 无重叠文本：应接近0
  console.log('  - 测试低重叠文本...');
  const unrelatedResult = calculateCosineSimilarity(
    '财务审计 税务 合并报表',
    'React TypeScript Node.js distributed systems'
  );
  assert.ok(unrelatedResult.score <= 15, `无重叠文本分数应较低，实际=${unrelatedResult.score}`);

  // 4) 词项扩展：应能把中文词扩展到英文同义词
  console.log('  - 测试词项扩展...');
  const expanded = extractExpandedTerms('报关 货运代理');
  assert.ok(expanded.includes('customs clearance'), '中文“报关”应扩展到 customs clearance');
  assert.ok(expanded.includes('freight forwarding'), '中文“货运代理”应扩展到 freight forwarding');

  console.log('\n✅ F24 余弦相似度服务测试通过！');
}

runTest().catch((error) => {
  console.error('\n❌ F24 余弦相似度服务测试失败:');
  console.error(error);
  process.exit(1);
});
