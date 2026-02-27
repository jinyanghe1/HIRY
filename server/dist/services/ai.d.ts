/**
 * AI 服务 - DeepSeek 简历摘要 & 面试纪要
 * 支持批量并发、熔断降级和指数退避重试
 */
export interface DeepSeekRuntimeConfig {
    apiKey: string;
    model: string;
    baseUrl: string;
    source: 'db' | 'env';
}
export declare function resolveDeepSeekRuntimeConfig(): DeepSeekRuntimeConfig | null;
/**
 * AI 判定邮件是否为简历/求职相关
 * 返回 { isResume: boolean, reason: string }
 */
export declare function classifyEmail(subject: string, bodySnippet: string, hasResumeAttachment: boolean): Promise<{
    isResume: boolean;
    reason: string;
}>;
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
export interface JdAiResult {
    ai_description: string;
    keywords: string[];
    required_skills: string[];
    preferred_skills: string[];
    min_experience_years: number;
    max_experience_years: number;
    salary_min: number;
    salary_max: number;
    location: string;
    department: string;
}
export declare function generateJobDescriptionFromContent(content: string, title?: string): Promise<JdAiResult>;
//# sourceMappingURL=ai.d.ts.map