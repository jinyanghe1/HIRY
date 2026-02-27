# HIRY 数据持久化 - 代码修改参考

> 3 个关键文件的具体代码修改示例

---

## 📄 文件 1：`desktop/main.ts`

### 位置：Electron 主进程初始化部分

### 完整示例（假设当前 main.ts 结构）

```typescript
import { app, BrowserWindow } from 'electron';
import { spawn } from 'child_process';
import path from 'path';
import * as dataManager from './dataManager';  // ← 新增导入
import logger from './logger'; // 假设存在

export class HiryApp {
  private mainWindow: BrowserWindow | null = null;
  private serverProcess: any = null;

  constructor() {
    // ═══════════════════════════════════════════════════════════════
    // 修改 1：在 app 就绪前初始化数据目录
    // ═══════════════════════════════════════════════════════════════
    if (process.env.NODE_ENV !== 'test') {
      // 初始化所有必要的目录结构
      dataManager.initializeDataDirectories();
      
      // 自动迁移旧版本数据（如有）
      dataManager.migrateOldDataIfNeeded();
      
      logger.info('数据管理已初始化');
    }

    this.setupAppHandlers();
  }

  private setupAppHandlers() {
    app.on('ready', () => this.onReady());
    app.on('window-all-closed', () => this.onWindowAllClosed());
    app.on('activate', () => this.onActivate());
  }

  private onReady() {
    // ═══════════════════════════════════════════════════════════════
    // 修改 2：设置环境变量（供 server 进程使用）
    // ═══════════════════════════════════════════════════════════════
    process.env.DB_PATH = dataManager.getDatabasePath();
    process.env.ENV_FILE = dataManager.getEnvFilePath();

    logger.info('环境变量已设置', {
      'DB_PATH': process.env.DB_PATH,
      'ENV_FILE': process.env.ENV_FILE,
    });

    // 创建窗口
    this.createWindow();

    // 启动后端服务
    this.startServer();
  }

  private createWindow() {
    this.mainWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      webPreferences: {
        preload: path.join(__dirname, 'preload.ts'),
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    // 加载应用
    if (process.env.VITE_DEV_SERVER_URL) {
      this.mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    } else {
      this.mainWindow.loadFile(path.join(__dirname, '../index.html'));
    }
  }

  private startServer() {
    const isDev = process.env.NODE_ENV === 'development';
    const serverDir = isDev
      ? path.join(__dirname, '../server/src')
      : path.join(__dirname, '../Resources/server');
    
    const mainFile = isDev ? 'index.ts' : 'index.js';
    const serverPath = path.join(serverDir, mainFile);

    // ═══════════════════════════════════════════════════════════════
    // 修改 3：启动 server 时传递数据库路径环境变量
    // ═══════════════════════════════════════════════════════════════
    const env = {
      ...process.env,
      // 关键：传递数据管理器提供的路径
      DB_PATH: dataManager.getDatabasePath(),
      ENV_FILE: dataManager.getEnvFilePath(),
      // 其他环境变量
      NODE_ENV: process.env.NODE_ENV || 'production',
      PORT: process.env.PORT || '3001',
    };

    // 启动 server 子进程
    this.serverProcess = spawn('node', [serverPath], {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    // 日志处理
    this.serverProcess.stdout?.on('data', (data) => {
      logger.info('[SERVER] ' + data.toString().trim());
    });

    this.serverProcess.stderr?.on('data', (data) => {
      logger.error('[SERVER] ' + data.toString().trim());
    });

    this.serverProcess.on('error', (err) => {
      logger.error('Server 启动失败', { error: err });
    });

    // 等待 server 就绪
    this.waitForServer();

    logger.info('Server 启动完成', {
      'serverPath': serverPath,
      'DB_PATH': env.DB_PATH,
    });
  }

  private waitForServer() {
    // 轮询检查 server 健康状态
    const checkServer = async () => {
      try {
        const response = await fetch('http://localhost:3001/api/health');
        if (response.ok) {
          logger.info('Server 已就绪');
          return;
        }
      } catch (error) {
        // 尚未就绪，重试
      }

      // 100ms 后重试
      setTimeout(checkServer, 100);
    };

    checkServer();
  }

  private onWindowAllClosed() {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  }

  private onActivate() {
    if (this.mainWindow === null) {
      this.createWindow();
    }
  }

  public quit() {
    // 清理：终止 server 进程
    if (this.serverProcess) {
      this.serverProcess.kill();
    }
    app.quit();
  }
}

// 应用入口
const hiryApp = new HiryApp();

// 处理应用事件
app.on('before-quit', () => {
  hiryApp.quit();
});

export default hiryApp;
```

### 最小改动版本（如果 main.ts 结构不同）

```typescript
// 仅需添加的代码片段

// 顶部导入
import * as dataManager from './dataManager';

// 在 app.on('ready') 之前
dataManager.initializeDataDirectories();
dataManager.migrateOldDataIfNeeded();

// 在 startServer() 中
const env = {
  ...process.env,
  DB_PATH: dataManager.getDatabasePath(),
  ENV_FILE: dataManager.getEnvFilePath(),
};

this.serverProcess = spawn('node', [serverPath], { env });
```

---

## 📄 文件 2：`server/src/database.ts`

### 位置：数据库初始化和连接部分

### 完整修改示例

```typescript
import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';
import logger from './logger';

// ═════════════════════════════════════════════════════════════════════════
// 原始代码（有问题）
// ═════════════════════════════════════════════════════════════════════════
/*
const DB_DIR = path.resolve(
  process.env.DB_PATH || path.join(__dirname, '../../data')
);
const DB_FILE = path.join(DB_DIR, 'hiry.db');
*/

// ═════════════════════════════════════════════════════════════════════════
// 修改后的代码（正确方案）
// ═════════════════════════════════════════════════════════════════════════

/**
 * 获取数据库文件路径
 * - 优先使用 Electron 主进程传入的环境变量
 * - 回退到开发环境的相对路径
 * - 验证路径的有效性
 */
function getDatabasePath(): string {
  const dbPathEnv = process.env.DB_PATH;

  // 情况 1：从 Electron 主进程获取（绝对路径）
  if (dbPathEnv && path.isAbsolute(dbPathEnv)) {
    return dbPathEnv;
  }

  // 情况 2：相对路径（开发环境）
  if (dbPathEnv) {
    return path.resolve(dbPathEnv);
  }

  // 情况 3：默认值（开发环境，Electron 外运行）
  const defaultPath = path.join(__dirname, '../../data', 'hiry.db');
  
  // 在 Electron 环境中必须有 DB_PATH
  if (process.env.ELECTRON_VERSION) {
    throw new Error(
      'Electron 应用必须通过 DB_PATH 环境变量指定数据库路径。\n' +
      '请确保 desktop/main.ts 正确调用了 dataManager.getDatabasePath() ' +
      '并通过 spawn 的 env 选项传递。\n' +
      `当前 DB_PATH: ${dbPathEnv || '(未设置)'}`
    );
  }

  return defaultPath;
}

// 获取数据库路径
const DB_FILE = getDatabasePath();
const DB_DIR = path.dirname(DB_FILE);

// ═════════════════════════════════════════════════════════════════════════
// 确保目录存在
// ═════════════════════════════════════════════════════════════════════════
function ensureDatabaseDirectory(): void {
  if (!fs.existsSync(DB_DIR)) {
    try {
      fs.mkdirSync(DB_DIR, { recursive: true });
      logger.info(`数据库目录已创建: ${DB_DIR}`);
    } catch (error) {
      logger.error(`无法创建数据库目录: ${DB_DIR}`, { error });
      throw new Error(`Failed to create database directory: ${DB_DIR}`);
    }
  }
}

// 初始化时调用
ensureDatabaseDirectory();

logger.info('数据库配置', {
  'path': DB_FILE,
  'directory': DB_DIR,
  'exists': fs.existsSync(DB_FILE),
  'isAbsolute': path.isAbsolute(DB_FILE),
});

// ═════════════════════════════════════════════════════════════════════════
// 数据库实例创建
// ═════════════════════════════════════════════════════════════════════════

let db: sqlite3.Database | null = null;

export function getDatabase(): sqlite3.Database {
  if (!db) {
    db = new sqlite3.Database(
      DB_FILE,
      sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE,
      (err) => {
        if (err) {
          logger.error('数据库连接失败', { error: err, path: DB_FILE });
          throw err;
        }
        logger.info('数据库连接成功', { path: DB_FILE });
      }
    );

    // 启用外键
    db.run('PRAGMA foreign_keys = ON');
    
    // WAL 模式（更好的并发性能）
    db.run('PRAGMA journal_mode = WAL');
  }

  return db;
}

export function closeDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!db) {
      resolve();
      return;
    }

    db.close((err) => {
      if (err) {
        logger.error('数据库关闭失败', { error: err });
        reject(err);
      } else {
        logger.info('数据库已关闭');
        db = null;
        resolve();
      }
    });
  });
}

// ═════════════════════════════════════════════════════════════════════════
// 初始化数据库 schema
// ═════════════════════════════════════════════════════════════════════════

export async function initSchema(): Promise<void> {
  const database = getDatabase();

  return new Promise((resolve, reject) => {
    database.serialize(() => {
      // 创建 config 表
      database.run(
        `CREATE TABLE IF NOT EXISTS config (
          key TEXT PRIMARY KEY,
          value TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        (err) => {
          if (err) {
            logger.error('创建 config 表失败', { error: err });
            reject(err);
            return;
          }
          logger.info('config 表初始化成功');
        }
      );

      // 创建邮箱模板表
      database.run(
        `CREATE TABLE IF NOT EXISTS email_templates (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          subject TEXT,
          body TEXT,
          variables TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        (err) => {
          if (err) {
            logger.error('创建 email_templates 表失败', { error: err });
            reject(err);
            return;
          }
          logger.info('email_templates 表初始化成功');
        }
      );

      // 创建简历表
      database.run(
        `CREATE TABLE IF NOT EXISTS resumes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          content TEXT,
          file_path TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        (err) => {
          if (err) {
            logger.error('创建 resumes 表失败', { error: err });
            reject(err);
            return;
          }
          logger.info('resumes 表初始化成功');
        }
      );

      // 更多表...
      database.run('', (err) => {
        if (err) {
          reject(err);
        } else {
          logger.info('所有表初始化成功');
          resolve();
        }
      });
    });
  });
}

export { DB_FILE, DB_DIR };
```

### 最小改动版本

```typescript
// 查找这一行
const DB_DIR = path.resolve(
  process.env.DB_PATH || path.join(__dirname, '../../data')
);

// 替换为
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data');

if (!path.isAbsolute(DB_PATH) && process.env.ELECTRON_VERSION) {
  throw new Error(
    'DB_PATH must be an absolute path in Electron. ' +
    'Check desktop/main.ts initialization.'
  );
}

const DB_FILE = path.isAbsolute(DB_PATH)
  ? DB_PATH
  : path.resolve(DB_PATH);

const DB_DIR = path.dirname(DB_FILE);

// 确保目录存在
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}
```

---

## 📄 文件 3：`electron-builder.yml`

### 位置：打包配置根目录

### 验证清单（无需修改，仅验证）

```yaml
# electron-builder.yml

appId: com.jinyanghe.hiry

productName: HIRY
directories:
  buildResources: build
  output: release

# ════════════════════════════════════════════════════════════════
# ✅ 检查 1：files 配置不包含用户数据
# ════════════════════════════════════════════════════════════════
files:
  - from: build
    to: Resources
  - from: server/dist
    to: Resources/server
  - from: node_modules
    to: node_modules
  # ❌ 不应该包含：
  # - data/                    # 用户数据
  # - .env*                    # 环境变量文件

# ════════════════════════════════════════════════════════════════
# ✅ 检查 2：extraResources 不包含用户数据（如使用）
# ════════════════════════════════════════════════════════════════
# extraResources:
#   - from: public
#     to: public
#   # ❌ 不应该包含用户数据

# ════════════════════════════════════════════════════════════════
# macOS 配置（重点）
# ════════════════════════════════════════════════════════════════
mac:
  target:
    - dmg      # ← 用户通过这个安装
    - zip      # ← 可选，用于发布

  icon: build/icon.icns
  
  # 重要：不需要额外配置
  # userData 目录默认位于 ~/Library/Application Support/HIRY
  # 该目录不在应用包内，升级时保留

# ════════════════════════════════════════════════════════════════
# Windows 配置
# ════════════════════════════════════════════════════════════════
win:
  target:
    - nsis
    - portable
  
  certificateFile: null  # 或实际证书路径
  certificatePassword: null

files:
  # userData 在 Windows 上位于 %APPDATA%\HIRY
  # 同样不在应用程序目录内

# ════════════════════════════════════════════════════════════════
# 发布配置
# ════════════════════════════════════════════════════════════════
publish:
  provider: github
  owner: jinyanghe1
  repo: HIRY
```

### 关键验证点

```javascript
// 运行构建前检查
const fs = require('fs');
const path = require('path');

// ✅ 检查 1：不存在 data/ 目录在 files 中
const builderConfig = require('./electron-builder.yml');
const filesStr = JSON.stringify(builderConfig.files);
if (filesStr.includes('data/') || filesStr.includes('./data')) {
  console.error('❌ ERROR: data/ 不应在 files 配置中');
  process.exit(1);
}

// ✅ 检查 2：不存在 .env 文件在 files 中
if (filesStr.includes('.env')) {
  console.error('❌ ERROR: .env 文件不应在 files 配置中');
  process.exit(1);
}

console.log('✅ electron-builder.yml 配置验证通过');
```

---

## 🔄 集成修改流程

### 第 1 步：修改 `server/src/database.ts`

```bash
# 1. 找到数据库路径配置
grep -n "DB_DIR.*DB_PATH" server/src/database.ts

# 2. 替换为新代码
# （参考上面的"最小改动版本"）

# 3. 保存并测试
npm run test:server
```

### 第 2 步：修改 `desktop/main.ts`

```bash
# 1. 添加导入
cat >> desktop/main.ts << 'EOF'
import * as dataManager from './dataManager';
EOF

# 2. 在 constructor 或 ready 事件中添加初始化
# （参考上面的完整示例）

# 3. 在 startServer() 中设置环境变量
# （参考上面的完整示例）

# 4. 测试
npm run dev
```

### 第 3 步：验证 `electron-builder.yml`

```bash
# 1. 检查配置
cat electron-builder.yml | grep -A 10 "^files:"

# 2. 确认不包含 data/ 和 .env
# （若包含，删除那些行）

# 3. 完成
```

### 第 4 步：测试

```bash
# 单元测试
npm run test:data-persistence

# 集成测试
npm run test:data-persistence:integration

# 本地构建
npm run build:server
npm run dist:mac

# 手动测试升级场景
# 1. 安装旧版本
# 2. 创建数据
# 3. 安装新版本
# 4. 验证数据保留
```

---

## ⏱️ 预计修改时间

| 步骤 | 文件 | 改动量 | 时间 |
|------|------|--------|------|
| 1 | database.ts | ~10 行 | 1 min |
| 2 | main.ts | ~8 行 | 2 min |
| 3 | electron-builder.yml | 验证 | 2 min |
| 4 | 测试 | - | 5 min |
| **总计** | | | **~10 min** |

---

## ✅ 修改完成标志

修改完成后，应该看到：

```bash
# 编译无错
npm run build

# 测试通过
npm run test:data-persistence
✓ 目录初始化
✓ 数据迁移
✓ WAL 文件处理
✓ 备份管理
✓ 数据统计

# 应用启动成功
npm run dev
# 看到日志：
# [INFO] 数据库位置: /Users/.../Library/Application Support/HIRY/hiry.db
# [INFO] Server 已就绪

# .dmg 构建成功
npm run dist:mac
# 生成 release/HIRY_v*.dmg
```

---

有问题？查看 [QUICK_DATA_PERSISTENCE_SETUP.md](docs/QUICK_DATA_PERSISTENCE_SETUP.md#常见问题排查)
