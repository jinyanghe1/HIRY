/**
 * 配置路由
 */

import axios from 'axios';
import { Request, Response, Router } from 'express';
import db from '../database';
import logger from '../logger';
import { testEmailConnection } from '../services/email';
import { testZoomConnection } from '../services/zoom';
import {
    buildAuthorizationUrl,
    clearOAuthTokens,
    exchangeCodeForToken,
    getConnectionStatus,
    getOAuthConfig,
    saveOAuthTokens,
} from '../services/zoom-oauth';

import { testAnythingLLMConnection } from '../services/anythingllm';

const router = Router();

// 获取所有配置
router.get('/', (req: Request, res: Response) => {
  try {
    const stmt = db.prepare('SELECT key, value, updated_at FROM config');
    const rows = stmt.all() as any[];
    
    const config: Record<string, any> = {};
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
      } catch {
        config[row.key] = row.value;
      }
    }

    // 附加 Zoom OAuth 连接状态（不暴露 token）
    config.zoom_oauth_status = getConnectionStatus();

    res.json({ success: true, data: config });
  } catch (error: any) {
    logger.error('获取配置失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 配置邮箱
router.put('/email', (req: Request, res: Response) => {
  try {
    const { imapHost, imapPort, imapUser, imapPassword, imapTls,
            smtpHost, smtpPort, smtpUser, smtpPassword, smtpTls } = req.body;

    if (!imapHost || !imapUser || !imapPassword) {
      return res.status(400).json({ success: false, message: 'IMAP 配置不完整' });
    }

    // 如果密码是 ******, 保留原密码
    let finalImapPassword = imapPassword;
    let finalSmtpPassword = smtpPassword;
    if (imapPassword === '******' || smtpPassword === '******') {
      const existing = db.prepare('SELECT value FROM config WHERE key = ?').get('email') as any;
      if (existing) {
        const parsed = JSON.parse(existing.value);
        if (imapPassword === '******') finalImapPassword = parsed.imapPassword;
        if (smtpPassword === '******') finalSmtpPassword = parsed.smtpPassword;
      }
    }

    const value = JSON.stringify({
      imapHost, imapPort: imapPort || 993, imapUser, imapPassword: finalImapPassword, imapTls: imapTls !== false,
      smtpHost: smtpHost || imapHost, smtpPort: smtpPort || 587, smtpUser: smtpUser || imapUser,
      smtpPassword: finalSmtpPassword || finalImapPassword, smtpTls: smtpTls !== false,
    });

    db.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
      .run('email', value);

    res.json({ success: true, message: '邮箱配置已保存' });
  } catch (error: any) {
    logger.error('保存邮箱配置失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 配置 Zoom（兼容 S2S 和 OAuth 模式）
router.put('/zoom', (req: Request, res: Response) => {
  try {
    const { mode, accountId, clientId, clientSecret, userId, redirectUri } = req.body;

    if (mode === 'oauth') {
      // OAuth 模式：仅保存 clientId / clientSecret / redirectUri
      if (!clientId || !clientSecret) {
        return res.status(400).json({ success: false, message: 'OAuth 模式需要 Client ID 和 Client Secret' });
      }

      let finalClientSecret = clientSecret;
      if (clientSecret === '******') {
        const existing = getOAuthConfig();
        if (existing) finalClientSecret = existing.clientSecret;
      }

      const existingConfig = getOAuthConfig();
      saveOAuthTokens({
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
    } else {
      // S2S 模式（默认，保持向后兼容）
      if (!accountId || !clientId || !clientSecret) {
        return res.status(400).json({ success: false, message: 'Zoom 配置不完整' });
      }

      let finalClientSecret = clientSecret;
      if (clientSecret === '******') {
        const existing = db.prepare('SELECT value FROM config WHERE key = ?').get('zoom') as any;
        if (existing) {
          finalClientSecret = JSON.parse(existing.value).clientSecret;
        }
      }

      const value = JSON.stringify({
        accountId, clientId, clientSecret: finalClientSecret, userId: userId || 'me',
      });

      db.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
        .run('zoom', value);

      res.json({ success: true, message: 'Zoom 配置已保存' });
    }
  } catch (error: any) {
    logger.error('保存 Zoom 配置失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 配置 DeepSeek
router.put('/deepseek', (req: Request, res: Response) => {
  try {
    const { apiKey, model, baseUrl } = req.body;

    if (!apiKey) {
      return res.status(400).json({ success: false, message: 'API Key 不能为空' });
    }

    let finalApiKey = apiKey;
    if (apiKey.startsWith('sk-...')) {
      const existing = db.prepare('SELECT value FROM config WHERE key = ?').get('deepseek') as any;
      if (existing) {
        finalApiKey = JSON.parse(existing.value).apiKey;
      }
    }

    const value = JSON.stringify({
      apiKey: finalApiKey,
      model: model || 'deepseek-chat',
      baseUrl: baseUrl || 'https://api.deepseek.com',
    });

    db.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
      .run('deepseek', value);

    res.json({ success: true, message: 'DeepSeek 配置已保存' });
  } catch (error: any) {
    logger.error('保存 DeepSeek 配置失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 配置 Whisper 转写服务
router.put('/whisper', (req: Request, res: Response) => {
  try {
    const { apiKey, baseUrl } = req.body;

    if (!apiKey) {
      return res.status(400).json({ success: false, message: 'API Key 不能为空' });
    }

    let finalApiKey = apiKey;
    if (apiKey.startsWith('sk-...')) {
      const existing = db.prepare('SELECT value FROM config WHERE key = ?').get('whisper') as any;
      if (existing) {
        finalApiKey = JSON.parse(existing.value).apiKey;
      }
    }

    const value = JSON.stringify({
      apiKey: finalApiKey,
      baseUrl: baseUrl || 'https://api.openai.com/v1',
    });

    db.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
      .run('whisper', value);

    res.json({ success: true, message: 'Whisper 配置已保存' });
  } catch (error: any) {
    logger.error('保存 Whisper 配置失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 测试邮箱连接
router.post('/test-email', async (req: Request, res: Response) => {
  try {
    const result = await testEmailConnection();
    res.json({ success: result.success, message: result.message });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 测试 Zoom 连接
router.post('/test-zoom', async (req: Request, res: Response) => {
  try {
    const result = await testZoomConnection();
    res.json({ success: result.success, message: result.message });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取 Zoom OAuth 授权 URL
router.get('/zoom/oauth-url', (req: Request, res: Response) => {
  try {
    const { clientId, redirectUri } = req.query;
    if (!clientId || !redirectUri) {
      return res.status(400).json({ success: false, message: '需要 clientId 和 redirectUri' });
    }
    const url = buildAuthorizationUrl(clientId as string, redirectUri as string);
    res.json({ success: true, data: { url } });
  } catch (error: any) {
    logger.error('生成 Zoom OAuth URL 失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 交换 Zoom OAuth 授权码为 Token
// 客户端只需发送 code，服务端从 DB 读取已保存的 clientId/clientSecret/redirectUri
router.post('/zoom/exchange-token', async (req: Request, res: Response) => {
  try {
    const { code } = req.body;
    if (!code) {
      logger.warn('❌ [API] Missing authorization code in /zoom/exchange-token request');
      return res.status(400).json({ success: false, message: '缺少授权码 (code)' });
    }

    // 从 DB 读取已保存的 OAuth 配置
    const config = getOAuthConfig();
    if (!config || !config.clientId || !config.clientSecret) {
      logger.warn('❌ [API] Zoom OAuth config incomplete - missing clientId or clientSecret');
      return res.status(400).json({ success: false, message: 'Zoom OAuth 配置不完整，请先在设置页保存 Client ID 和 Client Secret' });
    }
    if (!config.redirectUri) {
      logger.warn('❌ [API] Zoom OAuth config incomplete - missing redirectUri');
      return res.status(400).json({ success: false, message: 'Redirect URI 未配置，请重新保存 Zoom OAuth 设置' });
    }

    // ✅ 验证 redirectUri 格式
    try {
      new URL(config.redirectUri);
    } catch (e: any) {
      logger.error('❌ [API] Invalid Redirect URI format', { redirectUri: config.redirectUri, error: e.message });
      return res.status(400).json({
        success: false,
        message: `无效的 Redirect URI 格式: ${config.redirectUri}`,
      });
    }

    // 📝 记录请求配置用于调试
    logger.info('🔐 [API] Zoom OAuth token exchange request received', {
      clientId: config.clientId.substring(0, 5) + '***',
      redirectUri: config.redirectUri,
      codeLength: code.length,
      timestamp: new Date().toISOString(),
    });

    const tokenData = await exchangeCodeForToken(code, config.clientId, config.clientSecret, config.redirectUri);

    // 获取用户信息
    let userEmail = '';
    try {
      logger.debug('👤 [API] Fetching Zoom user info');
      const userRes = await axios.get('https://api.zoom.us/v2/users/me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      userEmail = userRes.data.email || '';
      logger.info('✅ [API] Zoom user info retrieved', { email: userEmail });
    } catch (err: any) {
      logger.warn('⚠️ [API] Failed to retrieve Zoom user info', { error: err.message });
      // 获取用户信息失败不阻断流程
    }

    // 保存到 DB（保留已有配置字段，更新 token）
    saveOAuthTokens({
      ...config,
      mode: 'oauth',
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || '',
      expiresAt: Date.now() + (tokenData.expires_in * 1000),
      userEmail,
    });

    logger.info('💾 [API] Zoom OAuth config saved to database', { email: userEmail });

    res.json({
      success: true,
      message: 'Zoom OAuth 授权成功',
      data: {
        email: userEmail,
        expiresAt: Date.now() + (tokenData.expires_in * 1000),
      },
    });
  } catch (error: any) {
    const msg = error.message || error.response?.data?.reason || error.response?.data?.message;
    logger.error('❌ [API] Zoom OAuth token exchange failed', {
      error: msg,
      details: error.response?.data,
    });
    res.status(500).json({ success: false, message: `授权失败: ${msg}` });
  }
});

// 断开 Zoom OAuth 连接
router.post('/zoom/disconnect', (req: Request, res: Response) => {
  try {
    clearOAuthTokens();
    res.json({ success: true, message: 'Zoom 连接已断开' });
  } catch (error: any) {
    logger.error('断开 Zoom 连接失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取 Zoom 连接状态
router.get('/zoom/status', (req: Request, res: Response) => {
  try {
    const status = getConnectionStatus();
    res.json({ success: true, data: status });
  } catch (error: any) {
    logger.error('获取 Zoom 状态失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 配置 AnythingLLM
router.put('/anythingllm', (req: Request, res: Response) => {
  try {
    const { apiKey, baseUrl } = req.body;

    if (!baseUrl) {
      return res.status(400).json({ success: false, message: 'Base URL 不能为空' });
    }

    let finalApiKey = apiKey;
    // 如果 API Key 未提供或部分隐藏，则尝试从数据库中保留现有值
    if (!apiKey || apiKey.startsWith('sk-...')) {
      const existing = db.prepare('SELECT value FROM config WHERE key = ?').get('anythingllm') as any;
      if (existing) {
        finalApiKey = JSON.parse(existing.value).apiKey;
      }
    }

    const value = JSON.stringify({
      apiKey: finalApiKey,
      baseUrl,
    });

    db.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
      .run('anythingllm', value);

    res.json({ success: true, message: 'AnythingLLM 配置已保存' });
  } catch (error: any) {
    logger.error('保存 AnythingLLM 配置失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 测试 AnythingLLM 连接
router.post('/test-anythingllm', async (req: Request, res: Response) => {
  try {
    const result = await testAnythingLLMConnection();
    res.json({ success: result.success, message: result.message });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
