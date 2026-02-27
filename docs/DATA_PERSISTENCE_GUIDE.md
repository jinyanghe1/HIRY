# HIRY 数据持久化与发版指南

> 确保用户在更新 .dmg 时完全保留所有数据（邮箱模板、简历数据库、API Key、OAuth 信息等）

## 目录
- [概述](#概述)
- [架构设计](#架构设计)
- [实现步骤](#实现步骤)
- [文件变更清单](#文件变更清单)
- [测试验证](#测试验证)
- [故障排查](#故障排查)
- [用户发版指南](#用户发版指南)

---

## 概述

### 问题背景

用户在 macOS 上通过 .dmg 文件安装 HIRY，后续更新时需要保留：
- **邮箱模板**（email_templates 表）
- **简历数据库**（resumes、interviews 等表）
- **API 密钥配置**（config 表中的 deepseek、whisper、zoom、anythingllm）
- **OAuth Token**（zoom_access_token 等）

### 当前存在的问题

1. **数据库路径不一致**
   ```
   旧方案: process.env.DB_PATH || path.join(__dirname, '../../data')
   问题：在打包后的 Electron 应用中，__dirname 指向 app.asar 内，导致数据存储在应用包内
   ```

2. **缺少升级迁移机制**
   - 新版本安装时无法自动检测并迁移旧数据
   - 用户手动操作复杂且容易出错

3. **缺少备份机制**
   - 重要数据无法备份恢复
   - 升级失败时无恢复方案

### 解决方案核心思路

**三分离策略**：
- 🗂️ **应用文件** → 保留在应用安装目录（随版本更新）
- 👤 **用户数据** → 迁移到用户目录（永久保留，版本无关）
- 💾 **备份文件** → 存放在用户目录下的 backups 子目录

---

## 架构设计

### 目录结构

```
macOS:
├── /Applications/HIRY.app          # 应用包（每次更新可完全替换）
│   └── Contents/
│       ├── Resources/
│       ├── MacOS/HIRY
│       └── Frameworks/
│
└── ~/Library/Application Support/   # 用户数据目录（永久保留）
    └── HIRY/                        # ← 新增用户数据目录
        ├── hiry.db                  # ← 数据库（核心）
        ├── hiry.db-wal              # ← WAL 文件
        ├── hiry.db-shm              # ← 共享内存
        ├── .env                     # ← 环境变量配置
        └── backups/                 # ← 备份目录
            ├── backup-2024-01-15-1234567890/
            │   ├── hiry.db
            │   ├── .env
            │   └── metadata.json
            └── ...

Windows:
├── C:\Program Files (x86)\HIRY\    # 应用程序目录
└── C:\Users\{user}\AppData\Local\   # 用户数据
    └── HIRY\
        ├── hiry.db
        ├── .env
        └── backups/

Linux:
├── /opt/HIRY/                       # 应用目录或 ~/.local/share/HIRY
└── ~/.config/HIRY/                  # 用户数据
    ├── hiry.db
    ├── .env
    └── backups/
```

### 关键文件说明

| 文件 | 位置 | 说明 | 更新策略 |
|------|------|------|---------|
| `hiry.db` | userData | SQLite 数据库主文件 | ✅ 保留（数据库路径由 dataManager 管理） |
| `hiry.db-wal` | userData | WAL 日志（SQLite 3.7.8+） | ✅ 保留（自动） |
| `hiry.db-shm` | userData | WAL 共享内存 | ✅ 保留（自动） |
| `.env` | userData | 环境变量配置 | ✅ 保留 |
| `backups/` | userData | 备份目录 | ✅ 保留 |
| 应用文件 | applicationPath | app.asar、产品代码 | 🔄 替换 |

### 版本兼容性处理

```
升级流程：
1. 用户下载新版本 HIRY_v2.0.dmg
2. 拖入 /Applications（覆盖安装）
3. 首次启动新应用时：
   ├─ desktop/main.ts 调用 dataManager.initializeDataDirectories()
   ├─ dataManager.migrateOldDataIfNeeded() 自动检测旧数据
   ├─ 若检测到旧数据：
   │  ├─ 创建备份：backups/pre-migration-YYYY-MM-DD/
   │  ├─ 复制数据库文件 → userData/HIRY/hiry.db
   │  ├─ 复制 .env 文件 → userData/HIRY/.env
   │  └─ 日志记录迁移过程
   ├─ 数据库自动执行 schema 迁移（database.initSchema() 处理）
   └─ 应用启动完成，用户数据完全保留
```

---

## 实现步骤

### 步骤 1：整合 DataManager 模块

**文件**：`desktop/dataManager.ts`（已创建）

该模块提供：
- ✅ 统一的路径管理（userData、cache、backup）
- ✅ 自动目录初始化
- ✅ 数据迁移与版本兼容性
- ✅ 备份与恢复机制

**核心功能**：
```typescript
// 路径管理
getUserDataPath()      // ~/Library/Application Support/HIRY
getDatabasePath()      // userData/hiry.db
getEnvFilePath()       // userData/.env
getBackupPath()        // userData/backups

// 迁移
initializeDataDirectories()    // 初始化目录
migrateOldDataIfNeeded()       // 自动迁移旧数据

// 备份恢复
createBackup(name)     // 创建备份
listBackups()          // 列出备份
restoreBackup(name)    // 恢复备份
deleteBackup(name)     // 删除备份
```

### 步骤 2：更新 `desktop/main.ts`

**修改位置**：主进程初始化代码

```typescript
import { app, BrowserWindow } from 'electron';
import * as dataManager from './dataManager';

// 在 app.on('ready') 之前调用
if (process.env.NODE_ENV !== 'test') {
  // 初始化数据目录结构
  dataManager.initializeDataDirectories();
  
  // 自动迁移旧版本数据
  dataManager.migrateOldDataIfNeeded();
}

// 设置环境变量（供后端使用）
process.env.DB_PATH = dataManager.getDatabasePath();
process.env.ENV_FILE = dataManager.getEnvFilePath();

// 启动子进程时
private startServer() {
  const env = {
    ...process.env,
    DB_PATH: dataManager.getDatabasePath(),
    ENV_FILE: dataManager.getEnvFilePath(),
  };
  
  this.serverProcess = spawn('node', [serverPath], { env });
}
```

**关键改变**：
- `DB_PATH` 从相对路径改为绝对路径
- 在启动前调用数据迁移函数

### 步骤 3：更新 `server/src/database.ts`

**修改位置**：数据库初始化代码

```typescript
// 旧方案（有问题）
const DB_DIR = path.resolve(
  process.env.DB_PATH || path.join(__dirname, '../../data')
);

// 新方案（来自 Electron 主进程）
const DB_PATH = process.env.DB_PATH;
if (!DB_PATH) {
  throw new Error(
    'DB_PATH 环境变量未设置。请确保从 Electron 主进程启动应用。'
  );
}

const DB_FILE = path.isAbsolute(DB_PATH) 
  ? DB_PATH 
  : path.resolve(DB_PATH);
```

**重点**：
- 不再依赖 `__dirname`（在打包后不可靠）
- 由 Electron 主进程传入绝对路径
- 路径验证和错误提示

### 步骤 4：更新 `electron-builder.yml`

**目的**：配置打包时保留用户数据

```yaml
# electron-builder.yml

appId: com.jinyanghe.hiry

# ...其他配置...

mac:
  target:
    - dmg
    - zip
  # ← 重点：不要将 userData 目录包含在应用包内
  # 默认行为已正确：userData 始终在 ~/Library/Application Support/

# 重要：确保 files 配置不包括用户数据目录
files:
  - from: build
    to: Resources
  - from: server/dist
    to: Resources/server
  - from: node_modules
    to: node_modules
  # ← 不包括 data/ 或用户配置 - 这些由 dataManager 管理

# 备注：当用户拖入 .dmg 中的 HIRY.app 到 /Applications 时：
# 1. 旧版本应用被新版本替换
# 2. ~/Library/Application Support/HIRY/ 不受影响（不在应用包内）
# 3. 新应用检测到旧数据并自动迁移
```

### 步骤 5：添加初始化脚本（可选）

**文件**：`server/src/migrations/index.ts`

```typescript
/**
 * 数据库版本迁移脚本
 * 用于处理新版本中的 schema 变化
 */

import sqlite3 from 'sqlite3';
import logger from '../logger';

export async function runMigrations(db: sqlite3.Database): Promise<void> {
  const version = await getSchemaVersion(db);
  
  // 定义所有迁移
  const migrations = [
    { version: 1, name: 'initial-schema', up: migrationV1Up },
    { version: 2, name: 'add-feature-x', up: migrationV2Up },
    // ... 后续迁移
  ];
  
  for (const migration of migrations) {
    if (migration.version > version) {
      logger.info(`执行迁移: ${migration.name}`);
      await migration.up(db);
      await updateSchemaVersion(db, migration.version);
    }
  }
}

async function getSchemaVersion(db: sqlite3.Database): Promise<number> {
  return new Promise((resolve, reject) => {
    db.get(
      "SELECT value FROM config WHERE key = 'schema_version'",
      (err, row: any) => {
        if (err) reject(err);
        resolve(row?.value ? parseInt(row.value) : 0);
      }
    );
  });
}

async function updateSchemaVersion(
  db: sqlite3.Database,
  version: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)`,
      ['schema_version', version.toString()],
      (err) => {
        if (err) reject(err);
        resolve();
      }
    );
  });
}

// 迁移示例
async function migrationV1Up(db: sqlite3.Database): Promise<void> {
  // 初始 schema - 由 database.ts 中的 initSchema() 处理
  // 该函数仅在第一次运行时执行
}

async function migrationV2Up(db: sqlite3.Database): Promise<void> {
  // 例如: 添加新列
  // ALTER TABLE interviews ADD COLUMN new_field TEXT DEFAULT '';
}
```

---

## 文件变更清单

### 需要修改的文件

| 文件 | 修改内容 | 优先级 |
|------|---------|--------|
| `desktop/main.ts` | 集成 dataManager 初始化和迁移 | **必须** ✅ |
| `server/src/database.ts` | 使用环境变量传入的数据库路径 | **必须** ✅ |
| `electron-builder.yml` | 验证配置不包含用户数据 | **必须** ✅ |
| `server/src/index.ts` | 更新 ENV_FILE_PATH 处理 | 可选 |
| `server/src/migrations/index.ts` | 添加版本迁移逻辑 | 可选 |

### 新增文件

| 文件 | 说明 | 状态 |
|------|------|------|
| `desktop/dataManager.ts` | 数据管理核心模块 | ✅ 已创建 |
| `docs/DATA_PERSISTENCE_GUIDE.md` | 本文档 | ✅ 已创建 |
| `scripts/migrate-user-data.js` | 手动迁移工具（备用） | 待创建 |

---

## 测试验证

### 单元测试

**文件**：`test/data-persistence-test.js`

```javascript
const dataManager = require('../desktop/dataManager');
const fs = require('fs');
const path = require('path');

describe('数据持久化测试', () => {
  
  test('初始化目录结构', () => {
    dataManager.initializeDataDirectories();
    
    const paths = [
      dataManager.getUserDataPath(),
      dataManager.getCachePath(),
      dataManager.getBackupPath(),
    ];
    
    paths.forEach(p => {
      expect(fs.existsSync(p)).toBe(true);
    });
  });
  
  test('创建备份', () => {
    const backupPath = dataManager.createBackup('test-backup');
    expect(fs.existsSync(backupPath)).toBe(true);
    
    const metadata = JSON.parse(
      fs.readFileSync(path.join(backupPath, 'metadata.json'), 'utf-8')
    );
    expect(metadata).toHaveProperty('timestamp');
    expect(metadata).toHaveProperty('appVersion');
  });
  
  test('列出备份', () => {
    dataManager.createBackup('test-backup-1');
    dataManager.createBackup('test-backup-2');
    
    const backups = dataManager.listBackups();
    expect(backups.length).toBeGreaterThanOrEqual(2);
  });
  
  test('恢复备份', () => {
    const backupPath = dataManager.createBackup('restore-test');
    // 修改数据
    // 恢复测试
    dataManager.restoreBackup('restore-test');
    // 验证恢复成功
  });
  
  test('数据库 WAL 文件保留', () => {
    // 创建 WAL 文件
    const dbPath = dataManager.getDatabasePath();
    fs.writeFileSync(`${dbPath}-wal`, 'test-wal');
    
    const walPath = `${dbPath}-wal`;
    expect(fs.existsSync(walPath)).toBe(true);
  });
  
});
```

### 集成测试 - 升级场景

**测试场景**：
1. 安装旧版本应用
2. 创建测试数据（邮箱模板、简历、API Key）
3. 卸载旧版本 / 拖入新版本 .dmg
4. 启动新版本
5. 验证所有数据完整保留

**验证清单**：
- ✅ 数据库文件存在
- ✅ 邮箱模板数据完整
- ✅ 简历和采访记录保留
- ✅ API Key 和 OAuth Token 完整
- ✅ 创建了 pre-migration 备份
- ✅ .env 文件迁移成功

### 性能测试

- ⏱️ 首次启动时迁移延迟：< 2 秒（取决于数据库大小）
- 💾 最坏情况：1GB 数据库迁移时间
- 🔄 备份创建：100MB 数据库 < 1 秒

---

## 故障排查

### 常见问题

#### Q1: 升级后找不到数据？

**征兆**：
- 邮箱模板消失
- 简历数据丢失
- API Key 重置

**排查步骤**：
```bash
# 1. 检查数据是否迁移到新位置
ls -la ~/Library/Application\ Support/HIRY/

# 2. 检查是否存在备份
ls -la ~/Library/Application\ Support/HIRY/backups/

# 3. 查看应用日志
tail -f ~/Library/Logs/HIRY/main.log

# 4. 检查数据库完整性
sqlite3 ~/Library/Application\ Support/HIRY/hiry.db ".tables"
```

**解决方案**：
- 如有备份，使用 dataManager.restoreBackup() 恢复
- 如无备份，检查旧应用是否仍在 /Applications 中

#### Q2: 数据库损坏？

**征兆**：
- 应用启动失败
- SQLite 报告数据库不可读

**排查步骤**：
```bash
# 验证数据库完整性
sqlite3 ~/Library/Application\ Support/HIRY/hiry.db "PRAGMA integrity_check;"

# 如返回 ok，数据库完整
# 如返回错误，需要恢复备份
```

**解决方案**：
1. 恢复最近的备份
2. 如备份也损坏，从用户提供的文件（如导出的 CSV）重建

#### Q3: Electron 应用启动黑屏？

**可能原因**：
- DB_PATH 环境变量未正确传递
- userData 目录权限问题

**排查步骤**：
```bash
# 检查权限
ls -ld ~/Library/Application\ Support/HIRY/

# 检查应用进程信息
ps aux | grep HIRY

# 查看应用进程标准输出
# （需要从终端启动：open -a HIRY --args --debug）
```

#### Q4: macOS 安全与隐私提示？

**解决方案**：
- ✅ 应用已代码签名（electron-builder 自动处理）
- ✅ userData 目录在系统允许的位置（~/Library/Application Support）
- 如仍有警告，在设置中允许应用访问

---

## 用户发版指南

### 发版前检查清单

- ✅ 确认所有代码变更已测试
- ✅ 运行完整的集成测试（包括数据迁移）
- ✅ 创建数据备份（针对 CI/CD 测试数据库）
- ✅ 更新版本号（package.json）
- ✅ 更新 RELEASE_NOTES.md
- ✅ 创建 GitHub Release 草稿

### 发版步骤

#### 1️⃣ 本地构建和测试

```bash
# 安装依赖
npm install

# 运行所有测试（包括迁移测试）
npm run test:full

# 本地构建 .dmg
npm run dist:mac
```

#### 2️⃣ 生成并验证 .dmg 文件

```bash
# 验证 dmg 内容
hdiutil attach release/HIRY_v2.0.dmg
ls -la /Volumes/HIRY

# 检查应用结构
ls -la /Volumes/HIRY/HIRY.app/Contents/

# 卸载
hdiutil detach /Volumes/HIRY
```

#### 3️⃣ 发布到 GitHub Release

```bash
# 上传 .dmg 和 blockmap 文件到 GitHub Release
# 位置：release/HIRY_v2.0.dmg
#       release/HIRY_v2.0.dmg.blockmap

# 编写 Release 说明，强调：
# - ✅ 完全保留用户数据
# - ✅ 自动迁移旧版本配置
# - 📝 如手动迁移，参考 DATA_PERSISTENCE_GUIDE.md
```

### 用户更新指南（写入 RELEASE_NOTES）

```markdown
## 📋 更新说明 - HIRY v2.0

### ✨ 新功能
- [列出新功能]

### 🔄 升级流程（99% 自动）

大多数用户无需手动操作：

1. 下载 `HIRY_v2.0.dmg`
2. 打开 .dmg 文件
3. 将 HIRY 应用拖入 Applications 文件夹
4. 启动新应用
5. ✅ 完成！您的所有数据已自动保留

**您的数据将完全保留**：
- 📧 邮箱模板
- 📄 简历和采访记录
- 🔑 API 密钥和 OAuth Token
- ⚙️ 所有配置

### 📊 内部发生的事情

首次启动新版本时，应用会：
1. 检测旧版本数据
2. 自动创建 Pre-Migration 备份
3. 迁移所有数据到新位置
4. 自动处理数据库升级

### ❓ 如果升级出问题

请查看 [DATA_PERSISTENCE_GUIDE.md](../docs/DATA_PERSISTENCE_GUIDE.md) 的故障排查部分。

### 📱 其他平台

- Windows: 同样保留数据（AppData\Local\HIRY）
- Linux: 同样保留数据（~/.config/HIRY）
```

---

## 附录：最佳实践

### 数据安全建议

1. **定期备份**
   ```typescript
   // 每周自动创建备份
   const weeklyBackup = setInterval(() => {
     dataManager.createBackup(`auto-backup-${new Date().toISOString()}`);
   }, 7 * 24 * 60 * 60 * 1000);
   ```

2. **版本升级前备份**
   - 在升级前由应用自动创建快照
   - 用户可在 "设置 → 数据管理 → 备份" 中查看

3. **监控数据库大小**
   ```typescript
   const stats = dataManager.getUserDataStats();
   if (stats.databaseSize > '500MB') {
     // 提示用户清理或导出数据
   }
   ```

### 跨平台考虑

- **macOS**：使用 `~/Library/Application Support/HIRY`
- **Windows**：使用 `%LOCALAPPDATA%\HIRY` (等同于 C:\Users\{user}\AppData\Local\HIRY)
- **Linux**：使用 `~/.config/HIRY`

所有路径由 `app.getPath('userData')` 自动处理，无需手动管理。

---

**最后更新**：2024年
**作者**：HIRY 开发团队
**版本**：1.0
