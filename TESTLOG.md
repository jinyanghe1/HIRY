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

2. `GET /api/email-templates`
- 结果：`200`
- 返回：总数 `3`，类型包含 `interview_invite / rejection / offer`
- 结论：通过

3. `POST /api/email-templates/import`（JSON 简单导入）
- 入参：1 条 `interview_invite` 自定义模板，`isActive=true`
- 结果：`200`
- 返回：`导入完成: 1 成功, 0 跳过`
- 结论：通过

4. `GET /api/email-templates?type=interview_invite`
- 结果：`200`
- 返回：`count=2`，激活模板为 `业务自定义邀请模板`
- 结论：通过（激活切换生效）

5. `POST /api/email-templates`
- 入参：新增 `rejection` 模板
- 结果：`200`
- 返回：`模板创建成功`，`id=5`
- 结论：通过

6. `PUT /api/email-templates/:id`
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
