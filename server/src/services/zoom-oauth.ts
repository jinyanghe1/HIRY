/**
 * Zoom OAuth Service - 统一 Token 管理
 * 支持两种模式：
 * - S2S (Server-to-Server): account_credentials grant
 * - OAuth: authorization_code + refresh_token grant
 */

import axios from 'axios';
import db from '../database';
import logger from '../logger';

export interface ZoomOAuthConfig {
  mode: 's2s' | 'oauth';
  clientId: string;
  clientSecret: string;
  accountId?: string;       // S2S 模式必需
  redirectUri?: string;     // OAuth 模式必需
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;       // Unix ms
  userEmail?: string;
  userId?: string;          // host email or 'me'
}

interface ZoomTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token?: string;
  scope: string;
}

const ZOOM_OAUTH_KEY = 'zoom_oauth';
const ZOOM_S2S_KEY = 'zoom';

/**
 * 从 DB 读取 OAuth 配置
 */
export function getOAuthConfig(): ZoomOAuthConfig | null {
  // 优先读取 zoom_oauth
  const stmt = db.prepare('SELECT value FROM config WHERE key = ?');
  const oauthRow = stmt.get(ZOOM_OAUTH_KEY) as { value: string } | undefined;
  if (oauthRow) {
    try {
      return JSON.parse(oauthRow.value);
    } catch {
      return null;
    }
  }

  // 兼容：读取旧 S2S 配置，自动标记为 s2s 模式
  const s2sRow = stmt.get(ZOOM_S2S_KEY) as { value: string } | undefined;
  if (s2sRow) {
    try {
      const parsed = JSON.parse(s2sRow.value);
      return {
        mode: 's2s',
        clientId: parsed.clientId,
        clientSecret: parsed.clientSecret,
        accountId: parsed.accountId,
        userId: parsed.userId,
      };
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * 保存 OAuth token 到 DB
 */
export function saveOAuthTokens(config: ZoomOAuthConfig): void {
  const value = JSON.stringify(config);
  db.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
    .run(ZOOM_OAUTH_KEY, value);
}

/**
 * 构建 Zoom OAuth 授权 URL
 */
export function buildAuthorizationUrl(clientId: string, redirectUri: string): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
  });
  return `https://zoom.us/oauth/authorize?${params.toString()}`;
}

/**
 * 授权码换 Token
 */
export async function exchangeCodeForToken(
  code: string,
  clientId: string,
  clientSecret: string,
  redirectUri: string
): Promise<ZoomTokenResponse> {
  logger.info('🔄 [ZOOM] Exchanging authorization code for token', {
    clientId: clientId.substring(0, 5) + '***',
    redirectUri,
    codeLength: code.length,
    codeSample: code.substring(0, 5) + '***',
  });

  // ✅ 验证 credentials 编码
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  logger.debug('🔐 [ZOOM] Base64 credentials encoded', {
    credentialsLength: credentials.length,
    credentialsSample: credentials.substring(0, 10) + '***',
  });

  try {
    const payloadData = {
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    };
    
    logger.debug('📤 [ZOOM] Sending token exchange request', {
      url: 'https://zoom.us/oauth/token',
      payload: {
        grant_type: payloadData.grant_type,
        code: code.substring(0, 5) + '***',
        redirect_uri: redirectUri,
      },
    });

    const response = await axios.post(
      'https://zoom.us/oauth/token',
      new URLSearchParams(payloadData),
      {
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    logger.info('✅ [ZOOM] Token exchange successful', {
      expiresIn: response.data.expires_in,
      tokenType: response.data.token_type,
      hasRefreshToken: !!response.data.refresh_token,
    });

    return response.data;
  } catch (error: any) {
    // 📝 详细的错误日志用于调试
    const status = error.response?.status;
    const errorData = error.response?.data;
    const errorMsg = errorData?.reason || errorData?.error || errorData?.message || error.message;
    
    logger.error('❌ [ZOOM] Token exchange failed', {
      status,
      error: errorData?.error,
      reason: errorData?.reason,
      message: errorMsg,
      requestPayload: {
        grant_type: 'authorization_code',
        code: code.substring(0, 5) + '***',
        redirect_uri: redirectUri,
      },
      responseData: errorData,
    });

    const errorMessage = `Zoom OAuth 令牌交换失败 [${status || 'UNKNOWN'}]: ${errorMsg}`;
    throw new Error(errorMessage);
  }
}

/**
 * 刷新 Access Token
 */
export async function refreshAccessToken(
  refreshToken: string,
  clientId: string,
  clientSecret: string
): Promise<ZoomTokenResponse> {
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  const response = await axios.post(
    'https://zoom.us/oauth/token',
    new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
    {
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    }
  );

  return response.data;
}

/**
 * S2S 模式获取 Token (account_credentials)
 */
async function getS2SToken(config: ZoomOAuthConfig): Promise<string> {
  if (!config.accountId) {
    throw new Error('S2S 模式需要 Account ID');
  }

  // 检查缓存的 token 是否仍有效（提前 60s 刷新）
  if (config.accessToken && config.expiresAt && config.expiresAt > Date.now() + 60000) {
    return config.accessToken;
  }

  const credentials = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');

  const response = await axios.post(
    'https://zoom.us/oauth/token',
    new URLSearchParams({
      grant_type: 'account_credentials',
      account_id: config.accountId,
    }),
    {
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    }
  );

  const token = response.data.access_token;
  const expiresAt = Date.now() + (response.data.expires_in * 1000);

  // 更新缓存到 DB
  config.accessToken = token;
  config.expiresAt = expiresAt;
  saveOAuthTokens(config);

  return token;
}

/**
 * OAuth 模式获取 Token（自动刷新）
 */
async function getOAuthToken(config: ZoomOAuthConfig): Promise<string> {
  if (!config.accessToken || !config.refreshToken) {
    throw new Error('OAuth 模式未完成授权，请先通过 Zoom 授权页面完成连接');
  }

  // 检查是否过期（提前 60s 刷新）
  if (config.expiresAt && config.expiresAt > Date.now() + 60000) {
    return config.accessToken;
  }

  // 自动刷新
  logger.info('Zoom OAuth token 即将过期，正在刷新...');
  const tokenData = await refreshAccessToken(config.refreshToken, config.clientId, config.clientSecret);

  config.accessToken = tokenData.access_token;
  config.expiresAt = Date.now() + (tokenData.expires_in * 1000);
  if (tokenData.refresh_token) {
    config.refreshToken = tokenData.refresh_token;
  }
  saveOAuthTokens(config);

  logger.info('Zoom OAuth token 刷新成功');
  return config.accessToken;
}

/**
 * 统一入口：获取有效的 Access Token
 * 自动判断 S2S/OAuth 模式，自动刷新过期 token
 */
export async function getValidAccessToken(): Promise<string> {
  const config = getOAuthConfig();
  if (!config) {
    throw new Error('未配置 Zoom 信息');
  }

  if (config.mode === 'oauth') {
    return getOAuthToken(config);
  }

  // 默认 S2S 模式
  return getS2SToken(config);
}

/**
 * 清除 OAuth token（断开连接）
 */
export function clearOAuthTokens(): void {
  db.prepare('DELETE FROM config WHERE key = ?').run(ZOOM_OAUTH_KEY);
}

/**
 * 获取当前连接状态
 */
export function getConnectionStatus(): {
  mode: 's2s' | 'oauth' | null;
  connected: boolean;
  email?: string;
  expiresAt?: number;
} {
  const config = getOAuthConfig();
  if (!config) {
    return { mode: null, connected: false };
  }

  if (config.mode === 'oauth') {
    const hasToken = !!(config.accessToken && config.refreshToken);
    const isExpired = config.expiresAt ? config.expiresAt < Date.now() : true;
    return {
      mode: 'oauth',
      connected: hasToken,
      email: config.userEmail,
      expiresAt: config.expiresAt,
    };
  }

  // S2S 模式：有配置即视为已连接
  return {
    mode: 's2s',
    connected: !!(config.accountId && config.clientId && config.clientSecret),
    email: config.userId,
  };
}
