"use strict";
/**
 * 通用重试工具 - 指数退避策略
 * 用于所有第三方 API 调用，确保稳定性
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CircuitBreaker = void 0;
exports.withRetry = withRetry;
const logger_1 = __importDefault(require("./logger"));
const DEFAULT_OPTIONS = {
    maxRetries: 3,
    baseDelay: 1000,
    maxDelay: 10000,
    backoffFactor: 2,
};
async function withRetry(fn, label, options = {}) {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    let lastError;
    for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
        try {
            return await fn();
        }
        catch (error) {
            lastError = error;
            if (attempt === opts.maxRetries) {
                logger_1.default.error(`[${label}] 所有重试均失败 (${opts.maxRetries + 1}次)`, {
                    error: error.message
                });
                throw error;
            }
            const delay = Math.min(opts.baseDelay * Math.pow(opts.backoffFactor, attempt), opts.maxDelay);
            logger_1.default.warn(`[${label}] 第${attempt + 1}次失败，${delay}ms 后重试`, {
                error: error.message,
                attempt: attempt + 1,
            });
            await sleep(delay);
        }
    }
    throw lastError;
}
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
/**
 * 简单熔断器
 */
class CircuitBreaker {
    name;
    threshold;
    resetTimeout;
    failures = 0;
    lastFailureTime = 0;
    state = 'closed';
    constructor(name, threshold = 5, resetTimeout = 60000 // 1min
    ) {
        this.name = name;
        this.threshold = threshold;
        this.resetTimeout = resetTimeout;
    }
    async execute(fn) {
        if (this.state === 'open') {
            if (Date.now() - this.lastFailureTime > this.resetTimeout) {
                this.state = 'half-open';
                logger_1.default.info(`[CircuitBreaker:${this.name}] 进入半开状态`);
            }
            else {
                throw new Error(`[CircuitBreaker:${this.name}] 熔断器打开，服务暂不可用`);
            }
        }
        try {
            const result = await fn();
            this.onSuccess();
            return result;
        }
        catch (error) {
            this.onFailure();
            throw error;
        }
    }
    onSuccess() {
        this.failures = 0;
        if (this.state === 'half-open') {
            this.state = 'closed';
            logger_1.default.info(`[CircuitBreaker:${this.name}] 恢复关闭状态`);
        }
    }
    onFailure() {
        this.failures++;
        this.lastFailureTime = Date.now();
        if (this.failures >= this.threshold) {
            this.state = 'open';
            logger_1.default.error(`[CircuitBreaker:${this.name}] 熔断器打开 (连续${this.failures}次失败)`);
        }
    }
    getState() {
        return { state: this.state, failures: this.failures };
    }
}
exports.CircuitBreaker = CircuitBreaker;
//# sourceMappingURL=retry.js.map