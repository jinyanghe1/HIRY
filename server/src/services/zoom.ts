/**
 * Zoom 服务 - 自动创建会议
 * 支持 Server-to-Server OAuth 和 标准 OAuth 两种模式
 * Token 管理统一由 zoom-oauth.ts 负责
 */

import axios from 'axios';
import logger from '../logger';
import { CircuitBreaker, withRetry } from '../retry';
import { getOAuthConfig, getValidAccessToken } from './zoom-oauth';

const zoomCircuitBreaker = new CircuitBreaker('zoom', 5, 120000);

/**
 * 测试 Zoom 连接
 */
export async function testZoomConnection(): Promise<{ success: boolean; message: string }> {
  const config = getOAuthConfig();
  if (!config) {
    return { success: false, message: '未配置 Zoom 信息' };
  }

  if (config.mode === 's2s' && !config.accountId) {
    return { success: false, message: 'Zoom Account ID 未配置，请保存配置后重试' };
  }

  if (config.mode === 'oauth' && !config.accessToken) {
    return { success: false, message: '尚未完成 Zoom OAuth 授权，请先点击 "Connect Zoom" 完成授权' };
  }

  try {
    const token = await getValidAccessToken();
    const userId = config.userId || 'me';
    const response = await axios.get(
      `https://api.zoom.us/v2/users/${userId}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return {
      success: true,
      message: `已连接 Zoom 账号: ${response.data.email} (User ID: ${response.data.id})`
    };
  } catch (error: any) {
    let message = error.response?.data?.message || error.message;

    if (message.includes('does not contain scopes')) {
      message = `权限不足。请在 Zoom App Marketplace 的 "Scopes" 页面添加 "user:read:admin" 权限。\n原始错误: ${message}`;
    }

    const userId = config.userId || 'me';
    if (config.mode === 's2s' && (userId === 'me' || !userId) && (message.includes('not supported') || error.response?.status === 400)) {
      message = `User ID 'me' 可能不支持 Server-to-Server 应用，请在设置中填写具体的 Host Email。\n原始错误: ${message}`;
    }

    return {
      success: false,
      message: `连接失败: ${message}`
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
  if (process.env.MOCK_ZOOM === 'true') {
    logger.info('Creating MOCK Zoom meeting');
    return {
      meetingId: 'mock-meeting-' + Date.now(),
      joinUrl: 'https://zoom.us/j/mock-meeting-' + Date.now(),
      startUrl: 'https://zoom.us/s/mock-meeting-' + Date.now(),
      passcode: '123456'
    };
  }

  const config = getOAuthConfig();
  if (!config) {
    throw new Error('未配置 Zoom 信息');
  }

  return zoomCircuitBreaker.execute(() =>
    withRetry(async () => {
      const token = await getValidAccessToken();
      const userId = config.userId || 'me';

      // S2S 模式使用 accounts endpoint，OAuth 模式使用 users endpoint
      let meetingUrl: string;
      if (config.mode === 's2s' && config.accountId) {
        meetingUrl = `https://api.zoom.us/v2/accounts/${config.accountId}/users/${userId}/meetings`;
      } else {
        meetingUrl = `https://api.zoom.us/v2/users/${userId}/meetings`;
      }

      let response;
      try {
        response = await axios.post(
          meetingUrl,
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
      } catch (error: any) {
        const status = error.response?.status;
        const data = error.response?.data;
        const detail = data?.message || data?.error || JSON.stringify(data || {});
        logger.error('Zoom 会议创建失败', {
          status,
          detail,
          meetingUrl,
          userId,
          startTime,
        });
        throw new Error(`Zoom 会议创建失败 (${status || 'unknown'}): ${detail}`);
      }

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
