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
const ai_1 = require("./ai");
const resume_parser_1 = require("./resume-parser");
const emailCircuitBreaker = new retry_1.CircuitBreaker('email', 5, 60000);
function createSmtpTransport(config) {
    const smtpPort = Number(config.smtpPort) || 587;
    const tlsEnabled = config.smtpTls !== false;
    // 465 使用隐式 TLS；其他端口在明文连接后升级到 STARTTLS。
    const secure = tlsEnabled && smtpPort === 465;
    const transportOptions = {
        host: config.smtpHost,
        port: smtpPort,
        secure,
        auth: {
            user: config.smtpUser,
            pass: config.smtpPassword,
        },
    };
    // 为 STARTTLS (端口 587/25) 添加 TLS 配置
    if (tlsEnabled && !secure) {
        transportOptions.requireTLS = true;
        transportOptions.tls = {
            // 允许更广泛的 TLS 版本兼容性
            minVersion: 'TLSv1',
            // 在某些自签名证书或内部邮件服务器上可能需要
            rejectUnauthorized: true,
            // 允许使用不安全的 cipher 以兼容旧服务器
            ciphers: 'SSLv3',
        };
    }
    // 为 SSL/TLS (端口 465) 添加 TLS 配置
    if (secure) {
        transportOptions.tls = {
            minVersion: 'TLSv1',
            rejectUnauthorized: true,
        };
    }
    return nodemailer_1.default.createTransport(transportOptions);
}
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
    try {
        await new Promise((resolve, reject) => {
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
                resolve();
            });
            imap.once('error', (err) => {
                reject(new Error(`IMAP 连接失败: ${err.message}`));
            });
            imap.connect();
        });
        const transporter = createSmtpTransport(config);
        await transporter.verify();
        return { success: true, message: '邮箱连接成功（IMAP + SMTP）' };
    }
    catch (error) {
        return { success: false, message: `连接失败: ${error.message}` };
    }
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
        imap.once('ready', () => {
            let processedCount = 0;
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
 * 流程：AI 分类 → 判重（email） → 解析 → 入库
 */
async function processEmail(parsed) {
    let count = 0;
    const senderEmail = parsed.from?.value?.[0]?.address || '';
    const subject = parsed.subject || '';
    // ── Step 1: 检查是否有简历类附件 ──
    const resumeAttachments = (parsed.attachments || []).filter(att => {
        const ext = path_1.default.extname(att.filename || '').toLowerCase();
        return ['.pdf', '.docx', '.doc'].includes(ext);
    });
    const hasResumeAttachment = resumeAttachments.length > 0;
    // ── Step 2: AI 分类 — 只有简历/求职邮件才继续处理 ──
    const htmlText = typeof parsed.html === 'string' ? parsed.html.replace(/<[^>]*>/g, ' ') : '';
    const bodySnippet = parsed.text || htmlText || '';
    const classification = await (0, ai_1.classifyEmail)(subject, bodySnippet, hasResumeAttachment);
    if (!classification.isResume) {
        logger_1.default.info(`邮件跳过（非简历）: "${subject}" — ${classification.reason}`, { from: senderEmail });
        return 0;
    }
    logger_1.default.info(`邮件判定为简历: "${subject}" — ${classification.reason}`, { from: senderEmail });
    // ── Step 3: 判重 — 同一发件人 email 是否已在数据库中 ──
    if (senderEmail) {
        const existing = database_1.default.prepare('SELECT id FROM resumes WHERE email = ? LIMIT 1').get(senderEmail);
        if (existing) {
            logger_1.default.info(`邮件跳过（重复候选人）: ${senderEmail} 已存在 resume=${existing.id}`, { subject });
            return 0;
        }
    }
    // ── Step 4: 处理附件简历 ──
    const uploadDir = path_1.default.resolve('./data/attachments');
    if (!fs_1.default.existsSync(uploadDir)) {
        fs_1.default.mkdirSync(uploadDir, { recursive: true });
    }
    if (hasResumeAttachment) {
        for (const attachment of resumeAttachments) {
            const ext = path_1.default.extname(attachment.filename || '').toLowerCase();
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
            stmt.run(id, resumeData.name || parsed.from?.value?.[0]?.name || '未知', senderEmail, resumeData.phone || '', subject, resumeData.rawContent || '', parsed.messageId || '', subject, attachment.filename || '', filePath);
            count++;
            logger_1.default.info(`成功处理简历: ${attachment.filename}`, { id });
            // 同一封邮件多个附件只建一条 resume（用第一个附件），避免重复
            break;
        }
    }
    else if (parsed.text) {
        // 没有附件但 AI 判定为简历（纯文本求职信）
        const id = (0, uuid_1.v4)();
        const stmt = database_1.default.prepare(`
      INSERT INTO resumes (id, candidate_name, email, raw_content,
                           source_email_id, source_email_subject, status)
      VALUES (?, ?, ?, ?, ?, ?, 'new')
    `);
        stmt.run(id, parsed.from?.value?.[0]?.name || '未知', senderEmail, parsed.text, parsed.messageId || '', subject);
        count++;
        logger_1.default.info(`成功处理纯文本简历`, { id, from: senderEmail });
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
    const transporter = createSmtpTransport(config);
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
    const transporter = createSmtpTransport(config);
    await (0, retry_1.withRetry)(() => transporter.sendMail({
        from: options.from || config.smtpUser,
        to: options.to,
        subject: options.subject,
        html: options.html,
    }), 'sendEmail');
    logger_1.default.info(`邮件已发送`, { to: options.to });
}
//# sourceMappingURL=email.js.map