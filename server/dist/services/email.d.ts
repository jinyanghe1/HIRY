/**
 * 邮件服务 - IMAP 抓取 + SMTP 发送
 * 支持连接池复用和自动重连
 */
import { ParsedMail } from 'mailparser';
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
 * 处理单封邮件
 * 流程：AI 分类 → 判重（email） → 解析 → 入库
 */
export declare function processEmail(parsed: ParsedMail): Promise<number>;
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
/**
 * 发送通用邮件
 */
export declare function sendEmail(options: {
    to: string;
    subject: string;
    html: string;
    from?: string;
}): Promise<void>;
export {};
//# sourceMappingURL=email.d.ts.map