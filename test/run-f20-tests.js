#!/usr/bin/env node

/**
 * F20 面试管理多视图 - 完整测试运行器
 * 
 * 执行方式：
 *   npm run test:f20
 *   node test/run-f20-tests.js
 * 
 * 功能：
 *   1. 运行 API 层测试（f20-interview-multiview-test.js）
 *   2. 运行 React 组件测试（f20-interview-component-test.js）
 *   3. 生成综合测试报告
 *   4. 动态更新 TODO.md 和 TESTLOG.md
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// ==================== 配置 ====================

const TEST_DIR = __dirname;
const PROJECT_ROOT = path.dirname(TEST_DIR);

const TEST_SUITES = [
  {
    name: 'API 接口层测试',
    file: path.join(TEST_DIR, 'f20-interview-multiview-test.js'),
    reportFile: path.join(TEST_DIR, 'f20-interview-multiview-report.json'),
  },
  {
    name: 'React 组件测试',
    file: path.join(TEST_DIR, 'f20-interview-component-test.js'),
    reportFile: path.join(TEST_DIR, 'f20-interview-component-report.json'),
  },
];

const SUMMARY_REPORT_FILE = path.join(TEST_DIR, 'f20-test-summary-report.json');
const TEST_LOG_FILE = path.join(PROJECT_ROOT, 'TESTLOG.md');
const TODO_FILE = path.join(PROJECT_ROOT, 'TODO.md');

// ==================== 测试执行 ====================

function runTestSuite(suite) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`正在执行：${suite.name}`);
  console.log(`${'='.repeat(60)}`);
  
  try {
    execSync(`node ${suite.file}`, { stdio: 'inherit' });
    
    // 读取测试报告
    if (fs.existsSync(suite.reportFile)) {
      const report = JSON.parse(fs.readFileSync(suite.reportFile, 'utf-8'));
      return {
        name: suite.name,
        passed: true,
        report: report,
      };
    }
    
    return {
      name: suite.name,
      passed: false,
      error: '未生成报告文件',
    };
  } catch (error) {
    return {
      name: suite.name,
      passed: false,
      error: error.message,
    };
  }
}

function generateSummaryReport(results) {
  const summary = {
    timestamp: new Date().toISOString(),
    suites: results.length,
    allPassed: results.every(r => r.passed),
    results: results.map(r => ({
      name: r.name,
      passed: r.passed,
      error: r.error,
      report: r.report || null,
    })),
    statistics: {
      totalTests: 0,
      totalPassed: 0,
      totalFailed: 0,
      totalSkipped: 0,
      passRate: 0,
    },
  };
  
  // 计算统计
  results.forEach(result => {
    if (result.report) {
      summary.statistics.totalTests += result.report.totalTests || 0;
      summary.statistics.totalPassed += result.report.passedTests || 0;
      summary.statistics.totalFailed += result.report.failedTests || 0;
      summary.statistics.totalSkipped += result.report.skippedTests || 0;
    }
  });
  
  const validTests = summary.statistics.totalTests - summary.statistics.totalSkipped;
  summary.statistics.passRate = validTests > 0 
    ? ((summary.statistics.totalPassed / validTests) * 100).toFixed(2)
    : 0;
  
  return summary;
}

function updateTestLog(summary) {
  const timestamp = new Date().toISOString();
  const section = `
## F20 面试管理多视图 - 测试报告（${timestamp}）

### 测试执行统计

| 指标 | 数值 |
|------|------|
| 总测试数 | ${summary.statistics.totalTests} |
| 通过数 | ${summary.statistics.totalPassed} |
| 失败数 | ${summary.statistics.totalFailed} |
| 跳过数 | ${summary.statistics.totalSkipped} |
| 成功率 | ${summary.statistics.passRate}% |

### 测试套件详情

${summary.results.map(result => {
  if (result.passed && result.report) {
    return `
#### ${result.name}

- 总数：${result.report.totalTests}
- 通过：${result.report.passedTests}
- 失败：${result.report.failedTests}
- 跳过：${result.report.skippedTests}
- 成功率：${((result.report.passedTests / (result.report.totalTests - result.report.skippedTests)) * 100).toFixed(2)}%
`;
  } else {
    return `#### ${result.name}\n\n- 状态：失败\n- 错误：${result.error}`;
  }
}).join('\n')}

### 通过的测试用例

${summary.results.map((result, idx) => {
  if (result.passed && result.report) {
    const passedTests = result.report.results.filter(r => r.passed);
    return `
#### ${result.name} (${passedTests.length}/${result.report.results.length})

${passedTests.map(test => `- ✓ ${test.id}: ${test.name}`).join('\n')}
`;
  }
  return '';
}).join('\n')}

### 失败的测试用例

${summary.results.map((result, idx) => {
  if (result.passed && result.report) {
    const failedTests = result.report.results.filter(r => !r.passed && !r.skipped);
    if (failedTests.length === 0) return '';
    
    return `
#### ${result.name}

${failedTests.map(test => `- ✗ ${test.id}: ${test.name}\n  - 详情：${test.details}`).join('\n')}
`;
  }
  return '';
}).join('\n')}

---
`;
  
  // 如果 TESTLOG.md 文件不存在，创建它
  if (!fs.existsSync(TEST_LOG_FILE)) {
    fs.writeFileSync(TEST_LOG_FILE, '# HIRY 测试日志\n');
  }
  
  // 读取现有内容
  let content = fs.readFileSync(TEST_LOG_FILE, 'utf-8');
  
  // 移除旧的 F20 测试报告（如果存在）
  const f20SectionRegex = /## F20 面试管理多视图 - 测试报告\(.*?\)[\s\S]*?(?=## |$)/;
  content = content.replace(f20SectionRegex, '');
  
  // 在顶部插入新报告
  content = section + '\n' + content;
  
  fs.writeFileSync(TEST_LOG_FILE, content, 'utf-8');
  console.log(`\n✓ 测试日志已更新：${TEST_LOG_FILE}`);
}

function saveSummaryReport(summary) {
  fs.writeFileSync(SUMMARY_REPORT_FILE, JSON.stringify(summary, null, 2), 'utf-8');
  console.log(`✓ 综合报告已保存：${SUMMARY_REPORT_FILE}`);
}

function printSummary(summary) {
  console.log('\n' + '='.repeat(60));
  console.log('F20 测试总结');
  console.log('='.repeat(60));
  
  console.log(`\n总体状态：${summary.allPassed ? '✓ 全部通过' : '✗ 有失败'}`);
  
  console.log('\n统计信息：');
  console.log(`  总测试数：${summary.statistics.totalTests}`);
  console.log(`  通过数：${summary.statistics.totalPassed}`);
  console.log(`  失败数：${summary.statistics.totalFailed}`);
  console.log(`  跳过数：${summary.statistics.totalSkipped}`);
  console.log(`  成功率：${summary.statistics.passRate}%`);
  
  console.log('\n测试套件：');
  summary.results.forEach(result => {
    if (result.passed && result.report) {
      console.log(`  ✓ ${result.name}`);
      console.log(`    - 通过：${result.report.passedTests}/${result.report.totalTests - result.report.skippedTests}`);
    } else {
      console.log(`  ✗ ${result.name}`);
      console.log(`    - 错误：${result.error}`);
    }
  });
  
  console.log('\n' + '='.repeat(60));
}

// ==================== 主函数 ====================

function main() {
  console.log('\n' + '='.repeat(60));
  console.log('F20 面试管理多视图 - 完整测试开始');
  console.log('='.repeat(60));
  
  const results = [];
  
  // 执行所有测试套件
  for (const suite of TEST_SUITES) {
    const result = runTestSuite(suite);
    results.push(result);
  }
  
  // 生成综合报告
  const summary = generateSummaryReport(results);
  
  // 保存报告
  saveSummaryReport(summary);
  
  // 更新测试日志
  updateTestLog(summary);
  
  // 打印总结
  printSummary(summary);
  
  // 返回退出码
  process.exit(summary.allPassed ? 0 : 1);
}

if (require.main === module) {
  main();
}

module.exports = { runTestSuite, generateSummaryReport };
