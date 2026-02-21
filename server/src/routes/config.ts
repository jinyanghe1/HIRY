/**
 * 配置路由
 */

import { Request, Response, Router } from 'express';
import db from '../database';
import logger from '../logger';
import { testEmailConnection } from '../services/email';
import { testZoomConnection } from '../services/zoom';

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
        if (row.key === 'openai') {
          parsed.apiKey = parsed.apiKey ? `sk-...${parsed.apiKey.slice(-4)}` : '';
        }
        if (row.key === 'zoom') {
          parsed.clientSecret = parsed.clientSecret ? '******' : '';
        }
        config[row.key] = { ...parsed, updated_at: row.updated_at };
      } catch {
        config[row.key] = row.value;
      }
    }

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

// 配置 Zoom
router.put('/zoom', (req: Request, res: Response) => {
  try {
    const { accountId, clientId, clientSecret, userId } = req.body;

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
  } catch (error: any) {
    logger.error('保存 Zoom 配置失败', { error: error.message });
    res.status(500).json({ success: false, message: error.message });
  }
});

// 配置 OpenAI
router.put('/openai', (req: Request, res: Response) => {
  try {
    const { apiKey, model } = req.body;

    if (!apiKey) {
      return res.status(400).json({ success: false, message: 'API Key 不能为空' });
    }

    let finalApiKey = apiKey;
    if (apiKey.startsWith('sk-...')) {
      const existing = db.prepare('SELECT value FROM config WHERE key = ?').get('openai') as any;
      if (existing) {
        finalApiKey = JSON.parse(existing.value).apiKey;
      }
    }

    const value = JSON.stringify({ apiKey: finalApiKey, model: model || 'gpt-4o' });

    db.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
      .run('openai', value);

    res.json({ success: true, message: 'OpenAI 配置已保存' });
  } catch (error: any) {
    logger.error('保存 OpenAI 配置失败', { error: error.message });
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

export default router;
