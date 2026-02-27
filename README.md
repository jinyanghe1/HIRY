# 🚀 Hiry: 智能招聘助手

## 您的招聘流程，现在更智能、更高效。

<!--
    请在此处插入 Hiry Dashboard 的概念图。
    建议图片风格：简洁、专业，以 Indeed.com 首页的简洁布局和数据展示风格为参考，展示关键招聘指标（如简历数量、面试安排、待处理任务等）。图片文件建议放置在 `docs/images/dashboard-concept.png`。
    要嵌入图片，可以使用以下 Markdown 格式：
    ![Hiry Dashboard 概览](docs/images/dashboard-concept.png "Hiry Dashboard 概览")
    -->
Hiry Dashboard 概览：清晰地展示关键招聘指标，如简历数量、面试安排、待处理任务等。界面简洁，蓝色调为主，数据一目了然。

---

## 🆕 近期更新（2026-02-27）

*   面试管理 F22 已完成：支持“填写评价、二轮入选、CC 邮件生成”全流程。
*   CC 邮件发送体验已补丁：支持复制候选人信息到剪贴板并跳转邮件中心，HR 手动填写收件人。
*   F24 已落地：新增纯 TypeScript 的 TF-IDF + Cosine 轻量服务，可选开启 `scoringMode=hybrid` 进行 JD/CV 混合评分。
*   F24 默认行为兼容：不传开关时继续使用原规则评分，启用后返回规则分/余弦分/权重解释字段。
*   F23 实施清单已补齐：覆盖“员工基本属性编辑联动更新（简历表 + 面试冗余字段同步）”。

---

## ✨ 核心功能亮点

### 1. 自动化简历管理

告别繁琐的手动筛选。Hiry 智能解析、评分和管理您的所有简历，让您专注于最优秀的候选人。

<!--
    请在此处插入简历列表的概念图。
    建议图片风格：简洁的表格布局，每行显示候选人姓名、职位、AI 评分、状态，支持快速筛选和搜索。参考 Indeed 的职位列表，但内容聚焦简历信息。图片文件建议放置在 `docs/images/resume-list-concept.png`。
    要嵌入图片，可以使用以下 Markdown 格式：
    ![简历列表](docs/images/resume-list-concept.png "简历列表")
    -->
简历列表：简洁的表格布局，每行显示候选人姓名、职位、AI 评分、状态，支持快速筛选和搜索。类似 Indeed 的职位列表，但内容是简历，聚焦关键信息。

*   **智能解析与评分**: 自动从邮件附件中提取简历信息，AI 自动评分和生成摘要。
*   **多维度筛选与搜索**: 按状态、技能、经验、薪资等快速定位。
*   **批量处理**: 支持批量导入 PDF、AI 分析和状态更新。

### 2. 无缝面试协调

从安排到纪要，每一步都为您简化。Hiry 确保面试流程顺畅无阻。

<!--
    请在此处插入面试详情页/会议纪要的概念图。
    建议图片风格：展示一个 Zoom 会议详情，包含时间、链接，以及转写后的会议纪要。纪要内容结构化，有总结、亮点等，采用清晰的文本呈现。图片文件建议放置在 `docs/images/meeting-notes-concept.png`。
    要嵌入图片，可以使用以下 Markdown 格式：
    ![面试详情页/会议纪要](docs/images/meeting-notes-concept.png "面试详情页/会议纪要")
    -->
面试详情页/会议纪要：展示一个 Zoom 会议详情，包含时间、链接，以及转写后的会议纪要。纪要内容结构化，有总结、亮点等，采用清晰的文本呈现。

*   **Zoom 自动集成**: 自动创建和管理 Zoom 会议。
*   **语音转写与纪要**: 自动将面试录音转写成文本，并由 AI 生成结构化会议纪要。
*   **邮件邀请自动化**: 使用可定制的模板，自动发送面试邀请和通知。

### 3. 精准职位匹配

上传您的 JD，Hiry 立即为您推荐最匹配的候选人。告别大海捞针式的搜索。

<!--
    请在此处插入 JD 详情与匹配结果的概念图。
    建议图片风格：左侧显示 Job Description 详情（文本内容），右侧列出匹配度高的候选人卡片，每张卡片显示匹配分数、姓名、核心技能。强调匹配精度。图片文件建议放置在 `docs/images/jd-matching-concept.png`。
    要嵌入图片，可以使用以下 Markdown 格式：
    ![JD 详情与匹配结果](docs/images/jd-matching-concept.png "JD 详情与匹配结果")
    -->
JD 详情与匹配结果：左侧显示 Job Description 详情（文本内容），右侧列出匹配度高的候选人卡片，每张卡片显示匹配分数、姓名、核心技能。强调匹配精度。

*   **智能 JD 解析**: 导入 JD，AI 自动提取关键要求。
*   **高匹配度推荐**: 基于简历内容与 JD 智能匹配，快速定位合适人选。
*   **JD 管理**: 轻松创建、编辑、删除和追踪您的职位描述。

### 4. 数据驱动的招聘决策

Hiry 提供清晰的仪表盘和活动日志，让您的招聘过程透明化，决策更具洞察力。

<!--
    请在此处插入仪表盘概览的概念图。
    建议图片风格：以图表形式展示招聘漏斗、各阶段候选人数量、AI 分析趋势等，简洁明了，采用 Indeed 风格的蓝绿色调。图片文件建议放置在 `docs/images/dashboard-analytics-concept.png`。
    要嵌入图片，可以使用以下 Markdown 格式：
    ![仪表盘概览](docs/images/dashboard-analytics-concept.png "仪表盘概览")
    -->
仪表盘概览：以图表形式展示招聘漏斗、各阶段候选人数量、AI 分析趋势等，简洁明了，采用 Indeed 风格的蓝绿色调。

*   **可视化招聘漏斗**: 一目了然的候选人状态流转。
*   **操作日志**: 详细记录每一次关键操作，便于审计和追踪。
*   **多维度统计**: 技能、部门、来源等多角度分析招聘绩效。

---

## 🛠️ 技术栈概览

**前端**: `React 18`, `TypeScript`, `Vite`, `Ant Design`, `Zustand`, `React Router`
**后端**: `Express 4`, `TypeScript`, `better-sqlite3`, `multer`, `winston`
**AI/外部服务**:
*   `DeepSeek`: 简历分析, 纪要生成
*   `OpenAI Whisper`: 语音转写
*   `AnythingLLM (可选)`: 本地化纪要生成（替代 DeepSeek）
*   `IMAP/SMTP`: 邮件抓取与发送
*   `Zoom S2S OAuth`: 自动创建会议

---

## 📚 API 文档 (API Documentation)

### 批量上传 PDF (Batch PDF Upload)

**接口**: `POST /api/resumes/batch-upload-pdf`

**功能**: 批量上传 PDF 简历文件，自动创建批处理任务进行解析和摘要生成。

**请求参数 (Multipart/Form-Data)**:

*   **files** / **file** / **files[]**: PDF 文件列表。支持多种字段名以兼容不同客户端。
    *   限制: 单个文件最大 50MB。
    *   限制: 每次请求最多 20 个文件。
*   **department** (可选): 候选人所属部门 (例如: "中国大陆", "新加坡", "越南")。

**示例请求 (cURL)**:

```bash
# 使用 'files' 字段 (标准)
curl -X POST http://localhost:3001/api/resumes/batch-upload-pdf \
  -F "files=@resume1.pdf" \
  -F "files=@resume2.pdf" \
  -F "department=新加坡"

# 使用 'file' 字段 (兼容)
curl -X POST http://localhost:3001/api/resumes/batch-upload-pdf \
  -F "file=@resume1.pdf"

# 使用 'files[]' 字段 (兼容)
curl -X POST http://localhost:3001/api/resumes/batch-upload-pdf \
  -F "files[]=@resume1.pdf"
```

**响应**:

```json
{
  "success": true,
  "message": "批处理任务已创建，正在处理中...",
  "data": {
    "jobId": "uuid-string",
    "totalFiles": 2
  }
}
```

---

## 🚀 快速开始

```bash
# 1. 克隆仓库
git clone https://github.com/your-username/Hiry.git
cd Hiry

# 2. 安装依赖
npm install # 或 yarn install

# 3. 启动开发模式 (Server & Client)
npm run dev

# 4. 访问应用
打开浏览器访问 http://localhost:5173
```

**配置您的 AI/邮件/Zoom 服务，即可开始智能招聘之旅！**
详细配置指南请参考 `docs/Configuration.md` (待补充).

---

## 🖥️ 桌面打包与手动更新（Electron）

### 已实现能力

*   桌面壳层：Electron 主进程负责拉起后端服务并加载前端页面。
*   打包目标：`macOS (.dmg)` + `Windows (.exe / nsis)`。
*   依赖与文档打包：包含 `server/dist`、`server/node_modules`、`client/dist`、核心文档和 lock 文件。
*   DeepSeek 默认配置：桌面首次启动会将 `.env.example.desktop` 复制到用户目录并注入 `ENV_FILE_PATH`。
*   更新策略：取消应用内自动拉取，改为手动打开 GitHub Releases 下载新安装包。

### 关键命令

```bash
# 构建 server + client + desktop 主进程
npm run build:desktop

# 生成依赖清单（DEPENDENCIES.txt）
npm run gen:deps-report

# 生成安装包（.dmg / .exe）
npm run dist:desktop

# 仅输出 unpacked 目录（用于本地验证）
npm run pack:desktop

# 仅生成 macOS dmg（不发布）
npm run dist:dmg
```

若网络受限导致 Electron 二进制下载失败，可使用离线兜底：

```bash
npm run dist:dmg:offline
```

该命令会在打包完成后自动恢复本地 `server/better-sqlite3` 到当前 Node 运行时，避免影响后续开发调试。

### 更新源配置

更新源固定为 GitHub 仓库：`https://github.com/jinyanghe1/HIRY`

桌面应用内更新入口：

*   顶部菜单 `Help -> 手动获取更新`
*   会打开 `Releases/latest` 页面，由用户手动下载安装包覆盖安装

`electron-builder.yml` 已配置：

*   `provider: github`
*   `owner: jinyanghe1`
*   `repo: HIRY`
*   `releaseType: release`
*   `channel: latest`

### DeepSeek 环境变量优先级

后端优先级已实现为：

1. `config` 表中的 `deepseek` 配置
1. `ENV_FILE_PATH` 指向的 `.env`（桌面默认注入）
1. 代码默认值（`deepseek-chat` / `https://api.deepseek.com`）

### 版本探针接口

新增接口：

*   `GET /api/system/version`

返回字段：

*   `appVersion`
*   `serverVersion`
*   `buildTime`
*   `commitHash`
*   `updateChannel`

### 发布 Release（首发建议流程）

```bash
# 1) 提交代码并推送
git add .
git commit -m "feat: desktop packaging and updater"
git push origin main

# 2) 设置 GitHub Token（需要 repo 权限）
export GH_TOKEN=xxxx

# 3) 发布 release（示例）
gh release create v1.0.0 \
  --repo jinyanghe1/HIRY \
  --title "HIRY v1.0.0" \
  --notes "First desktop release with Electron packaging and manual auto-update."
```

如果要附加安装包，请在 `gh release create` 后追加产物路径（例如 `release/*.dmg release/*.exe`）。

---

## 🤝 贡献与支持

我们欢迎任何形式的贡献！无论是新功能、Bug 修复还是文档改进，都请随时提交 Pull Request。

---

## 📝 许可证

本项目采用 MIT 许可证。
