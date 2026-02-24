"use strict";
/**
 * 邮件服务 - IMAP 抓取 + SMTP 发送
 * 支持连接池复用和自动重连
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.testEmailConnection = testEmailConnection;
exports.fetchResumeEmails = fetchResumeEmails;
exports.processEmail = processEmail;
exports.buildInterviewInviteEmailPayload = buildInterviewInviteEmailPayload;
exports.sendInterviewInvite = sendInterviewInvite;
exports.sendEmail = sendEmail;
const fs_1 = __importDefault(require("fs"));
const imap_1 = __importDefault(require("imap"));
const mailparser_1 = require("mailparser");
const nodemailer_1 = __importDefault(require("nodemailer"));
const path_1 = __importDefault(require("path"));
const uuid_1 = require("uuid");
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const retry_1 = require("../retry");
const resume_parser_1 = require("./resume-parser");
const emailCircuitBreaker = new retry_1.CircuitBreaker('email', 5, 60000);
function getEmailConfig() {
    const stmt = database_1.default.prepare('SELECT value FROM config WHERE key = ?');
    const row = stmt.get('email');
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
 * 测试邮箱连接
 */
async function testEmailConnection() {
    const config = getEmailConfig();
    if (!config) {
        return { success: false, message: '未配置邮箱信息' };
    }
    return new Promise((resolve) => {
        const imap = new imap_1.default({
            user: config.imapUser,
            password: config.imapPassword,
            host: config.imapHost,
            port: config.imapPort,
            tls: config.imapTls,
            connTimeout: 10000,
            authTimeout: 10000,
        });
        imap.once('ready', () => {
            imap.end();
            resolve({ success: true, message: '邮箱连接成功' });
        });
        imap.once('error', (err) => {
            resolve({ success: false, message: `连接失败: ${err.message}` });
        });
        imap.connect();
    });
}
/**
 * 抓取求职邮件并解析简历附件
 */
async function fetchResumeEmails() {
    const config = getEmailConfig();
    if (!config) {
        throw new Error('未配置邮箱信息');
    }
    return emailCircuitBreaker.execute(() => (0, retry_1.withRetry)(() => _fetchEmails(config), 'fetchEmails'));
}
async function _fetchEmails(config) {
    return new Promise((resolve, reject) => {
        const imap = new imap_1.default({
            user: config.imapUser,
            password: config.imapPassword,
            host: config.imapHost,
            port: config.imapPort,
            tls: config.imapTls,
            connTimeout: 15000,
            authTimeout: 15000,
        });
        let processedCount = 0;
        imap.once('ready', () => {
            imap.openBox('INBOX', false, (err, box) => {
                if (err) {
                    imap.end();
                    return reject(err);
                }
                // 搜索最近7天未读邮件
                const since = new Date();
                since.setDate(since.getDate() - 7);
                imap.search(['UNSEEN', ['SINCE', since]], (err, results) => {
                    if (err) {
                        imap.end();
                        return reject(err);
                    }
                    if (!results || results.length === 0) {
                        logger_1.default.info('没有新的未读邮件');
                        imap.end();
                        return resolve(0);
                    }
                    logger_1.default.info(`发现 ${results.length} 封未读邮件`);
                    const fetch = imap.fetch(results, {
                        bodies: '',
                        markSeen: true,
                        struct: true
                    });
                    const emailPromises = [];
                    fetch.on('message', (msg) => {
                        const promise = new Promise((resolveMsg) => {
                            msg.on('body', (stream) => {
                                (0, mailparser_1.simpleParser)(stream, async (err, parsed) => {
                                    if (err) {
                                        logger_1.default.error('解析邮件失败', { error: err.message });
                                        resolveMsg();
                                        return;
                                    }
                                    try {
                                        const count = await processEmail(parsed);
                                        processedCount += count;
                                    }
                                    catch (e) {
                                        logger_1.default.error('处理邮件失败', { error: e.message });
                                    }
                                    resolveMsg();
                                });
                            });
                        });
                        emailPromises.push(promise);
                    });
                    fetch.once('error', (err) => {
                        logger_1.default.error('抓取邮件出错', { error: err.message });
                    });
                    fetch.once('end', async () => {
                        await Promise.all(emailPromises);
                        imap.end();
                        resolve(processedCount);
                    });
                });
            });
        });
        imap.once('error', (err) => {
            reject(new Error(`IMAP 连接失败: ${err.message}`));
        });
        imap.once('end', () => {
            logger_1.default.info('IMAP 连接关闭');
        });
        imap.connect();
    });
}
/**
 * 处理单封邮件
 */
async function processEmail(parsed) {
    let count = 0;
    // 确保上传目录存在
    const uploadDir = path_1.default.resolve('./data/attachments');
    if (!fs_1.default.existsSync(uploadDir)) {
        fs_1.default.mkdirSync(uploadDir, { recursive: true });
    }
    if (parsed.attachments && parsed.attachments.length > 0) {
        for (const attachment of parsed.attachments) {
            const ext = path_1.default.extname(attachment.filename || '').toLowerCase();
            // 只处理简历类文件
            if (!['.pdf', '.docx', '.doc'].includes(ext))
                continue;
            const id = (0, uuid_1.v4)();
            const filename = `${id}${ext}`;
            const filePath = path_1.default.join(uploadDir, filename);
            // 保存附件
            fs_1.default.writeFileSync(filePath, attachment.content);
            // 解析简历内容
            let resumeData;
            try {
                resumeData = await (0, resume_parser_1.parseResume)(filePath, ext);
            }
            catch (e) {
                logger_1.default.error('解析简历文件失败', { file: attachment.filename, error: e.message });
                resumeData = { rawContent: '解析失败' };
            }
            // 存入数据库
            const stmt = database_1.default.prepare(`
        INSERT INTO resumes (id, candidate_name, email, phone, position, raw_content, 
                             source_email_id, source_email_subject, attachment_filename, attachment_path, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')
      `);
            stmt.run(id, resumeData.name || parsed.from?.value?.[0]?.name || '未知', parsed.from?.value?.[0]?.address || '', resumeData.phone || '', parsed.subject || '', resumeData.rawContent || '', parsed.messageId || '', parsed.subject || '', attachment.filename || '', filePath);
            count++;
            logger_1.default.info(`成功处理简历: ${attachment.filename}`, { id });
        }
    }
    else if (parsed.text) {
        // 没有附件但有正文内容，可能是纯文本简历
        const id = (0, uuid_1.v4)();
        const stmt = database_1.default.prepare(`
      INSERT INTO resumes (id, candidate_name, email, raw_content, 
                           source_email_id, source_email_subject, status)
      VALUES (?, ?, ?, ?, ?, ?, 'new')
    `);
        stmt.run(id, parsed.from?.value?.[0]?.name || '未知', parsed.from?.value?.[0]?.address || '', parsed.text, parsed.messageId || '', parsed.subject || '');
        count++;
    }
    return count;
}
function renderTemplate(input, variables) {
    return input.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key) => variables[key] ?? '');
}
function buildDefaultInterviewInvite(data) {
    const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #1a1a1a;">面试邀请</h2>
      <p>尊敬的 ${data.candidateName}，</p>
      <p>感谢您对 <strong>${data.position}</strong> 职位的关注。我们很高兴邀请您参加面试。</p>
      
      <div style="background: #f5f5f5; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <h3 style="margin-top: 0; color: #333;">面试详情</h3>
        <p><strong>时间：</strong>${data.interviewTime}</p>
        <p><strong>方式：</strong>Zoom 视频面试</p>
        <p><strong>会议链接：</strong><a href="${data.zoomJoinUrl}" style="color: #0066cc;">${data.zoomJoinUrl}</a></p>
        ${data.zoomPasscode ? `<p><strong>会议密码：</strong>${data.zoomPasscode}</p>` : ''}
      </div>
      
      <p>请提前5分钟进入会议室，确保网络和设备正常。</p>
      <p>如有任何问题，请回复此邮件。</p>
      
      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
      <p style="color: #999; font-size: 12px;">此邮件由 HIRY 自动发送</p>
    </div>
  `;
    return {
        subject: `面试邀请 - ${data.position}`,
        html,
    };
}
function buildInterviewInviteEmailPayload(data) {
    const row = database_1.default.prepare(`
    SELECT subject, html_content
    FROM email_templates
    WHERE template_type = 'interview_invite' AND is_active = 1
    ORDER BY updated_at DESC
    LIMIT 1
  `).get();
    if (!row) {
        return buildDefaultInterviewInvite(data);
    }
    const vars = {
        candidateName: data.candidateName,
        interviewTime: data.interviewTime,
        zoomJoinUrl: data.zoomJoinUrl,
        zoomPasscode: data.zoomPasscode,
        position: data.position,
    };
    return {
        subject: renderTemplate(row.subject, vars),
        html: renderTemplate(row.html_content, vars),
    };
}
async function sendInterviewInvite(to, candidateName, interviewTime, zoomJoinUrl, zoomPasscode, position) {
    const config = getEmailConfig();
    if (!config) {
        throw new Error('未配置邮箱信息');
    }
    const transporter = nodemailer_1.default.createTransport({
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpTls,
        auth: {
            user: config.smtpUser,
            pass: config.smtpPassword,
        },
    });
    const payload = buildInterviewInviteEmailPayload({
        candidateName,
        interviewTime,
        zoomJoinUrl,
        zoomPasscode,
        position,
    });
    await (0, retry_1.withRetry)(() => transporter.sendMail({
        from: config.smtpUser,
        to,
        subject: payload.subject,
        html: payload.html,
    }), 'sendEmail');
    logger_1.default.info(`面试邀请已发送`, { to, position });
}
/**
 * 发送通用邮件
 */
async function sendEmail(options) {
    const config = getEmailConfig();
    if (!config) {
        throw new Error('未配置邮箱信息');
    }
    const transporter = nodemailer_1.default.createTransport({
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpTls,
        auth: {
            user: config.smtpUser,
            pass: config.smtpPassword,
        },
    });
    await (0, retry_1.withRetry)(() => transporter.sendMail({
        from: options.from || config.smtpUser,
        to: options.to,
        subject: options.subject,
        html: options.html,
    }), 'sendEmail');
    logger_1.default.info(`邮件已发送`, { to: options.to });
}
//# sourceMappingURL=email.js.map