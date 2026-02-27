import { type Database as DatabaseType } from 'better-sqlite3';
declare const db: DatabaseType;
export declare function initializeDatabase(): void;
/**
 * F22: 获取所有未进入二轮的面试记录
 */
export declare function getInterviewsNotEnteredSecondRound(): unknown[];
/**
 * F22: 获取带评价信息的面试记录
 */
export declare function getInterviewWithEvaluation(interviewId: string): unknown;
/**
 * F22: 获取批量CC邮件所需的信息
 */
export declare function getBatchInterviewCCInfo(interviewIds: string[]): unknown[];
export default db;
//# sourceMappingURL=database.d.ts.map