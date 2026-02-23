"use strict";
/**
 * 配置路由
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const email_1 = require("../services/email");
const zoom_1 = require("../services/zoom");
const router = (0, express_1.Router)();
// 获取所有配置
router.get('/', (req, res) => {
    try {
        const stmt = database_1.default.prepare('SELECT key, value, updated_at FROM config');
        const rows = stmt.all();
        const config = {};
        for (const row of rows) {
            try {
                const parsed = JSON.parse(row.value);
                // 隐藏敏感信息
                if (row.key === 'email') {
                    parsed.imapPassword = parsed.imapPassword ? '******' : '';
                    parsed.smtpPassword = parsed.smtpPassword ? '******' : '';
                }
                if (row.key === 'openai' || row.key === 'deepseek') {
                    parsed.apiKey = parsed.apiKey ? `sk-...${parsed.apiKey.slice(-4)}` : '';
                }
                if (row.key === 'whisper') {
                    parsed.apiKey = parsed.apiKey ? `sk-...${parsed.apiKey.slice(-4)}` : '';
                }
                if (row.key === 'zoom') {
                    parsed.clientSecret = parsed.clientSecret ? '******' : '';
                }
                config[row.key] = { ...parsed, updated_at: row.updated_at };
            }
            catch {
                config[row.key] = row.value;
            }
        }
        res.json({ success: true, data: config });
    }
    catch (error) {
        logger_1.default.error('获取配置失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 配置邮箱
router.put('/email', (req, res) => {
    try {
        const { imapHost, imapPort, imapUser, imapPassword, imapTls, smtpHost, smtpPort, smtpUser, smtpPassword, smtpTls } = req.body;
        if (!imapHost || !imapUser || !imapPassword) {
            return res.status(400).json({ success: false, message: 'IMAP 配置不完整' });
        }
        // 如果密码是 ******, 保留原密码
        let finalImapPassword = imapPassword;
        let finalSmtpPassword = smtpPassword;
        if (imapPassword === '******' || smtpPassword === '******') {
            const existing = database_1.default.prepare('SELECT value FROM config WHERE key = ?').get('email');
            if (existing) {
                const parsed = JSON.parse(existing.value);
                if (imapPassword === '******')
                    finalImapPassword = parsed.imapPassword;
                if (smtpPassword === '******')
                    finalSmtpPassword = parsed.smtpPassword;
            }
        }
        const value = JSON.stringify({
            imapHost, imapPort: imapPort || 993, imapUser, imapPassword: finalImapPassword, imapTls: imapTls !== false,
            smtpHost: smtpHost || imapHost, smtpPort: smtpPort || 587, smtpUser: smtpUser || imapUser,
            smtpPassword: finalSmtpPassword || finalImapPassword, smtpTls: smtpTls !== false,
        });
        database_1.default.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
            .run('email', value);
        res.json({ success: true, message: '邮箱配置已保存' });
    }
    catch (error) {
        logger_1.default.error('保存邮箱配置失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 配置 Zoom
router.put('/zoom', (req, res) => {
    try {
        const { accountId, clientId, clientSecret, userId } = req.body;
        if (!accountId || !clientId || !clientSecret) {
            return res.status(400).json({ success: false, message: 'Zoom 配置不完整' });
        }
        let finalClientSecret = clientSecret;
        if (clientSecret === '******') {
            const existing = database_1.default.prepare('SELECT value FROM config WHERE key = ?').get('zoom');
            if (existing) {
                finalClientSecret = JSON.parse(existing.value).clientSecret;
            }
        }
        const value = JSON.stringify({
            accountId, clientId, clientSecret: finalClientSecret, userId: userId || 'me',
        });
        database_1.default.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
            .run('zoom', value);
        res.json({ success: true, message: 'Zoom 配置已保存' });
    }
    catch (error) {
        logger_1.default.error('保存 Zoom 配置失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 配置 DeepSeek
router.put('/deepseek', (req, res) => {
    try {
        const { apiKey, model, baseUrl } = req.body;
        if (!apiKey) {
            return res.status(400).json({ success: false, message: 'API Key 不能为空' });
        }
        let finalApiKey = apiKey;
        if (apiKey.startsWith('sk-...')) {
            const existing = database_1.default.prepare('SELECT value FROM config WHERE key = ?').get('deepseek');
            if (existing) {
                finalApiKey = JSON.parse(existing.value).apiKey;
            }
        }
        const value = JSON.stringify({
            apiKey: finalApiKey,
            model: model || 'deepseek-chat',
            baseUrl: baseUrl || 'https://api.deepseek.com',
        });
        database_1.default.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
            .run('deepseek', value);
        res.json({ success: true, message: 'DeepSeek 配置已保存' });
    }
    catch (error) {
        logger_1.default.error('保存 DeepSeek 配置失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 配置 Whisper 转写服务
router.put('/whisper', (req, res) => {
    try {
        const { apiKey, baseUrl } = req.body;
        if (!apiKey) {
            return res.status(400).json({ success: false, message: 'API Key 不能为空' });
        }
        let finalApiKey = apiKey;
        if (apiKey.startsWith('sk-...')) {
            const existing = database_1.default.prepare('SELECT value FROM config WHERE key = ?').get('whisper');
            if (existing) {
                finalApiKey = JSON.parse(existing.value).apiKey;
            }
        }
        const value = JSON.stringify({
            apiKey: finalApiKey,
            baseUrl: baseUrl || 'https://api.openai.com/v1',
        });
        database_1.default.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
            .run('whisper', value);
        res.json({ success: true, message: 'Whisper 配置已保存' });
    }
    catch (error) {
        logger_1.default.error('保存 Whisper 配置失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 测试邮箱连接
router.post('/test-email', async (req, res) => {
    try {
        const result = await (0, email_1.testEmailConnection)();
        res.json({ success: result.success, message: result.message });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
// 测试 Zoom 连接
router.post('/test-zoom', async (req, res) => {
    try {
        const result = await (0, zoom_1.testZoomConnection)();
        res.json({ success: result.success, message: result.message });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=config.js.map