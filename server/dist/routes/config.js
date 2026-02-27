"use strict";
/**
 * 配置路由
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const axios_1 = __importDefault(require("axios"));
const express_1 = require("express");
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const email_1 = require("../services/email");
const zoom_1 = require("../services/zoom");
const zoom_oauth_1 = require("../services/zoom-oauth");
const anythingllm_1 = require("../services/anythingllm");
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
                if (row.key === 'openai' || row.key === 'deepseek' || row.key === 'anythingllm') {
                    parsed.apiKey = parsed.apiKey ? `sk-...${parsed.apiKey.slice(-4)}` : '';
                }
                if (row.key === 'whisper') {
                    parsed.apiKey = parsed.apiKey ? `sk-...${parsed.apiKey.slice(-4)}` : '';
                }
                if (row.key === 'zoom') {
                    parsed.clientSecret = parsed.clientSecret ? '******' : '';
                }
                if (row.key === 'zoom_oauth') {
                    parsed.clientSecret = parsed.clientSecret ? '******' : '';
                    parsed.accessToken = parsed.accessToken ? '***' : '';
                    parsed.refreshToken = parsed.refreshToken ? '***' : '';
                }
                config[row.key] = { ...parsed, updated_at: row.updated_at };
            }
            catch {
                config[row.key] = row.value;
            }
        }
        // 附加 Zoom OAuth 连接状态（不暴露 token）
        config.zoom_oauth_status = (0, zoom_oauth_1.getConnectionStatus)();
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
// 配置 Zoom（兼容 S2S 和 OAuth 模式）
router.put('/zoom', (req, res) => {
    try {
        const { mode, accountId, clientId, clientSecret, userId, redirectUri } = req.body;
        if (mode === 'oauth') {
            // OAuth 模式：仅保存 clientId / clientSecret / redirectUri
            if (!clientId || !clientSecret) {
                return res.status(400).json({ success: false, message: 'OAuth 模式需要 Client ID 和 Client Secret' });
            }
            let finalClientSecret = clientSecret;
            if (clientSecret === '******') {
                const existing = (0, zoom_oauth_1.getOAuthConfig)();
                if (existing)
                    finalClientSecret = existing.clientSecret;
            }
            const existingConfig = (0, zoom_oauth_1.getOAuthConfig)();
            (0, zoom_oauth_1.saveOAuthTokens)({
                mode: 'oauth',
                clientId,
                clientSecret: finalClientSecret,
                redirectUri: redirectUri || existingConfig?.redirectUri,
                accessToken: existingConfig?.accessToken,
                refreshToken: existingConfig?.refreshToken,
                expiresAt: existingConfig?.expiresAt,
                userEmail: existingConfig?.userEmail,
                userId: userId || existingConfig?.userId,
            });
            res.json({ success: true, message: 'Zoom OAuth 配置已保存' });
        }
        else {
            // S2S 模式（默认，保持向后兼容）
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
// 获取 Zoom OAuth 授权 URL
router.get('/zoom/oauth-url', (req, res) => {
    try {
        const { clientId, redirectUri } = req.query;
        if (!clientId || !redirectUri) {
            return res.status(400).json({ success: false, message: '需要 clientId 和 redirectUri' });
        }
        const url = (0, zoom_oauth_1.buildAuthorizationUrl)(clientId, redirectUri);
        res.json({ success: true, data: { url } });
    }
    catch (error) {
        logger_1.default.error('生成 Zoom OAuth URL 失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 交换 Zoom OAuth 授权码为 Token
// 客户端只需发送 code，服务端从 DB 读取已保存的 clientId/clientSecret/redirectUri
router.post('/zoom/exchange-token', async (req, res) => {
    try {
        const { code } = req.body;
        if (!code) {
            logger_1.default.warn('❌ [API] Missing authorization code in /zoom/exchange-token request');
            return res.status(400).json({ success: false, message: '缺少授权码 (code)' });
        }
        // 从 DB 读取已保存的 OAuth 配置
        const config = (0, zoom_oauth_1.getOAuthConfig)();
        if (!config || !config.clientId || !config.clientSecret) {
            logger_1.default.warn('❌ [API] Zoom OAuth config incomplete - missing clientId or clientSecret');
            return res.status(400).json({ success: false, message: 'Zoom OAuth 配置不完整，请先在设置页保存 Client ID 和 Client Secret' });
        }
        if (!config.redirectUri) {
            logger_1.default.warn('❌ [API] Zoom OAuth config incomplete - missing redirectUri');
            return res.status(400).json({ success: false, message: 'Redirect URI 未配置，请重新保存 Zoom OAuth 设置' });
        }
        // ✅ 验证 redirectUri 格式
        try {
            new URL(config.redirectUri);
        }
        catch (e) {
            logger_1.default.error('❌ [API] Invalid Redirect URI format', { redirectUri: config.redirectUri, error: e.message });
            return res.status(400).json({
                success: false,
                message: `无效的 Redirect URI 格式: ${config.redirectUri}`,
            });
        }
        // 📝 记录请求配置用于调试
        logger_1.default.info('🔐 [API] Zoom OAuth token exchange request received', {
            clientId: config.clientId.substring(0, 5) + '***',
            redirectUri: config.redirectUri,
            codeLength: code.length,
            timestamp: new Date().toISOString(),
        });
        const tokenData = await (0, zoom_oauth_1.exchangeCodeForToken)(code, config.clientId, config.clientSecret, config.redirectUri);
        // 获取用户信息
        let userEmail = '';
        try {
            logger_1.default.debug('👤 [API] Fetching Zoom user info');
            const userRes = await axios_1.default.get('https://api.zoom.us/v2/users/me', {
                headers: { Authorization: `Bearer ${tokenData.access_token}` },
            });
            userEmail = userRes.data.email || '';
            logger_1.default.info('✅ [API] Zoom user info retrieved', { email: userEmail });
        }
        catch (err) {
            logger_1.default.warn('⚠️ [API] Failed to retrieve Zoom user info', { error: err.message });
            // 获取用户信息失败不阻断流程
        }
        // 保存到 DB（保留已有配置字段，更新 token）
        (0, zoom_oauth_1.saveOAuthTokens)({
            ...config,
            mode: 'oauth',
            accessToken: tokenData.access_token,
            refreshToken: tokenData.refresh_token || '',
            expiresAt: Date.now() + (tokenData.expires_in * 1000),
            userEmail,
        });
        logger_1.default.info('💾 [API] Zoom OAuth config saved to database', { email: userEmail });
        res.json({
            success: true,
            message: 'Zoom OAuth 授权成功',
            data: {
                email: userEmail,
                expiresAt: Date.now() + (tokenData.expires_in * 1000),
            },
        });
    }
    catch (error) {
        const msg = error.message || error.response?.data?.reason || error.response?.data?.message;
        logger_1.default.error('❌ [API] Zoom OAuth token exchange failed', {
            error: msg,
            details: error.response?.data,
        });
        res.status(500).json({ success: false, message: `授权失败: ${msg}` });
    }
});
// 断开 Zoom OAuth 连接
router.post('/zoom/disconnect', (req, res) => {
    try {
        (0, zoom_oauth_1.clearOAuthTokens)();
        res.json({ success: true, message: 'Zoom 连接已断开' });
    }
    catch (error) {
        logger_1.default.error('断开 Zoom 连接失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 获取 Zoom 连接状态
router.get('/zoom/status', (req, res) => {
    try {
        const status = (0, zoom_oauth_1.getConnectionStatus)();
        res.json({ success: true, data: status });
    }
    catch (error) {
        logger_1.default.error('获取 Zoom 状态失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 配置 AnythingLLM
router.put('/anythingllm', (req, res) => {
    try {
        const { apiKey, baseUrl } = req.body;
        if (!baseUrl) {
            return res.status(400).json({ success: false, message: 'Base URL 不能为空' });
        }
        let finalApiKey = apiKey;
        // 如果 API Key 未提供或部分隐藏，则尝试从数据库中保留现有值
        if (!apiKey || apiKey.startsWith('sk-...')) {
            const existing = database_1.default.prepare('SELECT value FROM config WHERE key = ?').get('anythingllm');
            if (existing) {
                finalApiKey = JSON.parse(existing.value).apiKey;
            }
        }
        const value = JSON.stringify({
            apiKey: finalApiKey,
            baseUrl,
        });
        database_1.default.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
            .run('anythingllm', value);
        res.json({ success: true, message: 'AnythingLLM 配置已保存' });
    }
    catch (error) {
        logger_1.default.error('保存 AnythingLLM 配置失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 测试 AnythingLLM 连接
router.post('/test-anythingllm', async (req, res) => {
    try {
        const result = await (0, anythingllm_1.testAnythingLLMConnection)();
        res.json({ success: result.success, message: result.message });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=config.js.map