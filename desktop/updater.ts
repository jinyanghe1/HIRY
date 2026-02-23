import { BrowserWindow, dialog } from 'electron';
import { autoUpdater } from 'electron-updater';

import {
  FailedUpdateState,
  markUpdateFailed,
  shouldSkipUpdatePrompt,
  UPDATE_CHECK_INTERVAL_MS,
} from './update-state';

let failedUpdateState: FailedUpdateState | null = null;
let isChecking = false;

function formatReleaseNotes(raw: unknown): string {
  if (!raw) return '暂无发布说明';
  if (typeof raw === 'string') return raw.slice(0, 4000) || '暂无发布说明';
  if (Array.isArray(raw)) {
    const joined = raw
      .map((item) => {
        if (!item || typeof item !== 'object') return '';
        const title = typeof (item as any).version === 'string' ? (item as any).version : '';
        const note = typeof (item as any).note === 'string' ? (item as any).note : '';
        return `${title}\n${note}`.trim();
      })
      .filter(Boolean)
      .join('\n\n');
    return joined.slice(0, 4000) || '暂无发布说明';
  }
  return String(raw).slice(0, 4000) || '暂无发布说明';
}

async function safeDialog(mainWindow: BrowserWindow | null, options: Parameters<typeof dialog.showMessageBox>[1]) {
  try {
    return await dialog.showMessageBox(mainWindow ?? undefined, options);
  } catch {
    return null;
  }
}

async function checkForUpdates(mainWindow: BrowserWindow | null): Promise<void> {
  if (isChecking) return;
  isChecking = true;
  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    await safeDialog(mainWindow, {
      type: 'warning',
      title: '更新检查失败',
      message: '无法连接更新服务',
      detail,
      buttons: ['知道了'],
      defaultId: 0,
    });
  } finally {
    isChecking = false;
  }
}

export function initializeUpdater(mainWindow: BrowserWindow | null): void {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', async (info: any) => {
    const version = String(info?.version || '');
    if (!version) return;
    if (shouldSkipUpdatePrompt(failedUpdateState, version)) return;

    const result = await safeDialog(mainWindow, {
      type: 'info',
      title: '发现新版本',
      message: `发现新版本 ${version}`,
      detail: formatReleaseNotes(info?.releaseNotes),
      buttons: ['稍后', '下载并安装'],
      cancelId: 0,
      defaultId: 1,
    });

    if (!result || result.response !== 1) return;

    try {
      await autoUpdater.downloadUpdate();
    } catch (error) {
      failedUpdateState = markUpdateFailed(version);
      const detail = error instanceof Error ? error.message : String(error);
      await safeDialog(mainWindow, {
        type: 'error',
        title: '更新下载失败',
        message: '新版本下载失败，请稍后重试',
        detail,
        buttons: ['知道了'],
        defaultId: 0,
      });
    }
  });

  autoUpdater.on('update-downloaded', async (info: any) => {
    failedUpdateState = null;
    const version = String(info?.version || '');
    const result = await safeDialog(mainWindow, {
      type: 'question',
      title: '更新已下载',
      message: version ? `版本 ${version} 已下载完成` : '更新已下载完成',
      detail: '是否立即重启并安装更新？',
      buttons: ['稍后', '立即重启安装'],
      cancelId: 0,
      defaultId: 1,
    });

    if (result && result.response === 1) {
      autoUpdater.quitAndInstall();
    }
  });

  autoUpdater.on('error', async (error: Error) => {
    const currentVersion = autoUpdater.currentVersion?.version || '';
    if (currentVersion) {
      failedUpdateState = markUpdateFailed(currentVersion);
    }
    await safeDialog(mainWindow, {
      type: 'warning',
      title: '自动更新异常',
      message: '更新流程遇到错误，当前版本可继续使用',
      detail: error?.message || String(error),
      buttons: ['知道了'],
      defaultId: 0,
    });
  });

  setTimeout(() => {
    void checkForUpdates(mainWindow);
  }, 15000);

  setInterval(() => {
    void checkForUpdates(mainWindow);
  }, UPDATE_CHECK_INTERVAL_MS);
}
