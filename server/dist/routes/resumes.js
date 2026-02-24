"use strict";
/**
 * 简历路由
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const XLSX = __importStar(require("xlsx"));
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const activityLog_1 = require("../services/activityLog");
const ai_1 = require("../services/ai");
const batch_pdf_processor_1 = require("../services/batch-pdf-processor");
const email_1 = require("../services/email");
const aggregate_1 = require("./aggregate");
const router = (0, express_1.Router)();
const upload = (0, multer_1.default)({ storage: multer_1.default.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const pdfUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB for PDFs
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/pdf' || file.originalname.endsWith('.pdf')) {
            cb(null, true);
        }
        else {
            cb(new Error('只支持PDF文件'));
        }
    },
});
// ========== F11: 批量PDF上传 - Task #2 ==========
// POST /batch-upload-pdf - 批量上传PDF并创建简历
router.post('/batch-upload-pdf', pdfUpload.array('files', 20), async (req, res) => {
    try {
        const files = (req.files || []);
        if (files.length === 0) {
            return res.status(400).json({ success: false, message: '请上传至少一个PDF文件' });
        }
        const { department = '' } = req.body;
        // 验证部门参数
        if (!(0, batch_pdf_processor_1.validateDepartment)(department)) {
            return res.status(400).json({
                success: false,
                message: '无效的部门参数，允许值: "", "越南", "新加坡", "中国大陆"',
            });
        }
        // 创建批处理任务
        const jobId = (0, batch_pdf_processor_1.createBatchJob)(files.length, department);
        // 准备文件数据
        const fileBuffers = files.map(f => ({
            filename: f.originalname,
            buffer: f.buffer,
        }));
        // 异步处理PDF（不阻塞响应）
        (async () => {
            try {
                await (0, batch_pdf_processor_1.processPdfFiles)(jobId, fileBuffers, department);
            }
            catch (err) {
                logger_1.default.error(`后台处理批处理任务失败: ${jobId}`, { error: err.message });
            }
        })().catch(() => {
            // 忽略未捕获的异步错误
        });
        res.json({
            success: true,
            message: '批处理任务已创建，正在处理中...',
            data: { jobId, totalFiles: files.length },
        });
    }
    catch (error) {
        logger_1.default.error('批量上传PDF失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// GET /job/:jobId/status - 获取批处理任务状态
router.get('/job/:jobId/status', (req, res) => {
    try {
        const jobStatus = (0, batch_pdf_processor_1.getBatchJobStatus)(req.params.jobId);
        if (!jobStatus) {
            return res.status(404).json({ success: false, message: '批处理任务不存在' });
        }
        res.json({
            success: true,
            data: {
                jobId: jobStatus.jobId,
                status: jobStatus.status,
                progress: {
                    total: jobStatus.totalFiles,
                    completed: jobStatus.processedFiles,
                    percentage: jobStatus.totalFiles > 0 ? Math.round((jobStatus.processedFiles / jobStatus.totalFiles) * 100) : 0,
                },
                createdResumes: jobStatus.createdResumes,
                errorMessage: jobStatus.errorMessage,
            },
        });
    }
    catch (error) {
        logger_1.default.error('获取批处理状态失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// GET /:id/attachment - 下载简历附件
router.get('/:id/attachment', (req, res) => {
    try {
        const attachmentPath = (0, batch_pdf_processor_1.getAttachmentPath)(req.params.id);
        if (!attachmentPath || !(0, batch_pdf_processor_1.attachmentExists)(attachmentPath)) {
            return res.status(404).json({ success: false, message: '附件不存在' });
        }
        const filename = path_1.default.basename(attachmentPath);
        res.download(attachmentPath, filename, (err) => {
            if (err && res.headersSent === false) {
                logger_1.default.error(`下载附件失败: ${req.params.id}`, { error: err.message });
                res.status(500).json({ success: false, message: '下载失败' });
            }
        });
    }
    catch (error) {
        logger_1.default.error('获取附件失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// ========== 结束 F11: 批量PDF上传 - Task #2 ==========
router.get('/', (req, res) => {
    try {
        const { page = '1', pageSize = '20', status, minExp, maxExp, minSalary, maxSalary, skills, search, sortBy = 'created_at', sortOrder = 'desc', } = req.query;
        const pageNum = parseInt(page);
        const size = parseInt(pageSize);
        const validPage = isNaN(pageNum) || pageNum < 1 ? 1 : pageNum;
        const validSize = isNaN(size) || size < 1 ? 20 : Math.min(100, size);
        const offset = (validPage - 1) * validSize;
        let whereConditions = [];
        let params = [];
        if (status) {
            whereConditions.push('status = ?');
            params.push(status);
        }
        if (minExp) {
            whereConditions.push('experience_years >= ?');
            params.push(parseFloat(minExp));
        }
        if (maxExp) {
            whereConditions.push('experience_years <= ?');
            params.push(parseFloat(maxExp));
        }
        if (minSalary) {
            whereConditions.push('salary_max >= ?');
            params.push(parseInt(minSalary));
        }
        if (maxSalary) {
            whereConditions.push('salary_min <= ?');
            params.push(parseInt(maxSalary));
        }
        if (skills) {
            const skillList = skills.split(',');
            for (const skill of skillList) {
                whereConditions.push('skills LIKE ?');
                params.push(`%${skill.trim()}%`);
            }
        }
        if (search) {
            whereConditions.push('(candidate_name LIKE ? OR email LIKE ? OR position LIKE ? OR raw_content LIKE ?)');
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm, searchTerm, searchTerm);
        }
        const whereClause = whereConditions.length > 0
            ? `WHERE ${whereConditions.join(' AND ')}`
            : '';
        // 安全的排序字段
        const allowedSortFields = ['created_at', 'candidate_name', 'experience_years', 'salary_min', 'ai_score', 'status'];
        const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
        const safeSortOrder = sortOrder === 'asc' ? 'ASC' : 'DESC';
        // 计数
        const countStmt = database_1.default.prepare(`SELECT COUNT(*) as total FROM resumes ${whereClause}`);
        const { total } = countStmt.get(...params);
        // 查询数据
        const dataStmt = database_1.default.prepare(`
      SELECT id, candidate_name, email, phone, position, salary_min, salary_max,
             experience_years, skills, education, ai_summary, ai_score, status,
             attachment_filename, source_email_subject, created_at, updated_at
      FROM resumes ${whereClause}
      ORDER BY ${safeSortBy} ${safeSortOrder}
      LIMIT ? OFFSET ?
    `);
        const resumes = dataStmt.all(...params, validSize, offset);
        // 解析 JSON 字段
        const parsed = resumes.map(r => ({
            ...r,
            skills: JSON.parse(r.skills || '[]'),
            ai_summary: r.ai_summary ? (() => { try {
                return JSON.parse(r.ai_summary);
            }
            catch {
                return r.ai_summary;
            } })() : null,
        }));
        res.json({
            success: true,
            data: parsed,
            pagination: {
                page: validPage,
                pageSize: validSize,
                total,
                totalPages: Math.ceil(total / validSize),
            },
        });
    }
    catch (error) {
        logger_1.default.error('获取简历列表失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 获取简历详情
router.get('/:id', (req, res) => {
    try {
        const stmt = database_1.default.prepare('SELECT * FROM resumes WHERE id = ?');
        const resume = stmt.get(req.params.id);
        if (!resume) {
            return res.status(404).json({ success: false, message: '简历不存在' });
        }
        resume.skills = JSON.parse(resume.skills || '[]');
        if (resume.ai_summary) {
            try {
                resume.ai_summary = JSON.parse(resume.ai_summary);
            }
            catch { }
        }
        res.json({ success: true, data: resume });
    }
    catch (error) {
        logger_1.default.error('获取简历详情失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 手动触发邮件抓取
router.post('/fetch', async (req, res) => {
    try {
        const count = await (0, email_1.fetchResumeEmails)();
        res.json({ success: true, message: `成功抓取 ${count} 份简历`, data: { count } });
    }
    catch (error) {
        logger_1.default.error('抓取简历失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// AI 生成单份简历摘要
router.post('/:id/summarize', async (req, res) => {
    try {
        const result = await (0, ai_1.summarizeResume)(req.params.id);
        res.json({ success: true, data: result });
    }
    catch (error) {
        logger_1.default.error('生成简历摘要失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 批量 AI 摘要
router.post('/batch-summarize', async (req, res) => {
    try {
        const { ids, concurrency } = req.body;
        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ success: false, message: '请提供简历 ID 列表' });
        }
        const result = await (0, ai_1.batchSummarize)(ids, concurrency || 3);
        res.json({ success: true, data: result });
    }
    catch (error) {
        logger_1.default.error('批量摘要失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 更新简历状态
router.patch('/:id/status', (req, res) => {
    try {
        const { status } = req.body;
        const validStatuses = ['new', 'reviewed', 'shortlisted', 'rejected', 'interview'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: '无效的状态' });
        }
        const stmt = database_1.default.prepare('UPDATE resumes SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
        const result = stmt.run(status, req.params.id);
        if (result.changes === 0) {
            return res.status(404).json({ success: false, message: '简历不存在' });
        }
        const resume = database_1.default.prepare('SELECT candidate_name FROM resumes WHERE id = ?').get(req.params.id);
        (0, activityLog_1.logActivity)({ action: 'status_change', entity_type: 'resume', entity_id: req.params.id, entity_name: resume?.candidate_name, details: `状态变更为 ${status}` });
        (0, aggregate_1.clearAggregateCache)(); // 清除聚合缓存
        res.json({ success: true, message: '状态已更新' });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
// 删除简历
router.delete('/:id', (req, res) => {
    try {
        const toDelete = database_1.default.prepare('SELECT candidate_name FROM resumes WHERE id = ?').get(req.params.id);
        const stmt = database_1.default.prepare('DELETE FROM resumes WHERE id = ?');
        const result = stmt.run(req.params.id);
        if (result.changes === 0) {
            return res.status(404).json({ success: false, message: '简历不存在' });
        }
        (0, activityLog_1.logActivity)({ action: 'delete', entity_type: 'resume', entity_id: req.params.id, entity_name: toDelete?.candidate_name, details: '删除简历' });
        (0, aggregate_1.clearAggregateCache)(); // 清除聚合缓存
        res.json({ success: true, message: '简历已删除' });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
// 导出简历 Excel
router.get('/export/excel', (req, res) => {
    try {
        const { status, minExp, maxExp, minSalary, maxSalary, search, ids } = req.query;
        let whereConditions = [];
        let params = [];
        if (ids) {
            const idList = ids.split(',');
            whereConditions.push(`id IN (${idList.map(() => '?').join(',')})`);
            params.push(...idList);
        }
        if (status) {
            whereConditions.push('status = ?');
            params.push(status);
        }
        if (minExp) {
            whereConditions.push('experience_years >= ?');
            params.push(parseFloat(minExp));
        }
        if (maxExp) {
            whereConditions.push('experience_years <= ?');
            params.push(parseFloat(maxExp));
        }
        if (minSalary) {
            whereConditions.push('salary_max >= ?');
            params.push(parseInt(minSalary));
        }
        if (maxSalary) {
            whereConditions.push('salary_min <= ?');
            params.push(parseInt(maxSalary));
        }
        if (search) {
            whereConditions.push('(candidate_name LIKE ? OR position LIKE ?)');
            params.push(`%${search}%`, `%${search}%`);
        }
        const where = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
        const resumes = database_1.default.prepare(`
      SELECT candidate_name, email, phone, position, salary_min, salary_max,
             experience_years, skills, education, ai_score, status, created_at
      FROM resumes ${where} ORDER BY created_at DESC
    `).all(...params);
        const statusLabels = {
            new: '新简历', reviewed: '已查看', shortlisted: '入选', rejected: '已拒绝', interview: '面试中'
        };
        const data = resumes.map(r => ({
            '姓名': r.candidate_name,
            '邮箱': r.email,
            '电话': r.phone,
            '应聘职位': r.position,
            '最低薪资': r.salary_min,
            '最高薪资': r.salary_max,
            '工作年限': r.experience_years,
            '技能': JSON.parse(r.skills || '[]').join(', '),
            '学历': r.education,
            'AI评分': r.ai_score || '-',
            '状态': statusLabels[r.status] || r.status,
            '收到时间': r.created_at,
        }));
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(data);
        // 设置列宽
        ws['!cols'] = [
            { wch: 12 }, { wch: 25 }, { wch: 15 }, { wch: 20 },
            { wch: 10 }, { wch: 10 }, { wch: 8 }, { wch: 35 },
            { wch: 25 }, { wch: 8 }, { wch: 8 }, { wch: 20 }
        ];
        XLSX.utils.book_append_sheet(wb, ws, '候选人简历');
        const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
        (0, activityLog_1.logActivity)({ action: 'export', entity_type: 'resume', details: `导出 ${resumes.length} 份简历为 Excel` });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=HIRY_Resumes_${new Date().toISOString().slice(0, 10)}.xlsx`);
        res.send(buf);
    }
    catch (error) {
        logger_1.default.error('导出Excel失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 候选人对比
router.post('/compare', (req, res) => {
    try {
        const { ids } = req.body;
        if (!ids || !Array.isArray(ids) || ids.length < 2 || ids.length > 5) {
            return res.status(400).json({ success: false, message: '请选择 2-5 位候选人进行对比' });
        }
        const placeholders = ids.map(() => '?').join(',');
        const stmt = database_1.default.prepare(`
      SELECT id, candidate_name, email, phone, position, salary_min, salary_max,
             experience_years, skills, education, ai_summary, ai_score, status, created_at
      FROM resumes WHERE id IN (${placeholders})
    `);
        const resumes = stmt.all(...ids);
        const parsed = resumes.map(r => ({
            ...r,
            skills: JSON.parse(r.skills || '[]'),
            ai_summary: r.ai_summary ? (() => { try {
                return JSON.parse(r.ai_summary);
            }
            catch {
                return r.ai_summary;
            } })() : null,
        }));
        // 计算共同技能和差异技能
        const allSkills = new Set();
        parsed.forEach(r => r.skills.forEach((s) => allSkills.add(s)));
        const skillMatrix = {};
        allSkills.forEach(skill => {
            skillMatrix[skill] = parsed.map(r => r.skills.includes(skill));
        });
        res.json({
            success: true,
            data: {
                candidates: parsed,
                skillMatrix,
                dimensions: {
                    avgScore: parsed.reduce((s, r) => s + (r.ai_score || 0), 0) / parsed.length,
                    avgExperience: parsed.reduce((s, r) => s + (r.experience_years || 0), 0) / parsed.length,
                    avgSalary: parsed.reduce((s, r) => s + ((r.salary_min + r.salary_max) / 2 || 0), 0) / parsed.length,
                },
            },
        });
    }
    catch (error) {
        logger_1.default.error('候选人对比失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 数据导入（CSV/Excel/JSON）
router.post('/import', upload.single('file'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: '请上传文件' });
        }
        const ext = req.file.originalname.split('.').pop()?.toLowerCase();
        let records = [];
        if (ext === 'json') {
            const jsonData = JSON.parse(req.file.buffer.toString('utf-8'));
            records = Array.isArray(jsonData) ? jsonData : (jsonData.candidates || jsonData.data || [jsonData]);
        }
        else if (ext === 'csv' || ext === 'xlsx' || ext === 'xls') {
            const wb = XLSX.read(req.file.buffer, { type: 'buffer', codepage: 65001 });
            const ws = wb.Sheets[wb.SheetNames[0]];
            records = XLSX.utils.sheet_to_json(ws);
        }
        else {
            return res.status(400).json({ success: false, message: '不支持的文件格式，请使用 CSV、Excel 或 JSON' });
        }
        if (records.length === 0) {
            return res.status(400).json({ success: false, message: '文件中没有数据' });
        }
        // 字段映射: 支持中英文
        const fieldMap = {
            '姓名': 'candidate_name', 'candidate_name': 'candidate_name', 'name': 'candidate_name',
            '邮箱': 'email', 'email': 'email',
            '电话': 'phone', 'phone': 'phone',
            '职位': 'position', 'position': 'position', '应聘职位': 'position',
            '最低薪资': 'salary_min', 'salary_min': 'salary_min',
            '最高薪资': 'salary_max', 'salary_max': 'salary_max',
            '工作年限': 'experience_years', 'experience_years': 'experience_years',
            '技能': 'skills', 'skills': 'skills',
            '学历': 'education', 'education': 'education',
        };
        const stmt = database_1.default.prepare(`
      INSERT INTO resumes (id, candidate_name, email, phone, position, salary_min, salary_max,
        experience_years, skills, education, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', datetime('now'))
    `);
        const { v4: uuidv4 } = require('uuid');
        let imported = 0, skipped = 0;
        const errors = [];
        const insertMany = database_1.default.transaction(() => {
            for (const raw of records) {
                try {
                    const row = {};
                    Object.entries(raw).forEach(([key, value]) => {
                        const mapped = fieldMap[key.trim()];
                        if (mapped)
                            row[mapped] = value;
                    });
                    if (!row.candidate_name) {
                        skipped++;
                        errors.push(`跳过: 缺少姓名字段`);
                        return;
                    }
                    let skills = '[]';
                    if (row.skills) {
                        if (Array.isArray(row.skills))
                            skills = JSON.stringify(row.skills);
                        else if (typeof row.skills === 'string')
                            skills = JSON.stringify(row.skills.split(/[,，、;；|\s]+/).filter(Boolean));
                    }
                    stmt.run(uuidv4(), row.candidate_name || '', row.email || '', row.phone || '', row.position || '', parseInt(row.salary_min) || 0, parseInt(row.salary_max) || 0, parseFloat(row.experience_years) || 0, skills, row.education || '');
                    imported++;
                }
                catch (e) {
                    skipped++;
                    errors.push(e.message);
                }
            }
        });
        insertMany();
        logger_1.default.info('数据导入完成', { imported, skipped });
        (0, activityLog_1.logActivity)({ action: 'import', entity_type: 'resume', details: `导入 ${imported} 份简历 (${skipped} 跳过)` });
        res.json({
            success: true,
            message: `导入完成: ${imported} 成功, ${skipped} 跳过`,
            data: { imported, skipped, errors: errors.slice(0, 10) },
        });
    }
    catch (error) {
        logger_1.default.error('数据导入失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=resumes.js.map