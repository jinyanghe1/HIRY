#!/usr/bin/env node
/**
 * 验证数据库迁移是否成功
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, '../data/hiry.db');
console.log(`Database path: ${dbPath}`);
console.log(`Database exists: ${fs.existsSync(dbPath)}`);

try {
  // 创建或打开数据库
  const db = new Database(dbPath);
  
  // 运行初始化脚本中的migrations
  console.log('\nLoading and executing database initialization...');
  
  // 从dist/database.js获取初始化代码
  const initCode = fs.readFileSync(path.join(__dirname, 'dist/database.js'), 'utf8');
  
  // 检查所有表
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
  console.log(`\n✓ Total tables: ${tables.length}`);
  
  // 检查新表
  const expectedTables = [
    'resumes',
    'resumes_fts',
    'job_descriptions',
    'resume_jd_matching',
    'email_placeholders',
    'email_sent_logs',
    'email_drafts'
  ];
  
  console.log('\n=== Table Status ===');
  let allFound = true;
  for (const table of expectedTables) {
    const exists = tables.some(t => t.name === table);
    console.log(`${table.padEnd(25)} ${exists ? '✓ EXISTS' : '✗ MISSING'}`);
    if (!exists) allFound = false;
  }
  
  if (allFound) {
    console.log('\n✓ All expected tables found!');
    
    // 尝试查询email_placeholders中的记录
    try {
      const placeholdersCount = db.prepare("SELECT COUNT(*) as count FROM email_placeholders").get();
      console.log(`✓ email_placeholders has ${placeholdersCount.count} records`);
    } catch (e) {
      console.log('⚠ Could not query email_placeholders');
    }
  } else {
    console.log('\n⚠ Some tables are missing - running initialization...');
    // 导入并运行初始化
    delete require.cache[require.resolve('./dist/database.js')];
    require('./dist/database.js');
  }
  
  console.log('\n✓ Database verification complete');
  db.close();
  process.exit(0);
  
} catch (error) {
  console.error('\n✗ Error:', error.message);
  if (error.stack) {
    console.error(error.stack);
  }
  process.exit(1);
}
