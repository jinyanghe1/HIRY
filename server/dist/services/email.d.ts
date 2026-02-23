/**
 * 邮件服务 - IMAP 抓取 + SMTP 发送
 * 支持连接池复用和自动重连
 */
export interface EmailConfig {
    imapHost: string;
    imapPort: number;
    imapUser: string;
    imapPassword: string;
    imapTls: boolean;
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPassword: string;
    smtpTls: boolean;
}
/**
 * 测试邮箱连接
 */
export declare function testEmailConnection(): Promise<{
    success: boolean;
    message: string;
}>;
/**
 * 抓取求职邮件并解析简历附件
 */
export declare function fetchResumeEmails(): Promise<number>;
/**
 * 发送面试邀请邮件
 */
interface InterviewInviteData {
    candidateName: string;
    interviewTime: string;
    zoomJoinUrl: string;
    zoomPasscode: string;
    position: string;
}
interface EmailPayload {
    subject: string;
    html: string;
}
export declare function buildInterviewInviteEmailPayload(data: InterviewInviteData): EmailPayload;
export declare function sendInterviewInvite(to: string, candidateName: string, interviewTime: string, zoomJoinUrl: string, zoomPasscode: string, position: string): Promise<void>;
export {};
//# sourceMappingURL=email.d.ts.map