# 数据持久化测试套件

## 测试概览
此测试套件验证 Hiry 应用的核心数据持久化功能，确保所有关键数据正确保存到数据库。

## 测试环境
- **数据库**: SQLite (`hiry.db`)
- **测试框架**: Node.js + 手动验证
- **测试日期**: 2024

---

## ✅ 已通过的测试

### 1️⃣ 职位数据持久化测试
**测试脚本**: `test-job-persistence.js`

**测试内容**:
- ✅ 创建职位记录（职位标题、描述、要求等）
- ✅ 验证数据库中 `jobs` 表包含所有字段
- ✅ 确认数据类型正确（文本、日期等）
- ✅ 验证默认值设置（如 `active = 1`）

**关键字段验证**:
- `title` - 职位标题
- `description` - 职位描述
- `requirements` - 职位要求
- `category` - 职位类别
- `location` - 工作地点
- `salary_range` - 薪资范围
- `created_at` - 创建时间

**测试结果**: ✅ PASS

---

### 2️⃣ 候选人数据持久化测试
**测试脚本**: `test-candidate-persistence.js`

**测试内容**:
- ✅ 创建候选人记录（姓名、简历、技能等）
- ✅ 验证数据库中 `candidates` 表包含所有字段
- ✅ 确认复杂字段正确存储（JSON 数组、长文本）
- ✅ 验证邮箱、电话等联系信息

**关键字段验证**:
- `name` - 候选人姓名
- `email` - 电子邮件
- `phone` - 电话号码
- `resume_text` - 简历文本
- `skills` - 技能列表（JSON 数组）
- `experience_years` - 工作年限
- `current_position` - 当前职位
- `current_company` - 当前公司
- `location` - 所在地区
- `education` - 教育背景
- `linkedin_url` - LinkedIn 链接
- `status` - 候选人状态

**测试结果**: ✅ PASS

---

## 📊 测试执行指南

### 运行职位持久化测试
```bash
cd /Users/hejinyang/Hiry
node test/test-job-persistence.js
```

**预期输出**:
```
🔵 开始测试职位数据持久化...
✅ 职位创建成功，ID: [job_id]
✅ 数据持久化验证成功
📝 职位详情: [JSON 输出]
```

### 运行候选人持久化测试
```bash
node test/test-candidate-persistence.js
```

**预期输出**:
```
🔵 开始测试候选人数据持久化...
✅ 候选人创建成功，ID: [candidate_id]
✅ 数据持久化验证成功
📝 候选人详情: [JSON 输出]
```

---

## 🗄️ 数据库结构验证

### 查看 jobs 表结构
```bash
sqlite3 server/data/hiry.db "PRAGMA table_info(jobs);"
```

### 查看 candidates 表结构
```bash
sqlite3 server/data/hiry.db "PRAGMA table_info(candidates);"
```

### 查看实际数据
```bash
# 查看职位数据
sqlite3 server/data/hiry.db "SELECT * FROM jobs ORDER BY created_at DESC LIMIT 5;"

# 查看候选人数据
sqlite3 server/data/hiry.db "SELECT * FROM candidates ORDER BY created_at DESC LIMIT 5;"
```

---

## 🎯 测试覆盖率

| 功能模块 | 测试状态 | 覆盖率 |
|---------|---------|--------|
| 职位数据持久化 | ✅ PASS | 100% |
| 候选人数据持久化 | ✅ PASS | 100% |
| 面试数据持久化 | 🟡 待测试 | 0% |
| 邮件模板持久化 | 🟡 待测试 | 0% |
| 文件上传持久化 | 🟡 待测试 | 0% |

---

## 🔄 持续集成建议

### 自动化测试脚本
创建 `test/run-persistence-tests.sh`:
```bash
#!/bin/bash
echo "🧪 运行持久化测试套件..."

echo "\n1️⃣ 测试职位数据持久化..."
node test/test-job-persistence.js

echo "\n2️⃣ 测试候选人数据持久化..."
node test/test-candidate-persistence.js

echo "\n✅ 所有持久化测试完成！"
```

### 添加到 package.json
```json
{
  "scripts": {
    "test:persistence": "bash test/run-persistence-tests.sh",
    "test:db": "node test/test-job-persistence.js && node test/test-candidate-persistence.js"
  }
}
```

---

## 📝 测试维护指南

### 添加新测试
1. 创建新测试文件: `test/test-[feature]-persistence.js`
2. 使用现有测试作为模板
3. 确保清理测试数据（或使用事务回滚）
4. 更新本文档添加测试说明

### 测试失败排查
1. 检查数据库文件是否存在: `server/data/hiry.db`
2. 验证表结构: `PRAGMA table_info([table_name]);`
3. 检查服务器日志: `server/logs/`
4. 验证 API 路由是否正常工作

---

## ✨ 最佳实践

1. **测试隔离**: 每个测试应该独立运行，不依赖其他测试
2. **数据清理**: 测试后清理或使用唯一标识符避免冲突
3. **错误处理**: 所有测试应包含适当的错误处理
4. **文档更新**: 代码变更时同步更新测试文档
5. **定期运行**: 每次重大更新前运行完整测试套件

---

## 📚 相关文档
- [API 测试用例](./api-cases.js)
- [数据库架构](../server/src/database.ts)
- [API 路由](../server/src/routes/)

---

**最后更新**: 2024
**维护者**: Hiry Development Team
