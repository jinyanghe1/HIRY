/**
 * F24 技能归一化与跨语言匹配单元测试
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

// 确保 server 已构建
const normServicePath = path.join(__dirname, '../server/dist/services/skill-norm.js');
if (!fs.existsSync(normServicePath)) {
  console.error('请先执行 npm run build:server');
  process.exit(1);
}

const { normalizeText, expandSkillAliases, isSkillMatch, matchSkillSets } = require(normServicePath);

async function runTest() {
  console.log('开始 F24 技能归一化单元测试...');

  // 1. 测试 normalizeText
  console.log('  - 测试 normalizeText...');
  assert.strictEqual(normalizeText('Node.js'), 'nodejs');
  assert.strictEqual(normalizeText('Freight Forwarding '),'freight forwarding');
  assert.strictEqual(normalizeText('集卡/拖车'), '集卡拖车');

  // 2. 测试 expandSkillAliases
  console.log('  - 测试 expandSkillAliases...');
  const customsAliases = expandSkillAliases('报关');
  assert.ok(customsAliases.has('customs clearance'), '应包含英文翻译');
  assert.ok(customsAliases.has('customs broker'), '应包含同义词');
  assert.ok(customsAliases.has('报检'), '应包含中文别名');

  const wmsAliases = expandSkillAliases('WMS');
  assert.ok(wmsAliases.has('仓储管理'), '应能反向匹配中文');

  // 3. 测试 isSkillMatch
  console.log('  - 测试 isSkillMatch...');
  assert.ok(isSkillMatch('报关', 'Customs Clearance'), '中向英匹配失败');
  assert.ok(isSkillMatch('Freight Forwarding', '货代'), '英向中匹配失败');
  assert.ok(isSkillMatch('SCM', '供应链管理'), '缩写匹配失败');
  assert.ok(!isSkillMatch('Java', 'Python'), '无关词不应匹配');

  // 4. 测试 matchSkillSets
  console.log('  - 测试 matchSkillSets...');
  const jdSkills = ['Freight Forwarding', 'Customs Clearance', 'Java'];
  const resumeSkills = ['货代', '报关员', '报检', 'Node.js'];
  
  const result = matchSkillSets(jdSkills, resumeSkills);
  // Freight Forwarding 匹配 货代
  // Customs Clearance 匹配 报关员 (通过 'customs clearance' -> 'customs_clearance' 规范词 -> ['报关', '报检', ...])
  // 注意：'报关员' 没在词典里，但 '报关' 在。我们的词典里有 '报关'。
  // 让我们检查词典内容。
  
  console.log('匹配结果:', result);
  assert.strictEqual(result.matched.length, 2, '匹配数量不符');
  assert.ok(result.matched.some(m => m.includes('Freight Forwarding')), 'Freight Forwarding 应匹配');
  assert.ok(result.matched.some(m => m.includes('Customs Clearance')), 'Customs Clearance 应匹配');
  assert.strictEqual(result.missing[0], 'Java', 'Java 应缺失');

  console.log('\n✅ F24 技能归一化单元测试通过！');
}

runTest().catch(console.error);
