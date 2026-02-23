"use strict";
/**
 * 转写路由
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const fs_1 = __importDefault(require("fs"));
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../logger"));
const transcription_1 = require("../services/transcription");
const router = (0, express_1.Router)();
// 配置文件上传
const uploadDir = path_1.default.resolve('./data/audio');
if (!fs_1.default.existsSync(uploadDir)) {
    fs_1.default.mkdirSync(uploadDir, { recursive: true });
}
const upload = (0, multer_1.default)({
    storage: multer_1.default.diskStorage({
        destination: (req, file, cb) => cb(null, uploadDir),
        filename: (req, file, cb) => {
            const ext = path_1.default.extname(file.originalname);
            cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
        },
    }),
    limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.mp3', '.mp4', '.wav', '.m4a', '.webm', '.ogg', '.flac'];
        const ext = path_1.default.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(ext)) {
            cb(null, true);
        }
        else {
            cb(new Error(`不支持的音频格式: ${ext}`));
        }
    },
});
// 上传录音并转写
router.post('/upload', upload.single('audio'), async (req, res) => {
    try {
        const { interviewId } = req.body;
        if (!interviewId) {
            return res.status(400).json({ success: false, message: '缺少面试 ID' });
        }
        if (!req.file) {
            return res.status(400).json({ success: false, message: '未上传录音文件' });
        }
        const transcriptionId = await (0, transcription_1.transcribeAudio)(interviewId, req.file.path);
        res.json({
            success: true,
            data: { transcriptionId },
            message: '转写任务已启动'
        });
    }
    catch (error) {
        logger_1.default.error('上传转写失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 获取转写结果
router.get('/:id', async (req, res) => {
    try {
        const result = await (0, transcription_1.getTranscriptionWithSummary)(req.params.id);
        res.json({ success: true, data: result });
    }
    catch (error) {
        logger_1.default.error('获取转写结果失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
// 获取面试的所有转写记录
router.get('/interview/:interviewId', (req, res) => {
    try {
        const stmt = database_1.default.prepare('SELECT *, transcript AS text FROM transcriptions WHERE interview_id = ? ORDER BY created_at DESC');
        const records = stmt.all(req.params.interviewId).map(r => ({
            ...r,
            duration_seconds: r.duration_seconds || 0
        }));
        res.json({ success: true, data: records });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
// 生成面试纪要
router.post('/:id/summary', async (req, res) => {
    try {
        const result = await (0, transcription_1.getTranscriptionWithSummary)(req.params.id);
        res.json({ success: true, data: result });
    }
    catch (error) {
        logger_1.default.error('生成面试纪要失败', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=transcription.js.map