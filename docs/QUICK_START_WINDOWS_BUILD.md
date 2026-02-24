# 🚀 GitHub Actions Windows 构建 - 快速参考

## 📋 一句话总结
**你的项目已自动化**：GitHub Release 发布 → GH Actions 自动构建 Windows .exe/.msi → 自动上传 Release Assets ✅

---

## ⚡ 快速开始（3 步）

### 第 1 步：创建 Release

```bash
# 本地打 tag
git tag -a v1.0.5 -m "Release 1.0.5"
git push origin v1.0.5
```

### 第 2 步：GitHub 发布

1. 打开 → Releases
2. 点 → "Draft a new release"
3. 选 → 刚才的 tag（v1.0.5）
4. 写 → Title & Description
5. 点 → **"Publish release"** ✅

### 第 3 步：等待构建

- 打开 → Actions
- 看进度 → "Build & Release Desktop" 运行中
- 等完成 → Release Assets 自动出现 .exe/.msi 文件

**总耗时**：8-14 分钟 ⏱️

---

## 📦 Windows 输出物

| 类型 | 文件名 | 大小 | 用途 |
|------|--------|------|------|
| 安装程序 | `HIRY-1.0.5-win-x64.exe` | ~180MB | 👤 个人用户 |
| MSI 包 | `HIRY-1.0.5-win-x64.msi` | ~150MB | 🏢 企业部署 |
| 便携版 | `HIRY-1.0.5-win-x64.zip` | ~160MB | 💾 无需安装 |

---

## 🔧 工作流配置一览

**文件**：`.github/workflows/build-release.yml`

**触发条件**：
- ✅ GitHub Release 发布时自动触发
- ✅ 或在 Actions 页面手动触发（选择平台）

**并行任务**：
```
Release 发布
  ├─ Windows（windows-latest）→ .exe/.msi/.zip
  └─ macOS（macos-latest）→ .dmg
```

**编译步骤**（Windows）：
```
Checkout → Node 设置 → 依赖安装 → TypeScript 编译 → 
Native 模块重编 → electron-builder 打包 → 上传 Release
```

---

## 🎯 本地测试（可选）

```bash
# 完整构建流程
npm run build:desktop              # 编译
npm run gen:deps-report            # 依赖报告
npm run rebuild:native:electron    # 重编 native
npm run dist:desktop               # 打包为 .exe/.msi

# 查看输出
ls -lah release/
```

---

## 🐛 常见问题

### ❓ 如何跳过 macOS，只构建 Windows？

**方案 1**：在 GitHub Actions 页面手动触发
1. Actions → "Build & Release Desktop"
2. "Run workflow" → 选择 "windows"

**方案 2**：修改 workflow 文件
```yaml
on:
  release:
    types: [published]
  workflow_dispatch:
    inputs:
      platform:
        # 可选择 windows / macos / all
```

### ❓ 为什么构建超时？

**原因**：npm 依赖下载慢或 native 模块重编卡住

**解决**：
- ✅ 已配置 npm 缓存自动加速
- ✅ 第二次及以后的构建会更快

### ❓ 能否上传到其他地方（S3、Azure 等）？

**可以**，修改 `electron-builder.yml`：
```yaml
publish:
  provider: gitHub      # ← 改为 s3/azure/custom
  bucket: my-bucket
```

### ❓ 如何为 .exe 进行代码签名？

见 -> [`WINDOWS_DISTRO_ADVANCED.md`](./WINDOWS_DISTRO_ADVANCED.md) 中的 "🔐 安全建议" 部分

---

## 📊 估算时间

| 任务 | 耗时 | 备注 |
|------|------|------|
| 第 1 次构建 | 12-14 分钟 | 需下载依赖和编译 |
| 后续构建 | 8-10 分钟 | npm 缓存命中 |
| Windows job | 6-8 分钟 | 不含下载时间 |
| macOS job | 6-8 分钟 | 并行执行 |

---

## ✅ 发布清单

每次发版前确认：

```
☐ 更新 package.json version
☐ 更新 CHANGELOG.md
☐ 本地测试：npm run test:api
☐ Git commit & push
☐ 创建 tag: git tag -a vX.Y.Z -m "msg"
☐ 推送 tag: git push origin vX.Y.Z
☐ GitHub 发布 Release
☐ 等待 Actions 完成
☐ 验证 Release Assets 中的文件
☐ 对外公布下载链接
```

---

## 📖 详细文档

- **完整指南** → [`GITHUB_ACTIONS_GUIDE.md`](./GITHUB_ACTIONS_GUIDE.md)
- **高级配置** → [`WINDOWS_DISTRO_ADVANCED.md`](./WINDOWS_DISTRO_ADVANCED.md)
- **工作流代码** → [`.github/workflows/build-release.yml`](../.github/workflows/build-release.yml)
- **electron-builder 配置** → [`electron-builder.yml`](../electron-builder.yml)

---

## 🌐 支持平台

当前配置支持：

| 平台 | 架构 | 格式 | 自动化 |
|------|------|------|--------|
| **Windows** | x64 ✅ | .exe / .msi / .zip | ✅ 自动 |
| **macOS** | x64/arm64 ✅ | .dmg | ✅ 自动 |
| **Linux** | ❌ 暂不支持 | - | - |

---

## 💡 下一步建议

1. **第一次尝试**：创建一个 test release 验证流程
   ```bash
   git tag -a v1.0.0-test -m "Test build"
   git push origin v1.0.0-test
   ```

2. **自定义 Windows 安装界面**（可选）
   - 添加 `assets/icon.ico`
   - 配置 `assets/installer-*.bmp`
   - 详见 [WINDOWS_DISTRO_ADVANCED.md](./WINDOWS_DISTRO_ADVANCED.md)

3. **启用代码签名**（企业级，可选）
   - 购买 Sectigo/DigiCert 证书
   - 配置 GitHub Secrets
   - 更新 workflow

---

**🎉 现在就可以开始使用！**

有问题？查看 [GITHUB_ACTIONS_GUIDE.md](./GITHUB_ACTIONS_GUIDE.md) 的故障排除部分。
