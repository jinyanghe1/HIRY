# HIRY 功能基线（FEATURE.md）

> 文档定位：当前版本“可用功能清单 + 实现进度 + 已知边界”。
> 最近更新：`2026-02-23 15:47:53 CST`
> 对应版本快照：`UPDATE.md / ENTRY-20260223-154214`

## 维护规则

1. `UPDATE.md` 每新增一个版本条目，`FEATURE.md` 需同步刷新功能状态。
2. 功能状态统一使用：`✅ 已实现`、`🟡 部分实现`、`⬜ 规划中`。
3. 功能描述必须落到“前端入口 + 后端接口/服务”，避免只写概念。

## 功能总览（按模块）

| 模块 | 子功能 | 状态 | 前端入口 | 后端接口/服务 |
| --- | --- | --- | --- | --- |
| 简历管理 | 列表/分页/搜索/多维筛选/排序 | ✅ 已实现 | `Resumes` | `GET /api/resumes` |
| 简历管理 | 简历详情展示 | ✅ 已实现 | `ResumeDetail` | `GET /api/resumes/:id` |
| 简历管理 | 单条 AI 摘要 | ✅ 已实现 | `ResumeDetail` | `POST /api/resumes/:id/summarize` |
| 简历管理 | 批量 AI 摘要（并发控制） | ✅ 已实现 | `Resumes` | `POST /api/resumes/batch-summarize` |
| 简历管理 | 候选人状态流转 | ✅ 已实现 | `Resumes` | `PATCH /api/resumes/:id/status` |
| 简历管理 | 删除候选人 | ✅ 已实现 | `Resumes` | `DELETE /api/resumes/:id` |
| 简历管理 | Excel 导出 | ✅ 已实现 | `Resumes` | `GET /api/resumes/export/excel` |
| 简历管理 | 候选人对比（2-5人） | ✅ 已实现 | `Resumes` | `POST /api/resumes/compare` |
| 简历管理 | 结构化导入（CSV/Excel/JSON） | ✅ 已实现 | `Resumes` | `POST /api/resumes/import` |
| 简历管理 | PDF 批量导入（多选+部门） | ✅ 已实现 | `Resumes` | `POST /api/resumes/batch-upload-pdf` |
| 简历管理 | PDF 批处理任务状态查询 | ✅ 已实现 | （前端暂未轮询展示） | `GET /api/resumes/job/:jobId/status` |
| 简历管理 | 原始附件下载 | ✅ 已实现 | （详情链路可接入） | `GET /api/resumes/:id/attachment` |
| 邮件抓取 | IMAP 抓取并入库简历 | ✅ 已实现 | `Settings` 配置后自动执行 | `POST /api/resumes/fetch` + 定时任务 |
| 仪表盘 | 统计/趋势/漏斗/转化率 | ✅ 已实现 | `Dashboard` | `GET /api/dashboard/stats` |
| 仪表盘 | 活动日志时间线 | ✅ 已实现 | `Dashboard` | `GET /api/activity-logs` |
| 仪表盘-JD | 文本粘贴创建 JD | ✅ 已实现 | `Dashboard` JD上传 | `POST /api/job-descriptions` |
| 仪表盘-JD | doc/docx/pdf/txt/md 批量导入 JD | ✅ 已实现 | `Dashboard` JD上传 | `POST /api/job-descriptions/import` |
| 仪表盘-JD | JD 历史浏览与搜索 | ✅ 已实现 | `Dashboard` 查看JD | `GET /api/job-descriptions` |
| 仪表盘-JD | JD 详情获取 | ✅ 已实现 | `Dashboard`（编辑前读取） | `GET /api/job-descriptions/:id` |
| 仪表盘-JD | JD 编辑/删除 | ✅ 已实现 | `Dashboard` 查看JD | `PUT/DELETE /api/job-descriptions/:id` |
| 仪表盘-JD | 点击 JD 获取高匹配候选人 | ✅ 已实现 | `Dashboard` 查看JD | `GET /api/job-descriptions/:id/matches` |
| 面试管理 | 面试创建/列表/编辑/删除 | ✅ 已实现 | `Interviews` | `GET/POST/PUT/DELETE /api/interviews` |
| 面试管理 | 面试邀请发送 | ✅ 已实现 | `Interviews` | `POST /api/interviews/:id/send-invite` |
| 转写纪要 | 音频上传转写 | ✅ 已实现 | `MeetingNotes` | `POST /api/transcription/upload` |
| 转写纪要 | 转写内容查询 | ✅ 已实现 | `MeetingNotes` | `GET /api/transcription/:id` |
| 转写纪要 | 按面试查询转写 | ✅ 已实现 | `MeetingNotes` | `GET /api/transcription/interview/:interviewId` |
| 转写纪要 | AI 生成面试纪要 | ✅ 已实现 | `MeetingNotes` | `POST /api/transcription/:id/summary` |
| 转写纪要 | AI 摘要后端可配置 (AnythingLLM/DeepSeek) | ✅ 已实现 | `Settings` | `services/transcription.ts` |
| 技能标签 | 标签 CRUD/批量创建/自动提取 | ✅ 已实现 | `SkillTags` | `/api/skill-tags/*` |
| 候选人评价 | 新增评价/删除评价/统计 | ✅ 已实现 | `ResumeDetail` | `/api/evaluations/*` |
| 邮件模板 | 模板列表/新增/编辑 | ✅ 已实现 | `Settings` | `GET/POST/PUT /api/email-templates` |
| 邮件模板 | 模板导入 + Mock 数据导入 | ✅ 已实现 | `Settings` | `POST /api/email-templates/import*` |
| 系统配置 | Email/Zoom/DeepSeek/Whisper 配置与连通测试 | ✅ 已实现 | `Settings` | `/api/config/*` |
| 系统配置 | AnythingLLM 配置与连通测试 | ✅ 已实现 | `Settings` | `PUT/POST /api/config/anythingllm*` |
| 搜索增强（F12） | FTS5 搜索服务 | 🟡 部分实现 | （前端未接入） | `server/src/services/search.ts` |
| 邮件增强（F13） | 邮件渲染/草稿/发送增强路由 | 🟡 部分实现 | （未挂载到主服务） | `server/src/routes/emails.ts` |

## JD 模块关键实现点（当前版本）

1. 支持两种输入：文本粘贴、批量文件导入（doc/docx/pdf/txt/md）。
2. 已落地 `job-description(ai生成) -> file(源文件)` 映射字段：
   - `ai_description`, `keywords`, `source_file_name`, `source_file_path`, `source_file_type`。
3. 匹配策略采用“低资源高响应”实现：
   - 服务端关键词 SQL 预筛候选集。
   - 仅对过期缓存或变更数据做增量重算。
   - 前端点击 JD 才拉取匹配结果，并做本地会话缓存。

## 当前已知限制

1. `npm run test:api` 当前失败：`SQLITE_MISMATCH`（`test/run-api-unit-tests.js:115`），与 FTS/主键类型耦合相关，待修复。
2. `Resumes` 页对 PDF 批处理仅触发任务，任务进度轮询 UI 未完整展示。
3. `.doc` 文档解析依赖降级策略，旧格式文件存在兼容性波动。
4. 配置密钥仍为明文存储，需引入加密存储方案。

## 下一阶段建议（来自 TODO）

1. 完整打通 F12：对外暴露全文检索 API 并前端接入。
2. 完整打通 F13：挂载邮件增强路由并补全页面交互。
3. 修复 API 单测基线，恢复“全接口回归一键可用”状态。
