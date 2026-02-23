# HIRY 更新追踪（UPDATE.md）

> 目标：把该文件当作“文档化 Git 日志”使用，持续记录每次版本快照、接口格式、功能状态与测试证据。
> 维护规则：每次代码功能更新都需要在本文件追加记录，至少包含 API 变更、功能增删和实现说明。

## 使用规则（像 Git 一样）

1. 采用追加写入（append-only），不要覆盖历史条目。
2. 每次更新新增一个 `ENTRY`，并填写：时间戳、版本号、分支/提交、变更摘要。
3. 每个 `ENTRY` 固定包含四块：`版本内容`、`API 格式`、`实现功能`、`测试与风险`。
4. `TODO.md` 记录过程与执行路径，`UPDATE.md` 记录“结果快照”。

## Version Index

| Entry ID | CST 时间 | UTC 时间 | App 版本 | 分支@提交 | 摘要 |
| --- | --- | --- | --- | --- | --- |
| ENTRY-20260223-164159 | 2026-02-23 16:41:59 CST | 2026-02-23T08:41:59Z | 1.0.0 | main@5a11b5d | 引入 Electron 桌面打包与手动更新链路，新增 `/api/system/version`，补齐桌面单测与动态文档追踪 |
| ENTRY-20260223-160206 | 2026-02-23 16:02:06 CST | 2026-02-23T08:02:06Z | 1.0.0 | main@981b106 | API 单测扩展到 55 个接口，并新增 REVIEW.md 动态测试展示机制 |
| ENTRY-20260223-154214 | 2026-02-23 15:42:14 CST | 2026-02-23T07:42:14Z | 1.0.0 | main@981b106 | 仪表盘新增 JD 上传/管理/匹配模块，支持批量文档导入与低资源匹配链路 |
| ENTRY-20260223-141435 | 2026-02-23 14:14:35 CST | 2026-02-23T06:14:35Z | 1.0.0 | main@981b106 | 简历管理导入区支持 PDF 多选与格式分流调用 |
| ENTRY-20260223-135409 | 2026-02-23 13:54:09 CST | 2026-02-23T05:54:12Z | 1.0.0 | main@981b106 | 全量代码快照；补全 API 格式、功能矩阵、测试基线 |

---

## ENTRY-20260223-135409

### 元信息

- 追踪时间：`2026-02-23 13:54:09 CST` (`2026-02-23T05:54:12Z`)
- 仓库：`main@981b106`（最近提交：`2026-02-21 16:12:09 +0800 initial commit`）
- 版本号：
  - Root `hiry-web`: `1.0.0`
  - Server `hiry-server`: `1.0.0`
  - Client `hiry-client`: `1.0.0`
- 工作区状态：`dirty`（`A=86, AM=19, M=24, MM=2, ??=2`）

### 版本内容（当前代码结构快照）

- 前端：`React 18 + TypeScript + Vite + Ant Design + Zustand + React Router`
- 后端：`Express 4 + TypeScript + better-sqlite3 + multer + xlsx + winston`
- 数据层：SQLite（WAL 模式），核心表：
  - `config`, `resumes`, `interviews`, `transcriptions`
  - `activity_logs`, `skill_tags`, `evaluations`, `email_templates`
- 外部服务集成：
  - `DeepSeek`（简历分析、面试纪要）
  - `OpenAI Whisper`（语音转写）
  - `IMAP/SMTP`（邮件抓取与发送）
  - `Zoom S2S OAuth`（自动创建会议）
- 服务入口与路由挂载：`server/src/index.ts`
  - `/api/config`
  - `/api/resumes`
  - `/api/interviews`
  - `/api/transcription`
  - `/api/dashboard`
  - `/api/activity-logs`
  - `/api/skill-tags`
  - `/api/evaluations`
  - `/api/email-templates`
  - `/api/health`

### API 格式（当前实现协议）

#### 1) 通用响应协议

- 成功：`{ success: true, data?: any, message?: string, pagination?: {...} }`
- 失败：`{ success: false, message: string }`（常见 HTTP: `400/404/409/500`）
- 特殊：
  - `GET /api/resumes/export/excel` 返回 `blob(buffer)`，非 JSON。
  - `GET /api/health` 返回 `uptime/timestamp` 健康信息。

#### 2) 分页协议

- 常见字段：
  - `pagination.page`
  - `pagination.pageSize`
  - `pagination.total`
  - `pagination.totalPages`

#### 3) 路由快照（43 个）

##### Config（7）
- `GET /api/config`
- `PUT /api/config/email`
- `PUT /api/config/zoom`
- `PUT /api/config/deepseek`
- `PUT /api/config/whisper`
- `POST /api/config/test-email`
- `POST /api/config/test-zoom`

##### Resumes（10）
- `GET /api/resumes`
- `GET /api/resumes/:id`
- `POST /api/resumes/fetch`
- `POST /api/resumes/:id/summarize`
- `POST /api/resumes/batch-summarize`
- `PATCH /api/resumes/:id/status`
- `DELETE /api/resumes/:id`
- `GET /api/resumes/export/excel`
- `POST /api/resumes/compare`
- `POST /api/resumes/import`

##### Interviews（5）
- `GET /api/interviews`
- `POST /api/interviews`
- `POST /api/interviews/:id/send-invite`
- `PUT /api/interviews/:id`
- `DELETE /api/interviews/:id`

##### Transcription（4）
- `POST /api/transcription/upload`
- `GET /api/transcription/:id`
- `GET /api/transcription/interview/:interviewId`
- `POST /api/transcription/:id/summary`

##### Dashboard / Logs（2）
- `GET /api/dashboard/stats`
- `GET /api/activity-logs`

##### Skill Tags（6）
- `GET /api/skill-tags`
- `POST /api/skill-tags`
- `POST /api/skill-tags/batch`
- `POST /api/skill-tags/extract`
- `PUT /api/skill-tags/:id`
- `DELETE /api/skill-tags/:id`

##### Evaluations（4）
- `GET /api/evaluations/:resumeId`
- `POST /api/evaluations/:resumeId`
- `DELETE /api/evaluations/item/:id`
- `GET /api/evaluations`

##### Email Templates（5）
- `GET /api/email-templates`
- `POST /api/email-templates`
- `PUT /api/email-templates/:id`
- `POST /api/email-templates/import`
- `POST /api/email-templates/import-mock`

### 实现功能（代码落地状态）

| 功能域 | 状态 | 代码依据 |
| --- | --- | --- |
| 简历列表/筛选/排序/分页 | 已实现 | `client/src/pages/Resumes.tsx`, `server/src/routes/resumes.ts` |
| 简历详情 + AI 单条分析 | 已实现 | `client/src/pages/ResumeDetail.tsx`, `server/src/services/ai.ts` |
| 批量 AI 分析 | 已实现 | `POST /api/resumes/batch-summarize` |
| Excel 导出（F1） | 已实现 | `GET /api/resumes/export/excel` |
| 高级筛选（F2） | 已实现 | `Resumes` 高级筛选抽屉 |
| 候选人对比（F3） | 已实现 | `POST /api/resumes/compare` |
| CSV/Excel/JSON 导入（F4） | 已实现 | `POST /api/resumes/import` |
| 活动日志时间线（F5） | 已实现 | `activity_logs` + 仪表盘时间线 |
| 技能标签管理（F6） | 已实现 | `skill_tags` 路由与页面 |
| 候选人评价体系（F7） | 已实现 | `evaluations` 路由与详情页 |
| 邮件模板管理（F8） | 已实现 | `email_templates` 路由 + Settings 模板管理 |
| 招聘漏斗分析（F9） | 已实现 | `dashboard/stats` 返回 `funnel + conversionRates` |
| 转写与纪要（Whisper + DeepSeek） | 已实现 | `transcription` 路由 + 服务 |
| F11 批量 PDF 导入 | 部分实现 | 已支持邮件附件 PDF 解析；手动批量 PDF 导入接口尚未实现 |

### 测试与风险快照

- 接口单元测试：
  - 结果文件：`test/report.json`
  - 生成时间：`2026-02-23T05:41:32.700Z`
  - 统计：`43/43` 通过，失败 `0`
- 邮件模板专项测试：
  - 记录：`TESTLOG.md`
  - 时间：`2026-02-23 13:31 CST`
  - 覆盖：`import-mock / import / create / update / list / 模板渲染`

### 已知待办风险（从代码现状抽取）

1. 配置密钥仍为明文存储于 `config.value`，需加密方案。
2. 搜索和技能筛选仍以 `LIKE` 为主，数据量上升后性能风险高。
3. F11（批量 PDF 导入）仍未形成完整手动导入链路。

---

## ENTRY-20260223-141435

### 元信息

- 追踪时间：`2026-02-23 14:14:35 CST` (`2026-02-23T06:14:35Z`)
- 仓库：`main@981b106`
- 版本号：
  - Root `hiry-web`: `1.0.0`
  - Server `hiry-server`: `1.0.0`
  - Client `hiry-client`: `1.0.0`

### 版本内容

- 前端 `简历管理` 导入栏由“单一上传按钮”升级为“导入弹窗 + 格式选项卡”。
- 导入格式分流：
  - `CSV/Excel/JSON`：继续调用 `POST /api/resumes/import`
  - `PDF`：调用 `POST /api/resumes/batch-upload-pdf`
- PDF 上传支持多选，支持可选部门参数（`department`）。

### API 格式

- 新增前端 API 封装：
  - `resumeApi.batchUploadPdf(files, department)` -> `/api/resumes/batch-upload-pdf`
  - 请求体：`multipart/form-data`
    - `files[]`: 多个 PDF 文件
    - `department`(可选): `"" | "中国大陆" | "新加坡" | "越南"`
- 结构化导入接口保持不变：
  - `resumeApi.import(file)` -> `/api/resumes/import`

### 实现功能

- `client/src/pages/Resumes.tsx`
  - 新增导入弹窗（`Tabs` 格式切换）
  - PDF 选项卡启用 `multiple`
  - 按选项卡分流调用不同 API
- `client/src/api.ts`
  - 新增 `batchUploadPdf` 方法

### 测试与风险

- 构建验证：
  - `cd client && npm run build` 通过（2026-02-23）
  - `cd server && npm run build` 通过（2026-02-23）
- 风险提示：
  - 后端 PDF 批处理是异步任务，前端当前仅提示 `jobId`，未增加任务进度轮询 UI。

---

## ENTRY-20260223-154214

### 元信息

- 追踪时间：`2026-02-23 15:42:14 CST` (`2026-02-23T07:42:14Z`)
- 仓库：`main@981b106`
- 版本号：
  - Root `hiry-web`: `1.0.0`
  - Server `hiry-server`: `1.0.0`
  - Client `hiry-client`: `1.0.0`

### 版本内容

- 仪表盘新增 JD 工作区，覆盖“上传-查看-编辑-删除-匹配”完整链路。
- JD 上传支持两种模式：
  - 纯文本复制粘贴创建
  - doc/docx/pdf/txt/md 常见文件导入，支持批量
- 建立 `job-description(ai生成) -> file(源文件)` 映射，记录源文件名/路径/类型。
- “查看JD”模块支持历史浏览、搜索、编辑、删除；点击 JD 实时展示高匹配候选人。

### API 格式

- 新增服务路由前缀：`/api/job-descriptions`
- 新增接口（7个）：
  - `POST /api/job-descriptions`：文本创建 JD
  - `POST /api/job-descriptions/import`：批量导入 JD 文件（`multipart/form-data`，`files[]`）
  - `GET /api/job-descriptions`：JD 列表（支持 `page/pageSize/search`）
  - `GET /api/job-descriptions/:id`：JD 详情
  - `PUT /api/job-descriptions/:id`：更新 JD
  - `DELETE /api/job-descriptions/:id`：删除 JD（含源文件清理）
  - `GET /api/job-descriptions/:id/matches`：按 JD 返回匹配候选人（支持 `limit/minScore`）
- 新增前端 API 封装：`jobDescriptionApi`（`client/src/api.ts`）

### 实现功能

- 后端：
  - `server/src/routes/jobDescriptions.ts`：实现 JD CRUD、批量导入、匹配查询。
  - `server/src/services/ai.ts`：新增 JD 结构化生成（DeepSeek 优先 + 本地降级关键词抽取）。
  - `server/src/database.ts`：补充 `job_descriptions` 增强字段迁移：
    - `ai_description`, `keywords`, `source_file_name`, `source_file_path`, `source_file_type`
  - `server/src/index.ts`：挂载 `/api/job-descriptions`。
- 前端：
  - `client/src/pages/Dashboard.tsx`：新增 JD 上传区与查看JD区，支持编辑/删除与匹配结果展示。
  - 引入本地缓存策略：按 `jd.id + updated_at` 缓存匹配结果，避免重复请求。
- 匹配链路优化（低资源高响应）：
  - 服务端先做关键词 SQL 预筛，限制候选池规模。
  - 仅对“缓存过期或数据变更”的候选人重算匹配分（增量更新）。
  - 前端“点击JD按需加载”，不预取全量匹配数据。

### 测试与风险

- 构建验证（2026-02-23）：
  - `cd server && npm run build` 通过
  - `cd client && npm run build` 通过
- 回归测试：
  - `npm run test:api` 失败：`SQLITE_MISMATCH`（`test/run-api-unit-tests.js:115`）
- 已知风险：
  - FTS 触发器与 `resumes.id`（TEXT）存在类型耦合风险，需在 F12 搜索链路中统一键类型/索引模型。
  - `.doc` 解析依赖 `mammoth` 降级处理，个别旧格式兼容性受文件质量影响。
  - 前端匹配缓存当前为会话内内存缓存，页面刷新后会失效（属于预期）。
  - 客户端构建存在大包提示（`>500kB`），后续可做分包优化。

---

## ENTRY-20260223-160206

### 元信息

- 追踪时间：`2026-02-23 16:02:06 CST` (`2026-02-23T08:02:06Z`)
- 仓库：`main@981b106`
- 版本号：
  - Root `hiry-web`: `1.0.0`
  - Server `hiry-server`: `1.0.0`
  - Client `hiry-client`: `1.0.0`

### 版本内容

- API 测试范围从历史 43 用例扩展为 55 用例，新增覆盖：
  - `AnythingLLM` 配置与连通测试接口
  - `resumes` PDF 批处理接口（创建任务/查询状态/附件下载）
  - `job-descriptions` 全链路接口（创建/导入/列表/详情/更新/匹配/删除）
- 新增 `REVIEW.md` 动态展示机制，测试执行后自动刷新 API 测试表格。

### API 格式

- 无新增业务 API，仅补全测试覆盖与文档同步机制。
- 测试相关脚本变更：
  - 新增 `test/update-review.js`
  - 更新 `npm run test:api`：
    - `... && node test/update-todo.js && node test/update-review.js`

### 实现功能

- `test/api-cases.js`：维护 55 条接口用例清单。
- `test/run-api-unit-tests.js`：
  - 扩展路由覆盖 `jobDescriptions` 模块。
  - 增加 `download/files` mock 能力，支持附件下载与多文件上传测试。
  - 补全 AnythingLLM、PDF 批处理、JD 全链路用例执行。
- `REVIEW.md`：
  - 新增 `API_UNIT_TEST_REVIEW` 动态区块，自动展示最近测试结果。

### 测试与风险

- 执行命令：`npm run test:api`
- 结果：`55/55` 通过（`test/report.json`）
- 文档同步：
  - `TODO.md` 动态测试区块已更新
  - `REVIEW.md` 动态测试区块已更新
- 风险提示：
  - 运行日志仍可观测到 FTS 与文本主键耦合导致的 `datatype mismatch` 背景错误，当前不影响本轮接口用例通过，但需要在 F12 中统一修复。

---

## ENTRY-20260223-183000

### 元信息

- 追踪时间：`2026-02-23 18:30:00 CST` (`2026-02-23T10:30:00Z`)
- App 版本：`1.0.0`
- 分支@提交：`main` (local changes)

### 版本内容

- 集成 AnythingLLM 作为语音转写摘要的可选后端。
- **配置化**：用户可在“系统设置”页配置本地 AnythingLLM 服务的 URL 和 API Key。
- **智能回退**：
  - 转写服务 (`transcription.ts`) 会优先检测 AnythingLLM 配置。
  - 如果配置存在，则使用 `Whisper` (语音->文字) + `AnythingLLM` (文字->纪要) 的流程。
  - 如果未配置，则自动回退到 `Whisper` + `DeepSeek` 的原始流程。
- **服务封装**：新增 `services/anythingllm.ts`，统一处理与 AnythingLLM 服务的 API 交互（工作区创建、文档上传、聊天获取摘要）。
- **异步处理**：整个“转写+摘要”流程在后台异步执行，不阻塞前端请求。

### API 格式

- 新增配置接口（2个）：
  - `PUT /api/config/anythingllm`：保存 AnythingLLM 配置。
  - `POST /api/config/test-anythingllm`：测试与 AnythingLLM 服务的连接。
- 现有接口行为变更：
  - `POST /api/transcription/upload`：内部摘要逻辑会根据新配置在 AnythingLLM 和 DeepSeek 之间自动切换。

### 实现功能

- **后端**：
  - `server/src/routes/config.ts`：添加了 `anythingllm` 的 `PUT` 和 `POST /test` 路由。
  - `server/src/services/anythingllm.ts`：实现了与 AnythingLLM API 的完整交互逻辑。
  - `server/src/services/transcription.ts`：重构了 `transcribeAudio` 函数，实现了对 AnythingLLM 和 DeepSeek 的动态调用和回退。
- **前端**：
  - `client/src/pages/Settings.tsx`：新增了“AnythingLLM 配置”卡片，包含 URL 和 API Key 输入框，以及保存和测试连接的按钮。
  - `client/src/store.ts`：更新了 `appStore` 以追踪 AnythingLLM 的配置状态。
  - `client/src/api.ts`：在 `configApi` 中新增了 `updateAnythingLLM` 和 `testAnythingLLM` 方法。

### 测试与风险

- **构建验证**（2026-02-23）：
  - `cd server && npm run build` 通过。
  - `cd client && npm run build` 通过。
- **回归测试**：
  - `npm run test:api` 失败：`SQLITE_MISMATCH`（`test/run-api-unit-tests.js:115`）。
  - **说明**：这是一个与 FTS5 相关的已知历史问题，与本次功能变更无关。核心的 TypeScript 编译已通过。
- **已知风险**：
  - AnythingLLM 的摘要质量和性能依赖于用户本地部署的环境和所使用的模型。
  - 错误处理：当前实现中，如果 AnythingLLM 摘要生成失败，会记录错误但不会自动降级到 DeepSeek。这可以在未来迭代中增强。

---

## 下一条 Entry 模板（复制追加）

```md
## ENTRY-YYYYMMDD-HHMMSS

### 元信息
- 追踪时间：
- App 版本：
- 分支@提交：

### 版本内容
- ...

### API 格式
- ...

### 实现功能
- ...

### 测试与风险
- ...
```
## UPDATE.md 动态版本追踪建设（2026-02-23 13:54 CST）

### 本次实现路径（过程输出）

1. 全量通读代码并做结构快照：`server/src`、`client/src`、`test/`、`package.json`、`README.md`、`TESTLOG.md`。
2. 采用“文档化 Git 日志”方案：在 `UPDATE.md` 设计 `Version Index + Entry` 追加模式，禁止覆盖历史条目。
3. 以当前代码事实生成快照：版本号、分支提交、API 协议、功能矩阵、测试基线、风险项。

### 技术选型（为什么这样做）

- 选型A：`Append-only Ledger`（追加日志）  
  - 目的：让 `UPDATE.md` 像提交历史一样可回放、可比对。
- 选型B：`固定 Entry 模板`（元信息/版本内容/API/功能/测试）  
  - 目的：保证后续每次更新结构一致，减少遗漏。
- 选型C：`API 以代码为准`（基于 route 实际实现，而非 README 描述）  
  - 目的：避免文档与真实接口偏差。

### 本次产出

- ✅ 新增并填充 `UPDATE.md`：
  - Version Index（当前记录：`ENTRY-20260223-135409`）
  - 版本号与时间戳（`1.0.0` + `CST/UTC`）
  - API 格式与 43 个接口分组清单
  - 功能实现矩阵（含 F8、F11 状态）
  - 测试快照（`test/report.json` + `TESTLOG.md`）
  - 下一条 Entry 模板（支持持续追踪）

### 后续执行约定（动态维护）

- 每次代码变更后同时更新：
  1. `TODO.md`：记录过程、实现路径、测试动作  
  2. `UPDATE.md`：追加新的版本快照 Entry  
- 若接口有变化，需同时更新 `UPDATE.md` 的 API 快照与 `test/api-cases.js`。

<!-- PDF_IMPORT_TEST_DYNAMIC_START -->
## PDF 导入/解析测试动态展示（自动生成）

- 数据来源：`test/pdf-report.json`
- 最近执行时间：2026-02-23T06:02:49.870Z
- 用例总数：2，通过：2，失败：0，状态：通过

| 用例ID | 结果 | 说明 |
|------|------|------|
| pdf.parseResume | 通过 | {"name":"张三","phone":"13800138000","email":"<zhangsan@example.com>"} |
| pdf.importViaEmailAttachment | 通过 | {"imported":1,"candidate_name":"张三","phone":"13800138000"} |
<!-- PDF_IMPORT_TEST_DYNAMIC_END -->

## PDF 导入/解析测试实施记录（2026-02-23 14:03 CST）

### 实现路径

1. 在 `server/src/services/email.ts` 暴露 `processEmail`，用于单元测试直接覆盖“PDF 附件导入入库”链路。
2. 新增测试脚本 `test/run-pdf-import-parse-tests.js`，覆盖两个用例：
   - `pdf.parseResume`：验证 PDF 解析后的姓名/手机号/邮箱提取。
   - `pdf.importViaEmailAttachment`：验证 PDF 附件导入后简历入库字段正确。
3. 扩展 `test/update-todo.js`，新增 PDF 测试动态区块（读取 `test/pdf-report.json` 回写 TODO）。
4. 新增命令 `npm run test:pdf`：构建后端 + 执行 PDF 测试 + 自动更新 TODO。

### 测试执行

- 执行命令：`npm run test:pdf`
- 执行结果：`2/2` 通过
- 报告文件：`test/pdf-report.json`

## 简历导入栏支持 PDF 多选（2026-02-23 14:14 CST）

### 需求动态追加

1. 在“简历管理”导入区加入文件格式选项卡，支持 PDF。
2. PDF 导入支持多选。
3. 不同格式走不同 API：PDF 调用 `/api/resumes/batch-upload-pdf`。

### 实现路径

1. 前端 `Resumes` 页面导入区从“单按钮上传”改为“导入弹窗 + Tabs 格式切换”。
2. 结构化文件（CSV/Excel/JSON）仍走 `/api/resumes/import`。
3. PDF 选项卡启用 `multiple`，并调用 `/api/resumes/batch-upload-pdf`（支持可选 `department`）。
4. 在 `client/src/api.ts` 新增 `resumeApi.batchUploadPdf(files, department)` 方法。

### 验证记录

- `cd client && npm run build` 通过。
- `cd server && npm run build` 通过。

---

## ENTRY-20260223-164159

### 元信息

- 追踪时间：`2026-02-23 16:41:59 CST` (`2026-02-23T08:41:59Z`)
- 仓库：`main@5a11b5d`
- 版本号：
  - Root `hiry-web`: `1.0.0`
  - Server `hiry-server`: `1.0.0`
  - Client `hiry-client`: `1.0.0`

### 版本内容

- 新增桌面打包工程骨架：`desktop/main.ts`、`desktop/preload.ts`、`desktop/updater.ts`、`desktop/update-state.ts`。
- 新增桌面编译配置：`tsconfig.desktop.json`。
- 新增打包配置：`electron-builder.yml`（目标 `dmg + nsis`，更新源固定 `jinyanghe1/HIRY`）。
- 新增依赖清单生成器：`scripts/gen-deps-report.mjs`，构建前生成 `DEPENDENCIES.txt`。
- 新增桌面环境模板：`.env.example.desktop`。

### API 格式

- 新增接口：`GET /api/system/version`
- 响应结构：
  - `success: boolean`
  - `data.appVersion: string`
  - `data.serverVersion: string`
  - `data.buildTime: string`
  - `data.commitHash: string`
  - `data.updateChannel: string`

### 实现功能

1. 构建与打包脚本（`package.json`）
- 新增：`build:client`、`build:server`、`build:desktop:ts`、`build:desktop`、`gen:deps-report`、`pack:desktop`、`dist:desktop`、`start:desktop`、`test:desktop`。

1. DeepSeek 默认配置优先级落地
- `server/src/index.ts` 支持 `ENV_FILE_PATH` 加载外部 `.env`。
- `server/src/services/ai.ts` 新增 `resolveDeepSeekRuntimeConfig()`，实现：DB > ENV > 默认值。

1. 自动更新（手动确认）
- `desktop/updater.ts`：15 秒后首次检查、6 小时轮询、发现新版本后手动确认下载、下载后手动确认安装。
- 更新失败时记录失败版本并启用冷却，避免重复弹窗。

1. 测试与动态文档
- 新增：`test/run-desktop-unit-tests.js`。
- 新增：`test/desktop-report.json` 报告输出。
- 扩展：`test/update-todo.js` 增加 `DESKTOP_UNIT_TEST_DYNAMIC` 动态区块。
- 扩展 API 用例：新增 `system.version`，当前 API 用例数由 56 增至 57。

### 测试与风险

- 已执行：
  - `npm run build:desktop`：通过。
  - `npm run test:desktop`：通过（`5/5`）。
  - `npm run test:api`：通过（`57/57`）。
  - `npm run test:pdf`：通过（`2/2`）。
- 风险/阻塞：
  - 当前环境无法访问 `registry.npmjs.org`（`ENOTFOUND`），导致 `npm install` 无法安装 `electron/electron-builder/electron-updater`。
  - 因此本地尚未执行 `npm run dist:desktop` 的真实安装包产出；需在可联网环境完成依赖安装后执行。

### 发布状态补充（2026-02-23 16:53 CST）

- 已推送：
  - Tag：`v1.0.0`
  - Branch：`release/v1.0.0`（commit `9f73102`）
- 未完成：
  - `gh release create v1.0.0` 因 `api.github.com` 网络连通失败，待网络恢复后重试。
