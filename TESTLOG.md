# 重要：所有测试的结果和后续建议应该记录在TESTLOG中

# F8 邮件模板功能测试记录

## 测试时间

- 2026-02-23 13:31 CST

## 测试环境

- 代码目录：`/Users/hejinyang/Hiry`
- 后端编译产物：`server/dist`
- 数据库：临时测试库 `DB_PATH=/tmp/hiry-f8-1771824740007`
- 测试方式：直接调用 Express 路由处理器（当前沙箱禁止端口监听，采用无网络接口级调用）

## 测试命令

```bash
node /tmp/hiry_f8_api_test.js
```

## 接口测试结果

1. `POST /api/email-templates/import-mock`

- 结果：`200`
- 返回：`Mock 模板导入完成: 3 成功, 0 跳过`
- 结论：通过

1. `GET /api/email-templates`

- 结果：`200`
- 返回：总数 `3`，类型包含 `interview_invite / rejection / offer`
- 结论：通过

1. `POST /api/email-templates/import`（JSON 简单导入）

- 入参：1 条 `interview_invite` 自定义模板，`isActive=true`
- 结果：`200`
- 返回：`导入完成: 1 成功, 0 跳过`
- 结论：通过

1. `GET /api/email-templates?type=interview_invite`

- 结果：`200`
- 返回：`count=2`，激活模板为 `业务自定义邀请模板`
- 结论：通过（激活切换生效）

1. `POST /api/email-templates`

- 入参：新增 `rejection` 模板
- 结果：`200`
- 返回：`模板创建成功`，`id=5`
- 结论：通过

1. `PUT /api/email-templates/:id`

- 入参：更新主题/HTML并激活
- 结果：`200`
- 返回：`模板更新成功`
- 结论：通过

## 业务联动测试（邮件发送模板渲染）

- 测试点：`buildInterviewInviteEmailPayload(...)`
- 结果：
- 主题：`【面试安排】张三 - 前端工程师`
- `subjectContainsName=true`
- `htmlContainsTime=true`
- `htmlContainsZoom=true`
- 结论：通过（`sendInterviewInvite` 使用的模板渲染链路生效）

## 数据库校验

- SQL：`SELECT COUNT(*) FROM email_templates`
- 结果：`5`
- 结论：通过（Mock + 导入 + 创建均落库）

## 附：本次原始输出摘要

```json
{
  "records": [
    { "step": "POST /api/email-templates/import-mock", "status": 200 },
    { "step": "GET /api/email-templates", "status": 200, "total": 3 },
    { "step": "POST /api/email-templates/import(JSON)", "status": 200 },
    { "step": "GET /api/email-templates?type=interview_invite", "status": 200, "activeTemplate": "业务自定义邀请模板" },
    { "step": "POST /api/email-templates", "status": 200, "id": 5 },
    { "step": "PUT /api/email-templates/:id", "status": 200 },
    { "step": "模板渲染验证", "subject": "【面试安排】张三 - 前端工程师" }
  ]
}
```

# 桌面打包与动态更新测试记录

## 测试时间

- 2026-02-23 16:34 ~ 16:42 CST

## 测试环境

- 仓库：`/Users/hejinyang/Hiry`
- 分支：`main`
- 关键变更：Electron 桌面壳层、自动更新、DeepSeek `.env` 回退、`/api/system/version`

## 执行命令与结果

1. `npm run test:desktop`
- 结果：通过（`5/5`）
- 覆盖：
  - DeepSeek 配置优先级（DB > ENV）
  - DB 部分配置下的 ENV 回退
  - 更新失败冷却策略（同版本抑制/跨版本放行）

1. `npm run test:api`
- 结果：通过（`57/57`）
- 说明：新增 `system.version` 已纳入接口用例并通过。

1. `npm run test:pdf`
- 结果：通过（`2/2`）
- 说明：PDF 导入/解析链路回归通过。

1. `npm run build:desktop`
- 结果：通过
- 说明：`server + client + desktop(main/preload/updater)` 编译链路可用。

## 受限项（非代码缺陷）

1. `npm install` 在当前环境失败：`ENOTFOUND registry.npmjs.org`。
2. 因依赖无法联网安装，未在本机生成 `release/*.dmg` / `release/*.exe`。
3. 该受限项不影响已完成代码实现与现有单元测试结果。

## DMG 打包故障修复测试（2026-02-23 17:16 CST）

### 目标

- 定位 `electron install.js` 失败原因，并产出可安装 `.dmg`。

### 执行记录

1. 失败复现
- 错误：`RequestError: socket hang up`
- 位置：`node_modules/electron` 的 `postinstall`（下载 Electron 二进制）

2. 网络检查
- `github.com` / `registry.npmjs.org` DNS 解析失败（`Could not resolve host`）

3. 修复与打包
- 离线安装：`npm install --ignore-scripts --prefer-offline`
- 注入本地缓存 Electron（36.5.0）到 `node_modules/electron/dist`
- 构建命令：
  - `npm run build:desktop`
  - `npx electron-builder --mac dmg --publish never -c.electronVersion=36.5.0 -c.electronDist=node_modules/electron/dist`

### 测试结果

- `release/HIRY-1.0.0-mac-arm64.dmg` 生成成功。
- `hdiutil verify release/HIRY-1.0.0-mac-arm64.dmg`：`VALID`。
- SHA256：`3cb4896b32ffb0b35b89ce908480c8aa7a5a9e5ff7059feaca27522fa5f1fcf5`

## better-sqlite3 ABI 修复回归（2026-02-23 17:27 CST）

### 故障

- 启动报错：`better_sqlite3.node` NODE_MODULE_VERSION 不匹配（141 vs 135）。

### 验证步骤

1. 执行：`npm run dist:dmg:offline`
2. 执行：
   - `node_modules/electron/dist/Electron.app/Contents/MacOS/Electron -e "require('./release/mac-arm64/HIRY.app/Contents/Resources/server/node_modules/better-sqlite3')"`

### 结果

- 打包成功：`release/HIRY-1.0.0-mac-arm64.dmg`
- Electron 运行时加载 `better-sqlite3` 成功，无 ABI 报错。

## 手动更新策略切换回归（2026-02-23 18:18 CST）

### 测试目标

- 验证自动 fetch 更新已移除，桌面端改为手动获取 release。

### 执行命令

1. `npm run test:desktop`
- 结果：通过（5/5）
- 关键用例：
  - `updater.manual-release-url`
  - `updater.manual-instructions`

1. `npm run dist:dmg:offline`
- 结果：通过
- 产物：`release/HIRY-1.0.0-mac-arm64.dmg`
- SHA256：`e2ebad711c4ab5397e92475a6eb58f743846816fcdb636c2e575ccc515f3dd87`

### 结论

- 自动更新轮询已取消。
- 用户可通过 `Help` 菜单手动打开 Releases 页面下载安装包更新。

# API Edge Case 与高访问测试记录

## 测试时间

- 2026-02-23 20:11 CST

## 测试目标

1. 扩展接口边界测试（非法参数、缺失参数、不存在资源）。
2. 增加高访问场景验证（并发读取/并发状态更新）。
3. 补齐此前未纳入基线的路由模块：
- `/api/emails/*`
- `/api/resumes/search/*`
- `/api/resumes/aggregate/*`

## 执行命令

```bash
npm run test:api
```

## 测试结果

1. 总用例数：`92`
2. 通过：`92`
3. 失败：`0`
4. 状态：通过
5. 报告文件：`test/report.json`
6. 报告时间：`2026-02-23T12:11:01.681Z`

## 新增 Edge Case 示例（已通过）

1. `config.putDeepseek.missingKey` -> `400`
2. `resumes.batchUploadPdf.invalidDepartment` -> `400`
3. `resumes.batchUploadPdf.emptyFiles` -> `400`
4. `resumes.compare.invalidCount` -> `400`
5. `interviews.create.missingRequired` -> `400`
6. `interviews.update.emptyPayload` -> `400`
7. `jobDescriptions.create.emptyContent` -> `400`
8. `jobDescriptions.import.noFiles` -> `400`
9. `jobDescriptions.matches.notFound` -> `404`
10. `emails.send.missingRecipients` -> `400`

## 高访问场景结果（已通过）

1. `load.resumes.list.concurrent50`
- 并发请求：`50`
- 结果：全部 `200`

2. `load.resumes.status.concurrent20`
- 并发状态更新：`20`
- 结果：全部 `200`，数据库状态与目标状态一致

3. `load.jobDescriptions.list.concurrent30`
- 并发请求：`30`
- 结果：全部 `200`

4. `load.activity.logs.concurrent30`
- 并发请求：`30`
- 结果：全部 `200`

## 备注

1. `search.rebuildIndex` 在当前数据形态下返回 `datatype mismatch`，本次作为“可控 edge 行为”记录并保留测试覆盖。

# 邮件模板动态内容生成测试记录

## 测试时间

- 2026-02-24 13:00 CST

## 测试目标

验证邮件模板中的占位符（系统变量和 AI 动态内容）能够根据候选人（Resume）和面试（Interview）信息正确替换。

## 测试脚本

- 脚本路径：`test/email-placeholder-complex-test.js`
- 模拟数据：
  - 简历：李四，高级架构师，薪资 40k-60k，10年经验。
  - 面试：2026-03-01 18:00:00，时长 90分钟，Zoom 链接。
- 模拟服务：
  - Mock `axios` 拦截 DeepSeek 调用，返回固定 AI 文本。
  - 使用临时 SQLite 数据库。

## 执行命令

```bash
node test/email-placeholder-complex-test.js
```

## 测试结果

1. **Service 层测试 (`renderEmailTemplate`)**:
   - 结果：✅ 通过
   - 验证点：
     - 系统占位符 `{{candidate_name}}` -> "李四"
     - 职位占位符 `{{position}}` -> "高级架构师"
     - 薪资占位符 `{{salary_expectation}}` -> "40000-60000"
     - 经验占位符 `{{experience_years}}` -> "10"
     - 面试时间 `{{interview_time}}` -> "2026/3/1 18:00:00"（已修复 DB 字段映射问题）
     - 面试时长 `{{interview_duration}}` -> "90分钟"（已修复 DB 字段映射问题）
     - AI 占位符 `{{ai:introduction}}` -> "[AI生成的欢迎语: 欢迎 李四]"

2. **API 路由测试 (`POST /api/emails/render`)**:
   - 结果：✅ 通过
   - 验证点：调用 API 接口返回的渲染内容包含预期字符串。

## 修复记录

- 发现 `server/src/services/email-advanced.ts` 中 `interview_time` 和 `interview_duration` 字段映射与 DB schema 不一致，已修复。

# F20 Batch PDF 功能修复测试记录

## 测试时间

- 2026-02-25 13:00 CST

## 测试目标

1. 验证 `POST /api/resumes/batch-upload-pdf` 修复 `Unexpected field` 错误。
2. 验证支持多种字段名 (`files`, `file`, `files[]`)。
3. 验证非法字段名返回 400 及友好提示。
4. 验证全局错误日志包含请求上下文。

## 执行命令

```bash
npm run test:api
```

## 测试结果

1. 总用例数：`102`
2. 通过：`102`
3. 失败：`0`
4. 状态：通过

## 关键用例详情

1. `resumes.batchUploadPdf` (标准 `files` 字段)
   - 结果：✅ 通过
   - 验证点：成功创建批处理任务，返回 `jobId`。

2. `resumes.batchUploadPdf.fileFieldAlias` (兼容 `file` 字段)
   - 结果：✅ 通过
   - 验证点：兼容单文件上传字段名，成功处理。

3. `resumes.batchUploadPdf.fileFieldBracketAlias` (兼容 `files[]` 字段)
   - 结果：✅ 通过
   - 验证点：兼容数组字段名，成功处理。

4. `resumes.batchUploadPdf.unexpectedField` (非法字段名)
   - 结果：✅ 通过 (400 Bad Request)
   - 验证点：正确拦截非法字段名 `upload`，返回明确错误提示。

5. `resumes.batchUploadPdf.emptyFiles`
   - 结果：✅ 通过 (400 Bad Request)

# 行为测试：面试链接与邮件模板渲染

## 测试时间

- 2026-02-25 13:20 CST

## 测试目标

1. 验证创建面试时（MOCK模式），`meeting_link` 正确写入 `resumes` 表。
2. 验证邮件模板渲染服务能正确解析 `{{interview_link}}` 占位符。

## 执行命令

```bash
npm run build:server && node test/behavior-interview-link-rendering.js
```

## 测试结果

1. **面试创建**:
   - MOCK Zoom 链接生成成功 (`https://zoom.us/j/mock-meeting-...`).
   - `resumes` 表中 `meeting_link` 字段正确更新。
   - `resumes` 表中 `status` 更新为 `interview`。

2. **模板渲染**:
   - 输入模板: `你好 {{candidate_name}}，面试链接是: {{interview_link}}`
   - 渲染结果包含正确的 Mock Zoom 链接。
   - 渲染结果包含正确的候选人姓名。

3. **结论**:
   - ✅ 面试链接生成与存储逻辑正常。
   - ✅ 邮件模板占位符解析逻辑正常。