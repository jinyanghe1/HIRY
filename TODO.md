# HIRY Web - 技术栈与API接口清单

## 重要：TODO完成的情况应该动态写入！完成TODO之后，应该：1）修改TODO文件，追加完成情况和新增TODO；2）追加UPDATE.md文件，记录完成情况和新增的api接口功能；3）进行单元测试，将结果动态写入TESTLOG中；4）在FEATURE.md 文件中动态更新程序支持的所有功能，要求细粒度且全面，包括实现进度。

## 技术栈 ... (以下保持不变)

<!-- API_UNIT_TEST_DYNAMIC_START -->
## API 接口单元测试动态展示（自动生成）

- 数据来源：`test/api-cases.js` + `test/report.json`
- 最近执行时间：2026-02-23T08:34:31.940Z
- 用例总数：57，已执行：57，通过：57，失败：0

| 用例ID | 方法 | 路径 | 最近结果 |
|------|------|------|------|
| config.get | GET | /api/config | 通过 |
| config.testEmail | POST | /api/config/test-email | 通过 |
| config.testZoom | POST | /api/config/test-zoom | 通过 |
| config.putEmail | PUT | /api/config/email | 通过 |
| config.putZoom | PUT | /api/config/zoom | 通过 |
| config.putDeepseek | PUT | /api/config/deepseek | 通过 |
| config.putWhisper | PUT | /api/config/whisper | 通过 |
| config.putAnythingLLM | PUT | /api/config/anythingllm | 通过 |
| config.testAnythingLLM | POST | /api/config/test-anythingllm | 通过 |
| resumes.list | GET | /api/resumes | 通过 |
| resumes.detail | GET | /api/resumes/:id | 通过 |
| resumes.fetch | POST | /api/resumes/fetch | 通过 |
| resumes.summarize | POST | /api/resumes/:id/summarize | 通过 |
| resumes.batchSummarize | POST | /api/resumes/batch-summarize | 通过 |
| resumes.batchUploadPdf | POST | /api/resumes/batch-upload-pdf | 通过 |
| resumes.jobStatus | GET | /api/resumes/job/:jobId/status | 通过 |
| resumes.attachment | GET | /api/resumes/:id/attachment | 通过 |
| resumes.updateStatus | PATCH | /api/resumes/:id/status | 通过 |
| resumes.delete | DELETE | /api/resumes/:id | 通过 |
| resumes.exportExcel | GET | /api/resumes/export/excel | 通过 |
| resumes.compare | POST | /api/resumes/compare | 通过 |
| resumes.import | POST | /api/resumes/import | 通过 |
| interviews.list | GET | /api/interviews | 通过 |
| interviews.create | POST | /api/interviews | 通过 |
| interviews.sendInvite | POST | /api/interviews/:id/send-invite | 通过 |
| interviews.update | PUT | /api/interviews/:id | 通过 |
| interviews.delete | DELETE | /api/interviews/:id | 通过 |
| transcription.upload | POST | /api/transcription/upload | 通过 |
| transcription.get | GET | /api/transcription/:id | 通过 |
| transcription.byInterview | GET | /api/transcription/interview/:interviewId | 通过 |
| transcription.summary | POST | /api/transcription/:id/summary | 通过 |
| transcription.uploadWithAnythingLLM | POST | /api/transcription/upload | 通过 |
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
| emailTemplates.update | PUT | /api/email-templates/:id | 通过 |
| emailTemplates.import | POST | /api/email-templates/import | 通过 |
| emailTemplates.importMock | POST | /api/email-templates/import-mock | 通过 |
| jobDescriptions.create | POST | /api/job-descriptions | 通过 |
| jobDescriptions.import | POST | /api/job-descriptions/import | 通过 |
| jobDescriptions.list | GET | /api/job-descriptions | 通过 |
| jobDescriptions.detail | GET | /api/job-descriptions/:id | 通过 |
| jobDescriptions.update | PUT | /api/job-descriptions/:id | 通过 |
| jobDescriptions.matches | GET | /api/job-descriptions/:id/matches | 通过 |
| jobDescriptions.delete | DELETE | /api/job-descriptions/:id | 通过 |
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
4. ⬜ [F12] 全文搜索与聚合系统（新增功能块）。
5. ⬜ [F13] 邮件发送增强系统（新增功能块）。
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

<!-- PDF_IMPORT_TEST_DYNAMIC_START -->
## PDF 导入/解析测试动态展示（自动生成）

- 数据来源：`test/pdf-report.json`
- 最近执行时间：2026-02-23T08:34:41.371Z
- 用例总数：2，通过：2，失败：0，状态：通过

| 用例ID | 结果 | 说明 |
|------|------|------|
| pdf.parseResume | 通过 | {"name":"张三","phone":"13800138000","email":"zhangsan@example.com"} |
| pdf.importViaEmailAttachment | 通过 | {"imported":1,"candidate_name":"张三","phone":"13800138000"} |
<!-- PDF_IMPORT_TEST_DYNAMIC_END -->

<!-- DESKTOP_UNIT_TEST_DYNAMIC_START -->
## 桌面打包/更新单元测试动态展示（自动生成）

- 数据来源：`test/desktop-report.json`
- 最近执行时间：2026-02-23T08:33:57.248Z
- 用例总数：5，通过：5，失败：0，状态：通过

| 用例ID | 结果 | 说明 |
|------|------|------|
| deepseek.env-fallback | 通过 | {"apiKey":"env-deepseek-key","model":"deepseek-chat","baseUrl":"https://env.deepseek.example","source":"env"} |
| deepseek.db-priority | 通过 | {"apiKey":"db-deepseek-key","model":"deepseek-reasoner","baseUrl":"https://db.deepseek.example","source":"db"} |
| deepseek.db-partial-fallback-env-key | 通过 | {"apiKey":"env-deepseek-key","model":"db-model-only","baseUrl":"https://env.deepseek.example","source":"env"} |
| updater.cooldown-same-version | 通过 | {"cooldownMs":1800000} |
| updater.cooldown-different-version | 通过 | {"ok":true} |
<!-- DESKTOP_UNIT_TEST_DYNAMIC_END -->

## 桌面打包与动态更新实施记录（2026-02-23 16:41 CST）

### 目标

1. 将当前项目打包为可分发桌面应用（`dmg + exe`）。
2. 默认从 `.env` 启用 DeepSeek。
3. 支持 GitHub Release 的手动确认更新（源仓库：`jinyanghe1/HIRY`）。

### 技术选型

1. 桌面框架：`Electron`
2. 打包工具：`electron-builder`
3. 更新策略：`electron-updater` + 手动确认下载/安装
4. 依赖追踪：构建前自动生成 `DEPENDENCIES.txt`

### 实现路径与完成状态

1. 根构建链路
- 新增脚本：`build:client`、`build:server`、`build:desktop:ts`、`build:desktop`、`pack:desktop`、`dist:desktop`、`gen:deps-report`、`test:desktop`。
- 文件：`package.json`、`tsconfig.desktop.json`。

1. 桌面主进程/预加载/更新模块
- 新增：`desktop/main.ts`、`desktop/preload.ts`、`desktop/updater.ts`、`desktop/update-state.ts`。
- 能力：拉起 server 子进程、等待 `/api/health`、加载主界面、15 秒后检查更新、每 6 小时轮询、手动确认下载与安装、失败冷却。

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
