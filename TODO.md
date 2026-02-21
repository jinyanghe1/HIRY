# HIRY Web - 技术栈与API接口清单

## 技术栈

### 前端
| 技术 | 版本 | 用途 |
|------|------|------|
| React | 18.x | UI 框架 |
| TypeScript | 5.x | 类型安全 |
| Vite | 5.x | 构建工具（极速HMR） |
| TailwindCSS | 3.x | 原子化CSS样式 |
| Ant Design | 5.x | 企业级UI组件库（表格/表单/筛选） |
| React Router | 6.x | 前端路由 |
| Zustand | 4.x | 轻量状态管理 |
| Axios | 1.x | HTTP 请求 |
| dayjs | 1.x | 日期处理 |

### 后端
| 技术 | 版本 | 用途 |
|------|------|------|
| Node.js | 20.x LTS | 运行时 |
| Express | 4.x | Web 框架 |
| TypeScript | 5.x | 类型安全 |
| better-sqlite3 | 11.x | 嵌入式数据库（零配置、高性能） |
| node-cron | 3.x | 定时任务（每日邮件抓取） |
| Bull / BullMQ | 5.x | 任务队列（并发简历处理） |
| multer | 1.x | 文件上传 |
| cors | 2.x | 跨域支持 |
| dotenv | 16.x | 环境变量管理 |

### 文件解析
| 技术 | 用途 |
|------|------|
| pdf-parse | PDF 简历解析 |
| mammoth | DOCX 简历解析 |
| xlsx | Excel 导出 |

---

## API 接口清单

### 第三方 API

#### 1. 邮件服务（IMAP/SMTP）
| 项目 | 说明 |
|------|------|
| 协议 | IMAP（收件）/ SMTP（发件） |
| 库 | `imap` + `mailparser`（收件）/ `nodemailer`（发件） |
| 功能 | 抓取求职邮件、解析附件、发送面试邀请 |
| 容错 | 连接池复用、自动重连、指数退避重试 |

#### 2. OpenAI API（AI 简历摘要 + 语音转写）
| 项目 | 说明 |
|------|------|
| 端点 | `POST /v1/chat/completions`（GPT-4o） |
| 功能 | 简历关键词提取、求职者画像生成、竞争力评分 |
| 端点 | `POST /v1/audio/transcriptions`（Whisper） |
| 功能 | 面试录音实时转写、纪要生成 |
| 容错 | 速率限制、请求队列、失败重试（3次）、降级策略 |

#### 3. Zoom API
| 项目 | 说明 |
|------|------|
| 端点 | `POST /v2/users/{userId}/meetings` |
| 功能 | 自动创建Zoom会议、生成邀请链接 |
| 认证 | OAuth 2.0 / Server-to-Server |
| 容错 | Token 自动刷新、请求限速、失败回退 |

---

### 后端 RESTful API

#### 用户配置 `/api/config`
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/config` | 获取当前配置 |
| PUT | `/api/config/email` | 配置邮箱（IMAP/SMTP） |
| PUT | `/api/config/zoom` | 配置 Zoom 账号 |
| PUT | `/api/config/openai` | 配置 OpenAI API Key |
| POST | `/api/config/test-email` | 测试邮箱连接 |
| POST | `/api/config/test-zoom` | 测试 Zoom 连接 |

#### 简历管理 `/api/resumes`
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/resumes` | 获取简历列表（支持分页/筛选/排序） |
| GET | `/api/resumes/:id` | 获取简历详情 |
| POST | `/api/resumes/fetch` | 手动触发邮件抓取 |
| POST | `/api/resumes/:id/summarize` | AI 生成简历摘要 |
| POST | `/api/resumes/batch-summarize` | 批量 AI 摘要（高性能并发） |
| DELETE | `/api/resumes/:id` | 删除简历 |
| GET | `/api/resumes/export` | 导出简历列表（Excel） |

#### 面试管理 `/api/interviews`
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/interviews` | 获取面试列表 |
| POST | `/api/interviews` | 创建面试（自动创建Zoom会议） |
| PUT | `/api/interviews/:id` | 更新面试信息 |
| DELETE | `/api/interviews/:id` | 取消面试 |
| POST | `/api/interviews/:id/send-invite` | 发送面试邀请邮件 |

#### 面试转写 `/api/transcription`
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/transcription/upload` | 上传录音文件 |
| POST | `/api/transcription/:id/transcribe` | 启动语音转写 |
| GET | `/api/transcription/:id` | 获取转写结果 |
| POST | `/api/transcription/:id/summary` | AI 生成面试纪要 |

#### 仪表盘 `/api/dashboard`
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/dashboard/stats` | 获取统计数据 |

---

## 性能策略
- **并发简历处理**：使用 Worker Threads + 任务队列，同时处理多份简历
- **流式AI响应**：OpenAI API 使用 streaming 模式，摘要实时展示
- **数据库索引**：对常用查询字段建立索引（薪资、经验年限、技能）
- **连接池**：IMAP/SMTP 使用连接池复用，避免频繁建连
- **缓存**：已生成的摘要缓存，避免重复调用 AI

## 稳定性策略
- **指数退避重试**：第三方 API 调用失败自动重试（1s → 2s → 4s）
- **熔断器模式**：连续失败超过阈值时自动熔断，防止雪崩
- **优雅降级**：AI 服务不可用时，展示原始简历内容
- **健康检查**：定期检测 IMAP/Zoom/OpenAI 连接状态
- **错误日志**：详细的错误日志记录和异常追踪
