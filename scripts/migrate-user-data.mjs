#!/usr/bin/env node

/**
 * 手动数据迁移脚本
 * 
 * 用途：在自动迁移失败时，用户可手动运行此脚本进行数据恢复
 * 
 * 使用方法：
 * $ node scripts/migrate-user-data.js
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { execSync } = require('child_process');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

// ==================== 配置 ====================

const APP_NAME = 'HIRY';
const MACOS_DATA_DIR = path.join(
  process.env.HOME || process.env.USERPROFILE,
  'Library/Application Support',
  APP_NAME
);
const WINDOWS_DATA_DIR = path.join(
  process.env.APPDATA || process.env.USERPROFILE,
  APP_NAME
);
const LINUX_DATA_DIR = path.join(
  process.env.HOME || process.env.USERPROFILE,
  '.config',
  APP_NAME
);

// 根据平台确定目标目录
const TARGET_DATA_DIR =
  process.platform === 'darwin'
    ? MACOS_DATA_DIR
    : process.platform === 'win32'
      ? WINDOWS_DATA_DIR
      : LINUX_DATA_DIR;

const BACKUP_DIR = path.join(TARGET_DATA_DIR, 'backups');
const DATABASE_PATH = path.join(TARGET_DATA_DIR, 'hiry.db');

// ==================== 颜色输出 ====================

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(color, message) {
  console.log(`${colors[color] || colors.reset}${message}${colors.reset}`);
}

function success(message) {
  log('green', `✓ ${message}`);
}

function error(message) {
  log('red', `✗ ${message}`);
}

function info(message) {
  log('cyan', `ℹ ${message}`);
}

function warn(message) {
  log('yellow', `⚠ ${message}`);
}

function title(message) {
  console.log(
    `\n${colors.bright}${colors.blue}═══════════════════════════════════${colors.reset}`
  );
  log('bright', message);
  console.log(
    `${colors.bright}${colors.blue}═══════════════════════════════════${colors.reset}\n`
  );
}

// ==================== 问询函数 ====================

function question(prompt) {
  return new Promise(resolve => {
    rl.question(`${colors.cyan}${prompt}${colors.reset} `, resolve);
  });
}

async function confirm(prompt) {
  const answer = await question(`${prompt} (y/n)`);
  return answer.toLowerCase() === 'y';
}

// ==================== 文件操作 ====================

function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    success(`目录已创建: ${dirPath}`);
  }
}

function copyFile(source, destination) {
  try {
    fs.copyFileSync(source, destination);
    success(`已复制: ${destination}`);
    return true;
  } catch (error) {
    error(`复制失败: ${error.message}`);
    return false;
  }
}

function calculateDirSize(dirPath) {
  let size = 0;
  const files = fs.readdirSync(dirPath);

  files.forEach(file => {
    const filePath = path.join(dirPath, file);
    const stat = fs.statSync(filePath);
    if (stat.isFile()) {
      size += stat.size;
    } else if (stat.isDirectory()) {
      size += calculateDirSize(filePath);
    }
  });

  return size;
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

// ==================== 核心迁移逻辑 ====================

/**
 * 扫描可能的旧数据库位置
 */
function scanForOldDatabase() {
  const possibleLocations = [
    path.join(__dirname, '..')
    + '/data',
    path.join(__dirname, '..')   + '/../data',
    path.join(__dirname, '..')   + '/../../data',
    path.resolve(process.env.OLD_DB_PATH || ''),
    path.join(process.env.HOME || process.env.USERPROFILE, 'HIRY-old'),
    path.join(process.env.HOME || process.env.USERPROFILE, 'Downloads', 'HIRY-data'),
  ];

  const foundLocations = [];

  possibleLocations.forEach(location => {
    if (!location || !fs.existsSync(location)) return;

    const dbPath = path.join(location, 'hiry.db');
    if (fs.existsSync(dbPath)) {
      foundLocations.push({
        location,
        dbPath,
        size: fs.statSync(dbPath).size,
      });
    }
  });

  return foundLocations;
}

/**
 * 执行数据迁移
 */
async function migrateData(sourceDir) {
  title('开始迁移数据');

  // 确保目标目录存在
  ensureDirectoryExists(TARGET_DATA_DIR);
  ensureDirectoryExists(BACKUP_DIR);

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')
    .split('T')[0];
  const backupPath = path.join(BACKUP_DIR, `pre-migration-${timestamp}`);
  ensureDirectoryExists(backupPath);

  info(`目标数据目录: ${TARGET_DATA_DIR}`);
  info(`备份目录: ${backupPath}`);

  // 迁移数据库文件
  const dbFiles = [
    'hiry.db',
    'hiry.db-wal',
    'hiry.db-shm',
  ];

  let migratedCount = 0;

  for (const dbFile of dbFiles) {
    const sourcePath = path.join(sourceDir, dbFile);
    if (!fs.existsSync(sourcePath)) continue;

    // 备份现有数据（如果存在）
    const targetPath = path.join(TARGET_DATA_DIR, dbFile);
    if (fs.existsSync(targetPath)) {
      copyFile(targetPath, path.join(backupPath, dbFile));
    }

    // 复制新数据
    if (copyFile(sourcePath, targetPath)) {
      migratedCount++;
    }
  }

  // 迁移 .env 文件
  const envFiles = ['.env', '.env.local'];
  for (const envFile of envFiles) {
    const sourcePath = path.join(sourceDir, envFile);
    if (fs.existsSync(sourcePath)) {
      const targetPath = path.join(TARGET_DATA_DIR, envFile);

      if (fs.existsSync(targetPath)) {
        copyFile(targetPath, path.join(backupPath, envFile));
      }

      if (copyFile(sourcePath, targetPath)) {
        migratedCount++;
      }
    }
  }

  // 创建迁移记录
  const metadata = {
    timestamp: new Date().toISOString(),
    sourceDir,
    migratedFiles: migratedCount,
    platform: process.platform,
  };

  fs.writeFileSync(
    path.join(backupPath, 'migration-metadata.json'),
    JSON.stringify(metadata, null, 2)
  );

  success(`已迁移 ${migratedCount} 个数据文件`);
  success(`备份已保存至: ${backupPath}`);

  return true;
}

/**
 * 验证迁移结果
 */
function verifyMigration() {
  title('验证迁移结果');

  const checks = [
    { name: '数据库文件', path: DATABASE_PATH },
    { name: '目标目录', path: TARGET_DATA_DIR },
    { name: '备份目录', path: BACKUP_DIR },
  ];

  let allPassed = true;

  checks.forEach(check => {
    if (fs.existsSync(check.path)) {
      success(`${check.name}存在`);
    } else {
      error(`${check.name}不存在`);
      allPassed = false;
    }
  });

  if (fs.existsSync(DATABASE_PATH)) {
    const size = fs.statSync(DATABASE_PATH).size;
    info(`数据库大小: ${formatBytes(size)}`);
  }

  if (fs.existsSync(BACKUP_DIR)) {
    const backupSize = calculateDirSize(BACKUP_DIR);
    info(`备份总大小: ${formatBytes(backupSize)}`);
  }

  return allPassed;
}

/**
 * 列出存在的备份
 */
function listBackups() {
  if (!fs.existsSync(BACKUP_DIR)) {
    info('暂无备份');
    return;
  }

  const backups = fs
    .readdirSync(BACKUP_DIR)
    .filter(item =>
      fs.statSync(path.join(BACKUP_DIR, item)).isDirectory()
    )
    .sort()
    .reverse();

  if (backups.length === 0) {
    info('暂无备份');
    return;
  }

  console.log('\n📦 可用的备份：\n');
  backups.forEach((backup, index) => {
    const backupPath = path.join(BACKUP_DIR, backup);
    const size = calculateDirSize(backupPath);
    console.log(`  ${index + 1}. ${backup} (${formatBytes(size)})`);
  });
  console.log('');
}

/**
 * 恢复备份
 */
async function restoreBackup() {
  if (!fs.existsSync(BACKUP_DIR)) {
    error('备份目录不存在');
    return false;
  }

  const backups = fs
    .readdirSync(BACKUP_DIR)
    .filter(item =>
      fs.statSync(path.join(BACKUP_DIR, item)).isDirectory()
    )
    .sort()
    .reverse();

  if (backups.length === 0) {
    error('没有可用的备份');
    return false;
  }

  listBackups();
  const indexStr = await question('选择要恢复的备份（输入编号）: ');
  const index = parseInt(indexStr) - 1;

  if (index < 0 || index >= backups.length) {
    error('无效的备份编号');
    return false;
  }

  const selectedBackup = backups[index];
  const shouldRestore = await confirm(
    `确认恢复备份: ${selectedBackup}（当前数据将被覆盖）?`
  );

  if (!shouldRestore) {
    info('已取消恢复');
    return false;
  }

  title('恢复备份中');

  const backupPath = path.join(BACKUP_DIR, selectedBackup);
  const dbFiles = fs.readdirSync(backupPath)
    .filter(f => f.startsWith('hiry.db'));

  for (const file of dbFiles) {
    copyFile(
      path.join(backupPath, file),
      path.join(TARGET_DATA_DIR, file)
    );
  }

  success('备份已恢复');
  return true;
}

// ==================== 主程序 ====================

async function main() {
  console.clear();
  title('HIRY 数据迁移工具');

  console.log(`当前平台: ${process.platform}`);
  console.log(`目标数据目录: ${TARGET_DATA_DIR}\n`);

  console.log('选择操作:');
  console.log('  1. 自动扫描并迁移旧数据');
  console.log('  2. 手动指定旧数据目录');
  console.log('  3. 列出备份');
  console.log('  4. 恢复备份');
  console.log('  5. 查看数据统计');
  console.log('  0. 退出\n');

  const choice = await question('输入选项 (0-5): ');

  switch (choice) {
    case '1': {
      const locations = scanForOldDatabase();
      if (locations.length === 0) {
        error('未检测到旧数据库');
        info('请尝试"手动指定旧数据目录" (选项 2)');
      } else {
        console.log(`\n检测到 ${locations.length} 个旧数据库:\n`);
        locations.forEach((loc, index) => {
          console.log(
            `  ${index + 1}. ${loc.dbPath} (${formatBytes(loc.size)})`
          );
        });
        console.log('');

        const indexStr = await question('选择要迁移的数据库（输入编号）: ');
        const index = parseInt(indexStr) - 1;

        if (index >= 0 && index < locations.length) {
          const sourceDir = locations[index].location;
          await migrateData(sourceDir);
          verifyMigration();
        } else {
          error('无效的选择');
        }
      }
      break;
    }

    case '2': {
      const customPath = await question('输入旧数据目录路径: ');
      if (fs.existsSync(customPath)) {
        await migrateData(customPath);
        verifyMigration();
      } else {
        error(`目录不存在: ${customPath}`);
      }
      break;
    }

    case '3': {
      title('备份列表');
      listBackups();
      break;
    }

    case '4': {
      title('恢复备份');
      await restoreBackup();
      break;
    }

    case '5': {
      title('数据统计');
      if (fs.existsSync(TARGET_DATA_DIR)) {
        const totalSize = calculateDirSize(TARGET_DATA_DIR);
        info(`总占用空间: ${formatBytes(totalSize)}`);

        if (fs.existsSync(DATABASE_PATH)) {
          const dbSize = fs.statSync(DATABASE_PATH).size;
          info(`  ├─ 数据库: ${formatBytes(dbSize)}`);
        }

        if (fs.existsSync(BACKUP_DIR)) {
          const backupSize = calculateDirSize(BACKUP_DIR);
          const backupCount = fs
            .readdirSync(BACKUP_DIR)
            .filter(item =>
              fs.statSync(path.join(BACKUP_DIR, item)).isDirectory()
            ).length;
          info(`  ├─ 备份: ${formatBytes(backupSize)} (${backupCount} 个)`);
        }
      } else {
        error('数据目录不存在');
      }
      break;
    }

    case '0': {
      info('已退出');
      break;
    }

    default: {
      error('无效的选项');
    }
  }

  rl.close();
}

// 捕获未处理的错误
process.on('uncaughtException', err => {
  error(`发生错误: ${err.message}`);
  process.exit(1);
});

// 运行主程序
main().catch(err => {
  error(`Error: ${err.message}`);
  process.exit(1);
});
