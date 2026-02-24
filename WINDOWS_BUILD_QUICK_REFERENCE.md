# 🎯 GitHub Actions Windows Build - 核心要点速览

## 📌 三句话总结你的设置

1. **你已有 CI/CD** ✅
   - 文件：`.github/workflows/build-release.yml`
   - 功能：发布 Release → 自动构建 Windows/macOS → 自动上传

2. **现在支持手动触发** ✅ (新增)
   - Actions 页面选 "windows" / "macos" / "all"
   - 调试/测试时无需创建 Release

3. **Windows 产物三种格式** ✅
   - .exe（个人用户）、.msi（企业）、.zip（便携）

---

## 📋 最快发版方法（5 分钟）

### 第 1 步：本地准备（1 分钟）
```bash
# 修改版本号
vim package.json
# version: "1.0.5"

# 创建 tag
git add -A && git commit -m "v1.0.5"
git tag -a v1.0.5 -m "Release v1.0.5"
git push origin v1.0.5
```

### 第 2 步：GitHub 发布（1 分钟）
1. 打开 GitHub 仓库
2. Releases → "Draft a new release"
3. 选择 tag v1.0.5
4. 写标题和描述
5. **"Publish release"** ← 点这个！

### 第 3 步：等待自动构建（3 分钟）
- Actions 标签页观看进度
- 8-14 分钟后完成
- Release Assets 自动生成 .exe / .msi / .zip

---

## 🔧 核心配置文件快速查看

### `.github/workflows/build-release.yml`

```yaml
# 触发条件
on:
  release:
    types: [published]         # ← Release 发布时触发
  workflow_dispatch:           # ← 手动触发
    inputs:
      platform: [all, windows, macos]

# Windows 任务
build-win:
  runs-on: windows-latest
  steps:
    - Checkout
    - Setup Node 20 + cache
    - Setup Python 3.11
    - Install VC++ Build Tools  # ← Windows 编译工具
    - npm ci
    - npm run build:desktop    # ← 编译
    - npm run rebuild:native   # ← 重编 native module
    - electron-builder --win   # ← 打包
    - Upload logs on failure
```

### `electron-builder.yml`

```yaml
appId: com.jinyanghe.hiry
artifactName: HIRY-${version}-${os}-${arch}.${ext}
# 生成：HIRY-1.0.5-win-x64.exe 等

publish:
  provider: github
  releaseType: release  # ← 发布到正式 Release
```

---

## 📦 三种 Windows 包简单对比

| 包格式 | 大小 | 使用场景 | 安装方式 |
|--------|------|---------|--------|
| ✅ **.exe** | 180MB | 个人用户 | 向导式 (一步步) |
| 🏢 **.msi** | 150MB | 企业部署 | 脚本/自动化 |
| 📦 **.zip** | 160MB | 便携/USB | 解压即用 |

**推荐**：用户下载 `.exe`，IT 部署用 `.msi`

---

## ⚡ 性能提示

| 构建阶段 | Windows | macOS |
|---------|---------|-------|
| 首次完整构建 | 12-14 分钟 | 10-12 分钟 |
| 后续构建（npm 缓存） | 8-10 分钟 | 7-9 分钟 |

**原因**：npm 自动缓存依赖，第二次快很多

---

## 🆘 三大常见问题速解

### Q1: 构建失败，提示 "better-sqlite3"？
**A**: 已自动配置 Python 教 C++ Build Tools，通常无需手动操作

### Q2: Release Assets 里没有 .exe？
**A**: 检查
1. Actions 中 Windows Job 是否完成
2. `GITHUB_TOKEN` 权限是否足够（默认足够）
3. 查看失败日志

### Q3: 想快速测试，不想创建真的 Release？
**A**: 在 Actions 页面手动触发
- 点 "Build & Release Desktop"
- 点 "Run workflow"
- 选择 "windows"
- 完成！

---

## 📚 文档导航（共 4 份）

| 文档名 | 篇幅 | 用途 |
|--------|------|------|
| 📌 **本文件** | 本页 | 30 秒快速查阅 |
| 📘 [QUICK_START_WINDOWS_BUILD.md](./docs/QUICK_START_WINDOWS_BUILD.md) | 2 页 | 5 分钟快速入门 |
| 📗 [GITHUB_ACTIONS_GUIDE.md](./docs/GITHUB_ACTIONS_GUIDE.md) | 20 页 | **最完整的指南** |
| 📙 [WINDOWS_DISTRO_ADVANCED.md](./docs/WINDOWS_DISTRO_ADVANCED.md) | 15 页 | 企业级自定义 |

---

## ✅ Release 发版清单

每次发版前，快速检查：

```
□ 代码 commit & push 到 main
□ package.json version 更新
□ git tag 创建& 推送
□ GitHub Release 发布点 "Publish"
□ Actions 中看到 "Build & Release" 运行
□ 等待 10-15 分钟
□ Release Assets 出现 3 个 Windows 文件 ✅
```

---

## 🎯 下一步

- **第 1 次尝试**：按本文 5 分钟快速方法，发布一个测试版本
- **遇到问题**：查看 [GITHUB_ACTIONS_GUIDE.md](./docs/GITHUB_ACTIONS_GUIDE.md) 的故障排除
- **企业级需求**：参考 [WINDOWS_DISTRO_ADVANCED.md](./docs/WINDOWS_DISTRO_ADVANCED.md)

---

## 💾 配置文件位置

```
Hiry/
├── .github/
│   └── workflows/
│       └── build-release.yml          ← 核心 CI/CD 配置
├── electron-builder.yml               ← Electron 打包配置
└── docs/
    ├── QUICK_START_WINDOWS_BUILD.md   ← 快速参考
    ├── GITHUB_ACTIONS_GUIDE.md        ← 完整指南
    ├── WINDOWS_DISTRO_ADVANCED.md     ← 高级配置
    └── ...
```

---

**最后一句**：没有比"发布 Release 后自动看到 .exe 文件出现在 Release Assets 中"更爽的事了 ✨
