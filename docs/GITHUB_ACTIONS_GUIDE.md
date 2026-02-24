# GitHub Actions 自动构建 Windows Distro 指南

## 📌 概述

你的项目已配置 **自动化 Release 构建管道**，支持：
- ✅ GitHub Release 发布时自动触发
- ✅ Windows 平台构建（.exe / .msi）
- ✅ macOS 平台构建（.dmg）
- ✅ 自动上传至 Release Assets
- ✅ 手动触发选项

---

## 🚀 快速开始

### 方式 1：自动触发（推荐）

1. **在本地创建 Release**
   ```bash
   git tag -a v1.0.5 -m "Release 1.0.5"
   git push origin v1.0.5
   ```

2. **转到 GitHub 仓库 → Releases**
   - 点击 "Draft a new release"
   - 选择刚才创建的 tag
   - 填写 Release 标题和描述
   - 点击 **"Publish release"** ✅ 触发 CI/CD

3. **GitHub Actions 自动执行**
   - Actions 标签页查看进度
   - 构建完成后，.exe、.msi、.dmg 自动上传到 Release Assets

### 方式 2：手动触发（调试用）

1. **在 GitHub 仓库 → Actions**
2. **选择 "Build & Release Desktop" 工作流**
3. **点击 "Run workflow"**
4. **选择平台**：all / windows / macos
5. **执行** ✅

---

## 🔧 Windows 构建输出物详解

### 产物类型

你的 `electron-builder.yml` 配置会生成以下 Windows 格式：

| 格式 | 文件名示例 | 用途 | 特点 |
|------|---------|------|------|
| **NSIS 安装程序** | HIRY-1.0.5-win-x64.exe | 用户安装 | ✅ 体积小、支持卸载、注册表 |
| **MSI 包** | HIRY-1.0.5-win-x64.msi | 企业部署、GPO | ✅ 标准 Windows 包格式 |
| **便携版** | HIRY-1.0.5-win-x64.zip | 无需安装 | ✅ 开箱即用 |

### 生成路径
```
release/
├── HIRY-1.0.5-win-x64.exe          ← NSIS 安装程序
├── HIRY-1.0.5-win-x64.msi          ← MSI 包（需额外配置）
├── HIRY-1.0.5-win-x64.zip          ← 便携版
├── HIRY-1.0.5-win-x64.exe.blockmap ← 增量更新文件
└── ...
```

---

## ⚙️ electron-builder.yml 高级配置

### 当前配置分析
```yaml
artifactName: HIRY-${version}-${os}-${arch}.${ext}
# 生成文件名格式：HIRY-1.0.5-win-x64.exe

publish:
  provider: github
  releaseType: release           # 发布到 Release（不是 Draft）
```

### 📝 推荐的增强配置

如果需要更多控制，修改 `electron-builder.yml`：

```yaml
# 🔹 添加 Windows 特定配置
win:
  target:
    - nsis          # 安装程序
    - msi           # 企业安装包
    - portable      # 便携版
    - zip           # 压缩包
  certificateFile: null    # 如需代码签名，提供证书路径
  certificatePassword: null

# 🔹 NSIS 安装程序详细设置
nsis:
  oneClick: false           # 非一键安装（显示安装位置选择）
  allowToChangeInstallationDirectory: true
  installerIcon: ./assets/icon.ico
  uninstallerIcon: ./assets/icon.ico
  installerHeader: ./assets/installer-header.bmp
  installerSidebar: ./assets/installer-sidebar.bmp
  shortcutName: HIRY

# 🔹 MSI 配置（可选）
msi:
  oneClick: false
  allowToChangeInstallationDirectory: true

# 🔹 发布配置
publish:
  provider: github
  owner: jinyanghe1
  repo: HIRY
  releaseType: release     # 或 "draft" 用于测试
  channel: latest
```

---

## 🔍 构建过程详解

### Current Workflow (.github/workflows/build-release.yml)

```
┌─────────────────────────────────────────┐
│    GitHub Release Published             │
│    (or Manual Trigger)                  │
└────────────────┬────────────────────────┘
                 │
         ┌───────▼────────┐
         │ Windows Job    │
         └───────┬────────┘
                 │
    ┌────────────┴────────────┐
    │                         │
    ▼                         ▼
┌─────────┐          ┌──────────────┐
│Checkout │          │ Setup Node   │
│  Code   │          │   & Python   │
└────┬────┘          └──────┬───────┘
     │                      │
     └──────────┬───────────┘
                │
                ▼
    ┌─────────────────────────┐
    │ Install Dependencies    │
    │ (npm ci)                │
    └────────────┬────────────┘
                 │
                 ▼
    ┌─────────────────────────┐
    │ npm run build:desktop   │
    │ - TypeScript 编译       │
    │ - 生成 server/dist      │
    │ - 生成 client/dist      │
    └────────────┬────────────┘
                 │
                 ▼
    ┌─────────────────────────┐
    │ npm run gen:deps-report │
    │ 生成依赖报告            │
    └────────────┬────────────┘
                 │
                 ▼
    ┌─────────────────────────┐
    │ npm run rebuild:native  │
    │ 编译 native modules     │
    │ (better-sqlite3 等)     │
    └────────────┬────────────┘
                 │
                 ▼
    ┌─────────────────────────────┐
    │ npx electron-builder --win  │
    │ 打包为 .exe / .msi / .zip   │
    └────────────┬────────────────┘
                 │
                 ▼
    ┌─────────────────────────────┐
    │ 自动上传至 GitHub Release   │
    │ Assets                      │
    └─────────────────────────────┘
```

### 关键编译步骤说明

| 步骤 | 命令 | 输出 | 耗时 |
|------|------|------|------|
| **依赖安装** | `npm ci` | node_modules/ | ~3-5 分钟 |
| **TypeScript 编译** | `npm run build:desktop` | dist/ 目录 | ~1-2 分钟 |
| **依赖报告** | `npm run gen:deps-report` | DEPENDENCIES.txt | ~10 秒 |
| **Native 模块重编** | `npm run rebuild:native:electron` | 修复 sqlite3 等 | ~2-3 分钟 |
| **Electron 打包** | `electron-builder --win` | .exe/.msi/.zip | ~2-3 分钟 |

**总耗时**：8-14 分钟（视网络和机器配置）

---

## 🖥️ Windows 完整构建过程（本地调试）

如需在本地测试 Windows 构建，运行：

```bash
# 1️⃣ 编译所有源代码
npm run build:desktop

# 2️⃣ 生成依赖报告
npm run gen:deps-report

# 3️⃣ 重编 Native modules
npm run rebuild:native:electron

# 4️⃣ 构建可执行文件（目录预览，不实际打包）
npm run pack:desktop

# 5️⃣ 构建分发文件（生成 .exe/.msi）
npm run dist:desktop
```

查看输出产物：
```bash
ls -lah release/
# 输出示例：
# -rw-r--r--  HIRY-1.0.5-win-x64.exe (约 180MB)
# -rw-r--r--  HIRY-1.0.5-win-x64.msi (约 150MB)
# -rw-r--r--  HIRY-1.0.5-win-x64.zip (约 160MB)
```

---

## 🐛 故障排除

### 问题 1：Build 失败 - "better-sqlite3"

**症状**：`rebuild:native:electron` 失败

**原因**：Native 模块需要 C++ 编译工具

**解决**：
```bash
# Windows
npm install --global --production windows-build-tools

# 或使用 Chocolatey（已在 GH Actions 中配置）
choco install visualstudio2019buildtools
```

### 问题 2：GitHub Actions 超时

**症状**：工作流执行卡在某一步

**原因**：Node 模块未缓存、网络慢

**解决**：`.github/workflows/build-release.yml` 已配置 `cache: 'npm'`，确保：
```yaml
- uses: actions/setup-node@v4
  with:
    cache: 'npm'  # ✅ 自动缓存 npm 依赖
```

### 问题 3：发布到错误的 Release

**症状**：文件上传到了 Draft Release 而不是 Published

**原因**：`releaseType: draft` 配置

**解决**：确保 `electron-builder.yml` 中
```yaml
publish:
  releaseType: release  # ✅ 发布到正式 Release
```

### 问题 4：文件签名问题（代码签名）

**症状**：Windows defender 和企业防火墙警告

**解决**：（可选）为可执行文件进行代码签名
```yaml
# electron-builder.yml
win:
  certificateFile: ./path/to/cert.pfx
  certificatePassword: ${{ secrets.WIN_CERT_PASSWORD }}
```

---

## 📊 监控和日志

### 查看 GH Actions 日志

1. 仓库 → **Actions** 标签
2. 选择 **"Build & Release Desktop"** 工作流
3. 点击具体的运行记录
4. 各步骤可展开查看详细输出

### 保留构建日志

当前配置在失败时自动保存日志：
```yaml
- uses: actions/upload-artifact@v3
  with:
    name: windows-build-logs
    retention-days: 7  # 保留 7 天
```

---

## 🎯 最佳实践

### ✅ 发布 Release 的正确流程

1. **本地开发且所有测试通过**
   ```bash
   npm run test:api
   npm run test:desktop
   ```

2. **更新版本号**
   - 修改 `package.json` 的 version
   - 更新 `CHANGELOG.md`

3. **创建 Git tag**
   ```bash
   git tag -a v1.0.5 -m "Release v1.0.5: 新增邮件模板功能"
   git push origin v1.0.5
   ```

4. **GitHub 创建 Release**
   - 进入 Releases 页面
   - 点击 "New release"
   - 选择刚才创建的 tag
   - 编写 Release Notes
   - **发布** → GH Actions 自动开始构建

5. **监控构建进度**
   - Actions → 查看最新运行
   - 等待 Windows/macOS 任务完成（~10 分钟）
   - 完成后查看 Release Assets

### ⚠️ 避免常见错误

- ❌ 直接推送 tag 后立即删除（会导致工作流中断）
- ❌ 修改 Release 后没有清理旧的 Assets（手动删除不需要的文件）
- ❌ 同时运行多个相同的工作流（GitHub Actions 会队列执行）
- ❌ 没有为不同版本更新 `artifactName`（可能覆盖旧版本）

---

## 🔐 安全建议

### 环境变量和 Secrets

目前使用：
```yaml
env:
  GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}  # GitHub 自动提供
```

**GITHUB_TOKEN 权限**：
- ✅ 创建/更新 Release
- ✅ 上传 Assets
- ❌ 删除 Release（需要 repo 权限）

🔒 如需更高权限，创建自定义 Personal Access Token (PAT)：
1. GitHub Settings → Developer settings → Personal access tokens
2. 创建 Token（勾选 `repo`, `write:packages`）
3. 仓库 Settings → Secrets → 新增 `CUSTOM_GH_TOKEN`
4. 在 workflow 中引用：`${{ secrets.CUSTOM_GH_TOKEN }}`

---

## 📈 下一步优化方向

### 1. 添加 Windows 代码签名
```yaml
win:
  certificateFile: null  # → 改为 pfx 证书路径
  certificatePassword: ${{ secrets.WIN_CERT_PASSWORD }}
```

### 2. 添加自动更新检查
```yaml
publish:
  updater:
    enabled: true  # 启用 electron-updater
```

### 3. 发布到多个平台
- ✅ 当前：GitHub Release
- 💡 可扩展：S3、Azure Blob、自建服务器

### 4. 性能优化
- 并行构建多个平台
- 缓存 Visual Studio Build Tools
- 使用 GitHub Actions 高性能 Runner（M5 机器）

---

## 📚 相关资源

- **electron-builder 文档**：https://www.electron.build/
- **GitHub Actions 文档**：https://docs.github.com/en/actions
- **你的 electron-builder 配置**：[electron-builder.yml](../electron-builder.yml)
- **当前工作流配置**：[build-release.yml](./.github/workflows/build-release.yml)

---

## 💡 快速命令参考

```bash
# 🔨 本地构建
npm run dist:desktop          # 生成所有平台分发文件
npm run pack:desktop          # 预览构建（不打包）

# 🚀 发布流程
git tag -a v1.0.5 -m "msg"   # 创建标签
git push origin v1.0.5         # 推送标签 → 触发 GH Actions

# 📊 查看输出
ls -lah release/              # 查看构建产物
file release/HIRY-*.exe       # 验证文件类型

# 🧹 清理构建缓存
rm -rf dist/ release/ node_modules/.cache/
```

---

**最后更新**：2024 年 | **下一步**：发布新版本时参考上方流程 ✨
