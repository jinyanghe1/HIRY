/**
 * 通用重试工具 - 指数退避策略
 * 用于所有第三方 API 调用，确保稳定性
 */

import logger from './logger';

interface RetryOptions {
  maxRetries: number;
  baseDelay: number;       // ms
  maxDelay: number;        // ms
  backoffFactor: number;
  retryableErrors?: string[];
}

const DEFAULT_OPTIONS: RetryOptions = {
  maxRetries: 3,
  baseDelay: 1000,
  maxDelay: 10000,
  backoffFactor: 2,
};

export async function withRetry<T>(
  fn: () => Promise<T>,
  label: string,
  options: Partial<RetryOptions> = {}
): Promise<T> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      
      if (attempt === opts.maxRetries) {
        logger.error(`[${label}] 所有重试均失败 (${opts.maxRetries + 1}次)`, { 
          error: error.message 
        });
        throw error;
      }

      const delay = Math.min(
        opts.baseDelay * Math.pow(opts.backoffFactor, attempt),
        opts.maxDelay
      );

      logger.warn(`[${label}] 第${attempt + 1}次失败，${delay}ms 后重试`, {
        error: error.message,
        attempt: attempt + 1,
      });

      await sleep(delay);
    }
  }

  throw lastError;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 简单熔断器
 */
export class CircuitBreaker {
  private failures = 0;
  private lastFailureTime = 0;
  private state: 'closed' | 'open' | 'half-open' = 'closed';

  constructor(
    private readonly name: string,
    private readonly threshold: number = 5,
    private readonly resetTimeout: number = 60000 // 1min
  ) {}

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() - this.lastFailureTime > this.resetTimeout) {
        this.state = 'half-open';
        logger.info(`[CircuitBreaker:${this.name}] 进入半开状态`);
      } else {
        throw new Error(`[CircuitBreaker:${this.name}] 熔断器打开，服务暂不可用`);
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failures = 0;
    if (this.state === 'half-open') {
      this.state = 'closed';
      logger.info(`[CircuitBreaker:${this.name}] 恢复关闭状态`);
    }
  }

  private onFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    if (this.failures >= this.threshold) {
      this.state = 'open';
      logger.error(`[CircuitBreaker:${this.name}] 熔断器打开 (连续${this.failures}次失败)`);
    }
  }

  getState() {
    return { state: this.state, failures: this.failures };
  }
}
