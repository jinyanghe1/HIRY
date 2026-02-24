#!/usr/bin/env node
/**
 * JD上传与匹配度功能测试
 * 测试流程：
 * 1. 创建JD（文本方式）
 * 2. 上传JD文件（如果有测试文件）
 * 3. 获取JD列表
 * 4. 获取JD详情
 * 5. 计算匹配候选人
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:3001';
const API_PREFIX = '/api';

// 颜色输出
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

// HTTP 请求封装
function request(method, path, data = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3001,
      path: `${API_PREFIX}${path}`,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const jsonBody = body ? JSON.parse(body) : {};
          resolve({ status: res.statusCode, data: jsonBody, headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, data: body, headers: res.headers });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

// 测试用例
const tests = [];
let passCount = 0;
let failCount = 0;
let createdJdId = null;

function test(name, fn) {
  tests.push({ name, fn });
}

// ==================== 测试用例定义 ====================

test('1. 创建JD（文本方式）', async () => {
  const jdData = {
    title: '高级前端工程师（测试JD）',
    content: `
岗位职责：
1. 负责前端架构设计和核心代码开发
2. 优化前端性能，提升用户体验
3. 参与技术选型和技术攻关

任职要求：
1. 5年以上前端开发经验
2. 精通React、Vue等主流框架
3. 熟悉TypeScript、Webpack等工具
4. 有大型项目经验者优先
5. 良好的沟通能力和团队协作精神

薪资范围：20-35K
工作地点：北京
    `.trim(),
    department: '技术部',
    status: 'active'
  };

  const res = await request('POST', '/job-descriptions', jdData);
  
  if (res.status === 200 || res.status === 201) {
    if (res.data.success && res.data.data && res.data.data.id) {
      createdJdId = res.data.data.id;
      log(`  ✓ JD创建成功，ID: ${createdJdId}`, 'green');
      log(`  ✓ JD标题: ${res.data.data.title}`, 'cyan');
      return { pass: true, message: `创建成功，ID=${createdJdId}` };
    } else {
      throw new Error('响应格式异常：' + JSON.stringify(res.data));
    }
  } else {
    throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data)}`);
  }
});

test('2. 获取JD列表', async () => {
  const res = await request('GET', '/job-descriptions?page=1&limit=10');
  
  if (res.status === 200) {
    if (res.data.success && Array.isArray(res.data.data)) {
      log(`  ✓ 获取JD列表成功，共 ${res.data.data.length} 条`, 'green');
      if (res.data.data.length > 0) {
        log(`  ✓ 第一条JD: ${res.data.data[0].title}`, 'cyan');
      }
      return { pass: true, message: `获取到 ${res.data.data.length} 条JD` };
    } else {
      throw new Error('响应格式异常：' + JSON.stringify(res.data));
    }
  } else {
    throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data)}`);
  }
});

test('3. 获取JD详情', async () => {
  if (!createdJdId) {
    throw new Error('未找到已创建的JD ID，请先运行测试1');
  }

  const res = await request('GET', `/job-descriptions/${createdJdId}`);
  
  if (res.status === 200) {
    if (res.data.success && res.data.data) {
      log(`  ✓ 获取JD详情成功`, 'green');
      log(`  ✓ 标题: ${res.data.data.title}`, 'cyan');
      log(`  ✓ 部门: ${res.data.data.department || 'N/A'}`, 'cyan');
      log(`  ✓ 状态: ${res.data.data.status || 'N/A'}`, 'cyan');
      return { pass: true, message: '详情获取成功' };
    } else {
      throw new Error('响应格式异常：' + JSON.stringify(res.data));
    }
  } else {
    throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data)}`);
  }
});

test('4. 获取匹配候选人', async () => {
  if (!createdJdId) {
    throw new Error('未找到已创建的JD ID，请先运行测试1');
  }

  const res = await request('GET', `/job-descriptions/${createdJdId}/matches?limit=10`);
  
  if (res.status === 200) {
    if (res.data.success) {
      const candidates = res.data.data || res.data.candidates || [];
      const summary = res.data.summary;
      
      log(`  ✓ 匹配计算成功`, 'green');
      log(`  ✓ 匹配候选人数量: ${candidates.length}`, 'cyan');
      
      if (summary) {
        log(`  ✓ 匹配总数: ${summary.total || 0}`, 'cyan');
        log(`  ✓ 高匹配度(>70%): ${summary.highMatch || 0}`, 'cyan');
        log(`  ✓ 中匹配度(40-70%): ${summary.mediumMatch || 0}`, 'cyan');
        log(`  ✓ 低匹配度(<40%): ${summary.lowMatch || 0}`, 'cyan');
      }
      
      if (candidates.length > 0) {
        log(`\n  前3名候选人:`, 'yellow');
        candidates.slice(0, 3).forEach((c, idx) => {
          log(`    ${idx + 1}. ${c.name || 'N/A'} - 匹配度: ${c.match_score || c.matchScore || 'N/A'}%`, 'cyan');
          if (c.email) log(`       邮箱: ${c.email}`, 'cyan');
          if (c.phone) log(`       电话: ${c.phone}`, 'cyan');
        });
      } else {
        log(`  ⚠ 暂无匹配的候选人（可能数据库中没有简历数据）`, 'yellow');
      }
      
      return { pass: true, message: `匹配到 ${candidates.length} 个候选人` };
    } else {
      throw new Error('响应格式异常：' + JSON.stringify(res.data));
    }
  } else {
    throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data)}`);
  }
});

test('5. 更新JD内容', async () => {
  if (!createdJdId) {
    throw new Error('未找到已创建的JD ID，请先运行测试1');
  }

  const updateData = {
    title: '高级前端工程师（测试JD-已更新）',
    content: `
岗位职责：
1. 负责前端架构设计和核心代码开发
2. 优化前端性能，提升用户体验
3. 参与技术选型和技术攻关
4. 指导初级工程师成长（新增）

任职要求：
1. 5年以上前端开发经验
2. 精通React、Vue、Angular等主流框架
3. 熟悉TypeScript、Webpack、Vite等工具
4. 有大型项目经验者优先
5. 良好的沟通能力和团队协作精神
6. 熟悉Node.js后端开发优先（新增）

薪资范围：25-40K
工作地点：北京
    `.trim()
  };

  const res = await request('PUT', `/job-descriptions/${createdJdId}`, updateData);
  
  if (res.status === 200) {
    if (res.data.success) {
      log(`  ✓ JD更新成功`, 'green');
      log(`  ✓ 新标题: ${updateData.title}`, 'cyan');
      return { pass: true, message: 'JD更新成功' };
    } else {
      throw new Error('响应格式异常：' + JSON.stringify(res.data));
    }
  } else {
    throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data)}`);
  }
});

test('6. 验证更新后的匹配度重算', async () => {
  if (!createdJdId) {
    throw new Error('未找到已创建的JD ID，请先运行测试1');
  }

  // 等待一下，确保更新完成
  await new Promise(resolve => setTimeout(resolve, 500));

  const res = await request('GET', `/job-descriptions/${createdJdId}/matches?limit=5`);
  
  if (res.status === 200) {
    if (res.data.success) {
      const candidates = res.data.data || res.data.candidates || [];
      log(`  ✓ 更新后重新匹配成功`, 'green');
      log(`  ✓ 候选人数量: ${candidates.length}`, 'cyan');
      return { pass: true, message: '匹配度重算成功' };
    } else {
      throw new Error('响应格式异常：' + JSON.stringify(res.data));
    }
  } else {
    throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data)}`);
  }
});

test('7. 清理测试数据', async () => {
  if (!createdJdId) {
    log(`  ⚠ 无需清理（未创建JD）`, 'yellow');
    return { pass: true, message: '跳过清理' };
  }

  const res = await request('DELETE', `/job-descriptions/${createdJdId}`);
  
  if (res.status === 200 || res.status === 204) {
    log(`  ✓ 测试JD已删除`, 'green');
    return { pass: true, message: `已删除 JD ${createdJdId}` };
  } else {
    throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data)}`);
  }
});

// ==================== 运行测试 ====================

async function runTests() {
  log('\n========================================', 'blue');
  log('  JD上传与匹配度功能测试', 'blue');
  log('========================================\n', 'blue');

  const startTime = Date.now();

  for (const { name, fn } of tests) {
    log(`\n📋 ${name}`, 'yellow');
    try {
      const result = await fn();
      passCount++;
      log(`  ✅ 通过: ${result.message}\n`, 'green');
    } catch (error) {
      failCount++;
      log(`  ❌ 失败: ${error.message}\n`, 'red');
      console.error(error);
    }
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);

  log('\n========================================', 'blue');
  log('  测试总结', 'blue');
  log('========================================', 'blue');
  log(`总用例数: ${tests.length}`, 'cyan');
  log(`通过: ${passCount}`, 'green');
  log(`失败: ${failCount}`, failCount > 0 ? 'red' : 'green');
  log(`耗时: ${duration}s`, 'cyan');
  log('========================================\n', 'blue');

  process.exit(failCount > 0 ? 1 : 0);
}

// 启动测试
runTests().catch(err => {
  log(`\n❌ 测试执行异常: ${err.message}`, 'red');
  console.error(err);
  process.exit(1);
});
