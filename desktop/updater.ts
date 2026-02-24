import { BrowserWindow, Menu, dialog, shell } from 'electron';

export const MANUAL_RELEASE_URL = 'https://github.com/jinyanghe1/HIRY/releases/latest';

export function getManualReleaseUrl(): string {
  return MANUAL_RELEASE_URL;
}

export function getManualUpdateInstructions(): string[] {
  return [
    '1. 打开 GitHub Releases 页面',
    '2. 下载最新版本安装包（.dmg 或 .exe）',
    '3. 关闭当前应用后安装新版本',
  ];
}

async function openManualUpdatePage(mainWindow: BrowserWindow | null): Promise<void> {
  try {
    await shell.openExternal(MANUAL_RELEASE_URL);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    if (mainWindow) {
      await dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: '打开更新页面失败',
        message: '无法打开 GitHub Releases 页面',
        detail,
        buttons: ['知道了'],
        defaultId: 0,
      });
      return;
    }

    await dialog.showMessageBox({
      type: 'warning',
      title: '打开更新页面失败',
      message: '无法打开 GitHub Releases 页面',
      detail,
      buttons: ['知道了'],
      defaultId: 0,
    });
  }
}

export function initializeUpdater(mainWindow: BrowserWindow | null): void {
  // 取消自动更新拉取，仅保留手动更新入口。
  const menuTemplate: any[] = [
    { role: 'appMenu' },
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        {
          label: '手动获取更新',
          click: () => {
            void openManualUpdatePage(mainWindow);
          },
        },
        {
          label: '打开 Releases 页面',
          click: () => {
            void shell.openExternal(MANUAL_RELEASE_URL);
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));
}
