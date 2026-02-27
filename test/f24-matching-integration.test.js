/**
 * F24 跨语言匹配评分集成测试
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

// 模拟环境
process.env.NODE_ENV = 'test';

const root = path.resolve(__dirname, '..');
const dbModule = require(path.join(root, 'server/dist/database')).default;
const { calculateMatchingScore } = require(path.join(root, 'server/dist/services/job-description'));

async function runTest() {
  console.log('开始 F24 跨语言匹配评分集成测试...');

  try {
    // 1. 准备测试数据
    const resumeId = 'f24-test-resume-' + Date.now();
    const jdId = 'f24-test-jd-' + Date.now();

    // 简历：英文技能，有 5 年经验
    dbModule.prepare(`
      INSERT INTO resumes (id, candidate_name, skills, experience_years, salary_min, salary_max, location, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      resumeId, 
      'English Candidate', 
      JSON.stringify(['Freight Forwarding', 'SCM', 'Customs Clearance', 'Python']),
      5, 
      20000, 30000, 
      '上海', 
      'new'
    );

    // JD：中文技能要求，要求 3-8 年经验
    dbModule.prepare(`
      INSERT INTO job_descriptions (id, title, required_skills, preferred_skills, min_experience_years, max_experience_years, salary_min, salary_max, location, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      jdId,
      '货代主管',
      JSON.stringify(['货运代理', '报关']), // 必选技能 (中文)
      JSON.stringify(['供应链管理', 'Java']), // 优选技能 (中文)
      3, 8,
      15000, 35000,
      '上海',
      'active'
    );

    // 2. 执行规则模式计算
    console.log('  - 执行规则模式匹配计算...');
    const result = calculateMatchingScore(resumeId, jdId);

    console.log('规则模式匹配结果评分:', {
      overall: result.overall_score,
      skill: result.skill_match_score,
      exp: result.experience_match_score,
      fit_reason: result.matching_details.fit_reason
    });

    // 3. 断言验证
    // 必选技能：货运代理(英:Freight Forwarding) 命中，报关(英:Customs Clearance) 命中。 2/2 -> 100分 (必选权重 80%)
    // 优选技能：供应链管理(英:SCM) 命中，Java 未命中。 1/2 -> 50分 (优选权重 20%)
    // 技能总分 = 100 * 0.8 + 50 * 0.2 = 90
    assert.ok(result.skill_match_score >= 85, `技能分过低: ${result.skill_match_score}`);
    assert.ok(result.matching_details.matched_skills.some(s => s.includes('货运代理')), '应命中货运代理');
    assert.ok(result.matching_details.matched_skills.some(s => s.includes('供应链管理')), '应命中供应链管理');
    
    // 经验分：5年在 3-8年范围内，中位数 5.5。 |5 - 5.5| = 0.5. 100 - 0.5 * 10 = 95.
    assert.ok(result.experience_match_score >= 90, `经验分不符: ${result.experience_match_score}`);

    // 4. 执行 hybrid（规则+余弦）模式计算
    console.log('  - 执行 hybrid 模式匹配计算...');
    const hybrid = calculateMatchingScore(resumeId, jdId, {
      enableCosine: true,
      cosineWeight: 0.3,
    });
    console.log('hybrid 模式匹配结果评分:', {
      overall: hybrid.overall_score,
      ruleOverall: hybrid.matching_details.rule_overall_score,
      cosine: hybrid.matching_details.cosine_score,
      mode: hybrid.matching_details.scoring_mode,
    });
    assert.strictEqual(hybrid.matching_details.scoring_mode, 'hybrid', '应为 hybrid 模式');
    assert.ok(typeof hybrid.matching_details.cosine_score === 'number', '应包含 cosine_score');
    assert.ok(typeof hybrid.matching_details.cosine_weight === 'number', '应包含 cosine_weight');
    assert.ok(Math.abs(hybrid.overall_score - result.overall_score) > 0.001, 'hybrid 总分应与纯规则分不同');

    console.log('\n✅ F24 跨语言匹配评分集成测试通过！');
  } catch (error) {
    console.error('\n❌ F24 跨语言匹配评分集成测试失败:');
    console.error(error);
    process.exit(1);
  }
}

runTest();
