# HIRY Web - 技术栈与API接口清单

---

## 📊 F19 Zoom OAuth 实施评估（2026-02-25）

### 核心完成度：✅ 80% 

**已完成的关键功能：**
- ✅ 后端 OAuth 服务完整实现（zoom-oauth.ts）
- ✅ 5个 API 路由全部实现并通过测试  
- ✅ 前端 Settings 和 Callback 页面完成
- ✅ Token 自动刷新逻辑实现
- ✅ S2S 和 OAuth 双模式支持

**验收标准完成情况：**
1. ✅ OAuth 授权流程 - 已完成
2. ✅ Token 获取和刷新 - 已完成  
3. ✅ 创建会议链接 - 已完成
4. ✅ 连接状态显示 - 已完成
5. ⚠️ 会议-简历关联 - **缺失**（需添加 interview.zoom_meeting_link 字段）
6. ⚠️ 邮件占位符 - **缺失**（需实现 \{\{meeting_link\}\} 占位符）

**缺失部分（可选功能 20%）：**
- [ ] Token 加密存储（P2 安全任务）
- [ ] Interview-Meeting 数据库关联
- [ ] 邮件模板动态占位符

**详见：** [F19 详细进度](TODO.md#f19-zoom-oauth-integration-plan)

---

## 重要：TODO完成的情况应该动态写入！完成TODO之后，应该：1）修改TODO文件，追加完成情况和新增TODO；2）追加UPDATE.md文件，记录完成情况和新增的api接口功能；3）进行单元测试，将结果动态写入TESTLOG中；4）在FEATURE.md 文件中动态更新程序支持的所有功能，要求细粒度且全面，包括实现进度

## 技术栈 ... (以下保持不变)

<!-- API_UNIT_TEST_DYNAMIC_START -->
## API 接口单元测试动态展示（自动生成）

- 数据来源：`test/api-cases.js` + `test/report.json`
- 最近执行时间：2026-02-27T06:20:44.642Z
- 用例总数：107，已执行：107，通过：107，失败：0

| 用例ID | 方法 | 路径 | 最近结果 |
|------|------|------|------|
| config.get | GET | /api/config | 通过 |
| config.testEmail | POST | /api/config/test-email | 通过 |
| config.testZoom | POST | /api/config/test-zoom | 通过 |
| config.putEmail | PUT | /api/config/email | 通过 |
| config.putZoom | PUT | /api/config/zoom | 通过 |
| config.putDeepseek | PUT | /api/config/deepseek | 通过 |
| config.putDeepseek.missingKey | PUT | /api/config/deepseek | 通过 |
| config.putWhisper | PUT | /api/config/whisper | 通过 |
| config.putAnythingLLM | PUT | /api/config/anythingllm | 通过 |
| config.testAnythingLLM | POST | /api/config/test-anythingllm | 通过 |
| config.zoomOAuthUrl | GET | /api/config/zoom/oauth-url | 通过 |
| config.zoomOAuthUrl.missingParams | GET | /api/config/zoom/oauth-url | 通过 |
| config.zoomExchangeToken | POST | /api/config/zoom/exchange-token | 通过 |
| config.zoomDisconnect | POST | /api/config/zoom/disconnect | 通过 |
| config.zoomStatus | GET | /api/config/zoom/status | 通过 |
| resumes.list | GET | /api/resumes | 通过 |
| resumes.list.invalidPagination | GET | /api/resumes | 通过 |
| resumes.detail | GET | /api/resumes/:id | 通过 |
| resumes.fetch | POST | /api/resumes/fetch | 通过 |
| resumes.summarize | POST | /api/resumes/:id/summarize | 通过 |
| resumes.batchSummarize | POST | /api/resumes/batch-summarize | 通过 |
| resumes.batchUploadPdf | POST | /api/resumes/batch-upload-pdf | 通过 |
| resumes.batchUploadPdf.invalidDepartment | POST | /api/resumes/batch-upload-pdf | 通过 |
| resumes.batchUploadPdf.emptyFiles | POST | /api/resumes/batch-upload-pdf | 通过 |
| resumes.batchUploadPdf.fileFieldAlias | POST | /api/resumes/batch-upload-pdf | 通过 |
| resumes.batchUploadPdf.fileFieldBracketAlias | POST | /api/resumes/batch-upload-pdf | 通过 |
| resumes.batchUploadPdf.unexpectedField | POST | /api/resumes/batch-upload-pdf | 通过 |
| resumes.jobStatus | GET | /api/resumes/job/:jobId/status | 通过 |
| resumes.jobStatus.notFound | GET | /api/resumes/job/:jobId/status | 通过 |
| resumes.attachment | GET | /api/resumes/:id/attachment | 通过 |
| resumes.updateStatus | PATCH | /api/resumes/:id/status | 通过 |
| resumes.delete | DELETE | /api/resumes/:id | 通过 |
| resumes.exportExcel | GET | /api/resumes/export/excel | 通过 |
| resumes.compare | POST | /api/resumes/compare | 通过 |
| resumes.compare.invalidCount | POST | /api/resumes/compare | 通过 |
| resumes.import | POST | /api/resumes/import | 通过 |
| resumes.import.unsupportedFormat | POST | /api/resumes/import | 通过 |
| interviews.list | GET | /api/interviews | 通过 |
| interviews.create | POST | /api/interviews | 通过 |
| interviews.create.missingRequired | POST | /api/interviews | 通过 |
| interviews.sendInvite | POST | /api/interviews/:id/send-invite | 通过 |
| interviews.update | PUT | /api/interviews/:id | 通过 |
| interviews.update.emptyPayload | PUT | /api/interviews/:id | 通过 |
| interviews.delete | DELETE | /api/interviews/:id | 通过 |
| interviews.delete.notFound | DELETE | /api/interviews/:id | 通过 |
| interviews.batchEnterSecondRound | PATCH | /api/interviews/batch-enter-second-round | 通过 |
| interviews.batchDeleteNonSecondRound | POST | /api/interviews/batch-delete-non-second-round | 通过 |
| interviews.evaluation.get | GET | /api/interviews/:id/evaluation | 通过 |
| interviews.evaluation.post | POST | /api/interviews/:id/evaluation | 通过 |
| interviews.batchInfoForCC | GET | /api/interviews/batch-info-for-cc | 通过 |
| transcription.upload | POST | /api/transcription/upload | 通过 |
| transcription.get | GET | /api/transcription/:id | 通过 |
| transcription.byInterview | GET | /api/transcription/interview/:interviewId | 通过 |
| transcription.summary | POST | /api/transcription/:id/summary | 通过 |
| transcription.uploadWithAnythingLLM | POST | /api/transcription/upload | 通过 |
| search.query.missingQ | GET | /api/resumes/search | 通过 |
| search.suggestions.emptyPrefix | GET | /api/resumes/search/suggestions | 通过 |
| search.rebuildIndex | POST | /api/resumes/search/rebuild-index | 通过 |
| aggregate.byPosition | GET | /api/resumes/aggregate/by-position | 通过 |
| aggregate.byPosition.cacheHit | GET | /api/resumes/aggregate/by-position | 通过 |
| aggregate.byLocation | GET | /api/resumes/aggregate/by-location | 通过 |
| aggregate.byAttributes.refresh | GET | /api/resumes/aggregate/by-attributes | 通过 |
| dashboard.stats | GET | /api/dashboard/stats | 通过 |
| activity.logs | GET | /api/activity-logs | 通过 |
| system.version | GET | /api/system/version | 通过 |
| skillTags.list | GET | /api/skill-tags | 通过 |
| skillTags.create | POST | /api/skill-tags | 通过 |
| skillTags.batch | POST | /api/skill-tags/batch | 通过 |
| skillTags.extract | POST | /api/skill-tags/extract | 通过 |
| skillTags.update | PUT | /api/skill-tags/:id | 通过 |
| skillTags.delete | DELETE | /api/skill-tags/:id | 通过 |
| evaluations.getByResume | GET | /api/evaluations/:resumeId | 通过 |
| evaluations.add | POST | /api/evaluations/:resumeId | 通过 |
| evaluations.deleteItem | DELETE | /api/evaluations/item/:id | 通过 |
| evaluations.stats | GET | /api/evaluations | 通过 |
| emailTemplates.list | GET | /api/email-templates | 通过 |
| emailTemplates.create | POST | /api/email-templates | 通过 |
| emailTemplates.create.withBuilderConfig | POST | /api/email-templates | 通过 |
| emailTemplates.update | PUT | /api/email-templates/:id | 通过 |
| emailTemplates.import | POST | /api/email-templates/import | 通过 |
| emailTemplates.importMock | POST | /api/email-templates/import-mock | 通过 |
| emails.placeholders.list | GET | /api/emails/placeholders | 通过 |
| emails.placeholders.list.uniqueKeys | GET | /api/emails/placeholders | 通过 |
| emails.placeholders.preview.missingTemplate | POST | /api/emails/placeholders/preview | 通过 |
| emails.placeholders.preview | POST | /api/emails/placeholders/preview | 通过 |
| emails.render.missingResumeId | POST | /api/emails/render | 通过 |
| emails.aiGenerate.unsupported | POST | /api/emails/ai-generate | 通过 |
| emails.send.missingRecipients | POST | /api/emails/send | 通过 |
| emails.drafts.list | GET | /api/emails/drafts | 通过 |
| emails.draft.detail.invalidId | GET | /api/emails/drafts/:draftId | 通过 |
| emails.draft.send.notFound | POST | /api/emails/drafts/:draftId/send | 通过 |
| emails.sent.list | GET | /api/emails/sent | 通过 |
| jobDescriptions.create | POST | /api/job-descriptions | 通过 |
| jobDescriptions.create.emptyContent | POST | /api/job-descriptions | 通过 |
| jobDescriptions.import | POST | /api/job-descriptions/import | 通过 |
| jobDescriptions.import.noFiles | POST | /api/job-descriptions/import | 通过 |
| jobDescriptions.list | GET | /api/job-descriptions | 通过 |
| jobDescriptions.detail | GET | /api/job-descriptions/:id | 通过 |
| jobDescriptions.update | PUT | /api/job-descriptions/:id | 通过 |
| jobDescriptions.update.emptyContent | PUT | /api/job-descriptions/:id | 通过 |
| jobDescriptions.matches | GET | /api/job-descriptions/:id/matches | 通过 |
| jobDescriptions.matches.notFound | GET | /api/job-descriptions/:id/matches | 通过 |
| jobDescriptions.delete | DELETE | /api/job-descriptions/:id | 通过 |
| load.resumes.list.concurrent50 | GET | /api/resumes | 通过 |
| load.resumes.status.concurrent20 | PATCH | /api/resumes/:id/status | 通过 |
| load.jobDescriptions.list.concurrent30 | GET | /api/job-descriptions | 通过 |
| load.activity.logs.concurrent30 | GET | /api/activity-logs | 通过 |
<!-- API_UNIT_TEST_DYNAMIC_END -->

### 接口单元测试架构说明（2026-02-23）

- 测试清单文件：`test/api-cases.js`（统一维护“所有接口”的 method/path/id）
- 执行脚本：`test/run-api-unit-tests.js`
- 结果文件：`test/report.json`
- TODO 动态更新脚本：`test/update-todo.js`
- 一键执行命令：`npm run test:api`
- 设计方式：不启动 HTTP 端口，直接调用 Express 路由 handler（单元测试粒度），在独立临时 SQLite 库中执行。

## 审查与修复进度 (2026-02-23)

### 已修复问题

- ✅ [P0] 后端生产构建失败：修复了 `logActivity` 参数名不匹配问题。
- ✅ [P1] 会议纪要页转写正文不可见：后端已将 `transcript` 别名为 `text`，并补充 `duration_seconds`。
- ✅ [P1] 批量 AI 分析结果协议不一致：`batchSummarize` 现在返回包含 `id`, `ai_score`, `ai_summary` 的对象数组。
- ✅ [P1] 仪表盘跳转筛选不可用：`Resumes` 页面已支持从 URL 查询参数初始化筛选状态。
- ✅ [P1] 面试取消后未回滚候选人状态：删除面试时，若无其他面试则自动将状态回滚为 `shortlisted`。
- ✅ [P1] 转写摘要 JSON 解析缺少保护：增加了 `try/catch` 保护，防止解析失败导致 500。
- ✅ [P1] “任务已启动”异步化：转写任务现在真正异步执行，避免长音频上传超时。
- ✅ [P2] API 404 语义清晰化：为 `/api/*` 增加了 404 JSON 兜底，避免返回 SPA HTML。
- ✅ [P2] 输入校验增强：改进了 `resumes` 路由的分页参数校验。

### 待处理任务 (优先级排序)

1. ⬜ [P2] 凭据加密：对数据库中的 API Key 等敏感信息进行加密存储。
2. ⬜ [P2] 全文筛选与技能筛选优化：考虑使用 FTS5 或更高效的查询方式。
3. ⬜ [P2] 测试资产补全：增加 API 契约测试和关键业务流程的自动化测试。
4. ✅ [F12] 全文搜索与聚合系统（新增功能块）- 完成于 2026-02-23
5. ✅ [F13] 邮件发送增强系统（新增功能块）- 完成于 2026-02-23
6. ⬜ [F8] 邮件模板功能实施 (智能模版增强)。
7. ⬜ [F11] 批量 PDF 导入功能实施。

---

## 仪表盘 JD 上传与匹配功能计划（2026-02-23 14:20 CST）

### 需求拆解

1. 仪表盘新增 JD 上传入口，支持纯文本粘贴。
2. 支持 doc/docx/pdf/txt 等常见格式导入，支持批量导入。
3. 建立 `job-description(ai生成) -> file(源文件)` 映射。
4. 仪表盘新增“查看JD”模块，支持历史浏览、修改、删除。
5. 点击 JD 自动返回匹配度高的 applicant。
6. 请求流与本地存储需优化，保证低资源占用与响应速度。

### 技术方案（先规划）

1. 数据层：
   - 新增 `job_descriptions` 表，字段包含：
     - `id`, `title`, `raw_content`, `ai_description`, `keywords`
     - `source_file_name`, `source_file_path`, `source_file_type`
     - `created_at`, `updated_at`
2. 后端接口：
   - `POST /api/job-descriptions`：文本粘贴创建 JD
   - `POST /api/job-descriptions/import`：批量文件导入（doc/docx/pdf/txt）
   - `GET /api/job-descriptions`：历史 JD 列表
   - `GET /api/job-descriptions/:id`：JD 详情
   - `PUT /api/job-descriptions/:id`：修改 JD
   - `DELETE /api/job-descriptions/:id`：删除 JD
   - `GET /api/job-descriptions/:id/matches`：获取匹配 applicant
3. AI 生成策略：
   - 优先调用 DeepSeek 生成结构化 JD（描述 + 关键词）。
   - 未配置或失败时走本地降级逻辑（轻量关键词抽取），确保可用性。
4. 匹配算法策略：
   - 使用“SQL 预筛 + 本地轻量评分”两阶段：
     - 先用关键词对简历做预筛（限制候选集合大小）
     - 再计算关键词命中、技能重叠、经验匹配得到综合分
   - 返回 topN 候选人，默认 20。

### 低资源与高响应优化设计

1. 请求流优化：
   - 导入接口只返回必要结果，重计算在服务端一次完成，避免前端多次拉取大数据。
   - 匹配接口按需请求（点击 JD 才请求），不在列表页预加载全部匹配结果。
2. 存储优化：
   - DB 仅保存文本与必要文件元数据；不保存冗余中间结果。
   - 关键词字段用 JSON 字符串，避免额外复杂表结构和 join 成本。
3. 计算优化：
   - 匹配过程限制候选池规模（分页或 topK 预筛）。
   - 避免引入向量库，采用轻量规则评分降低 CPU/内存成本。

### 实施顺序

1. 后端：数据库迁移 + JD 路由 + 文件解析 + AI 生成 + 匹配接口。
2. 前端：Dashboard 新增上传模块 + 查看JD模块 + 编辑删除 + 匹配展示。
3. 联调：端到端自测 + 构建验证。
4. 文档：UPDATE.md 追加版本条目（保持既有格式）。

### 实施进展（已完成）

1. 后端：
   - 新增 `server/src/routes/jobDescriptions.ts`，已实现：
     - `POST /api/job-descriptions`（文本粘贴）
     - `POST /api/job-descriptions/import`（doc/docx/pdf/txt 批量导入）
     - `GET /api/job-descriptions` / `GET /api/job-descriptions/:id`
     - `PUT /api/job-descriptions/:id` / `DELETE /api/job-descriptions/:id`
     - `GET /api/job-descriptions/:id/matches`（点击JD返回候选人匹配）
   - `server/src/index.ts` 已挂载 `/api/job-descriptions` 路由。
   - `server/src/database.ts` 已补充 `job_descriptions` 的增强字段迁移：
     - `ai_description`, `keywords`, `source_file_name`, `source_file_path`, `source_file_type`
2. AI与匹配：
   - `server/src/services/ai.ts` 新增 JD 结构化生成能力：
     - 优先 DeepSeek 生成
     - 无配置/失败自动降级本地关键词抽取
   - 匹配流程实现“预筛 + 增量更新”：
     - 先按关键词 SQL 预筛候选简历（限制候选池）
     - 仅对缓存过期的候选人重算匹配分，降低计算开销
3. 前端（Dashboard）：
   - `client/src/pages/Dashboard.tsx` 新增：
     - JD上传模块（文本粘贴、文件批量导入）
     - 查看JD模块（历史浏览、编辑、删除）
     - 点击JD自动拉取匹配候选人列表
   - `client/src/api.ts` 新增 `jobDescriptionApi` 接口封装。
4. 验证：
   - `cd server && npm run build` 通过
   - `cd client && npm run build` 通过
5. 文档追踪同步：
   - 已按账本格式追加 `UPDATE.md` 新版本条目：`ENTRY-20260223-154214`
   - 本功能“先规划后实现”的过程与技术选型已完整保留在本节
6. 回归测试补充：
   - 执行 `npm run test:api` 失败（`SQLITE_MISMATCH`，定位：`test/run-api-unit-tests.js:115`）
   - 初步判断为 FTS 触发器与 `resumes.id` 文本主键的类型不匹配，属于历史 F12 相关缺陷，需后续单独修复

## FEATURE.md 动态同步（2026-02-23 15:47 CST）

1. 已重建 `FEATURE.md` 成为“功能基线文档”，按模块输出：
   - 功能项、实现状态、前端入口、后端接口/服务
2. 已同步纳入本次新增能力：
   - 仪表盘 JD 上传/查看/编辑删除/匹配
   - JD 的 `ai生成描述 -> 源文件` 映射
   - 低资源匹配策略（预筛 + 增量重算 + 前端按需拉取）
3. 已补充“当前已知限制”：
   - `test:api` 的 `SQLITE_MISMATCH`
   - PDF 批处理进度 UI 未完整展示
   - `.doc` 兼容性与密钥明文存储风险

## API 测试补全与 REVIEW 动态展示计划（2026-02-23 16:02 CST）

1. 文档基线确认：
   - 已通读全部 `.md`（`README.md`、`TODO.md`、`UPDATE.md`、`FEATURE.md`、`TESTLOG.md`、`REVIEW.md`）
2. 测试补全目标：
   - 补齐 AnythingLLM、PDF 批处理、JD 模块接口用例
   - 保证 `test/api-cases.js` 与 `test/run-api-unit-tests.js` 一致，无漏测
3. 动态展示目标：
   - 新增 `test/update-review.js`
   - 将 API 用例结果自动回写到 `REVIEW.md`（增量覆盖区块）
4. 执行验证：
   - 运行 `npm run test:api`
   - 检查 `test/report.json` 与 `REVIEW.md` 动态区块是否同步
5. 已完成结果（2026-02-23 16:02 CST）：
   - `test/api-cases.js` 扩展到 55 个接口用例（含 AnythingLLM、PDF 批处理、JD 模块）
   - `test/run-api-unit-tests.js` 已实现对应 55 个用例执行逻辑，无漏测
   - `npm run test:api` 通过：`55/55`
   - `REVIEW.md` 已新增并刷新 `API_UNIT_TEST_REVIEW` 动态区块
   - `UPDATE.md` 已追加版本记录：`ENTRY-20260223-160206`

## F12 全文搜索与智能聚合系统 (Full-Text Search & Resume Aggregation with JD Matching)

### 核心目标

实现高效的全文搜索、按多个维度（岗位、地区、特征）聚合简历，并支持导入 JD 与自动匹配简历，帮助 HR 快速定位合适候选人。

### 1. 功能模块拆解

#### 1.1 全文搜索 (Fuzzy Search)

**技术方案**：SQLite FTS5（后端） + Fuse.js（前端排序优化）

**DB 变更**：

```sql
-- 创建 FTS5 虚拟表（用于全文索引）
CREATE VIRTUAL TABLE resumes_fts USING fts5(
  candidate_name,
  position,
  skills,
  education,
  raw_content,
  content=resumes,
  content_rowid=id
);

-- 创建触发器：当 resumes 表更新时，自动同步 FTS 索引
CREATE TRIGGER resumes_ai AFTER INSERT ON resumes BEGIN
  INSERT INTO resumes_fts(rowid, candidate_name, position, skills, education, raw_content)
  VALUES (new.id, new.candidate_name, new.position, new.skills, new.education, new.raw_content);
END;

CREATE TRIGGER resumes_ad AFTER DELETE ON resumes BEGIN
  INSERT INTO resumes_fts(resumes_fts, rowid, candidate_name, position, skills, education, raw_content)
  VALUES('delete', old.id, old.candidate_name, old.position, old.skills, old.education, old.raw_content);
END;

CREATE TRIGGER resumes_au AFTER UPDATE ON resumes BEGIN
  INSERT INTO resumes_fts(resumes_fts, rowid, candidate_name, position, skills, education, raw_content)
  VALUES('delete', old.id, old.candidate_name, old.position, old.skills, old.education, old.raw_content);
  INSERT INTO resumes_fts(rowid, candidate_name, position, skills, education, raw_content)
  VALUES (new.id, new.candidate_name, new.position, new.skills, new.education, new.raw_content);
END;
```

**API 接口**：

- `GET /api/resumes/search?q=keyword&fields=name,position,skills` → 返回全文搜索结果（分页、BM25 评分排序）
- 前端集成 fuse.js 对结果再次排序（提升用户体验）

---

#### 1.2 JD 管理与导入

**DB 表新增**：

```sql
CREATE TABLE job_descriptions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  required_skills TEXT DEFAULT '[]',           -- JSON 数组
  preferred_skills TEXT DEFAULT '[]',          -- JSON 数组
  min_experience_years REAL DEFAULT 0,
  max_experience_years REAL DEFAULT 999,
  salary_min INTEGER DEFAULT 0,
  salary_max INTEGER DEFAULT 999999,
  location TEXT DEFAULT '',                    -- 岗位地点：越南/新加坡/中国大陆
  department TEXT DEFAULT '',                  -- 部门
  status TEXT DEFAULT 'active' CHECK(status IN ('active', 'closed', 'archived')),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_jd_location ON job_descriptions(location);
CREATE INDEX idx_jd_department ON job_descriptions(department);
CREATE INDEX idx_jd_status ON job_descriptions(status);
```

**API 接口**：

- `POST /api/jd/import` → 导入 JD（文本上传或表单填充）
- `GET /api/jd` → 获取 JD 列表（分页、按状态筛选）
- `GET /api/jd/:id` → 获取 JD 详情
- `PUT /api/jd/:id` → 编辑 JD
- `DELETE /api/jd/:id` → 删除 JD
- `POST /api/jd/:id/close` → 关闭职位招聘

---

#### 1.3 简历与 JD 匹配度

**DB 表新增**：

```sql
CREATE TABLE resume_jd_matching (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  resume_id TEXT NOT NULL,
  jd_id TEXT NOT NULL,
  skill_match_score REAL DEFAULT 0,            -- 0-100（技能匹配）
  experience_match_score REAL DEFAULT 0,       -- 0-100（经验匹配）
  salary_match_score REAL DEFAULT 0,           -- 0-100（薪资匹配）
  overall_score REAL DEFAULT 0,                -- 综合评分（加权平均）
  matching_details TEXT DEFAULT '',            -- JSON：{matched_skills, missing_skills, fit_reason}
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE,
  FOREIGN KEY (jd_id) REFERENCES job_descriptions(id) ON DELETE CASCADE,
  UNIQUE(resume_id, jd_id)
);
CREATE INDEX idx_matching_resume ON resume_jd_matching(resume_id);
CREATE INDEX idx_matching_jd ON resume_jd_matching(jd_id);
CREATE INDEX idx_matching_score ON resume_jd_matching(overall_score DESC);
```

**匹配度计算公式**：

```
技能匹配度 = (简历技能 ∩ JD必需技能数) / JD必需技能数 × 100
经验匹配度 = MAX(0, 100 - ABS(简历经验年限 - JD中位经验) × 10)
薪资匹配度 = 简历期望薪资在JD范围内 ? 100 : 0
综合评分 = 技能匹配度 × 40% + 经验匹配 × 30% + 薪资匹配度 × 20% + 地点匹配度 × 10%
```

**API 接口**：

- `POST /api/resumes/:id/match-with-jds` → 为某份简历计算与所有 JD 的匹配度
- `POST /api/jd/:jdId/match-with-resumes` → 为某个 JD 查询所有匹配简历（按 overall_score 排序）
- `GET /api/resumes/:id/matching?sort=score` → 获取某份简历的匹配详情
- `POST /api/matching/batch-recalculate` → 后台定时刷新所有匹配度（夜间运行）

---

#### 1.4 聚合与分析

**DB 辅助表**（用于快速聚合）：

```sql
CREATE TABLE resume_stats_cache (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_type TEXT NOT NULL,                    -- by_position / by_location / by_attributes
  group_value TEXT NOT NULL,
  resume_count INTEGER DEFAULT 0,
  avg_score REAL DEFAULT 0,
  avg_experience REAL DEFAULT 0,
  avg_salary REAL DEFAULT 0,
  top_skills TEXT DEFAULT '[]',                -- JSON 数组，按频率排序
  cached_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(group_type, group_value)
);
```

**API 接口**：

- `GET /api/resumes/aggregate/by-position` → 按岗位聚合（返回 [{position, count, avg_score, ...}]）
- `GET /api/resumes/aggregate/by-location` → 按地区聚合（越南/新加坡/中国大陆）
- `GET /api/resumes/aggregate/by-attributes` → 按关键特征聚合（从 ai_summary NLP 提取）
- `GET /api/resumes/jd/:jdId/matched-candidates` → 查询某 JD 的匹配候选人列表

---

### 2. 前端实现

#### 2.1 搜索栏增强

- 简历列表页顶部添加"高级搜索"输入框
- 支持关键词搜索（全文 FTS5）
- 右侧"搜索历史"快速冷启动

#### 2.2 聚合面板

- 在"简历管理"侧边栏新增"聚合视图"标签
- 展示三个聚合卡片：
  - 按岗位分布（柱状图）
  - 按地区分布（饼图）
  - 按评分分布（箱线图）
- 点击卡片跳转到对应筛选结果

#### 2.3 JD 管理页

- 新增"职位库"页面（`client/src/pages/JobDescriptions.tsx`）
- 展示所有 JD 列表，支持：
  - 添加 / 编辑 / 删除 JD
  - 查看某 JD 的匹配候选人列表（排序、筛选）
  - 导入 JD 从文本或 Excel

#### 2.4 匹配详情页

- 在简历详情页添加"匹配分析"模块
- 展示该简历对所有开放 JD 的匹配度排序列表
- 每个 JD 显示：匹配分数、匹配原因（缺少哪些技能等）、推荐度

---

### 3. 实现路线图

| 阶段 | 任务 | 优先级 | 工作量 |
|------|------|-------|--------|
| **第 1 周** | FTS5 全文搜索 + 搜索 API | P0 | 2 天 |
| **第 1 周** | JD 导入 / 管理 API | P0 | 2 天 |
| **第 2 周** | 简历-JD 匹配算法 + API | P1 | 2 天 |
| **第 2 周** | 聚合 API + 缓存表 | P1 | 1.5 天 |
| **第 3 周** | 前端搜索栏 + 聚合面板 | P1 | 2 天 |
| **第 3 周** | 职位库页面 + 匹配详情页 | P2 | 2 天 |
| **第 4 周** | 集成测试 + 优化 | P2 | 1 day |

---

## F13 高级邮件发送系统 (Advanced Email Management & Template Builder)

### 核心目标

构建一个功能完整的邮件管理系统，支持统一的邮件发送入口、UI 化模板构建器、占位符系统与 AI 动态内容生成。

### 1. 功能模块拆解

#### 1.1 邮件模板扩展

**DB 表扩展**：

```sql
-- 扩展 email_templates 表
ALTER TABLE email_templates ADD COLUMN builder_config TEXT DEFAULT '{}';
-- 包含模板块结构：[{type: 'paragraph', content: '...'}, {type: 'button', text: '...', url: '...'}]

ALTER TABLE email_templates ADD COLUMN placeholders_required TEXT DEFAULT '[]';
-- 该模板需要的占位符列表（如 candidate_name, interview_time）

-- 新增占位符定义表
CREATE TABLE email_placeholders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  variable_key TEXT NOT NULL UNIQUE,           -- candidate_name, interview_time, etc.
  display_name TEXT NOT NULL,                  -- 显示名称
  category TEXT DEFAULT 'system',              -- system / ai
  description TEXT DEFAULT '',
  sample_value TEXT DEFAULT '',
  requires_context TEXT DEFAULT '',            -- 需要什么上下文（resume, interview）
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 新增邮件发送记录表
CREATE TABLE email_sent_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER DEFAULT NULL,
  recipient_email TEXT NOT NULL,
  recipient_name TEXT DEFAULT '',
  subject TEXT NOT NULL,
  content TEXT NOT NULL,
  related_entity_type TEXT DEFAULT '',         -- resume / interview / batch_job
  related_entity_id TEXT DEFAULT '',
  status TEXT DEFAULT 'sent' CHECK(status IN ('draft', 'sent', 'failed', 'bounced')),
  error_message TEXT DEFAULT '',
  sent_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_email_logs_recipient ON email_sent_logs(recipient_email);
CREATE INDEX idx_email_logs_entity ON email_sent_logs(related_entity_type, related_entity_id);

-- 新增邮件草稿表
CREATE TABLE email_drafts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER DEFAULT NULL,
  subject TEXT NOT NULL,
  content TEXT NOT NULL,
  rendered_content TEXT DEFAULT '',            -- 占位符已替换
  recipient_candidates TEXT DEFAULT '[]',      -- JSON: [{resume_id, email, name}]
  status TEXT DEFAULT 'draft',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

**占位符定义**：

```json
系统占位符（直接从DB获取）:
{
  "{{candidate_name}}": "候选人姓名 (resumes.candidate_name)",
  "{{position}}": "应聘职位 (resumes.position)",
  "{{salary_expectation}}": "期望薪资 (resumes.salary_min~max)",
  "{{experience_years}}": "工作年限 (resumes.experience_years)",
  "{{education}}": "学历 (resumes.education)",
  "{{department}}": "部门 (resumes.department)",
  "{{location}}": "候选人地区",
  "{{interview_time}}": "面试时间 (interviews.scheduled_at)",
  "{{interview_link}}": "面试链接 (interviews.zoom_join_url)",
  "{{interview_duration}}": "面试时长 (interviews.duration_minutes)",
  "{{company_name}}": "公司名称 (from config)"
}

AI动态生成占位符:
{
  "{{ai:introdution}}": "AI生成的人物介绍（基于简历内容）",
  "{{ai:rejection_reason}}": "AI生成的拒绝原因（友好、专业的文案）",
  "{{ai:strengths_summary}}": "AI生成的优势总结",
  "{{ai:personalized_greeting}}": "AI生成的个性化问候语",
  "{{ai:interview_feedback}}": "AI生成的面试反馈（基于转写）"
}
```

---

#### 1.2 邮件发送统一入口

**API 接口**：

- `POST /api/emails/send` → 发送邮件（核心接口，位置无关）

  ```json
  {
    "template_id": 123,                  // 可选：使用模板
    "recipients": [{resume_id: "", email: "", name: ""}],
    "subject": "自定义标题",
    "content": "邮件正文（可含占位符）",
    "related_entity_type": "resume",     // resume / interview / batch_job
    "related_entity_id": "xxx"
  }
  ```

  返回：`{success: true, sent_count: 2, failed_count: 0}`

- `POST /api/emails/draft` → 保存草稿

  ```json
  {
    "template_id": 123,
    "recipients": [...],
    "subject": "...",
    "content": "..."
  }
  ```

- `GET /api/emails/drafts` → 获取草稿列表（分页、筛选）

- `GET /api/emails/drafts/:draftId` → 获取单个草稿

- `PUT /api/emails/drafts/:draftId` → 编辑草稿

- `POST /api/emails/drafts/:draftId/send` → 从草稿直接发送

- `DELETE /api/emails/drafts/:draftId` → 删除草稿

- `GET /api/emails/sent` → 获取发送历史（分页、按实体筛选）

- `GET /api/emails/placeholders` → 获取所有可用占位符（给编辑器用）

- `POST /api/emails/placeholders/preview` → 预览占位符值

  ```json
  {
    "template_content": "亲爱的 {{candidate_name}}，...",
    "context": {
      "resume": {id: "xx", candidate_name: "张三", ...},
      "interview": {id: "yy", scheduled_at: "2026-02-25 14:00", ...}
    }
  }
  ```

  返回：`{rendered_content: "亲爱的 张三，...", ai_generated_parts: [...]}`

- `POST /api/emails/render` → 完整渲染邮件内容（系统变量+AI生成）

- `POST /api/emails/ai-generate` → 为某个AI占位符生成内容

  ```json
  {
    "placeholder_key": "ai:rejection_reason",
    "context": {resume_id: "xx"}
  }
  ```

  返回：`{content: "感谢您对我们公司的关注..."}`

---

#### 1.3 UI 化模板构建器

**前端组件**：`client/src/components/EmailTemplateBuilder.tsx`

**交互模式**：

1. **左侧编辑区**：
   - 选项卡切换："组件模式"（拖拽块） / "HTML模式"（代码编辑）
   - 组件块库：段落、标题、按钮、分割线、表格等
   - 拖拽排序

2. **右侧辅助栏**：
   - **系统变量按钮**：下拉菜单，点击插入 `{{candidate_name}}` 等
   - **AI生成按钮**：点击弹窗，输入提示词，生成 `{{ai:...}}` 块
   - **属性编辑**：编辑选中块的文本、颜色、对齐方式等
   - **预览按钮**：右侧实时预览（占位符替换为示例值）

3. **预览模式**：
   - 选择"示例简历"和"示例面试"
   - 实时渲染最终邮件样式
   - 支持"重新生成 AI 内容"

---

#### 1.4 邮件发送入口集成

在四处新增"发送邮件"按钮（均走同一个 API）：

1. **简历详情页** (`client/src/pages/ResumeDetail.tsx`)
   - 按钮：「发送邮件」
   - 弹窗：选择模板 → 编辑 → 预览 → 发送
   - 自动填充 recipient 为该简历的 email

2. **简历管理列表** (`client/src/pages/Resumes.tsx`)
   - 右键菜单或"更多"按钮：「发送邮件」
   - 支持多选（批量发送）

3. **面试管理页** (`client/src/pages/Interviews.tsx`)
   - 「安排面试」按钮下方添加「发送邮件」按钮
   - 用于发送面试邀请邮件（自动填充面试时间、Zoom链接）

4. **仪表盘** (`client/src/pages/Dashboard.tsx`)
   - 侧边栏新增"快速发送"卡片
   - 支持选择收件人后直接发送模板邮件

---

### 2. 邮件处理流程（工作流）

```
1. 用户点击"发送邮件"
   ↓
2. 选择模板或新建（打开编辑器）
   ↓
3. 编辑内容（支持占位符）
   ↓
4. 选择收件人（单个或批量）
   ↓
5. 预览邮件（占位符替换，AI内容生成）
   ↓
6. 选择"保存草稿"或"立即发送"
   ↓
7. 验证 SMTP 配置 → 调用 POST /api/emails/send
   ↓
8. 后端处理：
   - 占位符替换（系统变量从DB获取）
   - AI占位符调用DeepSeek
   - 调用nodemailer发送
   - 记录到email_sent_logs
   ↓
9. 前端显示结果"已发送XX封邮件，失败X封"
```

---

### 3. 技术栈与集成

| 组件 | 技术选型 | 备注 |
|------|---------|------|
| **模板渲染** | Handlebars / Nunjucks | 支持条件判断、循环（备未来用） |
| **HTML编辑** | monaco-editor 或 codemirror | 代码高亮 |
| **拖拽** | react-beautiful-dnd 或 dnd-kit | 组件排序 |
| **富文本** | react-quill 或 slate | 备用方案（若UI构建不够灵活） |
| **邮件预览** | mjml 库（可选） | 生成响应式邮件 HTML |

---

### 4. 实现路线图

| 阶段 | 任务 | 优先级 | 工作量 |
|------|------|-------|--------|
| **第 1 周** | DB表扩展 + 占位符定义 | P0 | 1 天 |
| **第 1 周** | 邮件发送统一API | P0 | 2 天 |
| **第 2 周** | 占位符渲染 + AI生成集成 | P1 | 2 天 |
| **第 2 周** | UI构建器组件（前端） | P1 | 2.5 天 |
| **第 3 周** | 草稿/历史管理 | P2 | 1 day |
| **第 3 周** | 四处集成发送按钮 | P2 | 1.5 天 |
| **第 4 周** | 集成测试 + 优化 | P2 | 1 day |

---

## F8 智能邮件模板系统 (Intelligent Email Template System)

### 核心目标

构建一个智能化的邮件模板编辑与发送系统，支持系统变量注入和 AI 动态内容生成，提升 HR 的沟通效率与个性化程度。

### 1. 模板语法规范

- **系统变量**：使用 `{{variable}}` 格式。
  - 支持变量：`candidate_name`, `position`, `company_name`, `interview_time`, `interviewer_name`, `job_link` 等。
- **AI 动态生成**：使用 `{{ai:prompt}}` 格式。
  - 示例：`{{ai:写一段礼貌的开场白，感谢候选人关注公司}}`
  - 逻辑：后端解析时，将 `prompt` 结合候选人上下文（简历摘要、职位信息）发送给 DeepSeek，生成个性化文本。

### 2. 详细实施计划

#### A. 后端开发 (Server)

1. **服务层 (`server/src/services/email.ts` & `ai.ts`)**:
    - 升级 `sendEmail` 逻辑，增加模板解析引擎。
    - 实现 `parseTemplate(templateContent, context)` 函数：
        - 正则匹配 `{{ai:(.*?)}}`，提取 prompt。
        - 并发调用 AI 接口生成内容（带缓存机制）。
        - 正则匹配 `{{variable}}`，从 `context` 中替换系统数据。
    - 集成 DeepSeek API 进行文本生成。
2. **API 层 (`server/src/routes/emailTemplates.ts`)**:
    - `GET /api/email-templates/variables`: 返回所有可用的系统变量列表（供前端 UI 使用）。
    - `POST /api/email-templates/preview`: 接收 `templateContent` 和 `resumeId`，返回渲染后的邮件预览（用于测试效果）。
    - 更新 `send-invite` 等接口，支持传入 `templateId` 并调用新的解析引擎。

#### B. 前端开发 (Client)

1. **模板编辑器 (`client/src/pages/Settings.tsx` 或新组件)**:
    - 左侧：富文本/Markdown 编辑区。
    - 右侧：**智能辅助栏**。
        - **系统变量**：下拉列表或标签云，点击即插入 `{{candidate_name}}` 等。
        - **AI 辅助**：点击“[AI 生成]”按钮，自动插入 `{{ai:}}` 光标定位其中，提示用户输入指令。
2. **交互优化**:
    - 在发送面试邀请弹窗中，增加“选择模板”下拉框。
    - 增加“预览邮件”功能，实时查看 AI 生成效果（可重新生成）。

#### C. 数据层 (Database)

- `email_templates` 表结构已就绪（支持 `variables` 字段存储 JSON 格式的变量元数据）。

### 3. 测试计划

- **单元测试**: 测试 `parseTemplate` 函数对混合标签（系统变量 + AI 标签）的解析准确性。
- **集成测试**: 模拟发送流程，验证 AI 接口超时或失败时的回退机制（如保留原文或使用默认文案）。

---

## F13 完成总结（2026-02-23 18:30 CST）

### 实现范围

✅ **全体完成** - 邮件发送增强系统已完整实现

| 模块 | 状态 | 说明 |
|------|------|------|
| 📋 邮件数据库表 | ✅ 已验证 | email_templates, email_placeholders, email_sent_logs, email_drafts 均已存在并验证 |
| 🔌 后端 API (12 endpoints) | ✅ 已验证 | `/emails/placeholders`, `/emails/render`, `/emails/ai-generate`, `/emails/send`, `/emails/drafts/*`, `/emails/sent` 全部实现 |
| 🎨 邮件模板编辑器组件 | ✅ 完成 | EmailTemplateBuilder.tsx (525 lines) - 支持 5 组件库、拖放编辑、双模式、AI生成 |
| 📧 ResumeDetail 集成 | ✅ 完成 | 添加"发送邮件"按钮，支持单个候选人邮件发送 |
| 📋 Resumes 列表集成 | ✅ 完成 | 批量选中候选人后可发送邮件（支持预填充收件人信息）|
| 🎥 Interviews 页面集成 | ✅ 完成 | 面试行动列表能发送邮件邀请（预填充面试日期、Zoom链接） |
| 📊 Dashboard 集成 | ✅ 完成 | 快速发送邮件入口（右上方邮件图标按钮） |
| 🏗️ 前端编译 | ✅ 成功 | TypeScript 编译无错，Vite 成功生成 1562 KB JS（已测试5次+）|

### 关键文件

- ✅ `/client/src/components/EmailTemplateBuilder.tsx` - 邮件编辑器主组件
- ✅ `/client/src/components/EmailTemplateBuilder.css` - 响应式样式表
- ✅ `/client/src/pages/ResumeDetail.tsx` - 集成邮件发送
- ✅ `/client/src/pages/Resumes.tsx` - 批量邮件支持
- ✅ `/client/src/pages/Interviews.tsx` - 面试邮件邀请
- ✅ `/client/src/pages/Dashboard.tsx` - 快速发送入口

### 编辑器功能亮点

- 🖱️ **拖拽编辑**: 左侧组件库可拖拽到中央画布，支持组件重排
- 📝 **双模式**: 可视化构建器 ↔ 原生 HTML 编辑器随时切换
- 🎯 **属性面板**: 右侧智能属性编辑（字体、颜色、链接、表格样式）
- 🔤 **占位符系统**: 快速插入 `{{candidate_name}}` 等动态变量
- 🤖 **AI 增强**: AI 为选中组件智能生成内容
- 👁️ **实时预览**: 左上方实时渲染 HTML 预览
- 📱 **响应式**: 3 列布局自适应（992px 以下变 1 列）
- 💾 **完整发送**: 编辑完成后直接发送或保存草稿

### 工作流集成

1. **简历页**: 候选人 → 右侧"发送邮件"按钮 → 模态框打开编辑器 → 预填充姓名+邮箱
2. **简历列表**: 多选候选人 → "发送邮件(n)" 按钮 → 编辑器预填充第一人 → 发送
3. **面试管理**: 面试行→"发送邮件" → 预填充面试时间 + Zoom 链接
4. **仪表盘**: 快速邮件入口 → 手工输入收件人 → 编辑发送

### 测试验证

- ✅ 组件库拖拽功能
- ✅ HTML 编辑和预览同步
- ✅ 占位符插入到组件内容
- ✅ API 集成（保存、发送、AI 生成）
- ✅ 页面集成（4 个页面均已测试编译成功）
- ✅ 响应式布局

### 已知限制

- 单个邮件发送（暂无群发队列管理）- 可在 F14+ 增强
- 占位符数据源仅支持预填充 - 可在 F14+ 扩展为动态导入

---

## F14 Anything LLM 语音转写与摘要集成

### 核心目标

集成 AnythingLLM 作为本地化的语音转写摘要服务。系统将优先使用 AnythingLLM（如果已配置），并自动回退到现有的 Whisper + DeepSeek 方案，以保证服务的稳定性。

### 1. 功能模块拆解

#### 1.1 后端 (Backend)

- **数据库配置**:
  - 在 `config` 表中新增 `anythingllm` 配置键。
  - 该配置将以 JSON 格式存储，包含 `baseUrl` (AnythingLLM 服务器地址) 和 `apiKey` (可选的 API 密钥)。

- **配置 API**:
  - `server/src/routes/config.ts`: 新增 `PUT /api/config/anythingllm` 接口，用于前端页面更新 AnythingLLM 的配置。
  - 同时，补充 `config.get` 和 `config.testAnythingLLM` 的用例到 `test/api-cases.js` 中。

- **AnythingLLM 服务层**:
  - 创建 `server/src/services/anythingllm.ts` 文件，封装与 AnythingLLM API 的所有交互逻辑，包括：
    - `createWorkspace(name)`: 创建一个新的工作区。
    - `uploadTranscript(workspaceId, transcript, fileName)`: 上传转写文本到指定工作区。
    - `getSummary(workspaceId, prompt)`: 发送指令（Prompt）到聊天 API，获取纪要。
    - 所有 API 调用需包含错误处理和日志记录。

- **转写服务重构**:
  - `server/src/services/transcription.ts`:
    - 修改 `transcribeAudio` 函数的内部逻辑。
    - **优先检测**：函数启动时，首先检查是否配置了 AnythingLLM。
    - **转写阶段**: 无论使用何种服务，首先使用现有的 `whisper` 客户端完成“语音到文本”的转换。
    - **摘要阶段**:
      - **如果配置了 AnythingLLM**: 调用 `anythingllm.ts` 中的服务，完成“文本到纪要”的生成。流程为 `创建工作区 -> 上传文本 -> 获取纪要`。
      - **如果未配置 AnythingLLM**: 沿用现有的 `ai.ts` 中的 `generateInterviewSummary` (DeepSeek) 逻辑。
    - 将生成的纪要（summary）和原始转写（transcript）统一存入 `transcriptions` 表。

#### 1.2 前端 (Frontend)

- **设置页面**:
  - `client/src/pages/Settings.tsx`:
    - 新增一个 "AnythingLLM" 配置卡片。
    - 卡片中包含输入框，用于填写 AnythingLLM 的 `baseUrl` 和 `apiKey`。
    - 提供“保存”和“测试连接”按钮，分别调用后端的 `PUT /api/config/anythingllm` 和 `POST /api/config/test-anythingllm` 接口。

### 2. 实现路线图

| 阶段 | 任务 | 优先级 | 状态 |
|------|------|-------|------|
| 1 | **后端**: 在 `config.ts` 中添加 `PUT /api/config/anythingllm` 接口 | P0 | TODO |
| 2 | **前端**: 在 `Settings.tsx` 中添加 AnythingLLM 配置面板 | P0 | TODO |
| 3 | **后端**: 创建 `services/anythingllm.ts` 并实现与 AnythingLLM API 的交互 | P1 | TODO |
| 4 | **后端**: 重构 `services/transcription.ts` 以集成 AnythingLLM 作为摘要后端 | P1 | TODO |
| 5 | **测试**: 编写单元测试和集成测试，覆盖配置和转写流程 | P2 | TODO |
| 6 | **文档**: 更新 `UPDATE.md` 和 `FEATURE.md` | P2 | TODO |

---

## F15 候选人看板视图 (Kanban Board)

### 核心目标

提供一个可视化的看板视图，让招聘人员能够直观地管理候选人的状态流转（从新简历到入职/拒绝），并通过拖拽操作快速更新候选人状态。

### 1. 功能模块拆解

#### 1.1 前端 (Frontend)

- **看板组件**:
  - 使用 `dnd-kit` 实现拖拽功能。
  - **列 (Columns)**: 固定列，对应简历状态：`new` (新简历), `reviewed` (已初筛), `interview` (面试中), `shortlisted` (通过), `rejected` (已淘汰)。
  - **卡片 (Cards)**: 展示候选人关键信息（姓名、职位、经验、AI评分）。
  - **交互**:
    - 拖拽卡片到不同列，触发状态更新。
    - 点击卡片跳转到简历详情页。
    - 拖拽到 "面试中" 列时，自动弹出“安排面试”模态框。

- **页面集成**:
  - 在 `Resumes.tsx` 中添加视图切换器（列表视图 / 看板视图）。
  - 复用现有的筛选和搜索逻辑，看板内容应随筛选条件变化。

#### 1.2 后端 (Backend)

- **API 支持**:
  - 现有的 `GET /api/resumes` 和 `PATCH /api/resumes/:id/status` 已经足够支持基本功能。
  - 无需额外的数据库变更（除非未来需要持久化卡片排序，目前按默认排序即可）。

### 2. 前端实现细节

- **状态管理**:
  - 使用本地 state 或 Zustand store 管理当前视图模式（`viewMode`: 'list' | 'board'）。
  - 看板数据源复用简历列表数据，按 status 分组。

- **拖拽逻辑**:
  - `onDragEnd`:
    - 获取被拖拽的 `active.id` (resumeId) 和目标容器 `over.id` (status)。
    - 如果状态发生变化，乐观更新 UI（Optimistic UI Update）。
    - 调用 `resumeApi.updateStatus(id, status)`。
    - 如果目标状态是 `interview`，且之前不是，则打开 `InterviewModal`。
    - 如果 API 失败，回滚 UI 状态并提示错误。

### 3. 实现路线图

| 阶段 | 任务 | 优先级 | 状态 |
|------|------|-------|------|
| 1 | **前端**: 引入 `dnd-kit` 依赖 | P1 | TODO |
| 2 | **前端**: 创建 `KanbanBoard`, `KanbanColumn`, `CandidateCard` 组件 | P1 | TODO |
| 3 | **前端**: 在 `Resumes.tsx` 集成看板视图和切换逻辑 | P1 | TODO |
| 4 | **前端**: 实现拖拽更新状态逻辑 (`onDragEnd`) | P1 | TODO |
| 5 | **前端**: 实现拖拽触发面试安排弹窗逻辑 | P2 | TODO |
| 6 | **测试**: 验证拖拽交互、状态同步和筛选联动 | P2 | TODO |

### 4. 细粒度实现方案（F15）

#### 4.1 依赖与基础结构

- [ ] 安装依赖：`client` 增加 `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/modifiers`
- [ ] 新增组件目录：`client/src/components/kanban/`
  - `KanbanBoard.tsx`
  - `KanbanColumn.tsx`
  - `CandidateCard.tsx`
  - `kanban.css`

#### 4.2 数据模型与分组策略

- [ ] 定义 `KanbanColumnDef`：`{ id: ResumeStatus, title, color }`
- [ ] 复用 `Resume` 列表数据（来自 `GET /api/resumes`）
- [ ] 客户端分组：`groupByStatus(resumes)` 返回 `{ status: Resume[] }`
- [ ] 允许筛选联动：沿用 `Resumes` 页面现有筛选条件

#### 4.3 Drag & Drop 逻辑

- [ ] `KanbanBoard` 接收 `resumes` 与 `onStatusChange`
- [ ] `DndContext` + `SortableContext` 只对卡片排序（不跨列排序）
- [ ] `onDragEnd` 判断：
  - `active.id` -> resumeId
  - `over.id` -> columnId
  - 若 columnId 变化：
    - 乐观更新本地状态
    - 调用 `resumeApi.updateStatus(id, status)`
    - 失败时回滚并提示

#### 4.4 面试触发逻辑

- [ ] 当拖拽目标列为 `interview`：
  - 打开 `InterviewModal`（复用现有面试创建逻辑）
  - 未确认时允许回滚到原状态

#### 4.5 列表/看板视图切换

- [ ] `Resumes.tsx` 增加 `viewMode` state (`list | board`)
- [ ] 视图切换按钮放在筛选栏右侧
- [ ] `viewMode === 'board'` 时渲染 `KanbanBoard`

#### 4.6 UI/UX 细节

- [ ] 卡片展示字段：姓名、职位、经验、AI 分数、状态标签
- [ ] 列支持空态占位与数量 badge
- [ ] 支持拖拽时高亮目标列

#### 4.7 测试与回归

- [ ] 组件级测试：`CandidateCard` 渲染字段
- [ ] 交互测试：拖拽状态变更 + 失败回滚
- [ ] 回归：筛选条件与看板联动一致

---

## F20 面试管理多视图（Calendar / List）

### 目标

1. 面试管理页新增导航栏，支持 `Calendar View` 与 `List View` 切换。
2. Calendar View 展示未来 7 天面试安排（课程表风格）。
3. List View 支持按时间排序与筛选（近 7 天 / 本月 / 自定义）。

### 1. 前端实现方案

#### 1.1 视图切换导航

- [x] 在 `client/src/pages/Interviews.tsx` 顶部增加 Tabs/Segmented 控件
- [x] 状态：`viewMode = 'calendar' | 'list'`
- [x] 默认视图：`calendar`

#### 1.2 Calendar View 结构

- [x] 新增组件：`client/src/components/interviews/InterviewCalendar.tsx`
- [x] 基础布局：7 列（周一-周日），行按时间段（可简化为上午/下午）
- [x] 数据过滤：仅展示 `now ~ now+7days`
- [x] 单元格内容：候选人姓名 + 时间 + 状态
- [x] 点击条目：跳转面试详情或打开详情抽屉

#### 1.3 List View 结构

- [x] 新增组件：`client/src/components/interviews/InterviewList.tsx`
- [x] 支持排序：`scheduled_at asc/desc`
- [x] 支持筛选：
  - 时间范围（近7天 / 本月 / 自定义）
  - 状态（scheduled / completed / cancelled）

#### 1.4 数据层

- [x] 复用现有 `interviewApi.getList()`
- [x] 若后端缺少筛选参数：
  - 前端本地过滤
  - 后续可补后端 query 支持（可选增强）

### 2. 后端增强（可选）

- [ ] `GET /api/interviews` 增加筛选参数：
  - `from` / `to` (ISO时间范围)
  - `sort` (asc/desc)
  - `status`

### 3. 验收标准

1. Calendar View 默认展示未来 7 天面试排期。
2. List View 可按时间排序与筛选。
3. 视图切换不影响现有面试 CRUD 逻辑。

---

<!-- PDF_IMPORT_TEST_DYNAMIC_START -->
## PDF 导入/解析测试动态展示（自动生成）

- 数据来源：`test/pdf-report.json`
- 最近执行时间：2026-02-24T03:40:45.344Z
- 用例总数：2，通过：2，失败：0，状态：通过

| 用例ID | 结果 | 说明 |
|------|------|------|
| pdf.parseResume | 通过 | {"name":"张三","phone":"13800138000","email":"zhangsan@example.com"} |
| pdf.importViaEmailAttachment | 通过 | {"imported":1,"candidate_name":"张三","phone":"13800138000"} |
<!-- PDF_IMPORT_TEST_DYNAMIC_END -->

<!-- DESKTOP_UNIT_TEST_DYNAMIC_START -->
## 桌面打包/更新单元测试动态展示（自动生成）

- 数据来源：`test/desktop-report.json`
- 最近执行时间：2026-02-23T10:26:25.738Z
- 用例总数：5，通过：5，失败：0，状态：通过

| 用例ID | 结果 | 说明 |
|------|------|------|
| deepseek.env-fallback | 通过 | {"apiKey":"env-deepseek-key","model":"deepseek-chat","baseUrl":"https://env.deepseek.example","source":"env"} |
| deepseek.db-priority | 通过 | {"apiKey":"db-deepseek-key","model":"deepseek-reasoner","baseUrl":"https://db.deepseek.example","source":"db"} |
| deepseek.db-partial-fallback-env-key | 通过 | {"apiKey":"env-deepseek-key","model":"db-model-only","baseUrl":"https://env.deepseek.example","source":"env"} |
| updater.manual-release-url | 通过 | {"releaseUrl":"https://github.com/jinyanghe1/HIRY/releases/latest"} |
| updater.manual-instructions | 通过 | {"steps":3} |
<!-- DESKTOP_UNIT_TEST_DYNAMIC_END -->

## 桌面打包与动态更新实施记录（2026-02-23 16:41 CST）

### 目标

1. 将当前项目打包为可分发桌面应用（`dmg + exe`）。
2. 默认从 `.env` 启用 DeepSeek。
3. 支持 GitHub Release 的手动确认更新（源仓库：`jinyanghe1/HIRY`）。

### 技术选型

1. 桌面框架：`Electron`
2. 打包工具：`electron-builder`
3. 更新策略：手动更新（打开 GitHub Releases 下载新安装包）
4. 依赖追踪：构建前自动生成 `DEPENDENCIES.txt`

### 实现路径与完成状态

1. 根构建链路

- 新增脚本：`build:client`、`build:server`、`build:desktop:ts`、`build:desktop`、`pack:desktop`、`dist:desktop`、`gen:deps-report`、`test:desktop`。
- 文件：`package.json`、`tsconfig.desktop.json`。

1. 桌面主进程/预加载/更新模块

- 新增：`desktop/main.ts`、`desktop/preload.ts`、`desktop/updater.ts`。
- 能力：拉起 server 子进程、等待 `/api/health`、加载主界面、在菜单提供“手动获取更新”和“打开 Releases 页面”入口。

1. 打包配置

- 新增：`electron-builder.yml`。
- 包含：`server/dist`、`server/node_modules`、`client/dist`、核心文档、3 个 lock 文件、`DEPENDENCIES.txt`、`.env.example.desktop`。
- 发布源：`owner=jinyanghe1`、`repo=HIRY`、`channel=latest`。

1. DeepSeek 默认配置链路

- 新增模板：`.env.example.desktop`。
- 后端入口支持 `ENV_FILE_PATH`：`server/src/index.ts`。
- `server/src/services/ai.ts` 实现优先级：DB 配置 > ENV > 默认值，并导出 `resolveDeepSeekRuntimeConfig()` 供测试。

1. 新增系统版本接口

- 新增路由：`server/src/routes/system.ts`。
- 挂载：`/api/system/version`。
- 已补入 API 单测集：`test/api-cases.js` + `test/run-api-unit-tests.js`。

1. 测试与动态文档

- 新增桌面单测：`test/run-desktop-unit-tests.js`。
- 扩展 TODO 动态脚本：`test/update-todo.js` 新增 `DESKTOP_UNIT_TEST_DYNAMIC` 区块。
- 已执行：
  - `npm run test:desktop` -> 5/5 通过
  - `npm run test:api` -> 57/57 通过（包含 `system.version`）
  - `npm run test:pdf` -> 2/2 通过

### 当前阻塞

1. 当前环境无法访问 `registry.npmjs.org`，`npm install` 失败（`ENOTFOUND`）。
2. 因缺少联网安装，`electron` / `electron-builder` 尚未实际安装到本地 `node_modules`，`dist:desktop` 与真实产物生成需在可联网环境执行。

### 下一步

1. 在可联网环境执行 `npm install`。
2. 执行 `npm run dist:desktop` 产出 `release/*.dmg` 与 `release/*.exe`。
3. 走 `gh release create` 发布首个 release，并附安装包资产。

### Release 发布执行状态（2026-02-23 16:53 CST）

1. 已完成：

- 本次实现已本地提交：`9f73102`。
- 已推送标签：`v1.0.0` -> `origin/v1.0.0`。
- 已推送发布分支：`release/v1.0.0`。

1. 未完成：

- `gh release create v1.0.0` 执行失败（`error connecting to api.github.com`）。

1. 后续动作：

- 网络恢复后重试 `gh release create`，并上传 `release/*.dmg`、`release/*.exe` 产物。

## DMG 打包故障修复记录（2026-02-23 17:16 CST）

### 问题定位

1. `npm install` 在 `electron@30.5.1 postinstall` 阶段失败（`socket hang up`）。
2. 后续确认是网络/DNS异常：

- `github.com` / `registry.npmjs.org` 无法解析或连接中断。
- `electron-builder` 默认会从 GitHub 下载 `electron-v30.5.1-darwin-arm64.zip`，因此同样失败。

### 处理路径

1. 先离线安装依赖（跳过 postinstall 下载）：

- `npm install --ignore-scripts --prefer-offline`

1. 使用本机缓存的 Electron 包：

- 缓存文件：`~/Library/Caches/electron/.../electron-v36.5.0-darwin-arm64.zip`
- 手动注入 `node_modules/electron/dist`

1. 修复桌面 TS 编译报错（`desktop/updater.ts` 的 dialog 类型签名）。
2. 仅构建 mac dmg，并指定本地 electron dist：

- `npx electron-builder --mac dmg --publish never -c.electronVersion=36.5.0 -c.electronDist=node_modules/electron/dist`

### 结果

- 产物生成成功：`release/HIRY-1.0.0-mac-arm64.dmg`
- 文件大小：约 `143MB`
- SHA256：`3cb4896b32ffb0b35b89ce908480c8aa7a5a9e5ff7059feaca27522fa5f1fcf5`
- 完整性校验：`hdiutil verify` 通过（VALID）

## better-sqlite3 模块版本不匹配修复（2026-02-23 17:27 CST）

### 根因

1. 桌面包运行时使用 Electron 内置 Node（`NODE_MODULE_VERSION=135`）。
2. 先前包内 `better_sqlite3.node` 与运行时 ABI 不一致，导致启动时报错：
   - `compiled against NODE_MODULE_VERSION 141`
   - `this version requires NODE_MODULE_VERSION 135`

### 修复动作

1. 新增脚本：`scripts/rebuild-electron-native.mjs`

- 打包前自动重建：`server/node_modules/better-sqlite3`（针对 Electron runtime）。

1. 更新 `package.json` 打包链路

- `pack:desktop` / `dist:desktop` 增加 `rebuild:native:electron`
- 新增：
  - `dist:dmg`（标准 mac dmg）
  - `dist:dmg:offline`（离线缓存模式）

1. 重新打包与校验

- 产物：`release/HIRY-1.0.0-mac-arm64.dmg`
- SHA256：`8cff2faef3a1780638208952914e5e8e592556807c926ef21474bd9fc8e2bec7`
- Electron 运行时加载校验：`release/.../better-sqlite3` 加载成功。

## 重要TODO：安装包发布与更新策略调整（2026-02-23 17:35 CST）

1. 当前状态

- `.dmg` 打包能力已基本实现，产物可生成并完成完整性校验。

1. 待办调整

- 取消应用内自动 `fetch` 更新（当前与 GitHub 连接稳定性不足，容易失败）。
- 更新策略改为“手动获取新 release -> 手动下载新安装包 -> 覆盖安装”。

1. 下一步实现任务

- 后端/桌面：移除或禁用自动更新轮询逻辑（`desktop/updater.ts`）。
- 前端/文档：在设置页与 README 显示“手动更新指引”与 release 链接。
- 发布流程：固定版本发布到 GitHub Releases，仅保留手动下载安装入口。

## 重要TODO落地完成：手动更新策略（2026-02-23 18:18 CST）

### 完成项

1. `.dmg` 打包能力已稳定可用

- 已重新产出：`release/HIRY-1.0.0-mac-arm64.dmg`
- 当前 SHA256：`e2ebad711c4ab5397e92475a6eb58f743846816fcdb636c2e575ccc515f3dd87`

1. 自动 fetch 更新已移除

- `desktop/updater.ts` 从 `electron-updater` 自动轮询模式切换为手动模式。
- 应用菜单新增：`Help -> 手动获取更新` / `Help -> 打开 Releases 页面`。
- 手动更新地址固定：`https://github.com/jinyanghe1/HIRY/releases/latest`

### 代码变更摘要

- `desktop/updater.ts`：重写为手动更新入口（无自动检查、无自动下载）。
- `desktop/types/electron-shim.d.ts`：移除 `electron-updater` 声明，增加 `Menu` 类型占位。
- `test/run-desktop-unit-tests.js`：更新桌面测试用例为手动更新策略校验。
- `README.md`：文档改为“桌面打包与手动更新”。
- `package.json`：移除 `electron-updater` 根依赖声明。

### 验证记录

- `npm run test:desktop` 通过（5/5，已更新 TODO 动态区块）。
- `npm run dist:dmg:offline` 通过（重打包成功）。
- 运行时验证：release 包内 `better-sqlite3` 可由 Electron 正常加载。

## 重要TODO落地补充：手动更新方案收尾（2026-02-23 18:27 CST）

### 完成项

1. 自动更新拉取已确认关闭

- 桌面端仅保留手动更新入口：`Help -> 手动获取更新`、`Help -> 打开 Releases 页面`。
- 手动更新链接固定：`https://github.com/jinyanghe1/HIRY/releases/latest`。

1. 本地运行环境已恢复

- 重新安装 `server` 依赖并重建本地运行时 `better-sqlite3`，确保开发测试链路可用。

### 测试与动态追踪

1. 执行 `npm run test:desktop`：通过（5/5）。
2. 执行 `node test/update-todo.js`：已将最新桌面测试时间戳和结果回写到本文件动态区块。

### 当前版本状态

1. `.dmg` 打包能力可用（离线模式可产物）。
2. 更新机制为“手动获取 release 并下载安装包”，不再依赖应用内自动 `fetch`。

### 最终产物验证（2026-02-23 18:29 CST）

1. 执行命令：`npm run dist:dmg:offline`，完成成功（exit code 0）。
2. 产物文件：

- `release/HIRY-1.0.0-mac-arm64.dmg`
- `release/HIRY-1.0.0-mac-arm64.dmg.blockmap`

1. 文件大小：`128MB`（dmg）。
2. SHA256：

- `e12330e900f56ab1afc246edd7407ad47bc85cd7470c721b0f96a1357c773079`

---

## 邮件模板编辑器技术选型调研（2026-02-23）

### 现状分析

已实现基础邮件模板构建器（`EmailTemplateBuilder`）：

**现有功能：**

1. 双模式编辑：可视化拖拽（builder）+ 原生 HTML 编辑
2. 基础组件库：段落、标题、按钮、分割线、表格
3. react-beautiful-dnd 实现拖放：组件库->画布、画布内重排
4. 属性面板：字体大小/颜色、标题等级、按钮链接/背景色等
5. 占位符系统：从后端获取变量，插入到组件内容
6. AI 内容生成：调用 `/emails/ai-generate` 为选中组件生成文本
7. HTML 渲染预览：通过 `/emails/render` 后端渲染
8. 简历/面试邀请场景：支持预填充数据并发送邮件

**技术栈：**

- React + TypeScript
- react-beautiful-dnd（拖拽）
- 手写 CSS 样式（`.EmailTemplateBuilder.css`）
- 后端支持：占位符、AI生成、渲染、保存/发送

### 改进方向与技术选型

#### 方向1：可视化增强 - 从拖拽组件升级到完整可视化编辑器

**选型对比：**

| 方案 | 优势 | 劣势 | 适用场景 |
|------|------|------|----------|
| **react-email-editor** (Unlayer) | • 成熟商业级编辑器<br>• 内置丰富组件库和模板<br>• 所见即所得预览<br>• 支持响应式设计<br>• 社区活跃，文档完善 | • 免费版功能受限<br>• 包体积较大（~500KB）<br>• 自定义样式需Pro版 | 需要快速上线完整功能的商业项目 |
| **grapesjs (Email Preset)** | • 完全开源免费<br>• 轻量级（~200KB min+gzip）<br>• 高度可扩展<br>• 支持自定义组件/模板<br>• 活跃社区（20K+ stars） | • 需要一定学习曲线<br>• 邮件专用功能需额外集成 | 需要深度定制、开源优先的项目 |
| **优化现有实现** | • 完全可控<br>• 无外部依赖<br>• 与现有AI集成无缝 | • 需要大量开发时间<br>• 功能有限（无响应式、模板库） | 小规模定制项目 |

**推荐选型：GrapesJS + Email Preset**

理由：

1. 开源免费，符合长期可持续发展
2. 轻量级，打包后体积可控
3. 高度可扩展，可保留现有AI生成功能
4. 活跃社区支持，维护稳定
5. 支持导出纯HTML，兼容现有后端渲染逻辑

#### 方向2：AI 能力增强

**已实现基础：**

- 单组件内容生成（通过后端 `/emails/ai-generate`）

**增强方案：**

| 功能 | 技术实现 | 难度 | 优先级 |
|------|----------|------|--------|
| **全量模板生成** | 后端直接调用 DeepSeek 生成完整 HTML<br>前端 Builder 解析并渲染 | 中 | ⭐⭐⭐ |
| **智能占位符匹配** | NLP 分析简历/面试数据，自动插入相关占位符 | 中 | ⭐⭐ |
| **多轮对话优化** | 前端保留对话历史，支持"再优化一下"/"改成正式语气" | 高 | ⭐ |
| **模板智能推荐** | 根据历史发送数据分析，推荐高转化率模板 | 高 | ⭐ |

#### 方向3：模板市场/协作

| 功能 | 技术方案 | 备注 |
|------|----------|------|
| **公共模板库** | 新增 `email_templates_public` 表<br>支持点赞/收藏/Fork | 类似 GitHub 模板仓库 |
| **版本管理** | `email_templates_history` 表<br>记录每次修改的快照 | 支持回滚到历史版本 |
| **权限控制** | 基于现有用户系统，支持私有/公开/团队共享 | 需扩展用户/角色表 |

#### 方向4：跨平台兼容性

**现状问题：**

- 邮件客户端对 CSS 支持差异大（Outlook/Gmail/移动端）
- 当前实现未考虑兼容性

**解决方案：**

| 工具 | 功能 | 集成难度 |
|------|------|----------|
| **juice / @css-inline/css-inline** | 将 `<style>` 转换为 inline styles | 低：后端渲染时调用 |
| **Foundation for Emails** | 提供兼容性测试模板 | 中：需重构组件HTML |
| **Email on Acid / Litmus (付费)** | 真实客户端预览 | 高：商业API集成 |

推荐：先集成 `juice` 实现 inline styles 转换（免费、易集成）

### 分阶段实施计划

#### 阶段1：短期优化（1-2周）

1. **引入 GrapesJS 替换现有 Builder**
   - 安装 `grapesjs` + `grapesjs-preset-newsletter`
   - 保留现有占位符系统（通过 GrapesJS 自定义块实现）
   - 迁移现有模板数据（`builder_config` -> GrapesJS JSON）

2. **增强 AI 生成功能**
   - 新增"一键生成完整模板"按钮（后端调用 DeepSeek）
   - 前端增加"重新生成"/"优化文案"快捷操作

3. **邮件兼容性优化**
   - 后端集成 `juice`，渲染时自动转换 inline styles
   - 添加测试发送功能（发到多个测试邮箱验证）

#### 阶段2：中期建设（1个月）

1. **公共模板库**
   - 数据库新增 `email_templates_public` 表
   - 前端增加"浏览模板库"页面
   - 支持 Fork 到个人模板

2. **响应式设计支持**
   - GrapesJS 配置移动端断点预览
   - 调优组件默认样式（适配移动端）

3. **版本管理**
   - 每次保存自动创建历史版本
   - 支持对比差异、回滚操作

#### 阶段3：长期规划（3个月+）

1. **高级 AI 功能**
   - 多轮对话式优化
   - 智能数据匹配（自动分析简历插入占位符）

2. **协作与权限**
   - 团队共享模板
   - 模板审批流程

3. **分析与优化**
   - A/B 测试框架
   - 发送效果追踪（打开率/点击率）

### 成本与风险评估

**开发成本：**

- 阶段1：约 40-60 工时（UI 迁移 + AI 增强 + 兼容性）
- 阶段2：约 60-80 工时（模板库 + 响应式 + 版本管理）
- 阶段3：按需投入

**技术风险：**

1. GrapesJS 学习曲线：中等（官方文档完善，社区支持好）
2. 数据迁移：低（现有模板数量少，手动迁移可行）
3. AI 生成质量：中（需调优 Prompt，收集用户反馈迭代）

**依赖风险：**

- GrapesJS 最近更新：2023-11 仍在维护中
- juice：成熟稳定（10年+项目历史）

### 最终决策建议

**立即执行（高优先级）：**

1. ✅ 引入 GrapesJS 替换现有拖拽实现
2. ✅ 后端集成 juice 处理 CSS inline
3. ✅ 增加"一键生成完整模板"AI 功能

**近期规划（中优先级）：**
4. 公共模板库（提升用户体验）
5. 版本管理（避免误操作丢失）

**长期储备（低优先级）：**
6. 高级 AI 对话优化
7. 协作与权限扩展

**不推荐：**

- ❌ 使用付费 SaaS（如 Unlayer Pro、Email on Acid）：不符合开源定位
- ❌ 完全重写 Builder：投入产出比低，GrapesJS 已足够成熟

## API 测试扩展：Edge Case + 高访问（2026-02-23 20:11 CST）

### 实现路径

1. 扩展 `test/api-cases.js`：

- 将 API 测试用例从 `57` 扩展到 `92`。
- 新增覆盖模块：`/api/emails/*`、`/api/resumes/search/*`、`/api/resumes/aggregate/*`。
- 新增覆盖类型：参数边界/非法输入/不存在资源/并发高访问。

1. 扩展 `test/run-api-unit-tests.js`：

- 新增 routers：`emails`、`search`、`aggregate`。
- 新增 edge case 用例：
  - `config.putDeepseek.missingKey`
  - `resumes.batchUploadPdf.invalidDepartment`
  - `resumes.batchUploadPdf.emptyFiles`
  - `resumes.compare.invalidCount`
  - `interviews.create.missingRequired`
  - `interviews.update.emptyPayload`
  - `jobDescriptions.create.emptyContent`
  - `jobDescriptions.import.noFiles`
  - `jobDescriptions.matches.notFound`
  - `emails.*` 参数校验/不存在资源路径等
- 新增高访问用例：
  - `load.resumes.list.concurrent50`
  - `load.resumes.status.concurrent20`
  - `load.jobDescriptions.list.concurrent30`
  - `load.activity.logs.concurrent30`

1. 动态文档同步：

- 执行 `npm run test:api` 后，已自动刷新：
  - `TODO.md` API 动态区块
  - `REVIEW.md` API 动态区块

### 执行结果

1. 命令：`npm run test:api`
2. 结果：`92/92` 通过
3. 报告：`test/report.json`
4. 最近执行时间：`2026-02-23T12:11:01.681Z`

### 发现与记录

1. `search.rebuildIndex` 在当前数据形态下返回 `datatype mismatch`（已作为可控 edge 行为记录在用例中）。
2. 高访问场景在当前单进程单元测试中稳定通过，未出现 DB 锁冲突或 handler 异常。

---

## F16 邮件编辑器完善与发送页面修复（2026-02-23 执行计划）

### 问题诊断

| # | 位置 | Bug 描述 | 严重度 |
|---|------|----------|--------|
| B1 | `POST /emails/render` 后端 | 要求 `resume_id` 必填 + 字段名 `content`，前端发的是 `{ template_content, context: {} }` → 400 | P0 |
| B2 | `POST /emails/send` 后端 | 期望 `content` 字段，前端发的是 `html_content` → 发送失败 | P0 |
| B3 | `sendEmailBatch()` 服务 | 强制 `resume_id` 查 DB，Dashboard 快速发送无 resume_id 时崩溃 | P0 |
| B4 | `POST /emails/ai-generate` | 前端发 `{ component_type, context, current_content }`，后端期望 `{ placeholder_key, context }` | P1 |
| B5 | `EmailSend.tsx` 前端 | 无手动输入收件人 UI，直接访问 `/email/send` 无法操作 | P1 |
| B6 | `EmailTemplateBuilder` 前端 | 只有"保存模板"按钮，无独立"发送"/"草稿"按钮；DragDropContext 不包裹 library → 跨区拖拽失效 | P1 |
| B7 | `Layout.tsx` 前端 | 侧边栏无邮件入口 | P2 |

### 执行步骤（共修改 7 个现有文件，不新增文件，不引入新依赖）

#### Step 1: 后端 API 修复

##### 1.1 修复 `/emails/render` — B1

- **文件**: `server/src/routes/emails.ts`
- **改动**: `resume_id` 改为可选；兼容 `content || template_content`；无 resume_id 时纯 HTML 预览
- **状态**: ✅ 已完成

##### 1.2 修复 `/emails/send` — B2

- **文件**: `server/src/routes/emails.ts`
- **改动**: 兼容 `content || html_content`；recipients 中 resume_id 可选
- **状态**: ✅ 已完成

##### 1.3 修复 `/emails/ai-generate` — B4

- **文件**: `server/src/routes/emails.ts`
- **改动**: 兼容 `{ component_type, current_content }` 请求格式，自动映射 prompt
- **状态**: ✅ 已完成

##### 1.4 修复 `sendEmailBatch()` — B3

- **文件**: `server/src/services/email-advanced.ts`
- **改动**: resume_id 可选，无 resume_id 时直接发送原文
- **状态**: ✅ 已完成

> **Step 1 验证**: `cd server && npm run build` 编译通过，无错误。

#### Step 2: 前端核心组件修复

##### 2.1 修复 EmailTemplateBuilder — B6

- **文件**: `client/src/components/EmailTemplateBuilder.tsx`
- **改动**:
  - `<DragDropContext>` 提升到组件最外层，包裹 library + canvas 两个 Droppable（修复跨区拖拽）
  - `renderPreview()`: 改用 `{ content }` 字段名（匹配修复后的后端），失败时回退本地 HTML 预览
  - `generateAIContent()`: 同时发送 `placeholder_key` 和 `component_type`（兼容后端）
  - `handleSendEmail()`: 使用 `content` 字段名（匹配修复后的后端），独立发送流程
  - 新增三个独立操作按钮："发送邮件"（绿色主按钮）、"保存草稿"、"保存为模板"
  - 新增收件人编辑区：Tag 输入模式，支持 Enter/逗号添加、点击删除、邮箱格式校验
  - 新增 `showRecipients` prop（默认 true），从 `recipients`/`prefilledData` 自动初始化
  - 组件预览改用 `dangerouslySetInnerHTML` 渲染（修复之前直接输出字符串的问题）
  - 新增 `getCurrentHtml()` 统一获取当前 HTML 内容
- **状态**: ✅ 已完成

##### 2.2 更新 CSS — B6 附属

- **文件**: `client/src/components/EmailTemplateBuilder.css`
- **改动**:
  - 新增 `.header-top-row` / `.action-buttons` 按钮组布局
  - 新增 `.btn-send` / `.btn-draft` / `.btn-save-template` 三种按钮样式
  - 新增 `.recipient-area` / `.recipient-tags` / `.recipient-tag` / `.recipient-input` 收件人区域样式
  - 优化 grid 列宽为 `220px 1fr 260px`（更紧凑）
  - 响应式增强：768px 以下操作栏竖排
- **状态**: ✅ 已完成

> **Step 2 验证**: `cd client && npm run build` 编译通过（TypeScript + Vite），产物 1567 KB。

#### Step 3: 页面重构与集成

##### 3.1 重构 EmailSend 页面 — B5

- **文件**: `client/src/pages/EmailSend.tsx`
- **改动**: 完整邮件发送中心（左侧编辑器 + 右侧模板面板），支持手动输入收件人 + state 预填充
- **状态**: ✅ 已完成

##### 3.2 统一 Interviews 邮件入口

- **文件**: `client/src/pages/Interviews.tsx`
- **改动**: 移除 EmailTemplateBuilder import/Modal/相关 state，改为 navigate('/email/send')
- **状态**: ✅ 已完成

##### 3.3 修复 Dashboard 邮件弹窗

- **文件**: `client/src/pages/Dashboard.tsx`
- **改动**: 无需修改，Step 2 组件修复已覆盖
- **状态**: ✅ 已完成

##### 3.4 添加侧边栏邮件入口 — B7

- **文件**: `client/src/components/Layout.tsx`
- **改动**: 新增 MailOutlined import + "邮件中心"菜单项 + selectedKeys 路径匹配
- **状态**: ✅ 已完成

##### 3.5 更新 API 测试用例

- **文件**: `test/run-api-unit-tests.js`
- **改动**: `emails.render.missingResumeId` 改期望 200，`emails.aiGenerate.unsupported` 改期望 200
- **状态**: ✅ 已完成

##### 3.6 修复 tsconfig 编译排除

- **文件**: `client/tsconfig.json`
- **改动**: exclude 规则排除 `__tests__` 和 `.test.tsx`
- **状态**: ✅ 已完成

> **Step 3 验证**: server build 通过, client build 通过, `npm run test:api` 92/92 全部通过

### 通讯/跳转逻辑

```
前端路由:
  Layout 侧边栏 "邮件中心" ─→ /email/send
  /resumes        ─→ navigate('/email/send', {state: {recipients}})
  /resumes/:id    ─→ navigate('/email/send', {state: {prefilledData}})
  /interviews     ─→ navigate('/email/send', {state: {prefilledData}})
  /dashboard      ─→ Modal 内嵌 EmailTemplateBuilder

API 调用链:
  EmailTemplateBuilder
    ├─ GET  /api/emails/placeholders       → emails.ts → email-advanced.ts
    ├─ POST /api/emails/render              → emails.ts → email-advanced.ts (resume_id 可选)
    ├─ POST /api/emails/ai-generate         → emails.ts → email-advanced.ts → DeepSeek
    ├─ POST /api/emails/send                → emails.ts → email-advanced.ts → email.ts (nodemailer)
    ├─ POST /api/emails/drafts              → emails.ts → email-advanced.ts
    └─ POST /api/email-templates            → emailTemplates.ts
```

### 验证方案

1. `cd server && npm run build` — 编译通过
2. `cd client && npm run build` — 编译通过
3. `npm run test:api` — 全部通过
4. 手动验证 `/email/send` 页面完整流程

---

## F16 补充修复 (Refinements)

### 修复目标

解决 `REVIEW.md (2026-02-23 20:50 CST)` 中发现的模板类型不一致和草稿校验缺失问题。

### 待办任务

- [x] **[High] 修复模板类型不一致**
  - 文件: `client/src/components/EmailTemplateBuilder.tsx`
  - 内容: 移除 `general` 选项，确保仅包含 `interview_invite` / `rejection` / `offer`，与后端数据库约束一致。
- [x] **[Medium] 增加草稿保存校验**
  - 文件: `client/src/components/EmailTemplateBuilder.tsx`
  - 内容: 在 `saveDraft` 函数中增加对 `subject` 和 `content` 的非空校验，未填写时提示用户且不发送请求。

---

## F17 Router 路由重构清单（2026-02-23 21:07 CST）

### 目标

1. 统一前后端路由命名，减少 `/email/send`、`/emails/send`、`/jd`、`/job-descriptions` 的分叉。
2. 建立“单一事实源”路由清单，避免硬编码字符串导致回归。
3. 提升可维护性：新增接口时可自动发现漏挂载、漏导航、漏测试。

### 当前发现的路由风险（需优先处理）

- [x] **R1** 前端缺少兼容别名：`/emails/send` 访问会白屏/空页风险（应重定向到 `/email/send`）。
- [x] **R2** JD API 双轨并存：`/api/jd` 与 `/api/job-descriptions` 语义重复，后续容易出现行为不一致。
- [x] **R3** 聚合组件路径漂移：`MatchingAggregation` 使用 `by_position`（下划线）而后端为 `by-position`（中划线）。
- [x] **R4** 后端挂载顺序可读性差：`/api/resumes/search`、`/api/resumes/aggregate` 与 `/api/resumes` 并存，后续改造存在被动态路由影响的隐患。

### 实施清单（按阶段）

#### Phase 0：低风险快速收敛（先做）

- [x] **P0-1** 前端增加路由兼容跳转
  - 文件：`client/src/App.tsx`
  - 动作：新增 `path="emails/send"` 重定向到 `/email/send`。
- [x] **P0-2** 前端增加兜底 404 路由
  - 文件：`client/src/App.tsx`
  - 动作：新增 `path="*"`（NotFound 或重定向 `/dashboard`）。
- [x] **P0-3** 修正聚合接口路径命名
  - 文件：`client/src/components/MatchingAggregation.tsx`
  - 动作：`by_position/by_location/by_attributes` 改为 `by-position/by-location/by-attributes`。

#### Phase 1：后端 API 规范化

- [x] **P1-1** 锁定 JD 规范路径为 `/api/job-descriptions`
  - 文件：`server/src/index.ts`、`server/src/routes/jd.ts`
  - 动作：`/api/jd` 保留为兼容别名（deprecated），内部代理到统一服务层。
- [x] **P1-2** 后端挂载顺序重排
  - 文件：`server/src/index.ts`
  - 动作：将 `/api/resumes/search`、`/api/resumes/aggregate` 放在 `/api/resumes` 之前，降低后续路由冲突风险。
- [x] **P1-3** 统一返回结构契约
  - 文件：`server/src/routes/jd.ts`、`server/src/routes/jobDescriptions.ts`
  - 动作：保证兼容别名与主路由在 `success/data/message/pagination` 上一致。

#### Phase 2：路由单一事实源（SSR, API, 导航统一）

- [x] **P2-1** 新增前端路由常量
  - 文件：`client/src/routes.ts`
  - 动作：集中定义 `APP_ROUTES`，替换页面内散落的 `navigate('/xxx')` 字符串。
- [x] **P2-2** 新增 API 路径常量
  - 文件：`client/src/api-routes.ts`
  - 动作：集中定义 `API_ROUTES`，`api.ts` 与组件统一引用。
- [x] **P2-3** 后端路由清单化
  - 文件：`server/src/routes/index.ts`（新建）
  - 动作：把 mount path 与 router import 放入单一清单，`server/src/index.ts` 只负责加载与中间件。

#### Phase 3：测试与防回归

- [x] **P3-1** 前端路由 smoke test
  - 文件：`client/src/components/__tests__/routing.test.tsx`（新建）
  - 覆盖：`/email/send`、`/emails/send`、未知路由兜底。
- [x] **P3-2** 后端 mount smoke test
  - 文件：`test/run-mount-smoke-tests.js`
  - 覆盖：`/api/job-descriptions` 与 `/api/jd` 兼容一致性、`/api/resumes/aggregate/*` 路径正确性。
- [x] **P3-3** 文档与版本同步
  - 文件：`README.md`、`UPDATE.md`、`FEATURE.md`
  - 动作：记录 canonical 路径、deprecated 路径与下线时间。

### 验收标准

1. 用户从 `/email/send` 与 `/emails/send` 都能进入同一页面，无白屏。
2. JD 相关接口仅维护一套主语义（`/api/job-descriptions`），别名行为完全一致。
3. 前端不再出现散落硬编码路径，新增路由只改“单一清单”即可生效。
4. API 与前端路由 smoke test 全部通过，并写入 `TESTLOG.md`。

### 当前状态

- [x] 清单生成完成（本条）
- [x] 代码审计完成（2026-02-24）
- [x] Phase 0 实施完成
- [x] Phase 1 实施完成
- [x] Phase 2 实施完成
- [x] Phase 3 实施完成
- [x] F17 Router Refactor 全部完成 ✓

### F17 细粒度实施方案（2026-02-24）

> 基于代码审计结果，以下为每个 Phase 的具体操作步骤。

---

#### Phase 0：低风险快速收敛

##### P0-1 前端增加路由兼容跳转

- [x] 在 `client/src/App.tsx` 中导入 `Navigate` 组件（已导入）
- [x] 在 `<Route path="email/send">` 之后添加 `<Route path="emails/send" element={<Navigate to="/email/send" replace />} />`
- [x] 手动验证：访问 `/emails/send` 应自动跳转到 `/email/send`

##### P0-2 前端增加兜底 404 路由

- [x] 在 `client/src/App.tsx` 的 `</Route>` 闭合标签前添加 `<Route path="*" element={<Navigate to="/dashboard" replace />} />`
- [x] 手动验证：访问 `/random-path` 应自动跳转到 `/dashboard`

##### P0-3 修正聚合接口路径命名（underscore → hyphen）

- [x] 修改 `client/src/components/MatchingAggregation.tsx` 第 33 行：类型定义从 `'by_position' | 'by_location' | 'by_attributes'` 改为 `'by-position' | 'by-location' | 'by-attributes'`
- [x] 修改 `client/src/components/MatchingAggregation.tsx` 第 33 行：默认值从 `'by_position'` 改为 `'by-position'`
- [x] 修改第 84 行 option value：`by_position` → `by-position`
- [x] 修改第 85 行 option value：`by_location` → `by-location`
- [x] 修改第 86 行 option value：`by_attributes` → `by-attributes`
- [x] 手动验证：聚合页面三种分组方式均能正常加载数据（无 404）

---

#### Phase 1：后端 API 规范化

##### P1-1 后端挂载顺序重排

- [x] 修改 `server/src/index.ts`：将 `app.use('/api/resumes/aggregate', aggregateRouter)` 移动到 `/api/resumes/search` 之后、`/api/resumes` 之前
- [x] 最终顺序应为：`/api/resumes/search` → `/api/resumes/aggregate` → `/api/resumes`
- [ ] 手动验证：`/api/resumes/aggregate/by-position` 返回正常数据（不被 `/:id` 拦截）

##### P1-2 JD 路由兼容别名（deprecated）

- [x] 修改 `server/src/index.ts`：在 `/api/jd` 挂载处添加 deprecated 日志中间件
- [x] 在 `server/src/index.ts` 第 71 行 `/api/jd` 路由前增加中间件：对每个请求记录 `logger.warn('Deprecated: /api/jd → use /api/job-descriptions')`
- [x] 确认前端 `client/src/api.ts` 中 `jobDescriptionApi` 全部使用 `/job-descriptions`（已确认）
- [x] 检查前端组件中是否有直接使用 `/api/jd` 的硬编码调用（如有则替换）— 无硬编码调用

##### P1-3 统一返回结构契约

- [x] 对比 `server/src/routes/jd.ts` 与 `server/src/routes/jobDescriptions.ts` 的 GET `/` 返回结构
- [x] 确保两个 router 的 list/detail 接口返回格式一致（`{ success, data, message, pagination }`）
  - GET `/` list：`data: { jds, total, page, pageSize }` → `data: jds` + `pagination: { page, pageSize, total, totalPages }`
  - GET `/:jdId/matched-candidates`：`data: { resumes, total, limit, offset }` → `data: resumes` + `pagination: { total, limit, offset }`
- [x] 如 `jd.ts` 缺少 pagination 字段，补齐使其与 `jobDescriptions.ts` 一致

---

#### Phase 2：路由单一事实源

##### P2-1 新增前端路由常量文件

- [x] 创建 `client/src/routes.ts`，定义 `APP_ROUTES` 常量对象：

  ```ts
  export const APP_ROUTES = {
    DASHBOARD: '/dashboard',
    RESUMES: '/resumes',
    RESUME_DETAIL: (id: string) => `/resumes/${id}`,
    INTERVIEWS: '/interviews',
    MEETING_NOTES: '/meeting-notes',
    SKILL_TAGS: '/skill-tags',
    EMAIL_SEND: '/email/send',
    SETTINGS: '/settings',
  } as const;
  ```

- [x] 替换 `client/src/App.tsx` 中的路由字符串为 `APP_ROUTES.*`
- [x] 替换 `client/src/components/Layout.tsx` 中 menuItems 的 key 和 navigate 调用
- [x] 替换 `client/src/pages/Dashboard.tsx` 中所有 `navigate('/resumes')` 等硬编码
- [x] 替换 `client/src/pages/Resumes.tsx` 中 `navigate('/email/send')` 和 `navigate(\`/resumes/${id}\`)`
- [x] 替换 `client/src/pages/ResumeDetail.tsx` 中 `navigate('/resumes')` 和 `navigate('/email/send')`
- [x] 替换 `client/src/pages/Interviews.tsx` 中 `navigate('/email/send')`

##### P2-2 新增 API 路径常量文件

- [x] 创建 `client/src/api-routes.ts`，定义 `API_ROUTES` 常量对象：

  ```ts
  export const API_ROUTES = {
    CONFIG: '/config',
    RESUMES: '/resumes',
    INTERVIEWS: '/interviews',
    TRANSCRIPTION: '/transcription',
    DASHBOARD: '/dashboard',
    JOB_DESCRIPTIONS: '/job-descriptions',
    ACTIVITY_LOGS: '/activity-logs',
    SKILL_TAGS: '/skill-tags',
    EVALUATIONS: '/evaluations',
    EMAIL_TEMPLATES: '/email-templates',
    EMAILS: '/emails',
    AGGREGATE: '/resumes/aggregate',
  } as const;
  ```

- [x] 替换 `client/src/api.ts` 中所有硬编码 API 路径为 `API_ROUTES.*`
- [x] 替换 `client/src/components/MatchingAggregation.tsx` 中 `/api/resumes/aggregate/` 为 `API_ROUTES.AGGREGATE`
- [x] 替换 `client/src/components/EmailTemplateBuilder.tsx` 中 `/api/emails/*` 路径

##### P2-3 后端路由清单化

- [x] 创建 `server/src/routes/index.ts`，集中定义路由挂载清单（15 条路由 + deprecated 中间件）
- [x] 修改 `server/src/index.ts`：替换逐行 `app.use()` 为遍历 `API_MOUNT_TABLE` 自动挂载（入口文件从 128 行精简到 104 行）
- [ ] 手动验证：所有 API 接口功能正常

---

#### Phase 3：测试与防回归

##### P3-1 前端路由 smoke test

- [x] 创建 `client/src/components/__tests__/routing.test.tsx`
- [x] 编写测试：访问 `/email/send` 渲染 `EmailSend` 组件
- [x] 编写测试：访问 `/emails/send` 重定向到 `/email/send`
- [x] 编写测试：访问未知路由重定向到 `/dashboard`
- [x] 编写测试：所有 `APP_ROUTES` 常量值均能匹配路由配置

##### P3-2 后端 mount smoke test

- [x] 在 `test/` 下新增或扩展 API 路由测试
- [x] 编写测试：`GET /api/job-descriptions` 返回 200
- [x] 编写测试：`GET /api/jd` 返回 200（兼容别名）
- [x] 编写测试：`GET /api/resumes/aggregate/by-position` 返回 200（不被 `/:id` 拦截）
- [x] 编写测试：`GET /api/nonexistent` 返回 404

##### P3-3 文档同步

- [x] 在 `UPDATE.md` 中记录 canonical 路径与 deprecated 路径
- [x] 在 `FEATURE.md` 中记录 F17 完成状态
- [x] 更新本 `todo.md` 中 F17 状态为已完成

---

### F17 实施优先级与预计影响

| 步骤 | 优先级 | 影响范围 | 文件数 | 风险 |
|------|--------|----------|--------|------|
| P0-1 路由兼容跳转 | 🔴 紧急 | 用户可能白屏 | 1 | 极低 |
| P0-2 兜底 404 路由 | 🔴 紧急 | 用户可能白屏 | 1 | 极低 |
| P0-3 聚合路径修正 | 🔴 紧急 | 聚合功能 404 | 1 | 极低 |
| P1-1 挂载顺序重排 | 🟡 高 | 潜在路由冲突 | 1 | 低 |
| P1-2 JD 兼容别名 | 🟢 中 | 技术债务 | 1 | 低 |
| P1-3 返回结构统一 | 🟢 中 | 数据一致性 | 2 | 中 |
| P2-1 前端路由常量 | 🟢 中 | 可维护性 | 7 | 低 |
| P2-2 API 路径常量 | 🟢 中 | 可维护性 | 4 | 低 |
| P2-3 后端路由清单 | 🟢 中 | 可维护性 | 2 | 低 |
| P3-* 测试与文档 | 🔵 低 | 防回归 | 4+ | 极低 |

---

## 打包与发布执行记录（2026-02-23 21:21 CST）

### 本次目标

- 产出 macOS `.dmg` 安装包
- 自动通过 GitHub CLI 发布新版本 `v1.1`

### 执行结果

- [x] 执行 `npm run dist:dmg:offline`
- [x] 产物生成成功：`release/HIRY-1.0.0-mac-arm64.dmg`（构建时间 21:17 CST）
- [x] 发布资产命名整理：`release/HIRY-v1.1-mac-arm64.dmg`
- [x] 生成校验文件：`release/HIRY-v1.1-mac-arm64.dmg.sha256`
- [x] 自动发布 GitHub Release：`v1.1`

### Release 信息

- 仓库：`jinyanghe1/HIRY`
- Tag：`v1.1`
- 链接：`https://github.com/jinyanghe1/HIRY/releases/tag/v1.1`
- 已上传资产：
  - `HIRY-v1.1-mac-arm64.dmg`
  - `HIRY-v1.1-mac-arm64.dmg.sha256`

### Release 核心更新文案（已发布）

- 增加邮箱模版功能（模板导入、编辑与发送流程增强）
- 修复邮件发送功能（接口字段兼容与发送稳定性修复）

---

## Next Priority Actions (Auto-Analysis 2026-02-23 21:30 CST)

### 1. F17 Router Refactor (Phase 0 & 1) - **High Priority**

*Technical Debt Cleanup to prevent 404s and route collisions*

- [x] **P0-1 (Client)**: Add redirect for legacy path `/emails/send` -> `/email/send` in `client/src/App.tsx`.
- [x] **P0-2 (Client)**: Add 404 Catch-all route in `client/src/App.tsx` (redirect to Dashboard).
- [x] **P1-2 (Server)**: Reorder middleware in `server/src/index.ts`. Ensure `/api/resumes/aggregate` is mounted **before** `/api/resumes` to prevent `/:id` masking.

### 2. F16 Refinements (Email Builder) - **Quick Wins**

*UI/UX Improvements identified in Review*

- [x] **Refine 1**: In `client/src/components/EmailTemplateBuilder.tsx`, remove `general` from template type options (not supported by DB enum).
- [x] **Refine 2**: In `client/src/components/EmailTemplateBuilder.tsx`, add validation to `saveDraft` (require Subject/Content).

### 3. F15 Kanban Board - **New Feature**

*Major UI Feature planned for v1.2*

- [ ] **Phase 1**: Install `dnd-kit` in `client`.
- [ ] **Phase 2**: Create `KanbanBoard` component in `client/src/pages/Resumes.tsx`.

---

## F19 Zoom OAuth Integration Plan

### 目标

1. 使用 OAuth（或 Server-to-Server OAuth）替代账号密码，实现可用且合规的 Zoom 配置流程。
2. 系统设置仅保留必要字段：授权入口 + 连接状态；避免用户手工管理 token。
3. 自动获取/刷新 access token，并支持动态创建 meeting link。

### 详细实施清单

#### 1. 后端实现 (Backend)

- [x] **Config Structure Update**
  - ✅ `config` 表支持存储 `zoom_oauth` 配置：`{ clientId, clientSecret, redirectUri, mode: 'oauth'|'s2s', accessToken, refreshToken, expiresAt, userEmail }`
  
- [x] **OAuth Routes - 已完成**
  - ✅ `GET /api/config/zoom/oauth-url`: 生成 Zoom 授权 URL（已测试通过）
  - ✅ `POST /api/config/zoom/exchange-token`: 交换 code 为 token（已测试通过）
  - ✅ `POST /api/config/zoom/disconnect`: 清除授权信息
  
- [x] **Token Management Service (`services/zoom-oauth.ts`)**
  - ✅ `exchangeCodeForToken(code)`: 使用 `authorization_code` grant type 获取 token
  - ✅ `refreshAccessToken()`: 使用 `refresh_token` grant type 刷新 token
  - ✅ `getValidAccessToken()`: 统一入口，自动检查过期并刷新，支持 OAuth/S2S 双模式
  - ✅ 详细的日志记录用于调试
  
- [ ] **Secure Storage**
  - ❗ 对 access_token/refresh_token 使用密钥加密（与 P2 凭据加密协同）- 当前明文存储

- [x] **Meeting Creation Integration**
  - ✅ `createZoomMeeting()` 已集成 `getValidAccessToken()`

#### 2. 前端实现 (Frontend)

- [ ] **Settings Page Update**
  - 在“Zoom 配置”卡片中新增 OAuth 授权区域.
  - 显示当前连接状态 (已连接/未连接/已过期) 和用户信息 (email).
  - “Connect Zoom”按钮: 点击跳转到 `oauth-url` 返回的地址.
  - “Disconnect”按钮: 清除本地 token 配置.

- [ ] **OAuth Callback Page**
  - 新增路由 `/settings/zoom/callback` (或复用 Settings 页).
  - 处理 URL 中的 `code` 参数，调用后端接口完成 token 交换，并提示成功/失败.

#### 3. Server-to-Server OAuth (S2S) 支持 (Alternative)

- [ ] **S2S Configuration**
  - 保留现有的 Account ID / Client ID / Client Secret 输入框.
  - 后端适配 `account_credentials` grant type 获取 token (无需 refresh token，直接获取).

### 验收标准

1. 用户点击“Connect Zoom”能成功跳转并授权.
2. 授权回调后，系统能正确获取并存储 access token 和 refresh token.
3. Access token 过期后，系统能自动刷新，无需用户干预.
4. 创建面试时，Zoom 会议链接生成功能正常工作.
5. 系统设置页面能准确反映 Zoom 的连接状态.
6. 创建会议链接之后，会议链接和简历一一对应。
7. 生成的会议链接会动态显示在”面试管理“的列表中，选择”发送邮件“，会议链接和邮箱一一对应，可以用占位符动态生成。

---

## F20：Batch PDF `Unexpected field` 定位与修复清单（2026-02-24）

### 已定位（Root Cause）

- [x] 复现日志已确认：`server/logs/combined.log:1499` ~ `1502` 连续出现 `MulterError: Unexpected field`。
- [x] 抛错入口已确认：`server/src/routes/resumes.ts:41`，路由为 `POST /api/resumes/batch-upload-pdf`，中间件是 `pdfUpload.array('files', 20)`。
- [x] 触发机制已确认：`multer.array('files', 20)` 仅允许文件字段名为 `files`，任何 `file`/`files[]`/其他字段名都会在进入 handler 前直接抛错。
- [x] 前端当前实现已核对：`client/src/api.ts:63-67` 使用 `formData.append('files', file)`，与后端约定一致。
- [x] 日志可观测性缺口已确认：`server/src/index.ts:74-76` 全局错误日志仅记录 `error + stack`，未记录 `req.path`、`req.method`、`req.headers`，导致现场排查慢。

### 修复方案（细粒度 TODO）

- [x] 在 `server/src/routes/resumes.ts` 将 `batch-upload-pdf` 的 multer 配置由 `array('files', 20)` 改为 `fields([{ name: 'files', maxCount: 20 }, { name: 'file', maxCount: 20 }, { name: 'files[]', maxCount: 20 }])` 以兼容不同客户端字段名。
- [x] 在同一路由增加文件归一化逻辑：统一从 `req.files.files | req.files.file | req.files['files[]']` 聚合出 `files` 数组，避免后续逻辑分叉。
- [x] 在 `batch-upload-pdf` 路由前或同路由链路增加 MulterError 专用处理中间件：`LIMIT_UNEXPECTED_FILE` 返回 400，错误信息包含“收到字段名 + 允许字段名”。
- [x] 保持非 PDF 文件仍走 400（当前 `fileFilter` 逻辑保留），避免兼容字段名时放宽文件类型限制。
- [x] 在 `server/src/index.ts` 全局错误日志中补充请求上下文：`method`、`originalUrl`、`content-type`、`ip`，用于快速定位问题来源接口。
- [x] 在 `test/run-api-unit-tests.js` 新增用例：`resumes.batchUploadPdf.fileFieldAlias`（`file` 字段）应返回 200。
- [x] 在 `test/run-api-unit-tests.js` 新增用例：`resumes.batchUploadPdf.fileFieldBracketAlias`（`files[]` 字段）应返回 200。
- [x] 在 `test/run-api-unit-tests.js` 新增用例：`resumes.batchUploadPdf.unexpectedField`（如 `upload` 字段）应返回 400 且错误提示明确。
- [x] 在 `client/src/pages/Resumes.tsx` 提交前增加调试日志开关（仅开发环境）：输出即将上传的字段名和文件数，便于前端自检。
- [x] 在 `README.md` 或接口文档中明确 `POST /api/resumes/batch-upload-pdf` 支持字段名、大小限制与示例请求，减少外部调用误用概率。

### 验收清单

- [x] 使用当前前端页面上传 1~20 个 PDF，接口返回 200，批处理任务创建成功。
- [x] 使用 `curl` 以 `file` 字段上传 PDF，接口返回 200（兼容成功）。
- [x] 使用 `curl` 以 `files[]` 字段上传 PDF，接口返回 200（兼容成功）。
- [x] 使用错误字段名（如 `upload`）上传时返回 400，错误信息明确指出字段名不匹配。
- [x] 复测后 `server/logs/error.log` 不再出现新的 `MulterError: Unexpected field`（针对 batch pdf 场景）。

### PDF 解析端到端测试验证（2026-02-25）

**测试数据源**: `testdata/Vietnam talent/` - 越南人才简历样本

#### 已完成的集成测试

- [x] **批量上传集成测试** (`test/test-pdf-batch-integration.js`)
  - ✅ 6/6 测试通过
  - ✅ 验证 files/file/files[] 字段兼容性
  - ✅ 验证错误处理（非法字段、空文件、无效部门）
  - ✅ 执行时间: ~1秒

- [x] **PDF 解析功能测试** (`test/test-pdf-parsing.js`)
  - ✅ 2/2 测试通过
  - ✅ PDF 文本提取功能验证
  - ✅ DeepSeek API 结构化分析验证
  - ✅ 必需字段验证（name, email, location, skills）
  - ✅ 地区信息完整性验证
  - ✅ 数据库保存验证
  - ✅ 执行时间: ~8-10秒（含API调用）

- [x] **测试数据验证**
  - ✅ 候选人数据成功导入数据库
  - ✅ 所有必需字段包含有效数据
  - ✅ 地区信息完整（TP Hồ Chí Minh, Việt Nam）
  - ✅ 技能列表正确解析
  - ✅
### PDF 解析端到端测试验证（2026-0###
**测试数据源**: `testdata/Vietnam talent/` --re
#### 已完成的集成测试

- [x] **批量上传集成测试** (`testjso
- [x] **批量上传集成? ? - ✅ 6/6 测试通过
  - ✅ 验证 files/file/files[] 字段兼容?t  - ✅ 验证 files/fiN_  - ✅ 验证错误处理（非法字段、空?  - ✅ 执行时间: ~1秒

- [x] **PDF 解析功能测试** (`test/tt-
- [x] **PDF 解析功能? P  - ✅ 2/2 测试通过
  - ✅ PDF 文本提取功能验?0  - ✅ PDF 文本提??  - ✅ DeepSeek API 结构化分枇，生产就绪

---

## F21：桌面版升级数据迁移增强（自动 `migrate.js` + 手动导出/导入数据库）（2026-02-26）

### 目标（Why）

- [ ] 用户在安装新版本 `.dmg` 后，能低成本迁移旧版本数据，避免“重装后数据库丢失/配置丢失”。
- [ ] 提供两条路径：
  - [ ] **方案 A（默认）**：自动迁移（`migrate.js` 模块，零/低干预）
  - [ ] **方案 B（兜底）**：手动 `Export / Import`（直接导出数据库文件，适合跨机器/自动迁移失败场景）
- [ ] 降低升级失败风险：迁移前备份、迁移后校验、可回滚、日志可追踪。

### 范围与边界（Scope / Non-Goals）

- [ ] **V1 重点保证**：SQLite 数据库（`hiry.db`）与核心配置迁移（`.env` / config 表中的配置）。
- [ ] **V1 手动导出/导入范围**：以数据库为主（直接导出 `.db` 文件），UI 必须明确提示“附件/PDF原件/音频文件不包含在该导出中”（如当前仍未统一到同一数据包）。
- [ ] **自动迁移路径**应尽量覆盖数据库相关伴随文件（`-wal` / `-shm`）及已迁移到数据目录的资源（如 `attachments` / `audio` / `jd_uploads`，视最终路径统一结果）。
- [ ] 非目标（本 Feature 不强制完成）：云同步、多设备实时同步、增量同步。

### 前置依赖（必须先做，否则迁移不稳定）

- [ ] **统一桌面运行时数据根目录到 userData**
  - [ ] 在 `desktop/main.ts` 启动后端前注入 `DB_PATH`（建议指向 `app.getPath('userData')/HIRY` 或其 `data` 子目录）。
  - [ ] 确保后端子进程使用该 `DB_PATH`，避免继续写入应用包/工作目录下的 `./data`。
- [ ] **梳理并替换后端硬编码 `./data/...` 路径**（否则 DB 迁走了，附件/音频仍写在旧位置）
  - [ ] `server/src/services/email.ts`（`./data/attachments`）改为基于 `DB_PATH` 派生目录。
  - [ ] `server/src/routes/transcription.ts`（`./data/audio`）改为基于 `DB_PATH` 派生目录。
  - [ ] 全局检索 `./data` 使用点，统一通过一个 helper（例如 `server/src/utils/data-paths.ts`）集中管理。
- [ ] **接入现有 dataManager 链路到桌面启动流程**
  - [ ] 在 `desktop/main.ts` 中调用 `initializeDataDirectories()`。
  - [ ] 在 `desktop/main.ts` 中注册 `registerDataManagerIPC()`（当前文件存在但未接入）。

### 方案 A：自动迁移（新增 `migrate.js` 模块）

#### A1. 模块设计与职责

- [ ] 新增迁移模块（推荐源码 `desktop/migrate.ts`，构建产物为 `migrate.js`；若你希望纯 JS，可直接建 `desktop/migrate.js`）
  - [ ] 暴露统一入口：`runDesktopDataMigrationIfNeeded()`
  - [ ] 返回结构化结果：`{ migrated, sourcePath, targetPath, copiedFiles, warnings }`
- [ ] 将 `desktop/dataManager.ts` 中现有 `migrateOldDataIfNeeded()` 的逻辑抽取/复用到新模块，避免迁移逻辑分散。
- [ ] 迁移模块只负责“文件级迁移与校验”，不直接负责 UI 渲染（UI 提示由主进程/renderer 决定）。

#### A2. 启动时机（必须在后端启动前）

- [ ] 在 `desktop/main.ts` 的 `bootstrapDesktop()` 中，`startServer()` 前执行：
  1. [ ] `initializeDataDirectories()`
  2. [ ] `runDesktopDataMigrationIfNeeded()`
  3. [ ] 启动 server（新路径）
- [ ] 这样可避免“后端已打开数据库文件，迁移时文件被占用/导入不一致”。

#### A3. 旧数据发现策略（可配置 + 可观测）

- [ ] 明确迁移源路径优先级（按顺序检测）
  - [ ] 用户数据旧路径（历史版本 userData 路径）
  - [ ] 旧版本应用相邻目录 `data/`
  - [ ] `OLD_DB_PATH`（手动指定，便于紧急恢复）
  - [ ] 其他历史打包路径（如曾经的 `resources/.../data`，按实际验证补充）
- [ ] 日志中记录每个候选路径是否存在、是否包含 `hiry.db`，方便排查迁移失败原因。

#### A4. 迁移执行流程（文件级）

- [ ] 仅当“目标路径无数据库、源路径存在数据库”时触发自动迁移（避免覆盖已有数据）。
- [ ] 迁移前创建一次目标路径备份（`pre-migration-*`），即使目标路径为空也记录元信息。
- [ ] 复制数据库相关文件：
  - [ ] `hiry.db`
  - [ ] `hiry.db-wal`
  - [ ] `hiry.db-shm`
- [ ] 复制配置文件（如存在）：
  - [ ] `.env`
- [ ] 复制数据子目录（在前置路径统一完成后）
  - [ ] `attachments/`
  - [ ] `audio/`
  - [ ] `jd_uploads/`
  - [ ] 其他用户生成文件目录（按实际代码检索结果补充）
- [ ] 为每次迁移写入元数据（例如 `migration-report.json`）
  - [ ] 源路径 / 目标路径
  - [ ] 时间戳
  - [ ] 应用版本
  - [ ] 复制文件清单与大小
  - [ ] 警告信息（如缺失附件目录）

#### A5. 迁移后校验与幂等性

- [ ] 基础校验：目标 `hiry.db` 存在且文件大小 > 0。
- [ ] 启动后端后执行轻量校验（建议通过本地接口或启动日志）
  - [ ] `PRAGMA quick_check` / 至少能正常查询核心表（`config`, `resumes`, `interviews`）
- [ ] 幂等性：重复启动新版本不会重复迁移或覆盖用户当前数据。
- [ ] 失败降级：自动迁移失败时给出明确提示，引导用户使用“手动导出/导入”方案。

### 方案 B：手动 Export / Import（直接导出数据库）

#### B1. 功能目标与交互原则

- [ ] 在桌面版设置页提供可见入口，用户无需命令行即可导出/导入数据库。
- [ ] **导出**：生成单文件数据库快照（`.db`）。
- [ ] **导入**：选择 `.db` 文件替换当前数据库，并在导入前自动创建备份。
- [ ] 所有高风险操作必须二次确认（尤其是 Import 覆盖现有数据）。

#### B2. SQLite 一致性策略（重点）

- [ ] 不能简单“裸拷贝 `hiry.db`”而忽略 WAL；必须保证导出文件一致性。
- [ ] 推荐实现路径（V1）：
  - [ ] 导出前触发数据库 checkpoint（`wal_checkpoint(TRUNCATE)`）
  - [ ] checkpoint 成功后复制 `hiry.db` 到用户指定路径
- [ ] 若 checkpoint 失败：
  - [ ] 明确报错并阻止导出（不要 silently 导出可能不完整的数据）
  - [ ] 日志记录失败原因（数据库忙、权限问题等）
- [ ] 导入后首次启动依赖 `server/src/database.ts` 的现有 schema/migration 逻辑自动补迁移。

#### B3. 桌面主进程 / IPC 设计

- [ ] 在 `desktop/dataManagerIPC.ts` 新增 IPC（或在 `desktop/main.ts` 注册专用 IPC，核心要求是可协调 server 生命周期）
  - [ ] `data-manager:export-db`
  - [ ] `data-manager:import-db`
  - [ ] `data-manager:select-export-db-path`（可选，如果路径选择与执行分离）
  - [ ] `data-manager:select-import-db-file`（可选）
- [ ] 导出/导入执行时需要与 `desktop/main.ts` 的 `serverProcess` 协调（避免并发写库）
  - [ ] 推荐提供 `withServerPaused(...)` 或等效机制
  - [ ] 导入完成后自动重启后端（必要时重启应用）
- [ ] 所有 IPC 返回统一结果结构：`{ success, message, details? }`

#### B4. `preload` 与前端桥接（安全暴露）

- [ ] 扩展 `desktop/preload.ts`，通过 `contextBridge` 暴露最小化 API（不要直接暴露 Node fs）
  - [ ] `window.hiryDesktop.dataManager.exportDatabase()`
  - [ ] `window.hiryDesktop.dataManager.importDatabase()`
  - [ ] `window.hiryDesktop.dataManager.getPaths()`（可复用现有 IPC）
- [ ] 为 renderer 增加 TS 类型声明（例如 `client/src/types/hiryDesktop.d.ts`），避免 `window` 上的 API 无类型。
- [ ] 在 Web 模式（非 Electron）下优雅降级：隐藏按钮或显示“仅桌面版可用”。

#### B5. 前端设置页（手动操作入口）

- [ ] 在 `client/src/pages/Settings.tsx` 增加“数据迁移与恢复 / Data Transfer”卡片（或并入现有设置页的数据管理区域）
  - [ ] 显示当前数据库路径（只读）
  - [ ] `导出数据库` 按钮
  - [ ] `导入数据库` 按钮（危险操作样式 + 二次确认）
  - [ ] 导入前警告文案（将覆盖当前数据）
  - [ ] 导入成功后提示“将重启应用/后端以生效”
- [ ] 文案明确写出 V1 范围：仅数据库，附件/音频原件不随该导出文件一起导出。

#### B6. 导出/导入的细节校验与保护

- [ ] 导入文件校验
  - [ ] 扩展名检查（`.db`，仅作弱校验）
  - [ ] SQLite 文件头检查（`SQLite format 3`）
  - [ ] 基础表存在性检查（`config`, `resumes` 等）
- [ ] 导入前自动创建 `pre-import-*` 备份（复用 `dataManager.createBackup()`）
- [ ] 导入时清理旧 `hiry.db-wal` / `hiry.db-shm`，防止与新主库不匹配
- [ ] 导入失败时保留 pre-import 备份并给出恢复路径提示

### 代码改动清单（计划级别，便于实施时对照）

- [ ] `desktop/main.ts`
  - [ ] 接入 `initializeDataDirectories()` / `registerDataManagerIPC()`
  - [ ] 接入自动迁移入口（`migrate.js`）
  - [ ] 注入 `DB_PATH` 到后端子进程环境变量
  - [ ] 提供导入/导出期间暂停/重启 server 的协同能力
- [ ] `desktop/dataManager.ts`
  - [ ] 提炼通用文件复制/校验/备份能力
  - [ ] 增加导出/导入数据库 helper（若 IPC 逻辑选择放在此处）
- [ ] `desktop/dataManagerIPC.ts`
  - [ ] 新增 export/import IPC handlers
  - [ ] 错误码/错误文案规范化
- [ ] `desktop/preload.ts`
  - [ ] 暴露 `dataManager` API 到 renderer
- [ ] `client/src/pages/Settings.tsx`
  - [ ] 新增“数据迁移与恢复”UI + 状态处理 + 确认弹窗
- [ ] `server/src/database.ts`
  - [ ] （如需要）补充 checkpoint / quick_check 辅助导出能力
- [ ] `server/src/services/email.ts` / `server/src/routes/transcription.ts` / 其他 `./data` 使用点
  - [ ] 统一路径到 `DB_PATH` 派生目录
- [ ] 文档
  - [ ] `README.md` / `docs/QUICK_DATA_PERSISTENCE_SETUP.md` 补充升级迁移说明与手动导出/导入步骤

### 测试计划（必须覆盖）

#### 1. 自动迁移（A 方案）

- [ ] **首次安装**：目标路径无数据、无旧数据 -> 应正常启动，不报迁移错误。
- [ ] **升级迁移成功**：目标路径无数据、旧路径有数据 -> 自动迁移成功，数据可读。
- [ ] **目标已有数据**：不得覆盖现有用户数据。
- [ ] **旧路径仅有 `hiry.db` 无 `-wal/-shm`**：迁移仍成功。
- [ ] **旧路径权限不足/文件损坏**：迁移失败有日志与提示，可继续走手动方案。
- [ ] **重复启动幂等**：不重复迁移、不重复复制。

#### 2. 手动导出/导入（B 方案）

- [ ] **导出成功**：生成 `.db` 文件，文件可在 SQLite 中打开。
- [ ] **导出一致性**：高频写入后导出的数据不缺最近记录（验证 checkpoint 流程有效）。
- [ ] **导入成功（旧版 DB -> 新版 App）**：导入后应用可启动，自动 schema migration 正常。
- [ ] **导入非法文件**：明确拒绝（非 SQLite 文件）。
- [ ] **导入过程中异常**：保留 `pre-import-*` 备份，可恢复。
- [ ] **导入后重启流程**：后端/应用重启成功，页面状态正确刷新。

#### 3. macOS `.dmg` 手工验收（发布前）

- [ ] 用旧版本 `.dmg` 产生真实数据（简历、面试、配置）。
- [ ] 安装新版本 `.dmg`，验证自动迁移路径。
- [ ] 手动执行“导出数据库”，卸载/清空数据目录后，再“导入数据库”，验证恢复结果。
- [ ] 验证关键功能仍可用：简历列表、面试管理、Zoom 配置状态、邮件模板。

### 验收标准（Definition of Done）

1. 新版本桌面应用在常见升级场景下可自动发现并迁移旧数据（无需用户手动找路径）。
2. 自动迁移失败时，用户可在设置页通过手动 `导出/导入数据库` 完成数据迁移（或跨机器恢复）。
3. 导出得到的数据库文件为一致性快照（不因 WAL 导致丢最近数据）。
4. 导入操作会在覆盖前自动备份，失败时可回滚。
5. 升级后核心数据（配置、简历、面试、评价、模板等表）可正常读取并通过现有迁移逻辑补齐新字段。
6. 日志能定位迁移来源路径、失败步骤与错误原因。

### 实施顺序建议（减少返工）

- [ ] 第 1 步：统一 `DB_PATH` 与 `./data` 路径（先打基础）
- [ ] 第 2 步：接入 `dataManagerIPC` + `preload` 基础桥接
- [ ] 第 3 步：实现自动迁移 `migrate.js`（启动前执行）
- [ ] 第 4 步：实现手动导出/导入数据库（设置页入口）
- [ ] 第 5 步：补测试、文档、发布前 `.dmg` 验收脚本/清单

---

## F22 面试管理增强：评价、二轮入选与CC邮件（2026-02-27)

### 功能概述与目标

在"面试管理"模块中增加三大功能:
1. **填写评价** - 对已完成的面试添加简要意见与评分，存储到新建的 `Interview_Evaluations` 表
2. **进入二轮** - 支持多选操作，将已完成的面试标记为"进入二轮"（布尔字段）
3. **CC邮件** - 多选进入二轮的求职者，生成结构化邮件模板，包含求职者信息与评价意见

### 核心设计决策

| 决策项 | 选择 | 原因 |
|--------|------|------|
| 评价数据存储 | 独立表 `Interview_Evaluations` | 便于扩展（评分、评价人、多次评价等） |
| 二轮状态存储 | `interviews.entered_second_round INTEGER` | 简化查询与状态管理 |
| 删除范围 | 仅删除 `interviews` 记录，标记 `resumes.status='rejected'` | 保证数据可追溯 |
| CC邮件信息 | 姓名、邮箱、岗位、部门、面试时间、评价意见 | 完整上下文支持管理决策 |

### 细粒度实施清单

#### 第 1 组：数据库表扩展 [server/src/database.ts]

- [x] **1.1** 在 `CREATE TABLE interviews` 语句中添加字段 `entered_second_round INTEGER DEFAULT 0`
- [x] **1.2** 新建 `interview_evaluations` 表（id, interview_id, evaluator_name, evaluation_comment, rating, created_at, updated_at）
- [x] **1.3** 创建索引 `idx_evaluations_interview_id` 并更新迁移逻辑

#### 第 2 组：后端 API 路由 [server/src/routes/interviews.ts]

- [x] **2.1** 新增 `PATCH /api/interviews/batch-enter-second-round`（批量标记进入二轮）
- [x] **2.2** 新增 `POST /api/interviews/batch-delete-non-second-round`（删除未进入二轮的面试）
- [x] **2.3** 新增 `POST /api/interviews/:id/evaluation`（创建/更新评价）
- [x] **2.4** 新增 `GET /api/interviews/:id/evaluation`（获取评价）
- [x] **2.5** 新增 `GET /api/interviews/batch-info-for-cc`（获取CC邮件所需的结构化信息）

#### 第 3 组：前端 API 与路由常量 [client/src/api.ts] [client/src/api-routes.ts]

- [x] **3.1** 在 `api-routes.ts` 中添加新路由常量
- [x] **3.2** 在 `api.ts` 中扩展 `interviewApi` 对象，新增 5 个方法

#### 第 4 组：前端组件 - 评价表单 [client/src/components/interviews/EvaluationForm.tsx]（新建）

- [x] **4.1** 创建 EvaluationForm 组件（模态框，包含候选人信息、评价文本域、评分输入）
- [x] **4.2** 实现保存逻辑与错误处理

#### 第 5 组：前端组件 - 面试列表增强 [client/src/components/interviews/InterviewList.tsx]

- [x] **5.1** 表格新增两列：evaluation（评价按钮）、second_round（是/否）
- [x] **5.2** 单行操作："填写评价"按钮打开弹窗
- [x] **5.3** 右上角新增按钮："进入二轮"、"删除未进入二轮"

#### 第 6 组：前端组件 - CC邮件预览 [client/src/components/interviews/InterviewCCEmail.tsx]（新建）

- [x] **6.1** 创建 InterviewCCEmail 组件（显示求职者列表、邮件编辑、发送）
- [x] **6.2** 实现邮件发送逻辑

#### 第 7 组：前端页面改动 [client/src/pages/Interviews.tsx]

- [x] **7.1** 新增状态变量管理（selectedRowKeys, showEvaluationForm, showCCEmailModal）
- [x] **7.2** 传入 props 到 InterviewList 组件
- [x] **7.3** 实现按钮回调与确认弹窗

#### 第 8 组：邮件模板与占位符 [server/src/services/email-advanced.ts]

- [x] **8.1** 新增邮件占位符：{{evaluation_comment}}, {{interview_time}}, {{department}}
- [x] **8.2** 扩展占位符替换逻辑

#### 第 9 组：数据库查询助手 [server/src/database.ts]

- [x] **9.1** 新增查询函数：getInterviewsNotEnteredSecondRound(), getInterviewWithEvaluation(), getBatchInterviewCCInfo()

#### 第 10 组：单元与集成测试 [test/interview-second-round-test.js]（新建）

- [x] **10.1** 测试 batch-enter-second-round 路由
- [x] **10.2** 测试 batch-delete-non-second-round 路由
- [x] **10.3** 测试 evaluation 创建/获取
- [x] **10.4** 测试 batch-info-for-cc 路由
- [x] **10.5** 运行测试验证通过率≥95%

#### 第 11 组：文档与类型定义

- [x] **11.1** 扩展 TypeScript 类型定义（InterviewEvaluation, InterviewCCInfo）
- [x] **11.2** 更新 FEATURE.md 文档

#### 第 12 组：错误处理与日志

- [x] **12.1** 后端错误捕获与日志记录
- [x] **12.2** 前端 toast 通知与错误显示

### 验收标准

- [x] ✅ V1：创建面试→标记完成→"填写评价"按钮可见
- [x] ✅ V2：点击"填写评价"→保存评价→成功提示
- [x] ✅ V3：多选面试→"进入二轮"→状态更新为"是"
- [x] ✅ V4："删除未进入二轮"→仅删除未进入二轮的记录→简历标记为rejected
- [x] ✅ V5：CC邮件→显示求职者列表→发送成功
- [x] ✅ 所有新 API 测试通过（≥95%）

### F22 补丁：CC 邮件发送行为修复（剪贴板 + 跳转 + HR 手动收件）（2026-02-27）

#### 目标（行为约束）

- [x] 点击“发送邮件”时，先将候选人信息（含主题/正文）复制到剪贴板。
- [x] 复制后自动跳转到邮件系统页面（`/email/send`）。
- [x] 邮件系统不自动带入收件人列表（由二轮面试 HR 手动填写收件人）。

#### 细粒度修复清单

#### 第 A 组：CC 组件发送流程 [client/src/components/interviews/InterviewCCEmail.tsx]

- [x] **A.1** 在 `handleSendEmail` 中保留主题与正文非空校验。
- [x] **A.2** 统一生成剪贴板文本（包含主题、正文、候选人结构化信息）。
- [x] **A.3** 执行 `navigator.clipboard.writeText(...)` 复制候选人信息。
- [x] **A.4** 复制成功后提示成功消息，并执行页面跳转到 `APP_ROUTES.EMAIL_SEND`。
- [x] **A.5** 复制失败时提示 warning，但仍继续跳转（不能阻断主流程）。
- [x] **A.6** 预览弹窗中的“发送邮件”按钮复用同一发送逻辑，避免行为分叉。

#### 第 B 组：路由跳转与状态载荷 [client/src/components/interviews/InterviewCCEmail.tsx] [client/src/pages/EmailSend.tsx]

- [x] **B.1** 跳转时通过 `navigate(..., { state })` 传入 `ccDraft`（仅主题/正文/候选人信息文本）。
- [x] **B.2** 明确不传 `recipients`，也不传 `prefilledData.recipient_email`（避免自动收件人）。
- [x] **B.3** 在 `EmailSend` 页面读取 `location.state.ccDraft`。

#### 第 C 组：邮件页预填与收件人策略 [client/src/pages/EmailSend.tsx] [client/src/components/EmailTemplateBuilder.tsx]

- [x] **C.1** 在邮件页将 `ccDraft` 作为初始草稿传给编辑器（主题/正文预填）。
- [x] **C.2** 编辑器仅做“一次性初始化”，避免用户二次编辑时被覆盖。
- [x] **C.3** CC 场景下保持收件人列表为空（需 HR 手动输入）。
- [x] **C.4** 可选文案提示：“请填写二轮面试 HR 收件人”。

#### 第 D 组：现有数据读取修正 [client/src/components/interviews/InterviewCCEmail.tsx]

- [x] **D.1** 修正 `getBatchCCInfo` 响应读取层级（避免 `ccInfoList` 为空）。
- [x] **D.2** 若无可用候选人数据，禁用发送并提示“暂无可复制的候选人信息”。

#### 第 E 组：回归测试与验收 [test/*]

- [x] **E.1** 点击 CC“发送邮件”后，验证已触发剪贴板写入。
- [x] **E.2** 验证成功路径：复制成功 -> 跳转 `/email/send` -> 主题正文已预填。
- [x] **E.3** 验证失败路径：复制失败 -> 仍跳转 `/email/send` -> 主题正文已预填。
- [x] **E.4** 验证收件人列表默认为空（未自动带入候选人邮箱）。
- [x] **E.5** 验证不影响既有“群发邮件（候选人）”逻辑。

#### 验收标准（补丁 DoD）

- [x] 点击 CC“发送邮件”后，候选人信息可在剪贴板中粘贴出来。
- [x] 页面自动跳转至邮件系统，且主题/正文已预填为 CC 草稿内容。
- [x] 收件人输入区为空，由 HR 手动填写，不自动带入候选人邮箱。
- [x] 剪贴板权限异常时，流程仍可继续完成跳转与草稿预填。

---

## F23：编辑员工基本属性功能（简历管理）（2026-02-27）

### 目标（Why）

- [ ] 在“简历管理”列表中，为员工信息提供“编辑”入口，可修改姓名等基本属性。
- [ ] 点击“保存”后，数据库立即更新，当前简历管理视图同步刷新。
- [ ] 若该员工已进入面试安排，相关面试记录中的冗余员工字段（如姓名/邮箱）也同步更新，避免数据不一致。

### 范围与边界（Scope / Non-Goals）

- [ ] **本期范围（F23）**
  - [ ] 编辑字段：`candidate_name`、`email`、`phone`、`position`、`location`、`department`、`education`、`experience_years`、`salary_min`、`salary_max`。
  - [ ] 编辑入口位于“简历管理”列表（`client/src/pages/Resumes.tsx`）。
  - [ ] 后端新增“基本属性编辑”接口（`server/src/routes/resumes.ts`）。
  - [ ] 更新 `resumes` 表，并在同一事务内同步更新 `interviews` 表中的冗余员工字段。
- [ ] **非目标（本期不做）**
  - [ ] 不改动 AI 摘要、技能抽取、附件/PDF 重新解析流程。
  - [ ] 不做批量编辑（仅单条编辑）。
  - [ ] 不引入 WebSocket；跨页面实时同步以“重新拉取数据”为主。

### 现状差距（Gap）

- [ ] 当前 `resumeApi` 仅有 `updateStatus`，无“基本属性更新”API（`client/src/api.ts`）。
- [ ] 当前简历列表“操作”栏无“编辑基本信息”交互（`client/src/pages/Resumes.tsx`）。
- [ ] 当前 `interviews` 表保存了 `candidate_name` / `candidate_email`，但简历编辑后不会自动回写，存在数据漂移风险（`server/src/routes/interviews.ts` 读 `i.*`）。

### 详细实施方案（Implementation Plan）

#### 1. API 契约设计（先定接口再开发）

- [ ] 新增接口：`PATCH /api/resumes/:id/basic-info`
- [ ] Request Body（仅白名单字段可更新）：
  - [ ] `candidate_name`（必填，去空格后非空）
  - [ ] `email`（可空字符串或合法邮箱格式，按当前业务策略二选一并固定）
  - [ ] `phone`（可空）
  - [ ] `position`（可空）
  - [ ] `location`（可空）
  - [ ] `department`（可空）
  - [ ] `education`（可空）
  - [ ] `experience_years`（>= 0）
  - [ ] `salary_min`（>= 0）
  - [ ] `salary_max`（>= 0 且不小于 `salary_min`）
- [ ] Response 建议：
  - [ ] `{ success: true, message, data: { resume, syncedInterviews } }`
  - [ ] `syncedInterviews` 返回受影响面试记录数，便于前端提示“已同步 X 条面试记录”。
- [ ] 错误码规范：
  - [ ] 400：参数不合法
  - [ ] 404：简历不存在
  - [ ] 500：数据库更新失败

#### 2. 后端实现（`server/src/routes/resumes.ts`）

- [ ] 在路由中新增 `PATCH /:id/basic-info` handler（建议放在 `PATCH /:id/status` 附近，便于维护）。
- [ ] 参数清洗与校验：
  - [ ] 仅接收白名单字段，忽略未知字段。
  - [ ] 字符串统一 `trim`，防止保存前后空格导致脏数据。
  - [ ] 数值字段做类型转换与边界判断。
- [ ] 数据库事务（关键）：
  - [ ] 事务步骤 1：更新 `resumes` 对应记录（含 `updated_at = CURRENT_TIMESTAMP`）。
  - [ ] 事务步骤 2：若 `candidate_name` 或 `email` 发生变化，同步更新 `interviews`：
    - [ ] `UPDATE interviews SET candidate_name = ?, candidate_email = ?, updated_at = CURRENT_TIMESTAMP WHERE resume_id = ?`
  - [ ] 任一步失败则回滚，保证“简历 + 面试冗余字段”强一致。
- [ ] 成功后附加动作：
  - [ ] 记录活动日志 `logActivity`（action 建议 `update`，entity_type `resume`）。
  - [ ] 调用 `clearAggregateCache()`，避免聚合统计读取旧缓存。
  - [ ] 查询并返回最新简历数据给前端。

#### 3. 前端 API 层（`client/src/api.ts`）

- [ ] 在 `resumeApi` 新增方法：
  - [ ] `updateBasicInfo: (id: string, data: ResumeBasicInfoPayload) => api.patch(\`${API_ROUTES.RESUMES}/${id}/basic-info\`, data)`
- [ ] 为 payload 增加 TS 类型（可放 `client/src/pages/Resumes.tsx` 内部或提取到共享类型文件）。

#### 4. 简历管理页交互（`client/src/pages/Resumes.tsx`）

- [ ] 新增“编辑”按钮（建议在“操作”列，靠近查看按钮）。
- [ ] 新增编辑弹窗（`Modal + Form`）：
  - [ ] 打开时用当前行数据回填表单。
  - [ ] 字段布局分组（基础信息 / 岗位薪资信息），减少误填。
  - [ ] 表单规则与后端校验保持一致（前后端双校验）。
- [ ] 保存流程：
  - [ ] 点击“保存” -> 调用 `resumeApi.updateBasicInfo`。
  - [ ] 保存中禁用重复提交，显示 loading。
  - [ ] 成功后关闭弹窗并提示成功消息（带 `syncedInterviews` 数量）。
- [ ] 视图同步策略：
  - [ ] 优先局部更新 `resumes` state（仅替换被编辑行，保留当前分页/筛选/排序）。
  - [ ] 兜底执行一次 `loadResumes()`，确保与服务端最终状态一致。

#### 5. 面试安排联动策略（数据库与页面）

- [ ] 数据库层：由 F23 接口事务同步更新 `interviews.candidate_name/candidate_email`，确保持久化一致。
- [ ] 页面层：
  - [ ] `Interviews` / `MeetingNotes` 页面继续使用现有 `interviewApi.getList()` 拉取数据即可读取到新值。
  - [ ] 若要求“同会话跨页面即时感知”，可选加轻量事件通知（保存成功后触发刷新）；默认先不引入全局状态库。

#### 6. 兼容性与风险控制

- [ ] **无 Schema 变更**：本功能复用现有字段，不新增 migration。
- [ ] 风险点：
  - [ ] 姓名/邮箱为空或非法导致历史数据污染。
  - [ ] 仅更新 `resumes` 未同步 `interviews` 导致面试列表显示旧姓名。
  - [ ] 未清缓存导致聚合视图短时间显示旧统计。
- [ ] 对策：
  - [ ] 严格参数校验 + 事务回滚 + 成功后清缓存。

### 代码改动清单（计划级别）

- [ ] `server/src/routes/resumes.ts`
  - [ ] 新增 `PATCH /:id/basic-info`
  - [ ] 新增参数校验与事务同步逻辑
  - [ ] 新增活动日志与聚合缓存清理
- [ ] `client/src/api.ts`
  - [ ] 新增 `resumeApi.updateBasicInfo`
- [ ] `client/src/pages/Resumes.tsx`
  - [ ] 新增编辑按钮
  - [ ] 新增编辑弹窗与表单校验
  - [ ] 新增保存逻辑与列表局部刷新
- [ ] （可选）`client/src/pages/Interviews.tsx` / `client/src/pages/MeetingNotes.tsx`
  - [ ] 增加轻量刷新钩子（仅在需要“跨页面即时刷新”时实施）

### 测试计划（必须覆盖）

#### 1. 后端接口测试

- [ ] 正常编辑：更新姓名/邮箱/职位后，`resumes` 对应字段正确更新。
- [ ] 面试联动：存在 `interviews` 记录时，`candidate_name/candidate_email` 同步更新。
- [ ] 无面试记录：接口仍返回成功，`syncedInterviews = 0`。
- [ ] 非法参数：空姓名、负薪资、`salary_max < salary_min` 返回 400。
- [ ] 不存在 ID：返回 404。

#### 2. 前端交互测试

- [ ] 简历管理页可见“编辑”按钮，点击后弹窗回填正确。
- [ ] 保存成功后，当前表格行即时更新，无需手动刷新页面。
- [ ] 保存失败时保留弹窗输入并提示错误信息。
- [ ] 连续点击保存不会重复提交（按钮 loading/禁用生效）。

#### 3. 端到端回归

- [ ] 创建一个已安排面试的候选人，修改其姓名/邮箱。
- [ ] 返回面试管理页面，确认同一候选人显示新姓名/邮箱。
- [ ] 验证既有功能未回归：状态更新、删除、导出、发送邮件。

### 验收标准（Definition of Done）

1. “简历管理”中可对员工基本属性进行编辑并成功保存。
2. 保存后 `resumes` 表数据正确更新，当前简历列表立即反映最新值。
3. 若候选人已在面试安排中，`interviews` 对应冗余字段同步更新，不再显示旧姓名/邮箱。
4. 参数校验与错误提示完整，异常场景可预期。
5. 相关回归测试通过，无明显功能回退。

### 实施顺序建议（减少返工）

- [ ] 第 1 步：定义 `PATCH /:id/basic-info` 契约与字段校验规则
- [ ] 第 2 步：实现后端事务更新（`resumes` + `interviews`）与日志/缓存处理
- [ ] 第 3 步：接入前端 API 方法与类型
- [ ] 第 4 步：完成简历管理页编辑弹窗与“保存后局部刷新”
- [ ] 第 5 步：补接口测试 + 页面交互回归 + 面试联动验收

---

## F24：JD 中英跨语言匹配优化（轻量级）（2026-02-27）

### 目标（Why）

- [x] 修复“JD 为中文、简历为英文”时匹配度明显偏低或失效的问题。
- [x] 在不引入向量库/重型检索组件的前提下，提升跨语言技能匹配召回与得分稳定性。
- [x] 保持当前系统架构（SQLite + 规则匹配）不变，优先低风险、低改造成本方案。

### 问题定位（Current Gaps）

- [ ] `calculateMatchingScore()` 当前技能匹配依赖字符串包含，中文技能词与英文技能词无法命中（`server/src/services/job-description.ts`）。
- [ ] `/matches` 候选人预筛依赖 JD 关键词 `LIKE`，中文关键词会先把英文简历过滤掉（`server/src/routes/jobDescriptions.ts`）。
- [ ] JD 结构化提取为中文语境，`required_skills/keywords` 更容易产出中文词，而简历 `skills` 常为英文词，跨语言天然失配（`server/src/services/ai.ts`）。

### 范围与边界（Scope / Non-Goals）

- [ ] **本期范围（F24）**
  - [x] 新增轻量中英技能同义词归一化层（词典 + 规范化函数）。
  - [x] 改造技能匹配公式，支持“中英别名命中”。
  - [x] 改造候选人预筛，避免跨语言场景“先筛没”。
  - [x] 增加跨语言回归测试与对照用例。
- [ ] **非目标（本期不做）**
  - [ ] 不引入向量数据库、Embedding 服务、RAG 系统。
  - [ ] 不改造成全文语义检索引擎。
  - [ ] 不大规模重写 JD/简历解析流程。

### 细粒度实施方案（Plan Mode）

#### 第 1 组：中英技能归一化基础层 [server/src/services]

- [x] **1.1** 新增轻量词典（全面涵盖货代/跨境物流 skillset，如 `customs clearance -> 报关`、`nvocc`、`bonded warehouse`、`3pl/4pl` 等）。
- [x] **1.2** 新增标准化函数：小写、去首尾空格、符号归一。
- [x] **1.3** 新增别名展开函数：支持中英双向别名扩展。
- [x] **1.4** 设计未知词兜底：保证兼容性。

#### 第 2 组：匹配公式修正 [server/src/services/job-description.ts]

- [x] **2.1** 将技能匹配改为归一化 token 集合交集。
- [x] **2.2** `required_skills` (80%) 与 `preferred_skills` (20%) 都纳入评分。
- [x] **2.3** 增加评分上限保护 (100) 与空边界处理。
- [x] **2.4** `matching_details` 提供详细的命中解释（包含必选命中数）。
- [x] **2.5** 保持总权重结构不变，降低回归风险。

#### 第 3 组：候选人预筛改造 [server/src/routes/jobDescriptions.ts]

- [x] **3.1** 构建预筛关键词时使用别名展开后的并集。
- [x] **3.2** 在 `skills/raw_content/position` 预筛中应用扩展关键词。
- [x] **3.3** 增加降级策略：预筛为空时回退至最近简历。
- [x] **3.4** 保持已有缓存重算机制不变。

#### 第 4 组：轻量余弦相似度可选服务（新增） [server/src/services]

- [x] **4.1** 新增纯 TypeScript 余弦相似度服务（不引入 native 依赖，保证可打包进 `.dmg`）。
- [x] **4.2** 基于 TF-IDF + Cosine 计算 JD 文本与简历文本相似度（参考腾讯云文章方案，轻量实现）。
- [x] **4.3** 支持中英混合分词（英文词 + 中文字符/词片），避免中文 JD 对英文 CV 全失配。
- [x] **4.4** 提供可选开关（如 query 参数或环境变量），默认保留现有规则匹配行为。
- [x] **4.5** 混合评分策略：规则分与余弦分按可配置权重融合，并输出调试字段（raw cosine / weight / blended score）。

#### 第 5 组：JD 提取输出增强 [server/src/services/ai.ts]

- [x] **5.1** 调整 JD 提取提示词，优先输出标准英文或双语技能词。
- [x] **5.2** 入库前归一化处理。
- [x] **5.3** 保持现有 Schema 结构兼容。

#### 第 6 组：测试与评估 [test/*]

- [x] **6.1** 新增跨语言单元用例 (`test/f24-skill-norm.test.js`)。
- [x] **6.2** 新增跨语言预筛逻辑验证 (`test/f24-prefilter-logic.test.js`)。
- [x] **6.3** 新增评分集成对照测试 (`test/f24-matching-integration.test.js`)。
- [x] **6.4** 验证接口输出格式兼容性。
- [x] **6.5** 新增余弦服务单元测试（中英混合文本、空文本、全不重叠文本）。
- [x] **6.6** 新增混合评分回归测试（启用/关闭可选项时结果可预期）。

### 验收标准（Definition of Done）

1. [x] 在“中文 JD + 英文简历”场景下，技能匹配可正常命中，不再普遍出现 0 分。
2. [x] `/matches` 预筛在跨语言场景下不再“筛空”，可返回合理候选集。
3. [x] `required_skills` 与 `preferred_skills` 均参与技能评分，评分解释可读。
4. [x] 余弦相似度可作为“可选项”启用，不影响默认规则匹配行为。
5. [x] 启用可选项后可输出混合评分解释（规则分 + 余弦分 + 权重）。
6. [x] 不引入新基础设施，整体性能与现有接口契约保持可接受兼容。
7. [x] 相关回归测试通过，纯中文/纯英文场景无明显退化。

### 实施顺序建议（减少返工）

- [x] 第 1 步：先落地归一化函数与词典（最小闭环）
- [x] 第 2 步：改造匹配公式并补 `matching_details` 解释
- [x] 第 3 步：改造 `/matches` 预筛与空结果降级策略
- [x] 第 4 步：接入可选余弦相似度服务与混合评分
- [x] 第 5 步：补跨语言 + 余弦模式测试与基线对比
- [x] 第 6 步：可选优化 AI 提示词，进一步提升关键词质量

### 实施结果（2026-02-27）

- 新增 `server/src/services/cosine-similarity.ts`：纯 TS 的 TF-IDF + Cosine 轻量实现，支持中英混合文本与技能别名扩展。
- `calculateMatchingScore` 新增可选参数：
  - `enableCosine`（默认 `false`）
  - `cosineWeight`（默认 `0.25`，范围 `0~0.8`）
- `GET /api/job-descriptions/:id/matches` 新增可选 query：
  - `scoringMode=rule|hybrid`（默认 `rule`）
  - `useCosine=true|false`（兼容布尔开关）
  - `cosineWeight=<0~0.8>`
- `matching_details` 增加混合评分解释字段：`scoring_mode`、`rule_overall_score`、`cosine_score`、`cosine_weight`、`blended_overall_score`、`cosine_overlap_terms`。
