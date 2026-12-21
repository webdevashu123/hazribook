import type { Request, Response, NextFunction } from 'express';
import { AppError } from './errors';

interface Bucket {
  timestamps: number[];
}

/**
 * Free in-memory sliding-window rate limiter (replaces paid Redis for MVP / small-medium scale).
 * Automatically prunes expired buckets periodically so memory stays bounded.
 */
export class SlidingWindowRateLimiter {
  private buckets = new Map<string, Bucket>();
  private lastCleanup = Date.now();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number
  ) {}

  check(key: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    if (now - this.lastCleanup > this.windowMs) {
      this.cleanup(now);
    }

    const cutoff = now - this.windowMs;
    const bucket = this.buckets.get(key) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

    if (bucket.timestamps.length >= this.maxRequests) {
      const oldest = bucket.timestamps[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.buckets.set(key, bucket);
      return { allowed: false, retryAfterSeconds };
    }

    bucket.timestamps.push(now);
    this.buckets.set(key, bucket);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  private cleanup(now: number) {
    const cutoff = now - this.windowMs;
    for (const [k, v] of this.buckets.entries()) {
      const remaining = v.timestamps.filter((ts) => ts > cutoff);
      if (remaining.length === 0) {
        this.buckets.delete(k);
      } else {
        v.timestamps = remaining;
      }
    }
    this.lastCleanup = now;
  }

  reset() {
    this.buckets.clear();
  }
}

export function rateLimitMiddleware(
  limiter: SlidingWindowRateLimiter,
  keyFn: (req: Request) => string
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const { allowed, retryAfterSeconds } = limiter.check(keyFn(req));
    if (!allowed) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return next(
        AppError.tooManyRequests(
          'RATE_LIMITED',
          `Too many requests. Please try again in ${retryAfterSeconds} seconds.`
        )
      );
    }
    next();
  };
}
