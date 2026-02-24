"use strict";
/**
 * 邮件模板路由（F8）
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const activityLog_1 = require("../services/activityLog");
const VALID_TEMPLATE_TYPES = ['interview_invite', 'rejection', 'offer'];
const MOCK_TEMPLATES = [
    {
        templateType: 'interview_invite',
        name: '默认面试邀请模板',
        subject: '面试邀请 - {{position}}',
        htmlContent: `
<div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #1a1a1a;">面试邀请</h2>
  <p>尊敬的 {{candidateName}}，</p>
  <p>感谢您对 <strong>{{position}}</strong> 职位的关注。我们很高兴邀请您参加面试。</p>
  <div style="background: #f5f5f5; border-radius: 8px; padding: 20px; margin: 20px 0;">
    <h3 style="margin-top: 0; color: #333;">面试详情</h3>
    <p><strong>时间：</strong>{{interviewTime}}</p>
    <p><strong>方式：</strong>Zoom 视频面试</p>
    <p><strong>会议链接：</strong><a href="{{zoomJoinUrl}}" style="color: #0066cc;">{{zoomJoinUrl}}</a></p>
    <p><strong>会议密码：</strong>{{zoomPasscode}}</p>
  </div>
  <p>请提前5分钟进入会议室，确保网络和设备正常。</p>
  <p>如有问题，请回复此邮件。</p>
  <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
  <p style="color: #999; font-size: 12px;">此邮件由 HIRY 自动发送</p>
</div>`.trim(),
        variables: ['candidateName', 'position', 'interviewTime', 'zoomJoinUrl', 'zoomPasscode'],
        isActive: true,
    },
    {
        templateType: 'rejection',
        name: '默认拒绝通知模板',
        subject: '应聘结果通知 - {{position}}',
        htmlContent: `
<div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #1a1a1a;">应聘结果通知</h2>
  <p>尊敬的 {{candidateName}}，</p>
  <p>感谢您参与 <strong>{{position}}</strong> 岗位的面试流程。</p>
  <p>综合评估后，本轮暂未进入下一阶段。我们会将您的简历纳入人才库，后续有合适岗位会优先联系您。</p>
  <p>祝您求职顺利，期待未来有机会合作。</p>
  <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
  <p style="color: #999; font-size: 12px;">此邮件由 HIRY 自动发送</p>
</div>`.trim(),
        variables: ['candidateName', 'position'],
        isActive: true,
    },
    {
        templateType: 'offer',
        name: '默认 Offer 通知模板',
        subject: 'Offer 通知 - {{position}}',
        htmlContent: `
<div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #1a1a1a;">Offer 通知</h2>
  <p>尊敬的 {{candidateName}}，</p>
  <p>恭喜您通过 <strong>{{position}}</strong> 岗位的招聘流程，我们诚挚邀请您加入团队。</p>
  <p>请您回复邮件确认意向，我们将安排后续入职流程沟通。</p>
  <p>期待与您共事。</p>
  <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
  <p style="color: #999; font-size: 12px;">此邮件由 HIRY 自动发送</p>
</div>`.trim(),
        variables: ['candidateName', 'position'],
        isActive: true,
    },
];
const router = (0, express_1.Router)();
function parseTemplateType(input) {
    const value = String(input || '').trim();
    return VALID_TEMPLATE_TYPES.includes(value) ? value : null;
}
function parseVariables(input) {
    if (Array.isArray(input)) {
        return input.map(v => String(v).trim()).filter(Boolean);
    }
    if (typeof input === 'string' && input.trim()) {
        try {
            const parsed = JSON.parse(input);
            if (Array.isArray(parsed)) {
                return parsed.map(v => String(v).trim()).filter(Boolean);
            }
        }
        catch {
            return input.split(',').map(v => v.trim()).filter(Boolean);
        }
    }
    return [];
}
function parseJsonArray(input) {
    if (Array.isArray(input))
        return input;
    if (typeof input === 'string' && input.trim()) {
        try {
            const parsed = JSON.parse(input);
            return Array.isArray(parsed) ? parsed : [];
        }
        catch {
            return [];
        }
    }
    return [];
}
function normalizeTemplateInput(raw, source) {
    const templateType = parseTemplateType(raw.templateType ?? raw.template_type ?? raw.type);
    if (!templateType)
        throw new Error('templateType 无效（仅支持 interview_invite / rejection / offer）');
    const name = String(raw.name || '').trim();
    const subject = String(raw.subject || '').trim();
    const htmlContent = String(raw.htmlContent ?? raw.html_content ?? '').trim();
    if (!name)
        throw new Error('name 不能为空');
    if (!subject)
        throw new Error('subject 不能为空');
    if (!htmlContent)
        throw new Error('htmlContent 不能为空');
    return {
        templateType,
        name,
        subject,
        htmlContent,
        variables: parseVariables(raw.variables),
        builderConfig: parseJsonArray(raw.builderConfig ?? raw.builder_config),
        placeholdersRequired: parseVariables(raw.placeholdersRequired ?? raw.placeholders_required),
        isActive: raw.isActive === true || raw.is_active === 1 || raw.is_active === true,
        source,
    };
}
function setActiveTemplate(templateType, templateId) {
    database_1.default.prepare(`
    UPDATE email_templates
    SET is_active = CASE WHEN id = ? THEN 1 ELSE 0 END, updated_at = CURRENT_TIMESTAMP
    WHERE template_type = ?
  `).run(templateId, templateType);
}
function parseTemplateRow(row) {
    return {
        ...row,
        variables: parseVariables(row.variables),
        builder_config: parseJsonArray(row.builder_config),
        placeholders_required: parseVariables(row.placeholders_required),
        is_active: row.is_active === 1,
    };
}
function upsertTemplates(items, source) {
    const upsertStmt = database_1.default.prepare(`
    INSERT INTO email_templates (
      template_type, name, subject, html_content, variables, is_active, source,
      builder_config, placeholders_required, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(template_type, name)
    DO UPDATE SET
      subject = excluded.subject,
      html_content = excluded.html_content,
      variables = excluded.variables,
      is_active = excluded.is_active,
      source = excluded.source,
      builder_config = excluded.builder_config,
      placeholders_required = excluded.placeholders_required,
      updated_at = CURRENT_TIMESTAMP
  `);
    const getIdStmt = database_1.default.prepare('SELECT id FROM email_templates WHERE template_type = ? AND name = ?');
    const activeCountStmt = database_1.default.prepare('SELECT COUNT(*) as count FROM email_templates WHERE template_type = ? AND is_active = 1');
    const transaction = database_1.default.transaction((templates) => {
        let imported = 0;
        let skipped = 0;
        const errors = [];
        for (const raw of templates) {
            try {
                const normalized = normalizeTemplateInput(raw, source);
                upsertStmt.run(normalized.templateType, normalized.name, normalized.subject, normalized.htmlContent, JSON.stringify(normalized.variables), normalized.isActive ? 1 : 0, normalized.source, JSON.stringify(normalized.builderConfig), JSON.stringify(normalized.placeholdersRequired));
                const row = getIdStmt.get(normalized.templateType, normalized.name);
                if (!row)
                    throw new Error('模板保存后未找到记录');
                if (normalized.isActive) {
                    setActiveTemplate(normalized.templateType, row.id);
                }
                else {
                    const { count } = activeCountStmt.get(normalized.templateType);
                    if (count === 0) {
                        setActiveTemplate(normalized.templateType, row.id);
                    }
                }
                imported++;
            }
            catch (error) {
                skipped++;
                errors.push(error.message || '未知错误');
            }
        }
        return { imported, skipped, errors };
    });
    return transaction(items);
}
// 获取模板列表
router.get('/', (req, res) => {
    try {
        const type = req.query.type ? parseTemplateType(req.query.type) : null;
        if (req.query.type && !type) {
            return res.status(400).json({ success: false, message: 'type 无效' });
        }
        const sql = type
            ? 'SELECT * FROM email_templates WHERE template_type = ? ORDER BY template_type, is_active DESC, updated_at DESC'
            : 'SELECT * FROM email_templates ORDER BY template_type, is_active DESC, updated_at DESC';
        const rows = type ? database_1.default.prepare(sql).all(type) : database_1.default.prepare(sql).all();
        res.json({
            success: true,
            data: rows.map(parseTemplateRow),
        });
    }
    catch (error) {
        logger_1.default.error('获取邮件模板失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 创建模板
router.post('/', (req, res) => {
    try {
        const normalized = normalizeTemplateInput(req.body, 'custom');
        const result = database_1.default.prepare(`
      INSERT INTO email_templates (
        template_type, name, subject, html_content, variables, is_active, source,
        builder_config, placeholders_required
      )
      VALUES (?, ?, ?, ?, ?, ?, 'custom', ?, ?)
    `).run(normalized.templateType, normalized.name, normalized.subject, normalized.htmlContent, JSON.stringify(normalized.variables), normalized.isActive ? 1 : 0, JSON.stringify(normalized.builderConfig), JSON.stringify(normalized.placeholdersRequired));
        if (normalized.isActive) {
            setActiveTemplate(normalized.templateType, Number(result.lastInsertRowid));
        }
        (0, activityLog_1.logActivity)({
            action: 'create',
            entity_type: 'system',
            entity_id: String(result.lastInsertRowid),
            entity_name: normalized.name,
            details: `创建邮件模板: ${normalized.templateType}/${normalized.name}`,
        });
        res.json({ success: true, message: '模板创建成功', data: { id: result.lastInsertRowid } });
    }
    catch (error) {
        if (String(error.message || '').includes('UNIQUE')) {
            return res.status(409).json({ success: false, message: '同类型模板名称已存在' });
        }
        logger_1.default.error('创建邮件模板失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 更新模板
router.put('/:id', (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ success: false, message: '模板 ID 无效' });
        }
        const existing = database_1.default.prepare('SELECT * FROM email_templates WHERE id = ?').get(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: '模板不存在' });
        }
        const name = String(req.body.name ?? existing.name).trim();
        const subject = String(req.body.subject ?? existing.subject).trim();
        const htmlContent = String(req.body.htmlContent ?? req.body.html_content ?? existing.html_content).trim();
        const variables = req.body.variables !== undefined ? parseVariables(req.body.variables) : parseVariables(existing.variables);
        const builderConfig = (req.body.builderConfig !== undefined || req.body.builder_config !== undefined)
            ? parseJsonArray(req.body.builderConfig ?? req.body.builder_config)
            : parseJsonArray(existing.builder_config);
        const placeholdersRequired = (req.body.placeholdersRequired !== undefined || req.body.placeholders_required !== undefined)
            ? parseVariables(req.body.placeholdersRequired ?? req.body.placeholders_required)
            : parseVariables(existing.placeholders_required);
        const isActive = req.body.isActive === undefined ? existing.is_active === 1 : !!req.body.isActive;
        if (!name || !subject || !htmlContent) {
            return res.status(400).json({ success: false, message: 'name/subject/htmlContent 不能为空' });
        }
        database_1.default.prepare(`
      UPDATE email_templates
      SET name = ?, subject = ?, html_content = ?, variables = ?, builder_config = ?, placeholders_required = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(name, subject, htmlContent, JSON.stringify(variables), JSON.stringify(builderConfig), JSON.stringify(placeholdersRequired), isActive ? 1 : 0, id);
        if (isActive) {
            setActiveTemplate(existing.template_type, id);
        }
        (0, activityLog_1.logActivity)({
            action: 'update',
            entity_type: 'system',
            entity_id: String(id),
            entity_name: name,
            details: `更新邮件模板: ${existing.template_type}/${name}`,
        });
        res.json({ success: true, message: '模板更新成功' });
    }
    catch (error) {
        if (String(error.message || '').includes('UNIQUE')) {
            return res.status(409).json({ success: false, message: '同类型模板名称已存在' });
        }
        logger_1.default.error('更新邮件模板失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 简单导入模板（JSON）
router.post('/import', (req, res) => {
    try {
        const templates = Array.isArray(req.body?.templates) ? req.body.templates : [];
        if (templates.length === 0) {
            return res.status(400).json({ success: false, message: '请提供 templates 数组' });
        }
        const result = upsertTemplates(templates, 'imported');
        (0, activityLog_1.logActivity)({
            action: 'import',
            entity_type: 'system',
            entity_name: '邮件模板',
            details: `导入邮件模板 ${result.imported} 条（跳过 ${result.skipped} 条）`,
        });
        res.json({
            success: true,
            message: `导入完成: ${result.imported} 成功, ${result.skipped} 跳过`,
            data: {
                imported: result.imported,
                skipped: result.skipped,
                errors: result.errors.slice(0, 20),
            },
        });
    }
    catch (error) {
        logger_1.default.error('导入邮件模板失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 导入内置 Mock 模板
router.post('/import-mock', (req, res) => {
    try {
        const result = upsertTemplates(MOCK_TEMPLATES, 'mock');
        (0, activityLog_1.logActivity)({
            action: 'import',
            entity_type: 'system',
            entity_name: '邮件模板',
            details: `导入内置 Mock 模板 ${result.imported} 条（跳过 ${result.skipped} 条）`,
        });
        res.json({
            success: true,
            message: `Mock 模板导入完成: ${result.imported} 成功, ${result.skipped} 跳过`,
            data: {
                imported: result.imported,
                skipped: result.skipped,
                errors: result.errors.slice(0, 20),
            },
        });
    }
    catch (error) {
        logger_1.default.error('导入 Mock 模板失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=emailTemplates.js.map