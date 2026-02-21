/**
 * Zoom 服务 - 自动创建会议
 * 使用 Server-to-Server OAuth
 */

import axios from 'axios';
import db from '../database';
import logger from '../logger';
import { CircuitBreaker, withRetry } from '../retry';

const zoomCircuitBreaker = new CircuitBreaker('zoom', 5, 120000);

interface ZoomConfig {
  accountId: string;
  clientId: string;
  clientSecret: string;
  userId: string; // email or 'me'
}

interface ZoomTokenCache {
  token: string;
  expiresAt: number;
}

let tokenCache: ZoomTokenCache | null = null;

function getZoomConfig(): ZoomConfig | null {
  const stmt = db.prepare('SELECT value FROM config WHERE key = ?');
  const row = stmt.get('zoom') as { value: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.value);
  } catch {
    return null;
  }
}

/**
 * 获取 Zoom OAuth Access Token
 */
async function getAccessToken(config: ZoomConfig): Promise<string> {
  // 检查缓存
  if (tokenCache && tokenCache.expiresAt > Date.now() + 60000) {
    return tokenCache.token;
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

  tokenCache = {
    token: response.data.access_token,
    expiresAt: Date.now() + (response.data.expires_in * 1000),
  };

  return tokenCache.token;
}

/**
 * 测试 Zoom 连接
 */
export async function testZoomConnection(): Promise<{ success: boolean; message: string }> {
  const config = getZoomConfig();
  if (!config) {
    return { success: false, message: '未配置 Zoom 信息' };
  }

  try {
    const token = await getAccessToken(config);
    const response = await axios.get(
      `https://api.zoom.us/v2/users/${config.userId || 'me'}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return { 
      success: true, 
      message: `已连接 Zoom 账号: ${response.data.email}` 
    };
  } catch (error: any) {
    return { 
      success: false, 
      message: `连接失败: ${error.response?.data?.message || error.message}` 
    };
  }
}

/**
 * 创建 Zoom 会议
 */
export async function createZoomMeeting(
  topic: string,
  startTime: string, // ISO 8601
  durationMinutes: number = 60
): Promise<{
  meetingId: string;
  joinUrl: string;
  startUrl: string;
  passcode: string;
}> {
  const config = getZoomConfig();
  if (!config) {
    throw new Error('未配置 Zoom 信息');
  }

  return zoomCircuitBreaker.execute(() =>
    withRetry(async () => {
      const token = await getAccessToken(config);

      const response = await axios.post(
        `https://api.zoom.us/v2/users/${config.userId || 'me'}/meetings`,
        {
          topic,
          type: 2, // 预定会议
          start_time: startTime,
          duration: durationMinutes,
          timezone: 'Asia/Shanghai',
          settings: {
            host_video: true,
            participant_video: true,
            join_before_host: true,
            waiting_room: false,
            auto_recording: 'cloud',
          },
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const meeting = response.data;
      logger.info(`Zoom 会议已创建`, { 
        meetingId: meeting.id, 
        topic 
      });

      return {
        meetingId: String(meeting.id),
        joinUrl: meeting.join_url,
        startUrl: meeting.start_url,
        passcode: meeting.password || '',
      };
    }, 'createZoomMeeting')
  );
}
