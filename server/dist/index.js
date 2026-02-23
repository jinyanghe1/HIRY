"use strict";
/**
 * HIRY 后端服务入口
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const express_1 = __importDefault(require("express"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const node_cron_1 = __importDefault(require("node-cron"));
const path_1 = __importDefault(require("path"));
const database_1 = require("./database");
const logger_1 = __importDefault(require("./logger"));
const activityLog_1 = __importDefault(require("./routes/activityLog"));
const config_1 = __importDefault(require("./routes/config"));
const dashboard_1 = __importDefault(require("./routes/dashboard"));
const emailTemplates_1 = __importDefault(require("./routes/emailTemplates"));
const evaluations_1 = __importDefault(require("./routes/evaluations"));
const interviews_1 = __importDefault(require("./routes/interviews"));
const resumes_1 = __importDefault(require("./routes/resumes"));
const skillTags_1 = __importDefault(require("./routes/skillTags"));
const transcription_1 = __importDefault(require("./routes/transcription"));
const email_1 = require("./services/email");
// 加载环境变量
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3001;
// 中间件
app.use((0, cors_1.default)());
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
// API 速率限制
const apiLimiter = (0, express_rate_limit_1.default)({
    windowMs: 1 * 60 * 1000, // 1 分钟
    max: 100,
    message: { success: false, message: '请求过于频繁，请稍后再试' },
});
app.use('/api/', apiLimiter);
// 静态文件（前端构建产物）
app.use(express_1.default.static(path_1.default.join(__dirname, '../../client/dist')));
// API 路由
app.use('/api/config', config_1.default);
app.use('/api/resumes', resumes_1.default);
app.use('/api/interviews', interviews_1.default);
app.use('/api/transcription', transcription_1.default);
app.use('/api/dashboard', dashboard_1.default);
app.use('/api/activity-logs', activityLog_1.default);
app.use('/api/skill-tags', skillTags_1.default);
app.use('/api/evaluations', evaluations_1.default);
app.use('/api/email-templates', emailTemplates_1.default);
// 健康检查
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'HIRY 服务运行中',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
    });
});
// 前端路由回退（SPA）
app.get('*', (req, res) => {
    res.sendFile(path_1.default.join(__dirname, '../../client/dist/index.html'));
});
// 全局错误处理
app.use((err, req, res, next) => {
    logger_1.default.error('未捕获的错误', { error: err.message, stack: err.stack });
    res.status(500).json({ success: false, message: '服务器内部错误' });
});
// 初始化数据库并启动服务
try {
    (0, database_1.initializeDatabase)();
    logger_1.default.info('数据库初始化完成');
}
catch (error) {
    logger_1.default.error('数据库初始化失败', { error: error.message });
    process.exit(1);
}
// 定时任务：每天早上8点抓取邮件
node_cron_1.default.schedule('0 8 * * *', async () => {
    logger_1.default.info('定时任务：开始抓取邮件');
    try {
        const count = await (0, email_1.fetchResumeEmails)();
        logger_1.default.info(`定时任务：抓取完成，共 ${count} 份简历`);
    }
    catch (error) {
        logger_1.default.error('定时任务：抓取邮件失败', { error: error.message });
    }
});
app.listen(PORT, () => {
    logger_1.default.info(`🚀 HIRY 服务已启动: http://localhost:${PORT}`);
});
exports.default = app;
//# sourceMappingURL=index.js.map