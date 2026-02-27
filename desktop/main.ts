import { ChildProcessWithoutNullStreams, spawn } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';

import { app, BrowserWindow, shell } from 'electron';
import * as dataManager from './dataManager';

import { initializeUpdater } from './updater';

const DESKTOP_SERVER_PORT = Number(process.env.HIRY_DESKTOP_PORT || 3210);
const SERVER_READY_TIMEOUT_MS = 45000;
const SERVER_HEALTH_PATH = '/api/health';

const DEFAULT_DESKTOP_ENV = [
  '# HIRY desktop default env',
  'DEEPSEEK_API_KEY=your_deepseek_api_key_here',
  'DEEPSEEK_MODEL=deepseek-chat',
  'DEEPSEEK_BASE_URL=https://api.deepseek.com',
  'WHISPER_API_KEY=your_whisper_api_key_here',
  'WHISPER_BASE_URL=https://api.openai.com/v1',
  'LOG_LEVEL=info',
  '',
].join('\n');

interface RuntimePaths {
  serverEntry: string;
  envTemplatePath: string;
}

let mainWindow: BrowserWindow | null = null;
let serverProcess: ChildProcessWithoutNullStreams | null = null;
let quitting = false;

function resolveRuntimePaths(): RuntimePaths {
  if (app.isPackaged) {
    const resourcesPath = String((process as any).resourcesPath || '');
    return {
      serverEntry: path.join(resourcesPath, 'server', 'dist', 'index.js'),
      envTemplatePath: path.join(resourcesPath, '.env.example.desktop'),
    };
  }

  const projectRoot = path.resolve(__dirname, '../..');
  return {
    serverEntry: path.join(projectRoot, 'server', 'dist', 'index.js'),
    envTemplatePath: path.join(projectRoot, '.env.example.desktop'),
  };
}

function ensureUserEnvFile(paths: RuntimePaths): string {
  const userEnvPath = path.join(app.getPath('userData'), '.env');
  if (fs.existsSync(userEnvPath)) return userEnvPath;

  if (fs.existsSync(paths.envTemplatePath)) {
    fs.copyFileSync(paths.envTemplatePath, userEnvPath);
  } else {
    fs.writeFileSync(userEnvPath, DEFAULT_DESKTOP_ENV, 'utf-8');
  }
  return userEnvPath;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function checkHealthOnce(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(
      {
        hostname: '127.0.0.1',
        port: DESKTOP_SERVER_PORT,
        path: SERVER_HEALTH_PATH,
        timeout: 2000,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      }
    );

    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
    req.on('error', () => resolve(false));
  });
}

async function waitForServerReady(): Promise<void> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < SERVER_READY_TIMEOUT_MS) {
    if (await checkHealthOnce()) return;
    if (serverProcess && serverProcess.exitCode !== null) {
      throw new Error(`后端进程提前退出，exitCode=${serverProcess.exitCode}`);
    }
    await sleep(400);
  }
  throw new Error('后端服务启动超时');
}

function startServer(paths: RuntimePaths, envFilePath: string): void {
  if (!fs.existsSync(paths.serverEntry)) {
    throw new Error(`未找到后端入口文件：${paths.serverEntry}`);
  }

  const buildTime = process.env.BUILD_TIME || new Date().toISOString();
  const serverEnv = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    NODE_ENV: 'production',
    PORT: String(DESKTOP_SERVER_PORT),
    ENV_FILE_PATH: envFilePath,
      DB_PATH: dataManager.getDatabasePath(),
    APP_VERSION: app.getVersion(),
    SERVER_VERSION: app.getVersion(),
    UPDATE_CHANNEL: 'latest',
    BUILD_TIME: buildTime,
    COMMIT_HASH: process.env.COMMIT_HASH || 'local',
  };

  serverProcess = spawn(process.execPath, [paths.serverEntry], {
    cwd: path.dirname(paths.serverEntry),
    env: serverEnv,
    stdio: 'pipe',
  });

  serverProcess.stdout.on('data', (chunk: Buffer) => {
    const line = chunk.toString().trim();
    if (line) console.log(`[HIRY server] ${line}`);
  });

  serverProcess.stderr.on('data', (chunk: Buffer) => {
    const line = chunk.toString().trim();
    if (line) console.error(`[HIRY server] ${line}`);
  });

  serverProcess.on('exit', (code, signal) => {
    if (!quitting) {
      console.error(`[HIRY server] exited unexpectedly (code=${code}, signal=${signal})`);
    }
    serverProcess = null;
  });
}

function stopServer(): void {
  if (!serverProcess) return;
  if (!serverProcess.killed) {
    serverProcess.kill('SIGTERM');
  }
  serverProcess = null;
}

function createMainWindow(): BrowserWindow {
  const preloadPath = path.join(__dirname, 'preload.js');
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }: { url: string }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  void win.loadURL(`http://127.0.0.1:${DESKTOP_SERVER_PORT}`);
  return win;
}

async function bootstrapDesktop(): Promise<void> {
    // 初始化数据目录结构
    if (process.env.NODE_ENV !== 'test') {
      dataManager.initializeDataDirectories();
      dataManager.migrateOldDataIfNeeded();
      console.log('[HIRY desktop] 数据目录初始化完成');
    }

  const paths = resolveRuntimePaths();
  const envFilePath = ensureUserEnvFile(paths);

  startServer(paths, envFilePath);
  await waitForServerReady();

  mainWindow = createMainWindow();
  initializeUpdater(mainWindow);
}

app.whenReady().then(() => {
  void bootstrapDesktop().catch(async (error: Error) => {
    console.error('[HIRY desktop] bootstrap failed:', error.message);
    stopServer();
    app.quit();
  });
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    mainWindow = createMainWindow();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  quitting = true;
  stopServer();
});
