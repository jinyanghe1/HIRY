/**
 * 通用重试工具 - 指数退避策略
 * 用于所有第三方 API 调用，确保稳定性
 */
interface RetryOptions {
    maxRetries: number;
    baseDelay: number;
    maxDelay: number;
    backoffFactor: number;
    retryableErrors?: string[];
}
export declare function withRetry<T>(fn: () => Promise<T>, label: string, options?: Partial<RetryOptions>): Promise<T>;
/**
 * 简单熔断器
 */
export declare class CircuitBreaker {
    private readonly name;
    private readonly threshold;
    private readonly resetTimeout;
    private failures;
    private lastFailureTime;
    private state;
    constructor(name: string, threshold?: number, resetTimeout?: number);
    execute<T>(fn: () => Promise<T>): Promise<T>;
    private onSuccess;
    private onFailure;
    getState(): {
        state: "closed" | "open" | "half-open";
        failures: number;
    };
}
export {};
//# sourceMappingURL=retry.d.ts.map