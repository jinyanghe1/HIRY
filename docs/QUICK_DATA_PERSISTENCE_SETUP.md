# HIRY 数据持久化 - 快速集成指南

> 3 个文件、5 分钟快速集成用户数据持久化方案

## 概览

| 步骤 | 文件 | 修改 | 时间 |
|------|------|------|------|
| 1️⃣ | `desktop/main.ts` | 添加 8 行代码 | 2 分钟 |
| 2️⃣ | `server/src/database.ts` | 修改 3 行代码 | 1 分钟 |
| 3️⃣ | `electron-builder.yml` | 验证 1 项配置 | 2 分钟 |

---

## 步骤 1：更新 `desktop/main.ts`

**位置**：导入和初始化部分

```typescript
// ===== 顶部：添加导入 =====
import * as dataManager from './dataManager';

// ===== app.on('ready') 之前：添加初始化代码 =====
if (process.env.NODE_ENV !== 'test') {
  // 初始化数据目录结构
  dataManager.initializeDataDirectories();
  
  // 自动迁移旧版本数据（仅首次有效）
  dataManager.migrateOldDataIfNeeded();
}

// ===== 设置环境变量 =====
// 在启动 server 子进程之前
process.env.DB_PATH = dataManager.getDatabasePath();
process.env.ENV_FILE = dataManager.getEnvFilePath();

// ===== 修改 startServer() 函数 =====
private startServer() {
  // ... 之前的代码 ...
  
  const env = {
    ...process.env,
    // 重点：传递数据库路径给 server 进程
    DB_PATH: dataManager.getDatabasePath(),
    ENV_FILE: dataManager.getEnvFilePath(),
  };
  
  this.serverProcess = spawn('node', [serverPath], {
    env,
    // ... 其他选项 ...
  });
  
  // ... 之后的代码 ...
}
```

**检查清单**：
- ✅ 导入了 dataManager
- ✅ 调用了 initializeDataDirectories()
- ✅ 调用了 migrateOldDataIfNeeded()
- ✅ 在 spawn 时传递了 DB_PATH 和 ENV_FILE 环境变量

---

## 步骤 2：更新 `server/src/database.ts`

**位置**：数据库初始化部分

### 修改前（有问题）

```typescript
// ❌ 有问题：__dirname 在打包后不可靠
const DB_DIR = path.resolve(
  process.env.DB_PATH || path.join(__dirname, '../../data')
);
const DB_FILE = path.join(DB_DIR, 'hiry.db');
```

### 修改后（正确方案）

```typescript
// ✅ 正确：使用 Electron 主进程传入的绝对路径
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data');

// 验证路径有效性（Electron 应用中必须传入）
if (!path.isAbsolute(DB_PATH) && process.env.ELECTRON_VERSION) {
  throw new Error(
    'DB_PATH must be an absolute path when running under Electron. ' +
    'Ensure desktop/main.ts passes DB_PATH environment variable.'
  );
}

const DB_FILE = path.isAbsolute(DB_PATH)
  ? DB_PATH
  : path.resolve(DB_PATH);

// 确保目录存在
const DB_DIR = path.dirname(DB_FILE);
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

logger.info(`数据库位置: ${DB_FILE}`);
```

**检查清单**：
- ✅ 使用环境变量中的 DB_PATH
- ✅ 验证路径是否为绝对路径
- ✅ 自动创建目录

---

## 步骤 3：验证 `electron-builder.yml`

**目的**：确保 userData 文件夹不被打包到应用内

### 验证要点：

```yaml
# electron-builder.yml

appId: com.jinyanghe.hiry

# ✅ 检查：files 配置不包含关键用户数据
files:
  - from: build
    to: Resources
  - from: server/dist
    to: Resources/server
  - from: node_modules
    to: node_modules
  # ❌ 不应该包含：
  # - data/
  # - .env 文件

# ✅ 检查：extraResources 不包含用户数据
extraResources:
  # 如果使用 extraResources，确保不包含 userData

# 打包目标（无需修改）
mac:
  target:
    - dmg      # ← 用户通过这个安装
    - zip      # ← 可选
```

> **为什么？** 
> - `userData` 目录由 Electron 框架管理，路径为 `~/Library/Application Support/HIRY`
> - 该目录位于应用包外，不会在升级时被清除
> - 打包 .dmg 时自动跳过该目录

**检查清单**：
- ✅ `files` 配置已验证
- ✅ `extraResources` 配置已验证
- ✅ 未包含 `data/` 或用户 `.env` 文件

---

## 步骤 4：可选 - 添加用户界面（Settings 窗口）

在设置或帮助菜单中添加数据管理界面：

```typescript
// src/pages/settings/DataManagement.tsx

import * as dataManager from '../../desktop/dataManager';

export function DataManagement() {
  const stats = dataManager.getUserDataStats();
  const backups = dataManager.listBackups();

  return (
    <div className="data-management">
      <h2>数据管理</h2>
      
      {/* 数据统计 */}
      <section>
        <h3>数据占用</h3>
        <ul>
          <li>数据库大小：{stats.databaseSize}</li>
          <li>备份大小：{stats.backupSize}</li>
          <li>总占用：{stats.totalSize}</li>
        </ul>
      </section>

      {/* 备份列表 */}
      <section>
        <h3>备份 ({stats.backupCount})</h3>
        <button onClick={() => dataManager.createBackup()}>
          创建新备份
        </button>
        
        <table>
          <thead>
            <tr>
              <th>名称</th>
              <th>时间</th>
              <th>大小</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {backups.map(backup => (
              <tr key={backup.name}>
                <td>{backup.name}</td>
                <td>{backup.time}</td>
                <td>{backup.size}</td>
                <td>
                  <button 
                    onClick={() => dataManager.restoreBackup(backup.name)}
                  >
                    恢复
                  </button>
                  <button 
                    onClick={() => dataManager.deleteBackup(backup.name)}
                  >
                    删除
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
```

---

## 验证改动是否生效

### 测试 1：首次启动

```bash
# 1. 删除 userData 目录（模拟新安装）
rm -rf ~/Library/Application\ Support/HIRY/

# 2. 启动应用
npm run dev

# 3. 检查是否创建了目录
ls -la ~/Library/Application\ Support/HIRY/
# 应该显示：
# -rw-r--r--  hiry.db
# -rw-r--r--  .env
# drwxr-xr-x  backups/
```

### 测试 2：数据迁移（模拟版本升级）

```bash
# 1. 模拟旧版本数据
mkdir -p ~/test-old-data
sqlite3 ~/test-old-data/hiry.db "CREATE TABLE config(key TEXT, value TEXT);"
echo "ZOOM_TOKEN=test" > ~/test-old-data/.env

# 2. 设置 OLD_DB_PATH 环境变量
export OLD_DB_PATH=~/test-old-data

# 3. 删除新位置数据
rm -rf ~/Library/Application\ Support/HIRY/

# 4. 启动应用 - 应该自动迁移
npm run dev

# 5. 验证迁移成功
ls -la ~/Library/Application\ Support/HIRY/backups/
# 应该有 pre-migration-* 备份目录
sqlite3 ~/Library/Application\ Support/HIRY/hiry.db ".tables"
# 应该显示 config 表
```

### 测试 3：环境变量验证

```bash
# 检查 DB_PATH 是否正确传递
# 在应用启动时查看日志
tail -f ~/Library/Logs/HIRY/main.log | grep "数据库位置"
# 应该显示：数据库位置: /Users/{user}/Library/Application Support/HIRY/hiry.db
```

---

## 常见问题排查

### ❓ 数据库仍在旧位置？

**症状**：数据没有迁移到 `~/Library/Application Support/HIRY/`

**原因**：
- main.ts 中未调用 `migrateOldDataIfNeeded()`
- database.ts 中仍使用相对路径

**修复**：
```bash
# 手动检查日志
grep -i "migration\|数据库位置" ~/Library/Logs/HIRY/main.log

# 确认 main.ts 中的初始化代码
grep -A3 "migrateOldDataIfNeeded" desktop/main.ts
```

### ❓ 应用启动时崩溃？

**症状**：应用启动失败，错误信息提到 DB_PATH

**原因**：
- database.ts 中的路径检查失败
- 环境变量未正确传递

**修复**：
```typescript
// 在 database.ts 中添加调试
console.log('Current environment:', {
  NODE_ENV: process.env.NODE_ENV,
  DB_PATH: process.env.DB_PATH,
  ELECTRON_VERSION: process.env.ELECTRON_VERSION,
});
```

### ❓ 备份占用过多空间？

**解决**：
```typescript
// 定期清理旧备份（保留最近 5 个）
const backups = dataManager.listBackups();
const toDelete = backups.slice(5); // 删除第 6 个之后的备份
toDelete.forEach(b => dataManager.deleteBackup(b.name));
```

---

## 下一步

✅ **完成上述 3 个步骤**后：

1. **运行测试**
   ```bash
   npm run test:data-persistence
   ```

2. **本地构建测试**
   ```bash
   npm run dist:mac
   # 测试升级流程
   ```

3. **更新发版说明**
   - 编写 RELEASE_NOTES.md，说明数据将自动保留

4. **发布新版本**
   - 上传 .dmg 到 GitHub Releases

---

## 相关文档

- 📖 详细版 → [DATA_PERSISTENCE_GUIDE.md](DATA_PERSISTENCE_GUIDE.md)
- 🔍 架构设计 → 参考 DATA_PERSISTENCE_GUIDE.md 中的"架构设计"
- 🧪 测试用例 → 参考 test/data-persistence-test.js
- 📋 故障排查 → [DATA_PERSISTENCE_GUIDE.md#故障排查](DATA_PERSISTENCE_GUIDE.md#故障排查)

---

**版本**：1.0 | **最后更新**：2024年 | **所需时间**：5 分钟 ⏱️
