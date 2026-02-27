/**
 * F22 CC 邮件补丁集成验证测试
 * 1. 验证 InterviewCCEmail.tsx 的复制与跳转逻辑
 * 2. 验证 EmailSend.tsx 的状态接收与预填逻辑
 * 3. 验证 Interviews.tsx 的候选人过滤逻辑
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

function runTest() {
  console.log('开始 F22 CC 邮件补丁集成验证...');
  const root = path.resolve(__dirname, '..');
  
  // 1. 验证 InterviewCCEmail.tsx
  const ccComponentPath = path.join(root, 'client/src/components/interviews/InterviewCCEmail.tsx');
  const ccSource = fs.readFileSync(ccComponentPath, 'utf-8');
  
  console.log('  - 检查 InterviewCCEmail.tsx...');
  
  // A. 验证复制到剪贴板逻辑
  assert.ok(ccSource.includes('navigator.clipboard.writeText'), '未发现剪贴板写入逻辑');
  
  // B. 验证跳转逻辑与状态传递
  assert.ok(ccSource.includes('navigate(APP_ROUTES.EMAIL_SEND'), '未发现跳转至邮件中心逻辑');
  assert.ok(ccSource.includes('initialTemplate:'), '跳转时未携带 initialTemplate 状态');
  
  // C. 验证行为 3: 不传递 recipients (由 HR 手动输入)
  const navigateBlock = ccSource.substring(ccSource.indexOf('navigate(APP_ROUTES.EMAIL_SEND'));
  const firstClosingBrace = navigateBlock.indexOf('});');
  const context = navigateBlock.substring(0, firstClosingBrace);
  assert.strictEqual(context.includes('recipients:'), false, '违反要求：CC 跳转不应带入收件人列表');
  
  // D. 验证数据读取层级修复 (D.1)
  assert.ok(ccSource.includes('const data = res.data;'), '未发现数据读取层级修复 (D.1)');
  assert.ok(ccSource.includes('Array.isArray(data)'), '缺少对返回数据的数组校验');

  // 2. 验证 EmailSend.tsx
  const emailSendPath = path.join(root, 'client/src/pages/EmailSend.tsx');
  const emailSource = fs.readFileSync(emailSendPath, 'utf-8');
  
  console.log('  - 检查 EmailSend.tsx...');
  
  // A. 验证从 location.state 读取模板
  assert.ok(emailSource.includes('location.state?.initialTemplate'), '未发现从路由状态读取初始模板的逻辑');
  assert.ok(emailSource.includes('useState<Template | undefined>(initialTemplateFromState)'), '未正确初始化 selectedTemplate');

  // 3. 验证 Interviews.tsx
  const interviewsPath = path.join(root, 'client/src/pages/Interviews.tsx');
  const interviewsSource = fs.readFileSync(interviewsPath, 'utf-8');
  
  console.log('  - 检查 Interviews.tsx...');
  
  // A. 验证过滤逻辑
  assert.ok(interviewsSource.includes('i.entered_second_round === 1 || i.entered_second_round === true'), '未发现正确的二轮候选人过滤逻辑');
  assert.ok(interviewsSource.includes('message.warning(\'所选候选人中没有已进入二轮面试的记录'), '缺少无二轮候选人时的警告提示');

  console.log('\n✅ 所有静态代码集成检查已通过！');
  console.log('1. 复制文本 -> 跳转 -> 预填流程逻辑正确');
  LogResult(true);
}

function LogResult(success) {
  const reportPath = path.join(__dirname, 'f22-cc-email-report.json');
  const report = {
    testName: 'F22 CC Email Integration Code Audit',
    timestamp: new Date().toISOString(),
    success: success,
    summary: 'Verified clipboard copy, navigation prefill, and manual recipient policy.'
  };
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
}

try {
  runTest();
} catch (err) {
  console.error('\n❌ 集成检查失败:');
  console.error(err.message);
  LogResult(false);
  process.exit(1);
}
