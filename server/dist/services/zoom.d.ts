/**
 * Zoom 服务 - 自动创建会议
 * 支持 Server-to-Server OAuth 和 标准 OAuth 两种模式
 * Token 管理统一由 zoom-oauth.ts 负责
 */
/**
 * 测试 Zoom 连接
 */
export declare function testZoomConnection(): Promise<{
    success: boolean;
    message: string;
}>;
/**
 * 创建 Zoom 会议
 */
export declare function createZoomMeeting(topic: string, startTime: string, // ISO 8601
durationMinutes?: number): Promise<{
    meetingId: string;
    joinUrl: string;
    startUrl: string;
    passcode: string;
}>;
//# sourceMappingURL=zoom.d.ts.map