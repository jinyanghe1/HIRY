/**
 * IPC 处理程序 - 前端和 Electron 主进程通信
 * 
 * 允许前端应用程序：
 * - 查看数据统计信息
 * - 创建、列出、恢复备份
 * - 导出/导入用户数据
 */

import { ipcMain } from 'electron';
import * as dataManager from './dataManager';

export function registerDataManagerIPC(): void {
  // ==================== 路径查询 ====================
  
  /**
   * IPC: data-manager:get-paths
   * 获取所有重要路径
   */
  ipcMain.handle('data-manager:get-paths', () => {
    return {
      userData: dataManager.getUserDataPath(),
      database: dataManager.getDatabasePath(),
      env: dataManager.getEnvFilePath(),
      backup: dataManager.getBackupPath(),
      cache: dataManager.getCachePath(),
    };
  });

  // ==================== 数据统计 ====================
  
  /**
   * IPC: data-manager:get-stats
   * 获取数据占用统计
   */
  ipcMain.handle('data-manager:get-stats', () => {
    try {
      return dataManager.getUserDataStats();
    } catch (error) {
      console.error('[HIRY dataManagerIPC] 获取数据统计失败', error);
      throw error;
    }
  });

  // ==================== 备份管理 ====================
  
  /**
   * IPC: data-manager:list-backups
   * 列出所有备份
   */
  ipcMain.handle('data-manager:list-backups', () => {
    try {
      return dataManager.listBackups();
    } catch (error) {
      console.error('[HIRY dataManagerIPC] 列出备份失败', error);
      throw error;
    }
  });

  /**
   * IPC: data-manager:create-backup
   * 创建新备份
   * 
   * @param _event
   * @param backupName 备份名称（可选）
   */
  ipcMain.handle(
    'data-manager:create-backup',
    (_event, backupName?: string) => {
      try {
        const path = dataManager.createBackup(backupName);
        console.log('[HIRY dataManagerIPC] 用户创建备份', { backupName, path });
        return { 
          success: true, 
          path,
          message: `备份已创建: ${backupName || new Date().toLocaleString('zh-CN')}`,
        };
      } catch (error) {
        console.error('[HIRY dataManagerIPC] 创建备份失败', error);
        throw error;
      }
    }
  );

  /**
   * IPC: data-manager:restore-backup
   * 恢复备份
   * 
   * @param _event
   * @param backupName 备份名称
   */
  ipcMain.handle(
    'data-manager:restore-backup',
    (_event, backupName: string) => {
      try {
        dataManager.restoreBackup(backupName);
        console.log('[HIRY dataManagerIPC] 用户恢复备份', { backupName });
        return {
          success: true,
          message: `备份已恢复: ${backupName}`,
          notice: '应用将在 3 秒后重启以应用恢复的数据',
        };
      } catch (error) {
        console.error('[HIRY dataManagerIPC] 恢复备份失败', { error, backupName });
        throw error;
      }
    }
  );

  /**
   * IPC: data-manager:delete-backup
   * 删除备份
   * 
   * @param _event
   * @param backupName 备份名称
   */
  ipcMain.handle(
    'data-manager:delete-backup',
    (_event, backupName: string) => {
      try {
        dataManager.deleteBackup(backupName);
        console.log('[HIRY dataManagerIPC] 用户删除备份', { backupName });
        return {
          success: true,
          message: `备份已删除: ${backupName}`,
        };
      } catch (error) {
        console.error('[HIRY dataManagerIPC] 删除备份失败', { error, backupName });
        throw error;
      }
    }
  );

  console.log('[HIRY dataManagerIPC] 数据管理 IPC 处理程序已注册');
}

/**
 * 前端调用示例
 */
export const IPC_USAGE_EXAMPLES = `
// ===== 在 React 组件中使用 =====

import { ipcRenderer } from 'electron';

// 1. 获取数据统计
const stats = await ipcRenderer.invoke('data-manager:get-stats');
console.log(stats);
// {
//   databaseSize: "250 MB",
//   backupSize: "500 MB",
//   totalSize: "750 MB",
//   backupCount: 3
// }

// 2. 列出备份
const backups = await ipcRenderer.invoke('data-manager:list-backups');
backups.forEach(b => {
  console.log(\`\${b.name} - \${b.time} (\${b.size})\`);
});

// 3. 创建备份
const result = await ipcRenderer.invoke('data-manager:create-backup');
console.log(result.message); // "备份已创建: 2024-01-15 14:30:45"

// 4. 恢复备份
const restoreResult = await ipcRenderer.invoke(
  'data-manager:restore-backup',
  'backup-2024-01-15-1234567890'
);
console.log(restoreResult.message);

// 5. 删除备份
const deleteResult = await ipcRenderer.invoke(
  'data-manager:delete-backup',
  'backup-2024-01-15-1234567890'
);
console.log(deleteResult.message);

// 6. 获取路径
const paths = await ipcRenderer.invoke('data-manager:get-paths');
console.log('数据库位置:', paths.database);
`;
