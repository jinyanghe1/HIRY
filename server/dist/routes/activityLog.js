"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * 活动日志路由
 */
const express_1 = require("express");
const database_1 = __importDefault(require("../database"));
const router = (0, express_1.Router)();
// 获取活动日志列表（分页 + 筛选）
router.get('/', (req, res) => {
    try {
        const { page = '1', pageSize = '30', entity_type, entity_id, } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(pageSize);
        const limit = parseInt(pageSize);
        let whereConditions = [];
        let params = [];
        if (entity_type) {
            whereConditions.push('entity_type = ?');
            params.push(entity_type);
        }
        if (entity_id) {
            whereConditions.push('entity_id = ?');
            params.push(entity_id);
        }
        const where = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
        const total = database_1.default.prepare(`SELECT COUNT(*) as count FROM activity_logs ${where}`).get(...params).count;
        const logs = database_1.default.prepare(`
      SELECT * FROM activity_logs ${where}
      ORDER BY created_at DESC LIMIT ? OFFSET ?
    `).all(...params, limit, offset);
        res.json({
            success: true,
            data: logs,
            pagination: {
                total,
                page: parseInt(page),
                pageSize: limit,
                totalPages: Math.ceil(total / limit),
            },
        });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=activityLog.js.map