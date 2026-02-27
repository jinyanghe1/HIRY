/**
 * F24 候选人预筛扩展集成测试
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const axios = require('axios');

// 模拟环境
process.env.NODE_ENV = 'test';

const root = path.resolve(__dirname, '..');
const dbModule = require(path.join(root, 'server/dist/database')).default;
// 我们不直接测试 API，而是测试逻辑
const { expandSkillAliases } = require(path.join(root, 'server/dist/services/skill-norm'));

async function runTest() {
  console.log('开始 F24 候选人预筛扩展逻辑测试...');

  try {
    // 1. 准备测试数据
    const resumeId = 'f24-prefilter-resume-' + Date.now();
    
    // 简历：只有英文技能 'Customs Clearance'
    dbModule.prepare(`
      INSERT INTO resumes (id, candidate_name, skills, raw_content, status)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      resumeId, 
      'English Candidate', 
      JSON.stringify(['Customs Clearance']), 
      'Work experience in logistics and customs clearance.',
      'new'
    );

    // 2. 模拟 JD 关键词扩展
    console.log('  - 模拟从中文关键词扩展...');
    const jdKeywords = ['报关'];
    const expandedKeywordsSet = new Set();
    jdKeywords.forEach(k => {
      const expanded = expandSkillAliases(k);
      expanded.forEach(ek => expandedKeywordsSet.add(ek));
    });
    
    const expandedKeywords = Array.from(expandedKeywordsSet);
    console.log('扩展后的关键词:', expandedKeywords);
    
    // 验证 'customs clearance' 是否在扩展词中
    assert.ok(expandedKeywords.includes('customs clearance'), '扩展词应包含英文对应项');

    // 3. 模拟数据库查询逻辑
    const clauses = [];
    const params = [];
    for (const k of expandedKeywords) {
      clauses.push('(skills LIKE ? OR raw_content LIKE ? OR position LIKE ?)');
      const like = `%${k}%`;
      params.push(like, like, like);
    }
    
    const results = dbModule.prepare(`
      SELECT id FROM resumes
      WHERE id = ? AND (${clauses.join(' OR ')})
    `).all(resumeId, ...params);

    console.log('预筛命中结果数:', results.length);
    assert.strictEqual(results.length, 1, '原本只有中文关键词时无法命中，扩展后应能命中');

    console.log('\n✅ F24 候选人预筛扩展逻辑测试通过！');
  } catch (error) {
    console.error('\n❌ F24 候选人预筛扩展逻辑测试失败:');
    console.error(error);
    process.exit(1);
  }
}

runTest();
