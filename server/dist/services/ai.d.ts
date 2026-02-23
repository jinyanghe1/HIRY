/**
 * AI 服务 - DeepSeek 简历摘要 & 面试纪要
 * 支持批量并发、熔断降级和指数退避重试
 */
/**
 * AI 生成简历摘要
 */
export declare function summarizeResume(resumeId: string): Promise<string>;
/**
 * 批量 AI 摘要 - 并发控制
 */
export declare function batchSummarize(resumeIds: string[], concurrency?: number): Promise<{
    succeeded: {
        id: string;
        ai_score: number;
        ai_summary: any;
    }[];
    failed: {
        id: string;
        error: string;
    }[];
}>;
/**
 * AI 生成面试纪要
 */
export declare function generateInterviewSummary(transcript: string): Promise<string>;
//# sourceMappingURL=ai.d.ts.map