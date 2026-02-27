# HIRY 功能基线（FEATURE.md）

> 文档定位：基于当前代码的“可用功能清单 + 实现进度 + 已知边界”。
> 最近更新：`2026-02-27 22:55:00 CST`
> 代码基线：`server/src/index.ts`、`client/src/App.tsx`、`desktop/updater.ts`
> 测试快照：
> - API 全覆盖单测：`107/107` 通过（`test/report.json`，`2026-02-27T14:19:16Z`）
> - PDF 单测：`2/2` 通过（`test/pdf-report.json`）
> - 桌面单测：`5/5` 通过（`test/desktop-report.json`）

## 状态定义

- `✅ 已实现`：前后端链路可用，且已在当前代码中落地。
- `🟡 部分实现`：仅后端或仅组件存在，尚未形成完整用户链路，或测试覆盖不足。
- `⬜ 规划中`：暂未在当前代码中落地。

## 功能总览（按模块）

| 模块 | 子功能 | 状态 | 前端入口 | 后端接口/服务 | 说明 |
| --- | --- | --- | --- | --- | --- |
| 简历管理 | 列表/分页/搜索/筛选/排序 | ✅ 已实现 | `Resumes` | `GET /api/resumes` | 支持状态、经验、薪资、关键词筛选 |
| 简历管理 | 详情查看 | ✅ 已实现 | `ResumeDetail` | `GET /api/resumes/:id` | |
| 简历管理 | 单条 AI 摘要 | ✅ 已实现 | `ResumeDetail` | `POST /api/resumes/:id/summarize` | |
| 简历管理 | 批量 AI 摘要 | ✅ 已实现 | `Resumes` | `POST /api/resumes/batch-summarize` | |
| 简历管理 | 状态流转 | ✅ 已实现 | `Resumes` | `PATCH /api/resumes/:id/status` | |
| 简历管理 | 删除候选人 | ✅ 已实现 | `Resumes` | `DELETE /api/resumes/:id` | |
| 简历管理 | Excel 导出 | ✅ 已实现 | `Resumes` | `GET /api/resumes/export/excel` | |
| 简历管理 | 候选人对比（2-5 人） | ✅ 已实现 | `Resumes` | `POST /api/resumes/compare` | |
| 简历管理 | 结构化文件导入（CSV/Excel/JSON） | ✅ 已实现 | `Resumes` | `POST /api/resumes/import` | |
| 简历管理 | PDF 批量导入（多选+部门） | ✅ 已实现 | `Resumes` | `POST /api/resumes/batch-upload-pdf` | 支持多字段名兼容与错误归因 |
| 简历管理 | PDF 批处理任务状态查询 | ✅ 已实现 | `Resumes` | `GET /api/resumes/job/:jobId/status` | 支持进度百分比与结果统计 |
| 简历管理 | 简历原始附件下载 | ✅ 已实现 | `Resumes` | `GET /api/resumes/:id/attachment` | 已集成至简历列表与详情 |
| 简历管理 | 看板视图 (Kanban) | ⬜ 规划中 | `Resumes` | `PATCH /api/resumes/:id/status` | 见 F15 计划 |
| 邮件抓取 | IMAP 抓取简历（手动） | ✅ 已实现 | `Resumes` | `POST /api/resumes/fetch` | |
| 邮件抓取 | 定时抓取（cron） | ✅ 已实现 | 无 | `server/src/index.ts` + `services/email.ts` | 每天 8:00 触发 |
| 仪表盘 | 统计卡片/漏斗/趋势/技能 | ✅ 已实现 | `Dashboard` | `GET /api/dashboard/stats` | |
| 仪表盘 | 活动日志时间线 | ✅ 已实现 | `Dashboard` | `GET /api/activity-logs` | |
| JD 管理 | 文本创建 JD | ✅ 已实现 | `Dashboard` | `POST /api/job-descriptions` | |
| JD 管理 | doc/docx/pdf/txt/md 批量导入 | ✅ 已实现 | `Dashboard` | `POST /api/job-descriptions/import` | 支持批量 |
| JD 管理 | JD 历史列表与搜索 | ✅ 已实现 | `Dashboard` | `GET /api/job-descriptions` | |
| JD 管理 | JD 详情 | ✅ 已实现 | `Dashboard` | `GET /api/job-descriptions/:id` | |
| JD 管理 | JD 编辑/删除 | ✅ 已实现 | `Dashboard` | `PUT/DELETE /api/job-descriptions/:id` | |
| JD 管理 | 点击 JD 获取匹配候选人 | ✅ 已实现 | `Dashboard` | `GET /api/job-descriptions/:id/matches` | 服务端预筛 + 增量重算 |
| JD 管理 | 中英跨语言匹配优化（F24，可选余弦相似度） | ✅ 已实现 | `Dashboard` | `services/job-description.ts` + `services/cosine-similarity.ts` | 支持 `scoringMode=hybrid` + `cosineWeight` 可选混合评分 |
| 面试管理 | 创建/列表/编辑/删除 | ✅ 已实现 | `Interviews` | `GET/POST/PUT/DELETE /api/interviews` | |
| 面试管理 | 填写面试评价 | ✅ 已实现 | `Interviews` | `POST /api/interviews/:id/evaluation` | 支持评分与多维度意见 |
| 面试管理 | 二轮标记与批量删除 | ✅ 已实现 | `Interviews` | `/api/interviews/batch-*` | 支持标记二轮入选，删除未入选并自动标记简历拒绝 |
| 面试管理 | CC 邮件生成与发送补丁 | ✅ 已实现 | `Interviews` | `GET /api/interviews/batch-info-for-cc` | 支持复制到剪贴板并跳转预填邮件中心 |
| 面试管理 | 面试邀请发送 | ✅ 已实现 | `Interviews` | `POST /api/interviews/:id/send-invite` | 已统一跳转至邮件中心 |
| 转写纪要 | 音频上传转写 | ✅ 已实现 | `MeetingNotes` | `POST /api/transcription/upload` | |
| 转写纪要 | 转写查询（单条/按面试） | ✅ 已实现 | `MeetingNotes` | `GET /api/transcription/:id`、`GET /api/transcription/interview/:interviewId` | |
| 转写纪要 | AI 纪要生成 | ✅ 已实现 | `MeetingNotes` | `POST /api/transcription/:id/summary` | |
| 转写纪要 | AnythingLLM/DeepSeek 摘要后端切换 | ✅ 已实现 | `Settings` 配置 | `services/transcription.ts` + `services/anythingllm.ts` | |
| 技能标签 | 标签 CRUD/批量创建/自动提取 | ✅ 已实现 | `SkillTags` | `/api/skill-tags/*` | |
| 候选人评价 | 评价新增/删除/统计 | ✅ 已实现 | `ResumeDetail` | `/api/evaluations/*` | |
| 邮件模板 | 列表/新增/编辑 | ✅ 已实现 | `Settings` | `GET/POST/PUT /api/email-templates` | |
| 邮件模板 | 模板导入 + Mock 导入 | ✅ 已实现 | `Settings` | `POST /api/email-templates/import*` | |
| 系统配置 | Email/Zoom/DeepSeek/Whisper 配置与测试 | ✅ 已实现 | `Settings` | `/api/config/*` | |
| 系统配置 | AnythingLLM 配置与测试 | ✅ 已实现 | `Settings` | `PUT/POST /api/config/anythingllm*` | |
| 高级邮件（F13+F16） | 独立邮件发送页 | ✅ 已实现 | `/email/send` | `/api/emails/send` | 支持模板侧边栏加载、批量发送 |
| 高级邮件（F13+F16） | 占位符/渲染/草稿/历史 | ✅ 已实现 | `EmailSend` | `/api/emails/*` | 支持 AI 智能生成邮件内容 |
| 路由规范化（F17） | canonical/deprecated 路径收敛与 smoke test | 🟡 部分实现 | `App/Layout` | `server/src/index.ts` | 已建立路由常量与测试覆盖，API 路径常量仍待推进 |
| 全文搜索（F12） | FTS5 搜索与建议 | ✅ 已实现 | `Dashboard` | `/api/resumes/search` | **已修复 SQLITE_MISMATCH 兼容性** |
| 聚合分析（F12） | 按岗位/地区/属性聚合 | ✅ 已实现 | `Dashboard` | `/api/resumes/aggregate/*` | 支持缓存机制与实时刷新 |
| 桌面版（Electron） | 主进程拉起后端并加载前端 | ✅ 已实现 | 桌面应用 | `desktop/main.ts` | |
| 桌面版（Electron） | DeepSeek `.env` 回退链路 | ✅ 已实现 | 桌面应用 | `ENV_FILE_PATH` + `resolveDeepSeekRuntimeConfig()` | DB > ENV > 默认值 |
| 桌面版（Electron） | 手动更新入口（Releases） | ✅ 已实现 | 菜单 `Help` | `desktop/updater.ts` | 已取消自动 fetch 更新 |
| 桌面版（Electron） | macOS `.dmg` 打包链路 | ✅ 已实现 | CLI | `npm run dist:dmg` / `dist:dmg:offline` | 已产物验证 |
| 桌面版（Electron） | Windows `.exe` 打包验证 | 🟡 部分实现 | CLI | `electron-builder win/nsis` | 配置已在，当前环境未完成实机验证 |

## 已落地的关键架构点

1. JD 匹配采用“低资源 + 快响应”策略：
- 服务端关键词预筛候选池（限制重算范围）。
- `resume_jd_matching` 按 JD 更新时间和简历更新时间做增量重算。
- 前端仅在点击 JD 时请求匹配结果，并按 `jd.id + updated_at` 做会话缓存。

2. 邮件系统全链路打通：
- 引入 `EmailTemplateBuilder` 作为核心编辑器，支持跨区拖拽与 HTML 双模式。
- 建立统一的 `/email/send` 导航中心，整合 `Resumes`、`Interviews` 与 `Dashboard` 入口。
- 支持 `{{variable}}` 占位符与 `{{ai:prompt}}` 动态内容生成。

3. FTS5 搜索解耦优化：
- 解决了 TEXT UUID 与 INTEGER rowid 的类型冲突，通过 `resume_id` 独立列实现同步。

## 当前边界与风险

1. API 自动化测试已达 `92` 个用例，基本覆盖了全量 Edge Case 与高访问场景。
2. 桌面分发风险：
- macOS 正式发布仍需 Developer ID 签名以改善安装体验。
- 目前更新策略为手动下载安装包，不再自动拉取更新。
3. 安全基线风险：
- 配置密钥仍主要存储于数据库明文字段，未引入加密存储层。

## 下一阶段建议（按优先级）

1. **员工基础属性编辑联动 (F23)**：补齐简历管理编辑与面试冗余字段同步更新链路。
2. **路由重构 (F17)**：统一前后端路由命名规范，减少别名歧义。
3. **安全增强**：引入配置密钥加密存储层。
4. **看板视图 (F15)**：实现可视化拖拽的候选人流程管理。
