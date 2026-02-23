# HIRY 全量代码审查报告（SDE + PM）

**重要！每次代码审查之后，追加一条格式化的审查建议，同时动态更新TODO.md。**

## Review 时间

- 2026-02-23 13:10:39 CST

## 审查范围与方法

- 代码范围：`server/src`、`client/src`、关键构建与配置文件（含 `README.md`、`TODO.md`）。
- 审查方式：静态代码审阅 + 构建验证。
- 构建验证结果：
- `npm run build`（根目录）通过，前端产物 `index` 主包约 1.42MB（gzip 448KB）。
- `npm run build`（`server/`）失败，存在 TypeScript 类型错误（详见 P0-1）。

## 核心问题清单（按严重级别排序）

1. [P0] 后端生产构建失败，且活动日志关键功能在运行时静默失效

- 证据：`server/src/routes/skillTags.ts:79`、`server/src/routes/skillTags.ts:124`、`server/src/routes/skillTags.ts:167`、`server/src/routes/skillTags.ts:227`、`server/src/routes/evaluations.ts:83` 使用 `entityType/entityId/entityName`，但 `logActivity` 定义要求 `entity_type/entity_id/entity_name`（`server/src/services/activityLog.ts:9`）。
- 证据：`server` 构建报错：`Object literal may only specify known properties, but 'entityType' does not exist in type 'LogEntry'`。
- SDE 影响：CI/CD 卡死，无法生成后端发布构建；开发模式下即便能跑，日志字段缺失会触发 DB 插入失败并被 `catch` 吞掉（`server/src/services/activityLog.ts:30`），导致无审计记录。
- PM 影响：F5 活动日志、F7 评价相关运营追踪不可信，影响管理层决策与合规留痕。
- 建议：统一修正字段命名并补充类型/集成测试，确保关键审计链路不可静默失败。

1. [P1] 会议纪要页与后端字段协议不一致，转写正文在前端不可见

- 证据：前端读取 `text`、`duration_seconds`（`client/src/pages/MeetingNotes.tsx:36`、`client/src/pages/MeetingNotes.tsx:39`），展示也依赖 `t.text`（`client/src/pages/MeetingNotes.tsx:281`）。
- 证据：后端返回 `transcriptions` 表原字段 `transcript`（`server/src/routes/transcription.ts:78`），不存在 `text`、`duration_seconds`。
- SDE 影响：字段错配导致“查看详情/预览”核心内容缺失，功能看起来“可用但无数据”。
- PM 影响：用户会误判转写失败，直接打击“面试纪要”功能可信度与留存。
- 建议：统一 API DTO（例如统一返回 `text`），同时修正前后端类型定义并加契约测试。

1. [P1] 批量 AI 分析结果协议不一致，结果弹窗展示逻辑失真

- 证据：后端 `batchSummarize` 返回 `succeeded: string[]`（`server/src/services/ai.ts:128`、`server/src/services/ai.ts:153`）。
- 证据：前端按对象读取 `item.id/item.ai_score/item.ai_summary`（`client/src/pages/Resumes.tsx:725`、`client/src/pages/Resumes.tsx:727`、`client/src/pages/Resumes.tsx:791`）。
- SDE 影响：成功结果统计与可视化分数逻辑错误，展示“未知候选人/0 分”等伪数据。
- PM 影响：AI 功能价值感被严重稀释，管理者无法用该弹窗做筛选决策。
- 建议：约定统一返回结构（建议返回 `{id, ai_score, ai_summary}`），并在接口层做类型约束。

1. [P1] 仪表盘跳转筛选不可用，关键导航链路断裂

- 证据：仪表盘点击“待筛选”跳转 `/resumes?status=new`（`client/src/pages/Dashboard.tsx:115`）。
- 证据：`Resumes` 页未读取 URL query 初始化筛选（`client/src/pages/Resumes.tsx:69`）。
- SDE 影响：页面行为与 URL 不一致，缺失“可分享/可回放”的状态。
- PM 影响：漏斗分析到执行页面的转化链断裂，降低运营效率与产品可解释性。
- 建议：在 `Resumes` 中解析 `location.search` 同步 `filters`，并在筛选变化时回写 URL。

1. [P1] 面试取消后未回滚候选人状态，漏斗数据会长期污染

- 证据：创建面试时强制更新简历状态为 `interview`（`server/src/routes/interviews.ts:99`）。
- 证据：删除面试仅删除 `interviews` 记录（`server/src/routes/interviews.ts:177`），未同步 `resumes.status`。
- SDE 影响：数据一致性破坏，状态机不可逆。
- PM 影响：招聘漏斗与看板偏差，影响团队对“面试推进率”的判断。
- 建议：在取消面试时按业务规则回滚状态（如 `shortlisted`），并以事务保证一致性。

1. [P1] 转写摘要 JSON 解析缺少保护，生产可触发 500

- 证据：有摘要时直接 `JSON.parse(record.summary)`（`server/src/services/transcription.ts:107`），无 `try/catch`。
- 证据：摘要来源是 LLM 文本返回，不能保证始终严格 JSON（`server/src/services/ai.ts:165`）。
- SDE 影响：历史脏数据或非 JSON 输出会导致接口报 500。
- PM 影响：会议纪要可用性随机波动，影响用户对 AI 的信任。
- 建议：增加容错解析，失败时保留原文并返回结构化 fallback。

1. [P1] “任务已启动”与真实执行模型不一致，长音频场景易超时

- 证据：`/upload` 路由 `await transcribeAudio(...)`（`server/src/routes/transcription.ts:52`）后才返回，但文案是“任务已启动”（`server/src/routes/transcription.ts:56`）。
- 证据：前端上传接口超时 120s（`client/src/api.ts:73`）。
- SDE 影响：请求阻塞直到转写完成，不是真异步任务，超时概率高。
- PM 影响：用户感知为“上传失败/系统不稳定”，影响核心流程闭环。
- 建议：改为真正异步队列（入库即返回 taskId，后台 worker 处理）。

1. [P2] API 异常路径返回 SPA 页面，错误语义不清晰

- 证据：全局 `app.get('*')`（`server/src/index.ts:67`）未排除 `/api/*` 未命中场景。
- SDE 影响：不存在的 API GET 可能返回 HTML 200，前端/监控难以定位真实错误。
- PM 影响：问题排查成本上升，线上告警准确率下降。
- 建议：增加 `/api/*` 404 JSON 兜底，再做前端路由回退。

1. [P2] 输入校验普遍偏弱，容易把用户输入问题升级成 500

- 证据：多处 `parseInt/parseFloat` 后未校验 NaN，如 `server/src/routes/activityLog.ts:19`、`server/src/routes/interviews.ts:18`、`server/src/routes/resumes.ts:34`。
- SDE 影响：非法参数进入 SQL 层，导致不稳定错误路径。
- PM 影响：用户感知为“随机报错”，削弱产品可靠性。
- 建议：统一参数校验层（zod/joi/class-validator 任一），把问题拦在 400。

1. [P2] 凭据明文入库，存在安全与合规风险

- 证据：配置统一写入 `config.value`（`server/src/database.ts:23`、`server/src/routes/config.ts:78`、`server/src/routes/config.ts:109`、`server/src/routes/config.ts:142`、`server/src/routes/config.ts:174`）。
- SDE 影响：数据库泄露即凭据泄露。
- PM 影响：在企业场景会触发合规审查风险（尤其邮箱/Zoom/API Key）。
- 建议：至少做应用层加密（KMS/环境密钥），并限制配置读取权限。

1. [P2] 全文筛选与技能筛选可扩展性不足，数据量上来会退化

- 证据：技能筛选使用 `skills LIKE ?`（`server/src/routes/resumes.ts:64`）；搜索包含 `raw_content LIKE`（`server/src/routes/resumes.ts:69`）。
- SDE 影响：误匹配与慢查询并存，后期很难靠索引优化。
- PM 影响：候选人检索准确率和响应速度下降，影响招聘效率。
- 建议：技能拆表或建立倒排索引；全文检索采用 SQLite FTS5 或外部搜索服务。

1. [P2] 测试资产基本缺失，回归风险高

- 证据：仓库未发现前后端单元/集成测试文件（`*test*/*spec*`）。
- SDE 影响：高频改动（AI、导入导出、流程状态）无自动回归保障。
- PM 影响：迭代速度与线上稳定性不可兼得，版本发布风险累积。
- 建议：优先补 3 类测试：API 契约测试、状态流转测试、关键页面 E2E。

## 架构与产品层面的补充观察

- 优点：功能覆盖面完整（简历、面试、转写、标签、评价、仪表盘），页面交互与业务语言一致，落地速度快。
- 优点：后端有重试与熔断基础设施（`server/src/retry.ts`），为外部 API 不稳定场景预留了韧性。
- 风险：当前“功能完成度”高于“工程稳定度”，接口契约、状态一致性、可观测性是主要短板。

## 优先级建议（两周内）

1. 第 1 优先级（本周）：修复 P0 + P1（构建、契约、状态一致性、转写流程异步化）。
2. 第 2 优先级（下周）：补参数校验、API 404 语义、凭据加密最小闭环。
3. 第 3 优先级（持续）：建立最小自动化回归测试与发布门禁（至少覆盖批量分析、转写、面试状态流转）。


---
## 代码审查与单元测试增强 (2026-02-23 18:40 CST)

### 审查范围与方法
- **范围**: 聚焦于 API 测试 (`npm run test:api`) 失败的根因，并评估对新增功能（AnythingLLM 集成）的测试覆盖度。
- **方法**:
  1. 修复阻塞性的 API 测试错误。
  2. 增强并补充测试用例以覆盖新功能路径。
  3. 运行完整的 API 测试套件以验证修复和新功能的稳定性。
  4. 基于测试结果和代码分析，撰写审查报告。

### 核心问题修复与分析

1. **[BLOCKER] API 测试套件失败: `SQLITE_MISMATCH`**
   - **根因分析**:
     - `resumes` 表的 `id` 字段是 `TEXT` 类型（UUID）。
     - `resumes_fts` 全文搜索虚拟表在创建时使用了 `content_rowid=id`，这试图将 FTS5 表的 `rowid`（必须是 INTEGER）与 `resumes.id`（TEXT）进行关联。
     - 当 `INSERT`/`UPDATE`/`DELETE` 操作触发 FTS 表同步时，`new.id` (TEXT) 被传递给 `rowid` (INTEGER)，导致类型不匹配，测试流程崩溃。
   - **修复方案 (`server/src/database.ts`)**:
     - **解耦 `rowid`**: 移除了 `resumes_fts` 表定义中的 `content_rowid` 和 `content` 选项。
     - **引入独立外键**: 在 `resumes_fts` 表中增加了一个 `resume_id UNINDEXED` 列，用于存储 `resumes` 表的 TEXT `id`。
     - **重写触发器**: 修改了 `INSERT`/`DELETE`/`UPDATE` 触发器，使其不再操作 `rowid`，而是通过 `resume_id` 列来维护 `resumes` 和 `resumes_fts` 之间的一致性。
   - **结果**: `npm run test:api` 成功通过（`56/56 passed`），阻塞性问题已解决。✅

2. **[COVERAGE] 异步任务与外部服务测试覆盖不足**
   - **问题分析**:
     - 现有的 `transcription.upload` 测试用例仅通过移除 `whisper` 配置来测试“配置缺失”的失败路径，无法验证服务调用本身的逻辑。
     - 异步后台任务（如转写）的测试需要轮询数据库来验证最终状态，但之前的测试实现不够健壮，容易因网络延迟或重试机制导致断言失败。
   - **增强与补充 (`test/run-api-unit-tests.js`)**:
     - **改进 `transcription.upload` 测试**: 修改用例，使其在配置了无效 API Key 的情况下调用服务，并轮询等待任务因认证失败而进入 `failed` 状态，从而更真实地模拟 API 调用失败场景。
     - **新增 `transcription.uploadWithAnythingLLM` 测试**: 该用例通过配置可用的 Whisper（模拟）和不可达的 AnythingLLM，验证了当摘要服务失败时，整个任务能够正确记录错误信息并标记为 `failed` 状态。
     - **增强轮询逻辑**: 增加了轮询的次数和间隔时间，以适应后台任务的重试和延迟，使异步测试更加稳定。
   - **结果**: 新增和改进的测试用例均按预期通过，提升了对转写服务核心逻辑的覆盖。✅

### 架构与工程实践建议

1. **[建议] 引入 Mocking 框架以深化单元测试**
   - **现状**: 当前测试框架 (`run-api-unit-tests.js`) 不便于对外部依赖（如 `axios`、`OpenAI` 客户端）进行 mock。这导致测试外部服务时，只能验证配置是否存在或网络是否可达，无法模拟“成功响应”或特定的“API 错误码”等场景。
   - **建议**: 为实现真正的单元测试，建议引入 `jest` 或 `vitest` 作为测试运行器，并利用其内置的 mock 功能（或 `sinon.js`）。这将允许：
     - **隔离测试**: 在不发出真实 I/O 或网络请求的情况下，独立测试服务层（如 `transcription.ts`）的业务逻辑。
     - **全面覆盖**: 模拟外部服务的成功和各种失败场景，确保代码中的 `if/else` 和 `try/catch` 分支都得到验证。
     - **示例**: 可以 mock `OpenAI.audio.transcriptions.create` 使其立即返回成功结果，从而允许测试代码继续执行并验证后续的 AnythingLLM 或 DeepSeek 调用逻辑。

2. **[建议] 在异步服务中实现更细粒度的状态与错误追踪**
   - **现状**: 在 `transcribeAudio` 中，无论是 Whisper 转写失败还是后续的摘要生成失败，最终都可能导致任务状态为 `failed`。
   - **建议**: 考虑在 `transcriptions` 表中增加更多状态或字段，以区分流程中的不同失败阶段。例如：
     - **状态机**: `processing_transcription` -> `processing_summary` -> `completed`。
     - **错误字段**: `transcription_error` 和 `summary_error` 分开记录。
   - **好处**: 这将为问题排查提供更精确的线索，并允许前端根据不同失败状态向用户显示更具体的提示（例如，“语音转写失败” vs “纪要生成失败”）。

---

## 实现进展更新 - F11 功能（Task #1-4 完成）

### ✅ Task #1-4 完成状态

**时间**: 2026-02-23 14:09

#### 编译状态 ✅ RESOLVED
- **之前**: 后端 `npm run build` 失败，存在多个未解决的类型错误
- **现在**: 后端 `npm run build` 成功 ✅
- **修复内容**:
  - `server/src/services/activityLog.ts`: 扩展 `EntityType` 支持 `'batch_job'`
  - `server/src/services/batch-pdf-processor.ts`: 修复布尔值返回类型严格检查
  - `server/src/routes/resumes.ts`: 修复 multer 文件类型断言和异步处理

#### Task #1: 数据库迁移 ✅ DONE
- **文件**: [server/src/database.ts](server/src/database.ts#L149-L157)
- **内容**: 
  - 添加 `resumes.department TEXT DEFAULT ''` 字段
  - 创建 `idx_resumes_department` 索引
  - 添加 `batch_jobs` 表用于追踪批处理任务
  - 创建 `idx_batch_jobs_status` 和 `idx_batch_jobs_created` 索引

#### Task #2-4: 后端 API 实现 ✅ DONE
**文件**: [server/src/routes/resumes.ts](server/src/routes/resumes.ts#L42-L128)

**POST /batch-upload-pdf**
- 接收最多 20 个 PDF 文件（单文件上限 50MB）
- 验证 department 参数（4 个允许值）
- 创建批处理任务并异步处理
- 立即返回 jobId 用于进度查询

**GET /job/:jobId/status**
- 返回批处理任务进度
- 包含完成百分比、已创建简历列表、错误消息

**GET /:id/attachment**
- 下载简历附件文件
- 支持 Content-Disposition 下载

#### 核心服务实现 ✅ DONE
**文件**: [server/src/services/batch-pdf-processor.ts](server/src/services/batch-pdf-processor.ts)
- `validateDepartment()` - 部门参数验证
- `createBatchJob()` - 创建批处理任务
- `getBatchJobStatus()` - 查询任务状态  
- `processPdfFiles()` - 异步 PDF 处理与简历创建
- `getAttachmentPath()` / `attachmentExists()` - 附件管理

#### 关键特性
- ✅ 多层部门验证（4 个固定允许值）
- ✅ 异步非阻塞处理（立即返回 jobId）
- ✅ 批量 AI 摘要集成（并发度控制）
- ✅ 实时进度追踪（百分比计算）
- ✅ 错误恢复机制（单文件失败不影响其他）
- ✅ 活动日志记录（每份 PDF 和批处理完成）

### 待实现任务

#### Task #5: AI 服务增强 - 部门感知 PROMPT
- 修改 ai.ts 的 PROMPT 添加 department_fit 评分
- 实现地区变体 PROMPT（越南/新加坡/中国大陆）
- 更新 AI 响应的 UPDATE 语句

#### Task #6: 前端组件 - 批量上传 UI
- Resumes.tsx 中实现 Upload.Dragger (PDF 拖拽上传)
- Select 组件选择 department（4 固定选项）
- 进度条实时显示
- 上传结果统计展示

#### Task #7-8: 测试与文档
- 集成测试并记录于 REVIEW.md
- README.md 功能列表更新

### 构建验证

```bash
# 后端构建
$ cd server && npm run build
✅ TypeScript 编译成功

# 验证生成的 JS 文件
$ ls -l dist/routes/resumes.js
-rw-r--r--  24392 bytes (with source maps)

$ ls -l dist/services/batch-pdf-processor.js  
-rw-r--r--  7129 bytes (with source maps)
```

### 已知限制

1. **PDF 文本提取**: 当前使用简化的 Buffer→UTF8 转换，生产环境建议集成 `pdf-parse` 或 `pdfjs-dist`
2. **文件存储**: 附件存储在 `./data/pdfs/` 目录，生产环境建议集成 OSS/S3
3. **异步处理**: 使用 IIFE 处理后台任务，生产级建议集成任务队列（Bull/RabbitMQ）

<!-- API_UNIT_TEST_REVIEW_START -->
## API 接口测试动态展示（自动生成）

- 数据来源：`test/api-cases.js` + `test/report.json`
- 最近执行时间：2026-02-23T08:34:31.940Z
- 用例总数：57，已执行：57，通过：57，失败：0，状态：通过

| 用例ID | 方法 | 路径 | 结果 | 耗时(ms) |
|------|------|------|------|------|
| config.get | GET | /api/config | 通过 | 1 |
| config.testEmail | POST | /api/config/test-email | 通过 | 0 |
| config.testZoom | POST | /api/config/test-zoom | 通过 | 0 |
| config.putEmail | PUT | /api/config/email | 通过 | 0 |
| config.putZoom | PUT | /api/config/zoom | 通过 | 0 |
| config.putDeepseek | PUT | /api/config/deepseek | 通过 | 1 |
| config.putWhisper | PUT | /api/config/whisper | 通过 | 0 |
| config.putAnythingLLM | PUT | /api/config/anythingllm | 通过 | 0 |
| config.testAnythingLLM | POST | /api/config/test-anythingllm | 通过 | 14 |
| resumes.list | GET | /api/resumes | 通过 | 1 |
| resumes.detail | GET | /api/resumes/:id | 通过 | 0 |
| resumes.fetch | POST | /api/resumes/fetch | 通过 | 1 |
| resumes.summarize | POST | /api/resumes/:id/summarize | 通过 | 1 |
| resumes.batchSummarize | POST | /api/resumes/batch-summarize | 通过 | 1 |
| resumes.batchUploadPdf | POST | /api/resumes/batch-upload-pdf | 通过 | 4 |
| resumes.jobStatus | GET | /api/resumes/job/:jobId/status | 通过 | 0 |
| resumes.attachment | GET | /api/resumes/:id/attachment | 通过 | 2 |
| resumes.updateStatus | PATCH | /api/resumes/:id/status | 通过 | 0 |
| resumes.delete | DELETE | /api/resumes/:id | 通过 | 1 |
| resumes.exportExcel | GET | /api/resumes/export/excel | 通过 | 9 |
| resumes.compare | POST | /api/resumes/compare | 通过 | 1 |
| resumes.import | POST | /api/resumes/import | 通过 | 1 |
| interviews.list | GET | /api/interviews | 通过 | 0 |
| interviews.create | POST | /api/interviews | 通过 | 2 |
| interviews.sendInvite | POST | /api/interviews/:id/send-invite | 通过 | 20 |
| interviews.update | PUT | /api/interviews/:id | 通过 | 0 |
| interviews.delete | DELETE | /api/interviews/:id | 通过 | 1 |
| transcription.upload | POST | /api/transcription/upload | 通过 | 13030 |
| transcription.get | GET | /api/transcription/:id | 通过 | 1 |
| transcription.byInterview | GET | /api/transcription/interview/:interviewId | 通过 | 0 |
| transcription.summary | POST | /api/transcription/:id/summary | 通过 | 0 |
| transcription.uploadWithAnythingLLM | POST | /api/transcription/upload | 通过 | 13016 |
| dashboard.stats | GET | /api/dashboard/stats | 通过 | 1 |
| activity.logs | GET | /api/activity-logs | 通过 | 0 |
| system.version | GET | /api/system/version | 通过 | 0 |
| skillTags.list | GET | /api/skill-tags | 通过 | 0 |
| skillTags.create | POST | /api/skill-tags | 通过 | 1 |
| skillTags.batch | POST | /api/skill-tags/batch | 通过 | 0 |
| skillTags.extract | POST | /api/skill-tags/extract | 通过 | 0 |
| skillTags.update | PUT | /api/skill-tags/:id | 通过 | 0 |
| skillTags.delete | DELETE | /api/skill-tags/:id | 通过 | 1 |
| evaluations.getByResume | GET | /api/evaluations/:resumeId | 通过 | 0 |
| evaluations.add | POST | /api/evaluations/:resumeId | 通过 | 0 |
| evaluations.deleteItem | DELETE | /api/evaluations/item/:id | 通过 | 0 |
| evaluations.stats | GET | /api/evaluations | 通过 | 0 |
| emailTemplates.list | GET | /api/email-templates | 通过 | 1 |
| emailTemplates.create | POST | /api/email-templates | 通过 | 0 |
| emailTemplates.update | PUT | /api/email-templates/:id | 通过 | 0 |
| emailTemplates.import | POST | /api/email-templates/import | 通过 | 1 |
| emailTemplates.importMock | POST | /api/email-templates/import-mock | 通过 | 0 |
| jobDescriptions.create | POST | /api/job-descriptions | 通过 | 1 |
| jobDescriptions.import | POST | /api/job-descriptions/import | 通过 | 2 |
| jobDescriptions.list | GET | /api/job-descriptions | 通过 | 0 |
| jobDescriptions.detail | GET | /api/job-descriptions/:id | 通过 | 1 |
| jobDescriptions.update | PUT | /api/job-descriptions/:id | 通过 | 0 |
| jobDescriptions.matches | GET | /api/job-descriptions/:id/matches | 通过 | 1 |
| jobDescriptions.delete | DELETE | /api/job-descriptions/:id | 通过 | 0 |
<!-- API_UNIT_TEST_REVIEW_END -->
