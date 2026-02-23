"use strict";
/**
 * Zoom 服务 - 自动创建会议
 * 使用 Server-to-Server OAuth
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.testZoomConnection = testZoomConnection;
exports.createZoomMeeting = createZoomMeeting;
const axios_1 = __importDefault(require("axios"));
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const retry_1 = require("../retry");
const zoomCircuitBreaker = new retry_1.CircuitBreaker('zoom', 5, 120000);
let tokenCache = null;
function getZoomConfig() {
    const stmt = database_1.default.prepare('SELECT value FROM config WHERE key = ?');
    const row = stmt.get('zoom');
    if (!row)
        return null;
    try {
        return JSON.parse(row.value);
    }
    catch {
        return null;
    }
}
/**
 * 获取 Zoom OAuth Access Token
 */
async function getAccessToken(config) {
    // 检查缓存
    if (tokenCache && tokenCache.expiresAt > Date.now() + 60000) {
        return tokenCache.token;
    }
    const credentials = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');
    const response = await axios_1.default.post('https://zoom.us/oauth/token', new URLSearchParams({
        grant_type: 'account_credentials',
        account_id: config.accountId,
    }), {
        headers: {
            Authorization: `Basic ${credentials}`,
            'Content-Type': 'application/x-www-form-urlencoded',
        },
    });
    tokenCache = {
        token: response.data.access_token,
        expiresAt: Date.now() + (response.data.expires_in * 1000),
    };
    return tokenCache.token;
}
/**
 * 测试 Zoom 连接
 */
async function testZoomConnection() {
    const config = getZoomConfig();
    if (!config) {
        return { success: false, message: '未配置 Zoom 信息' };
    }
    try {
        const token = await getAccessToken(config);
        const response = await axios_1.default.get(`https://api.zoom.us/v2/users/${config.userId || 'me'}`, { headers: { Authorization: `Bearer ${token}` } });
        return {
            success: true,
            message: `已连接 Zoom 账号: ${response.data.email}`
        };
    }
    catch (error) {
        return {
            success: false,
            message: `连接失败: ${error.response?.data?.message || error.message}`
        };
    }
}
/**
 * 创建 Zoom 会议
 */
async function createZoomMeeting(topic, startTime, // ISO 8601
durationMinutes = 60) {
    const config = getZoomConfig();
    if (!config) {
        throw new Error('未配置 Zoom 信息');
    }
    return zoomCircuitBreaker.execute(() => (0, retry_1.withRetry)(async () => {
        const token = await getAccessToken(config);
        const response = await axios_1.default.post(`https://api.zoom.us/v2/users/${config.userId || 'me'}/meetings`, {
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
        }, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        });
        const meeting = response.data;
        logger_1.default.info(`Zoom 会议已创建`, {
            meetingId: meeting.id,
            topic
        });
        return {
            meetingId: String(meeting.id),
            joinUrl: meeting.join_url,
            startUrl: meeting.start_url,
            passcode: meeting.password || '',
        };
    }, 'createZoomMeeting'));
}
//# sourceMappingURL=zoom.js.map