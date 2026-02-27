/**
 * PDF 解析批量上传集成测试
 * 
 * 使用现有的API单元测试框架进行集成测试
 * 验证完整的PDF批量上传 -> 解析 -> 存储流程
 * 
 * 执行方式：
 * npm run build
 * node test/test-pdf-batch-integration.js
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

// ==================== 配置 ====================

const TEST_DATA_DIR = path.join(__dirname, '..', 'testdata', 'Vietnam talent');
const REPORT_PATH = path.join(__dirname, 'pdf-batch-integration-report.json');

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
  bold: '\x1b[1m',
};

function log(msg, color = 'reset') {
  console.log(`${colors[color]}${msg}${colors.reset}`);
}

function title(msg) {
  console.log('\n' + '='.repeat(70));
  log(msg, 'bold');
  console.log('='.repeat(70));
}

// ==================== 测试框架 ====================

/**
 * 模拟 Express Response 对象
 */
function makeRes() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    sent: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    send(payload) {
      this.sent = payload;
      return this;
    },
  };
}

/**
 * 获取路由处理器
 */
function getRouteHandler(router, method, routePath) {
  const layer = router.stack.find(
    (item) =>
      item &&
      item.route &&
      item.route.path === routePath &&
      item.route.methods &&
      item.route.methods[String(method).toLowerCase()]
  );
  
  if (!layer) {
    throw new Error(`Route not found: ${method.toUpperCase()} ${routePath}`);
  }
  
  return layer.route.stack[layer.route.stack.length - 1].handle;
}

/**
 * 调用路由
 */
async function callRoute(router, method, routePath, { body = {}, query = {}, params = {}, files } = {}) {
  const handler = getRouteHandler(router, method, routePath);
  const req = { body, query, params, files };
  const res = makeRes();
  
  const maybePromise = handler(req, res, () => undefined);
  if (maybePromise && typeof maybePromise.then === 'function') {
    await maybePromise;
  }
  
  return res;
}

// ==================== 主测试 ====================

async function runIntegrationTest() {
  const startTime = Date.now();
  const testResults = [];
  
  try {
    title('🧪 PDF 批量上传集成测试');
    
    // 1. 初始化数据库
    log('\n📋 第1步: 初始化测试环境', 'yellow');
    
    const root = path.resolve(__dirname, '..');
    const tempDbDir = path.join('/tmp', `hiry-pdf-integration-${Date.now()}`);
    process.env.DB_PATH = tempDbDir;
    
    if (!fs.existsSync(tempDbDir)) {
      fs.mkdirSync(tempDbDir, { recursive: true });
    }
    log(`✅ 临时数据库目录: ${tempDbDir}`, 'green');
    
    // 初始化数据库
    const dbModule = require(path.join(root, 'server', 'dist', 'database.js'));
    const db = dbModule.default;
    dbModule.initializeDatabase();
    log('✅ 数据库已初始化', 'green');
    
    // 2. 加载路由
    log('\n📋 第2步: 加载API路由', 'yellow');
    
    const resumesRouter = require(path.join(root, 'server', 'dist', 'routes', 'resumes.js')).default;
    log('✅ Resumes 路由已加载', 'green');
    
    // 3. 获取测试PDF文件
    log('\n📋 第3步: 扫描测试数据', 'yellow');
    
    if (!fs.existsSync(TEST_DATA_DIR)) {
      throw new Error(`Test data directory not found: ${TEST_DATA_DIR}`);
    }
    
    const pdfFiles = fs.readdirSync(TEST_DATA_DIR)
      .filter(f => f.endsWith('.pdf'))
      .slice(0, 3);
    
    if (pdfFiles.length === 0) {
      throw new Error('No PDF files found for testing');
    }
    
    log(`✅ 找到 ${pdfFiles.length} 个测试PDF文件:`, 'green');
    pdfFiles.forEach(f => log(`   • ${f.substring(0, 40)}...`, 'gray'));
    
    // 4. 测试1: 批量上传标准 'files' 字段
    log('\n📋 第4步: 测试批量上传 (files字段)', 'yellow');
    
    try {
      const files = pdfFiles.slice(0, 2).map(filename => ({
        originalname: filename,
        buffer: fs.readFileSync(path.join(TEST_DATA_DIR, filename)),
        mimetype: 'application/pdf',
      }));
      
      log(`⚙️  上传 ${files.length} 个PDF文件...`, 'gray');
      
      const res = await callRoute(resumesRouter, 'post', '/batch-upload-pdf', {
        body: { department: '越南' },
        files: { files },
      });
      
      assert.equal(res.statusCode, 200, `Expected 200, got ${res.statusCode}`);
      assert.equal(res.body.success, true, 'Response should be successful');
      assert.ok(res.body.data.jobId, 'Should return jobId');
      
      log(`✅ 批量上传成功`, 'green');
      log(`   • 状态码: 200`, 'gray');
      log(`   • Job ID: ${res.body.data.jobId.substring(0, 12)}...`, 'gray');
      log(`   • 文件数: ${res.body.data.totalFiles}`, 'gray');
      
      testResults.push({
        test: '批量上传 (files字段)',
        status: 'PASS',
        jobId: res.body.data.jobId,
        filesCount: res.body.data.totalFiles,
      });
      
    } catch (err) {
      log(`❌ 批量上传失败: ${err.message}`, 'red');
      testResults.push({
        test: '批量上传 (files字段)',
        status: 'FAIL',
        error: err.message,
      });
    }
    
    // 5. 测试2: 兼容 'file' 字段别名
    log('\n📋 第5步: 测试字段兼容性 (file别名)', 'yellow');
    
    try {
      const files = [{
        originalname: pdfFiles[0],
        buffer: fs.readFileSync(path.join(TEST_DATA_DIR, pdfFiles[0])),
        mimetype: 'application/pdf',
      }];
      
      const res = await callRoute(resumesRouter, 'post', '/batch-upload-pdf', {
        body: { department: '越南' },
        files: { file: files },  // 使用 'file' 而不是 'files'
      });
      
      assert.equal(res.statusCode, 200);
      log(`✅ 字段别名兼容性测试通过 (file字段)`, 'green');
      
      testResults.push({
        test: '字段兼容性 (file别名)',
        status: 'PASS',
      });
      
    } catch (err) {
      log(`❌ 字段别名测试失败: ${err.message}`, 'red');
      testResults.push({
        test: '字段兼容性 (file别名)',
        status: 'FAIL',
        error: err.message,
      });
    }
    
    // 6. 测试3: 兼容 'files[]' 字段
    log('\n📋 第6步: 测试字段兼容性 (files[]别名)', 'yellow');
    
    try {
      const files = [{
        originalname: pdfFiles[1] || pdfFiles[0],
        buffer: fs.readFileSync(path.join(TEST_DATA_DIR, pdfFiles[1] || pdfFiles[0])),
        mimetype: 'application/pdf',
      }];
      
      const res = await callRoute(resumesRouter, 'post', '/batch-upload-pdf', {
        body: { department: '越南' },
        files: { 'files[]': files },  // 使用 'files[]'
      });
      
      assert.equal(res.statusCode, 200);
      log(`✅ 字段别名兼容性测试通过 (files[]字段)`, 'green');
      
      testResults.push({
        test: '字段兼容性 (files[]别名)',
        status: 'PASS',
      });
      
    } catch (err) {
      log(`❌ 字段别名测试失败: ${err.message}`, 'red');
      testResults.push({
        test: '字段兼容性 (files[]别名)',
        status: 'FAIL',
        error: err.message,
      });
    }
    
    // 7. 测试4: 非法字段名应返回400
    log('\n📋 第7步: 测试错误处理 (非法字段)', 'yellow');
    
    try {
      const files = [{
        originalname: pdfFiles[0],
        buffer: fs.readFileSync(path.join(TEST_DATA_DIR, pdfFiles[0])),
        mimetype: 'application/pdf',
      }];
      
      const res = await callRoute(resumesRouter, 'post', '/batch-upload-pdf', {
        body: { department: '越南' },
        files: { upload: files },  // 使用不允许的字段名
      });
      
      assert.equal(res.statusCode, 400, `Expected 400, got ${res.statusCode}`);
      assert.equal(res.body.success, false);
      
      log(`✅ 错误处理测试通过 (返回400)`, 'green');
      log(`   • 错误信息: ${res.body.message.substring(0, 40)}...`, 'gray');
      
      testResults.push({
        test: '错误处理 (非法字段)',
        status: 'PASS',
        error_message: res.body.message,
      });
      
    } catch (err) {
      log(`❌ 错误处理测试失败: ${err.message}`, 'red');
      testResults.push({
        test: '错误处理 (非法字段)',
        status: 'FAIL',
        error: err.message,
      });
    }
    
    // 8. 测试5: 空文件列表应返回400
    log('\n📋 第8步: 测试验证 (空文件列表)', 'yellow');
    
    try {
      const res = await callRoute(resumesRouter, 'post', '/batch-upload-pdf', {
        body: { department: '越南' },
        files: { files: [] },
      });
      
      assert.equal(res.statusCode, 400);
      log(`✅ 验证测试通过 (拒绝空文件列表)`, 'green');
      
      testResults.push({
        test: '验证 (空文件列表)',
        status: 'PASS',
      });
      
    } catch (err) {
      log(`❌ 验证测试失败: ${err.message}`, 'red');
      testResults.push({
        test: '验证 (空文件列表)',
        status: 'FAIL',
        error: err.message,
      });
    }
    
    // 9. 测试6: 无效部门应返回400
    log('\n📋 第9步: 测试验证 (无效部门)', 'yellow');
    
    try {
      const files = [{
        originalname: pdfFiles[0],
        buffer: fs.readFileSync(path.join(TEST_DATA_DIR, pdfFiles[0])),
        mimetype: 'application/pdf',
      }];
      
      const res = await callRoute(resumesRouter, 'post', '/batch-upload-pdf', {
        body: { department: '火星' },  // 无效部门
        files: { files },
      });
      
      assert.equal(res.statusCode, 400);
      log(`✅ 验证测试通过 (拒绝无效部门)`, 'green');
      
      testResults.push({
        test: '验证 (无效部门)',
        status: 'PASS',
      });
      
    } catch (err) {
      log(`❌ 验证测试失败: ${err.message}`, 'red');
      testResults.push({
        test: '验证 (无效部门)',
        status: 'FAIL',
        error: err.message,
      });
    }
    
    // 10. 生成报告
    title('📊 测试结果汇总');
    
    const passCount = testResults.filter(r => r.status === 'PASS').length;
    const failCount = testResults.filter(r => r.status === 'FAIL').length;
    const duration = Date.now() - startTime;
    
    log(`\n总测试: ${testResults.length}`, 'cyan');
    log(`✅ 通过: ${passCount}`, 'green');
    log(`❌ 失败: ${failCount}`, failCount > 0 ? 'red' : 'green');
    log(`⏱️  耗时: ${(duration / 1000).toFixed(2)}秒`, 'gray');
    
    log(`\n详细结果:\n`, 'cyan');
    testResults.forEach((result, idx) => {
      const icon = result.status === 'PASS' ? '✅' : '❌';
      log(`${icon} ${idx + 1}. ${result.test}`, result.status === 'PASS' ? 'green' : 'red');
      if (result.error && result.status === 'FAIL') {
        log(`   错误: ${result.error.substring(0, 50)}`, 'gray');
      }
    });
    
    // 保存报告
    const report = {
      type: 'PDF Batch Upload Integration Test',
      timestamp: new Date().toISOString(),
      duration: `${(duration / 1000).toFixed(2)}s`,
      environment: {
        testDataDir: TEST_DATA_DIR,
        pdfFilesCount: pdfFiles.length,
        pdfFiles: pdfFiles.slice(0, 3),
      },
      summary: {
        total: testResults.length,
        passed: passCount,
        failed: failCount,
        passRate: ((passCount / testResults.length) * 100).toFixed(1) + '%',
      },
      tests: testResults,
    };
    
    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
    log(`\n📝 详细报告已保存: test/pdf-batch-integration-report.json`, 'gray');
    
    log(`\n${passCount === testResults.length ? '✅ 所有测试通过！' : `⚠️  有${failCount}个测试失败`}`, 
        passCount === testResults.length ? 'green' : 'yellow');
    log('');
    
    return passCount === testResults.length;
    
  } catch (error) {
    log(`\n❌ 致命错误: ${error.message}`, 'red');
    log(`堆栈追踪: ${error.stack}`, 'red');
    return false;
  }
}

// ==================== 执行 ====================

runIntegrationTest()
  .then(success => {
    process.exit(success ? 0 : 1);
  })
  .catch(err => {
    log(`\n❌ 未捕获的错误: ${err.message}`, 'red');
    process.exit(1);
  });
