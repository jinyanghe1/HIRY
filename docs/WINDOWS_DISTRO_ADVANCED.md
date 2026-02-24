# Windows Distro 构建优化配置（可选）

## 整合到 electron-builder.yml 中的完整 Windows 配置

如果需要更多 Windows 特定功能，将以下内容添加到 `electron-builder.yml`：

```yaml
# electron-builder.yml

appId: com.jinyanghe.hiry
productName: HIRY
artifactName: HIRY-${version}-${os}-${arch}.${ext}

directories:
  output: release

files:
  - desktop/dist/**/*
  - package.json
  # ... 其他文件配置保持不变

# ═════════════════════════════════════════════
# 🔹 Windows 特定配置（推荐）
# ═════════════════════════════════════════════
win:
  # 生成的安装包类型
  target:
    - nsis        # 🥇 推荐：NSIS 安装程序（单个 .exe）
    - msi         # 🏢 企业环境：MSI 包（支持 GPO）
    - portable    # 📦 绿色版：无需安装，即用
    - zip         # 📁 压缩包：所有文件打包

  # 代码签名（可选，需要通过 Sectigo、DigiCert 等购买证书）
  certificateFile: null
  certificatePassword: null
  signingHashAlgorithms:
    - sha256

  # ICON（Windows 任务栏和安装程序图标）
  icon: assets/icon.ico

# 🔹 NSIS 安装程序详细配置
nsis:
  # 安装向导选项
  oneClick: false
  allowToChangeInstallationDirectory: true
  allowToDowngrade: true

  # 安装目录
  installerIcon: assets/icon.ico
  uninstallerIcon: assets/icon.ico

  # 安装程序界面
  installerHeader: assets/installer-header.bmp  # 600x57 像素
  installerSidebar: assets/installer-sidebar.bmp  # 164x405 像素

  # 快捷方式
  shortcutName: HIRY
  createDesktopShortcut: true
  createStartMenuShortcut: true
  runAfterFinish: true  # 安装完成后自动启动应用

  # 脚本钩子（可选）
  include: build/installer.nsi  # 自定义 NSIS 脚本

# 🔹 MSI 配置（Windows Installer Package）
msi:
  oneClick: false
  allowToChangeInstallationDirectory: true
  runAfterFinish: true

# 🔹 便携版配置
portable:
  artifactName: HIRY-${version}-${os}-${arch}-portable.${ext}

# 🔹 Zip 配置
zip:
  artifactName: HIRY-${version}-${os}-${arch}.${ext}

# ═════════════════════════════════════════════
# 🔹 macOS 配置（保持原有配置）
# ═════════════════════════════════════════════
mac:
  target:
    - dmg
    - zip

# 🔹 macOS DMG 配置
dmg:
  contents:
    - x: 410
      y: 150
      type: link
      path: /Applications
    - x: 130
      y: 150
      type: file

# ═════════════════════════════════════════════
# 🔹 发布和自动更新
# ═════════════════════════════════════════════
publish:
  provider: github
  owner: jinyanghe1
  repo: HIRY
  releaseType: release          # 发布到正式 Release
  channel: latest

# 🔹 electron-updater 自动更新（可选）
afterSign: ''  # 签名脚本路径（可选）
```

---

## 📊 Windows 各安装包格式对比

| 格式 | 文件大小 | 部署方式 | 用户体验 | 企业适配 | 推荐场景 |
|------|---------|---------|---------|---------|---------|
| **NSIS (.exe)** | ~180MB | 一个文件 | ⭐⭐⭐⭐ 引导式安装 | ❌ 不支持 | 个人用户、初级用户 |
| **MSI (.msi)** | ~150MB | GPO/Command | ⭐⭐⭐ 自动化 | ✅ 完全支持 | IT 部门、企业内部 |
| **Portable** | ~160MB | 无安装 | ⭐⭐⭐⭐⭐ 开箱即用 | ⭐ 有限支持 | USB 启动、受限环境 |
| **ZIP** | ~160MB | 解压缩 | ⭐⭐ 技术用户 | ❌ 不支持 | 开发者、高级用户 |

---

## 🎨 创建 NSIS 安装程序自定义脚本

### 可选：build/installer.nsi（高级用法）

```nsi
; build/installer.nsi
; NSIS 安装脚本自定义示例

!include "x64.nsh"

Section "Install"
  ; 自定义安装前的检查逻辑
  SetOutPath "$INSTDIR"
  
  ; 注册表配置（可选）
  WriteRegStr HKCU "Software\HIRY" "InstallPath" "$INSTDIR"
  WriteRegStr HKCU "Software\HIRY" "Version" "${APP_VERSION}"
  
  ; 创建程序菜单快捷方式
  CreateDirectory "$SMPROGRAMS\HIRY"
  CreateShortcut "$SMPROGRAMS\HIRY\HIRY.lnk" "$INSTDIR\HIRY.exe"
  CreateShortcut "$DESKTOP\HIRY.lnk" "$INSTDIR\HIRY.exe"
  
SectionEnd

Section "Uninstall"
  ; 自定义卸载逻辑
  RMDir /r "$SMPROGRAMS\HIRY"
  Delete "$DESKTOP\HIRY.lnk"
  DeleteRegKey HKCU "Software\HIRY"
SectionEnd
```

---

## 🚀 GitHub Actions 中完整的 Windows 构建流程

当前 `.github/workflows/build-release.yml` 中的 Windows Job：

```yaml
build-win:
  runs-on: windows-latest
  permissions:
    contents: write

  steps:
    # 1. 检出代码
    - uses: actions/checkout@v4

    # 2. 配置 Node.js 环境
    - uses: actions/setup-node@v4
      with:
        node-version: 20
        cache: 'npm'  # ✅ 缓存加快后续构建

    # 3. 安装 Python（node-gyp 依赖）
    - uses: actions/setup-python@v4
      with:
        python-version: '3.11'

    # 4. 安装 Visual C++ Build Tools（编译 native modules）
    - name: Install Visual C++ Build Tools
      run: |
        choco install visualstudio2019buildtools -y \
          --params "--add Microsoft.VisualStudio.Workload.NativeDesktop"

    # 5. 安装 npm 依赖
    - run: npm ci

    # 6. 编译源代码
    - run: npm run build:desktop  # TypeScript → JS

    # 7. 生成依赖报告
    - run: npm run gen:deps-report

    # 8. 重编 Native modules（better-sqlite3 等）
    - run: npm run rebuild:native:electron

    # 9. 构建 Electron 应用
    - name: Build Electron App (Windows)
      env:
        GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
      run: npx electron-builder --win --publish always
        # --win: 仅构建 Windows
        # --publish always: 自动上传到 GitHub Release

    # 10. 失败时保存日志
    - name: Upload Build Logs on Failure
      if: failure()
      uses: actions/upload-artifact@v3
      with:
        name: windows-build-logs
        path: logs/
        retention-days: 7
```

---

## 🔧 Windows 特定环境变量（可选）

如需对构建进行更精细的控制，可在 workflow 中设置：

```yaml
env:
  # Electron Builder 配置
  ELECTRON_BUILDER_CACHE: ${{ runner.temp }}/electron-builder-cache
  
  # 代码签名（如已配置证书）
  # WIN_CERT_PASSWORD: ${{ secrets.WIN_CERT_PASSWORD }}
  
  # 代理设置（如在企业网络中）
  # HTTP_PROXY: ${{ secrets.PROXY_URL }}
  
  # 调试模式（组织繁琐，仅用于排查问题）
  # ELECTRON_BUILDER_DEBUG: "true"
```

---

## 🖼️ Windows 安装界面自定义资源

### 需要的图片资源（可选）

将以下文件放在 `assets/` 目录中：

```
assets/
├── icon.ico                    (256x256 - Windows 任务栏图标)
├── icon.png                    (1024x1024 - source for icon.ico)
├── installer-header.bmp        (600x57 - NSIS 安装程序顶部横幅)
└── installer-sidebar.bmp       (164x405 - NSIS 安装程序左侧)
```

### 生成 .ico 文件

```bash
# 使用 ImageMagick 或在线工具
convert assets/icon.png -define icon:auto-resize=256,128,96,64,48,32,16 assets/icon.ico

# 或使用 ffmpeg
ffmpeg -i assets/icon.png -vf scale=256:256 assets/icon.ico
```

---

## ✅ 验证清单

发布新版本前，确认：

- ✅ `package.json` 版本已更新
- ✅ `CHANGELOG.md` 已记录新功能
- ✅ 本地 `npm run build:desktop` 无错误
- ✅ 本地 `npm run test:api` 和 `npm run test:desktop` 通过
- ✅ Git 已提交所有更改
- ✅ 创建 tag：`git tag -a v1.0.5 -m "Release message"`
- ✅ 推送 tag：`git push origin v1.0.5`
- ✅ GitHub 创建 Release 并发布
- ✅ Actions 中 Windows Job 完成（通常 8-12 分钟）
- ✅ Release Assets 中出现 .exe、.msi、.zip 文件

---

## 🐛 Windows 构建常见错误

### 错误 1: "NSIS 未定义"
```
Error: NSIS not found
```
**解决**：确保 `nsis` 已安装
```yaml
- run: choco install nsis
```

### 错误 2: "Icon 文件不存在"
```
⚠ Icon assets/icon.ico not found
```
**解决**：
```bash
# 使用默认 Electron 图标（临时方案）
# 或提供自定义图标
cp node_modules/electron/dist/resources/win/icon.ico assets/
```

### 错误 3: Python 版本不兼容
```
error: Python version not supported
```
**解决**：升级 Python
```yaml
- uses: actions/setup-python@v4
  with:
    python-version: '3.11'
```

### 错误 4: "better-sqlite3 构建失败"
```
ERR! node-gyp rebuild failed
```
**解决**：在 workflow 中安装 Visual Studio Build Tools
```yaml
- run: choco install visualstudio2019buildtools -y --params "..."
```

---

## 📈 性能优化建议

### 缓存优化

```yaml
- uses: actions/setup-node@v4
  with:
    cache: 'npm'  # 缓存 node_modules
    cache-dependency-path: |
      package-lock.json
      server/package-lock.json
      client/package-lock.json
```

### 并行构建

如需同时构建 Windows 和 macOS，使用 GitHub Actions 的并行 Jobs（已配置）：

```yaml
jobs:
  build-win:    # 并行执行
    runs-on: windows-latest
  
  build-mac:    # 并行执行
    runs-on: macos-latest
```

**总耗时** = max(windows_time, macos_time) ≈ 12-14 分钟

---

## 🔐 安全建议

### 代码签名（企业级）

1. **获取证书**：向 Sectigo、DigiCert 等申请代码签名证书
2. **转换格式**：PEM → PFX
   ```bash
   openssl pkcs12 -export -inkey key.pem -in cert.pem -out cert.pfx
   ```
3. **保存密钥**：GitHub Repo Settings → Secrets → `WIN_CERT_PASSWORD`
4. **配置 workflow**：
   ```yaml
   - name: Sign Windows Executable
     env:
      WIN_CERT_PASSWORD: ${{ secrets.WIN_CERT_PASSWORD }}
     run: |
       # electron-builder 自动检测并签名
   ```

### 权限最小化

- ✅ 使用 GitHub 自动 `GITHUB_TOKEN`（权限受限）
- ❌ 避免在 repo 中明文存储密钥
- ✅ 使用 GitHub Secrets 存储敏感信息

---

## 📚 参考文档

- [electron-builder Windows 文档](https://www.electron.build/configuration/win)
- [NSIS 安装程序自定义](https://nsis.sourceforge.io/Main_Page)
- [GitHub Actions 缓存](https://docs.github.com/en/actions/using-workflows/caching-dependencies-to-speed-up-workflows)
- [代码签名最佳实践](https://docs.microsoft.com/en-us/windows/desktop/seccrypto/code-signing)

---

**此配置文件为参考，已集成到 .github/workflows/build-release.yml 中。**
