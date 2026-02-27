/**
 * F22 占位符功能测试
 * 验证 {{evaluation_comment}}, {{interview_time}}, {{department}} 的渲染
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');

// 模拟环境
process.env.NODE_ENV = 'test';

// 动态载入数据库和高级邮件服务
// 注意：我们需要确保在导入之前数据库已初始化
const db = require('../server/dist/database').default;
const { buildPlaceholderContext, replacePlaceholders } = require('../server/dist/services/email-advanced');

async function runTest() {
  console.log('开始 F22 占位符功能测试...');

  try {
    // 1. 准备测试数据
    const resumeId = 'test-resume-' + Date.now();
    const interviewId = 'test-interview-' + Date.now();

    db.prepare(`
      INSERT INTO resumes (id, candidate_name, position, department, status)
      VALUES (?, ?, ?, ?, ?)
    `).run(resumeId, '张三', '软件工程师', '技术部', 'interview');

    db.prepare(`
      INSERT INTO interviews (id, resume_id, candidate_name, candidate_email, scheduled_at, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(interviewId, resumeId, '张三', 'zhangsan@example.com', '2026-03-01T14:00:00Z', 'completed');

    // 插入评价
    db.prepare(`
      INSERT INTO interview_evaluations (interview_id, evaluation_comment, rating)
      VALUES (?, ?, ?)
    `).run(interviewId, '表现优秀，技术扎实', 5);

    // 2. 模拟从数据库获取数据并构建上下文
    const resume = db.prepare('SELECT * FROM resumes WHERE id = ?').get(resumeId);
    
    // 我们需要包含评价信息的面试数据
    const interview = db.prepare(`
      SELECT i.*, e.evaluation_comment 
      FROM interviews i
      LEFT JOIN interview_evaluations e ON i.id = e.interview_id
      WHERE i.id = ?
    `).get(interviewId);

    const context = buildPlaceholderContext(resume, interview);

    console.log('生成的上下文:', context);

    // 3. 测试占位符替换
    const template = '候选人：{{candidate_name}}，面试时间：{{interview_time}}，部门：{{department}}，评价意见：{{evaluation_comment}}';
    const rendered = replacePlaceholders(template, context);

    console.log('渲染结果:', rendered);

    // 4. 断言验证
    assert.ok(rendered.includes('张三'), '姓名替换失败');
    assert.ok(rendered.includes('技术部'), '部门替换失败');
    assert.ok(rendered.includes('2026'), '时间替换失败');
    assert.ok(rendered.includes('表现优秀，技术扎实'), '评价意见替换失败');

    console.log('\n✅ F22 占位符渲染测试通过！');
  } catch (error) {
    console.error('\n❌ F22 占位符渲染测试失败:');
    console.error(error);
    process.exit(1);
  }
}

// 确保 server 已构建
if (!fs.existsSync(path.join(__dirname, '../server/dist'))) {
  console.error('请先执行 npm run build:server');
  process.exit(1);
}

runTest();
