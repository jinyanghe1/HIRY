/**
 * Electron 应用数据迁移与持久化管理
 * 
 * 功能：
 * 1. 将用户数据（数据库、配置）迁移到系统用户目录
 * 2. 在应用更新时自动检测并迁移旧数据
 * 3. 支持跨版本数据兼容性
 * 4. 提供数据备份和恢复机制
 */

import { app } from 'electron';
import fs from 'fs';
import path from 'path';

// ==================== 核心路径配置 ====================

/**
 * 获取用户数据目录路径
 * Windows: C:\Users\{user}\AppData\Local\HIRY
 * macOS: ~/Library/Application Support/HIRY
 * Linux: ~/.config/HIRY
 */
export function getUserDataPath(): string {
  return path.join(app.getPath('userData'), 'HIRY');
}

/**
 * 获取应用缓存目录（不计入备份）
 */
export function getCachePath(): string {
  // Windows: AppData\Local\Temp, macOS: /tmp, Linux: /tmp
  return path.join(app.getPath('temp'), 'HIRY');
}

/**
 * 获取数据库文件路径
 * 始终位于用户数据目录，不随应用更新而改变
 * 目录结构：~Library/Application Support/HIRY/data/
 */
export function getDatabasePath(): string {
  const userDataPath = getUserDataPath();
  const dataDir = path.join(userDataPath, 'data');
  ensureDirectoryExists(dataDir);
  return path.join(dataDir, 'hiry.db');
}

/**
 * 获取环境变量文件路径
 */
export function getEnvFilePath(): string {
  const userDataPath = getUserDataPath();
  ensureDirectoryExists(userDataPath);
  return path.join(userDataPath, '.env');
}

/**
 * 获取备份目录
 */
export function getBackupPath(): string {
  const backupDir = path.join(getUserDataPath(), 'backups');
  ensureDirectoryExists(backupDir);
  return backupDir;
}

// ==================== 目录管理 ====================

/**
 * 确保目录存在，如果不存在则创建
 */
export function ensureDirectoryExists(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`[HIRY dataManager] 创建目录: ${dirPath}`);
  }
}

/**
 * 初始化应用数据目录结构
 */
export function initializeDataDirectories(): void {
  const paths = [
    getUserDataPath(),
    getCachePath(),
    getBackupPath(),
  ];
  
  paths.forEach(dirPath => {
    ensureDirectoryExists(dirPath);
  });
  
  console.log('[HIRY dataManager] 应用数据目录初始化完成', {
    userData: getUserDataPath(),
    database: getDatabasePath(),
    env: getEnvFilePath(),
    backup: getBackupPath(),
  });
}

// ==================== 数据迁移 ====================

/**
 * 检测并迁移旧数据（用于大版本更新）
 * 
 * 场景：用户从旧版本 dmg 更新到新版本 dmg
 * 新版本应用可能安装在不同位置，需要找到并迁移旧数据
 */
export function migrateOldDataIfNeeded(): void {
  const userDataPath = getUserDataPath();
  const dbPath = getDatabasePath();
  
  // 如果新路径中已有数据库，说明已迁移或是新安装，无需操作
  if (fs.existsSync(dbPath)) {
    console.log('[HIRY dataManager] 数据库已存在，无需迁移', { path: dbPath });
    return;
  }
  
  // 尝试从旧位置查找数据
  const possibleOldLocations = [
    // 可能的旧应用路径
    path.join(app.getAppPath(), '../../data'), // 相邻目录
    path.join(app.getAppPath(), '../data'),     // 上级目录
    path.resolve(process.env.OLD_DB_PATH || ''), // 环境变量指定
  ];
  
  for (const oldLocation of possibleOldLocations) {
    if (!oldLocation || !fs.existsSync(oldLocation)) continue;
    
    const oldDbFile = path.join(oldLocation, 'hiry.db');
    if (fs.existsSync(oldDbFile)) {
      console.log('[HIRY dataManager] 检测到旧数据库，开始迁移', {
        from: oldDbFile,
        to: dbPath,
      });
      
      // 创建备份
      createBackup(`pre-migration-${getTimestamp()}`);
      
      // 复制数据库文件及 WAL 文件
      copyDatabaseFiles(oldLocation, userDataPath);
      
      // 复制 .env 文件
      const oldEnvFile = path.join(oldLocation, '.env');
      if (fs.existsSync(oldEnvFile)) {
        fs.copyFileSync(oldEnvFile, getEnvFilePath());
        console.log('[HIRY dataManager] .env 文件已迁移');
      }
      
      console.log('[HIRY dataManager] 数据迁移完成');
      return;
    }
  }
  
  console.log('[HIRY dataManager] 未检测到旧数据，这是首次安装或数据已事先迁移');
}

/**
 * 复制数据库相关文件
 */
function copyDatabaseFiles(fromDir: string, toDir: string): void {
  const files = ['hiry.db', 'hiry.db-wal', 'hiry.db-shm'];
  
  files.forEach(filename => {
    const source = path.join(fromDir, filename);
    const dest = path.join(toDir, filename);
    
    if (fs.existsSync(source)) {
      try {
        fs.copyFileSync(source, dest);
        console.log(`[HIRY dataManager] 复制数据文件: ${filename}`);
      } catch (error) {
        console.error(`[HIRY dataManager] 复制数据文件失败: ${filename}`, error);
      }
    }
  });
}

// ==================== 备份与恢复 ====================

/**
 * 获取当前时间戳（用于备份命名）
 */
function getTimestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
}

/**
 * 创建数据备份
 * 
 * @param backupName 备份名称（可选，默认使用时间戳）
 */
export function createBackup(backupName?: string): string {
  const backupDir = getBackupPath();
  const timestamp = backupName || `backup-${getTimestamp()}-${Date.now()}`;
  const backupPath = path.join(backupDir, timestamp);
  
  try {
    ensureDirectoryExists(backupPath);
    
    // 备份数据库文件及其 WAL 相关文件
    const dbPath = getDatabasePath();
    const dbFilename = path.basename(dbPath);
    
    // 备份主数据库文件
    if (fs.existsSync(dbPath)) {
      fs.copyFileSync(dbPath, path.join(backupPath, dbFilename));
    }
    
    // 备份 WAL 文件（如果存在）
    const walPath = `${dbPath}-wal`;
    if (fs.existsSync(walPath)) {
      fs.copyFileSync(walPath, path.join(backupPath, `${dbFilename}-wal`));
    }
    
    // 备份 SHM 文件（如果存在）
    const shmPath = `${dbPath}-shm`;
    if (fs.existsSync(shmPath)) {
      fs.copyFileSync(shmPath, path.join(backupPath, `${dbFilename}-shm`));
    }
    
    // 备份 .env 文件
    const envPath = getEnvFilePath();
    if (fs.existsSync(envPath)) {
      fs.copyFileSync(envPath, path.join(backupPath, '.env'));
    }
    
    // 记录备份元数据
    const metadata = {
      timestamp: new Date().toISOString(),
      appVersion: require('../package.json').version,
      platform: process.platform,
    };
    fs.writeFileSync(
      path.join(backupPath, 'metadata.json'),
      JSON.stringify(metadata, null, 2)
    );
    
    console.log('[HIRY dataManager] 数据备份完成', { backupPath });
    return backupPath;
  } catch (error) {
    console.error('[HIRY dataManager] 备份失败', { error, backupPath });
    throw error;
  }
}

/**
 * 列出所有备份
 */
export function listBackups(): Array<{ name: string; time: string; size: string }> {
  const backupDir = getBackupPath();
  
  if (!fs.existsSync(backupDir)) {
    return [];
  }
  
  return fs.readdirSync(backupDir)
    .filter(item => fs.statSync(path.join(backupDir, item)).isDirectory())
    .map(name => {
      const backupPath = path.join(backupDir, name);
      const metadataPath = path.join(backupPath, 'metadata.json');
      let time = '未知';
      
      if (fs.existsSync(metadataPath)) {
        try {
          const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'));
          time = new Date(metadata.timestamp).toLocaleString('zh-CN');
        } catch (e) {
          // 忽略解析错误
        }
      }
      
      const size = formatBytes(calculateDirSize(backupPath));
      
      return { name, time, size };
    })
    .sort((a, b) => b.name.localeCompare(a.name));
}

/**
 * 恢复备份
 */
export function restoreBackup(backupName: string): void {
  const backupPath = path.join(getBackupPath(), backupName);
  
  if (!fs.existsSync(backupPath)) {
    throw new Error(`备份不存在: ${backupName}`);
  }
  
  try {
    // 先备份当前数据
    createBackup(`pre-restore-${Date.now()}`);
    
    // 恢复备份的文件
    const files = fs.readdirSync(backupPath);
    const userDataPath = getUserDataPath();
    
    files.forEach(filename => {
      if (filename === 'metadata.json') return;
      
      const source = path.join(backupPath, filename);
      const dest = path.join(userDataPath, filename);
      
      if (fs.statSync(source).isFile()) {
        fs.copyFileSync(source, dest);
      }
    });
    
    console.log('[HIRY dataManager] 备份恢复完成', { backupName });
  } catch (error) {
    console.error('[HIRY dataManager] 恢复失败', { error, backupName });
    throw error;
  }
}

/**
 * 删除备份
 */
export function deleteBackup(backupName: string): void {
  const backupPath = path.join(getBackupPath(), backupName);
  
  if (!fs.existsSync(backupPath)) {
    throw new Error(`备份不存在: ${backupName}`);
  }
  
  try {
    fs.rmSync(backupPath, { recursive: true, force: true });
    console.log('[HIRY dataManager] 备份已删除', { backupName });
  } catch (error) {
    console.error('[HIRY dataManager] 删除备份失败', { error, backupName });
    throw error;
  }
}

// ==================== 工具函数 ====================

/**
 * 计算目录大小（返回字节数）
 */
function calculateDirSize(dirPath: string): number {
  let size = 0;
  
  if (!fs.existsSync(dirPath)) {
    return 0;
  }
  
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

/**
 * 格式化字节大小
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/**
 * 获取用户数据统计
 */
export function getUserDataStats(): {
  databaseSize: string;
  backupSize: string;
  totalSize: string;
  backupCount: number;
} {
  const dbPath = getDatabasePath();
  let databaseSize = '0 B';
  
  if (fs.existsSync(dbPath)) {
    const dbStat = fs.statSync(dbPath);
    const walPath = `${dbPath}-wal`;
    const shmPath = `${dbPath}-shm`;
    let totalDbSize = dbStat.size;
    
    if (fs.existsSync(walPath)) {
      totalDbSize += fs.statSync(walPath).size;
    }
    if (fs.existsSync(shmPath)) {
      totalDbSize += fs.statSync(shmPath).size;
    }
    
    databaseSize = formatBytes(totalDbSize);
  }
  
  const backupPath = getBackupPath();
  let backupSize = '0 B';
  let backupCount = 0;
  
  if (fs.existsSync(backupPath)) {
    backupSize = formatBytes(calculateDirSize(backupPath));
    backupCount = fs.readdirSync(backupPath)
      .filter(item => fs.statSync(path.join(backupPath, item)).isDirectory())
      .length;
  }
  
  return {
    databaseSize,
    backupSize,
    totalSize: formatBytes(calculateDirSize(getUserDataPath())),
    backupCount,
  };
}

export default {
  getUserDataPath,
  getCachePath,
  getDatabasePath,
  getEnvFilePath,
  getBackupPath,
  initializeDataDirectories,
  migrateOldDataIfNeeded,
  createBackup,
  listBackups,
  restoreBackup,
  deleteBackup,
  getUserDataStats,
};
