#!/usr/bin/env node
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, '../data/hiry.db');
console.log(`Database path: ${dbPath}`);
console.log(`Database exists: ${fs.existsSync(dbPath)}`);

if (!fs.existsSync(dbPath)) {
  console.log('✗ Database file not found!');
  process.exit(1);
}

// 只读模式打开数据库
const db = new Database(dbPath, { readonly: true });

// 检查表
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
console.log(`\n✓ Total tables: ${tables.length}\n`);

if (tables.length > 0) {
  console.log('=== All Tables ===');
  tables.forEach(t => console.log(`  - ${t.name}`));
}

// 检查核心表
const expectedTables = [
  'resumes',
  'resumes_fts',
  'job_descriptions',  
  'resume_jd_matching',
  'email_placeholders',
  'email_sent_logs',
  'email_drafts'
];

console.log('\n=== Expected Tables Status ===');
expectedTables.forEach(name => {
  const exists = tables.find(t => t.name === name);
  console.log(`${exists ? '✓' : '✗'} ${name}`);
});

// 检查email_placeholders数据
const placeholdersTable = tables.find(t => t.name === 'email_placeholders');
if (placeholdersTable) {
  const count = db.prepare('SELECT COUNT(*) as cnt FROM email_placeholders').get();
  console.log(`\n✓ email_placeholders 预定义数据: ${count.cnt} 条`);
}

db.close();
console.log('\n✓ Verification complete');
