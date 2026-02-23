"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logActivity = logActivity;
/**
 * 活动日志服务 - 记录系统中的所有关键操作
 */
const database_1 = __importDefault(require("../database"));
let logStmt;
function getLogStmt() {
    if (!logStmt) {
        logStmt = database_1.default.prepare(`
      INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
    `);
    }
    return logStmt;
}
function logActivity(entry) {
    try {
        getLogStmt().run(entry.action, entry.entity_type, entry.entity_id || '', entry.entity_name || '', entry.details || '');
    }
    catch {
        // 日志写入失败不应阻断主流程
    }
}
//# sourceMappingURL=activityLog.js.map