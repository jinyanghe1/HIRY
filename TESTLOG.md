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
