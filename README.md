# 🚀 Hiry: 智能招聘助手

## 您的招聘流程，现在更智能、更高效。

![Hiry Dashboard Conceptual Screenshot](docs/images/dashboard-concept.png "Hiry Dashboard 概览：清晰地展示关键招聘指标，如简历数量、面试安排、待处理任务等。界面简洁，蓝色调为主，数据一目了然。")

---

## ✨ 核心功能亮点

### 1. 自动化简历管理

告别繁琐的手动筛选。Hiry 智能解析、评分和管理您的所有简历，让您专注于最优秀的候选人。

![Resume List Conceptual Screenshot](docs/images/resume-list-concept.png "简历列表：简洁的表格布局，每行显示候选人姓名、职位、AI 评分、状态，支持快速筛选和搜索。类似 Indeed 的职位列表，但内容是简历，聚焦关键信息。")

*   **智能解析与评分**: 自动从邮件附件中提取简历信息，AI 自动评分和生成摘要。
*   **多维度筛选与搜索**: 按状态、技能、经验、薪资等快速定位。
*   **批量处理**: 支持批量导入 PDF、AI 分析和状态更新。

### 2. 无缝面试协调

从安排到纪要，每一步都为您简化。Hiry 确保面试流程顺畅无阻。

![Meeting Notes Conceptual Screenshot](docs/images/meeting-notes-concept.png "面试详情页/会议纪要：展示一个 Zoom 会议详情，包含时间、链接，以及转写后的会议纪要。纪要内容结构化，有总结、亮点等，采用清晰的文本呈现。")

*   **Zoom 自动集成**: 自动创建和管理 Zoom 会议。
*   **语音转写与纪要**: 自动将面试录音转写成文本，并由 AI 生成结构化会议纪要。
*   **邮件邀请自动化**: 使用可定制的模板，自动发送面试邀请和通知。

### 3. 精准职位匹配

上传您的 JD，Hiry 立即为您推荐最匹配的候选人。告别大海捞针式的搜索。

![JD Matching Conceptual Screenshot](docs/images/jd-matching-concept.png "JD 详情与匹配结果：左侧显示 Job Description 详情（文本内容），右侧列出匹配度高的候选人卡片，每张卡片显示匹配分数、姓名、核心技能。强调匹配精度。")

*   **智能 JD 解析**: 导入 JD，AI 自动提取关键要求。
*   **高匹配度推荐**: 基于简历内容与 JD 智能匹配，快速定位合适人选。
*   **JD 管理**: 轻松创建、编辑、删除和追踪您的职位描述。

### 4. 数据驱动的招聘决策

Hiry 提供清晰的仪表盘和活动日志，让您的招聘过程透明化，决策更具洞察力。

![Dashboard Analytics Conceptual Screenshot](docs/images/dashboard-analytics-concept.png "仪表盘概览：以图表形式展示招聘漏斗、各阶段候选人数量、AI 分析趋势等，简洁明了，采用 Indeed 风格的蓝绿色调。")

*   **可视化招聘漏斗**: 一目了然的候选人状态流转。
*   **操作日志**: 详细记录每一次关键操作，便于审计和追踪。
*   **多维度统计**: 技能、部门、来源等多角度分析招聘绩效。

---

## 🛠️ 技术栈概览

**前端**: `React 18`, `TypeScript`, `Vite`, `Ant Design`, `Zustand`, `React Router`
**后端**: `Express 4`, `TypeScript`, `better-sqlite3`, `multer`, `winston`
**AI/外部服务**:
*   `DeepSeek`: 简历分析, 纪要生成
*   `OpenAI Whisper`: 语音转写
*   `AnythingLLM (可选)`: 本地化纪要生成（替代 DeepSeek）
*   `IMAP/SMTP`: 邮件抓取与发送
*   `Zoom S2S OAuth`: 自动创建会议

---

## 🚀 快速开始

```bash
# 1. 克隆仓库
git clone https://github.com/your-username/Hiry.git
cd Hiry

# 2. 安装依赖
npm install # 或 yarn install

# 3. 启动开发模式 (Server & Client)
npm run dev

# 4. 访问应用
打开浏览器访问 http://localhost:5173
```

**配置您的 AI/邮件/Zoom 服务，即可开始智能招聘之旅！**
详细配置指南请参考 `docs/Configuration.md` (待补充).

---

## 🤝 贡献与支持

我们欢迎任何形式的贡献！无论是新功能、Bug 修复还是文档改进，都请随时提交 Pull Request。

---

## 📝 许可证

本项目采用 MIT 许可证。