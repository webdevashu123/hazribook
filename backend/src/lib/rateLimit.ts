import type { Request, Response, NextFunction } from 'express';
import { AppError } from './errors';
import { getDb, hasDb } from '../db/client';

interface Bucket {
  timestamps: number[];
}

/**
 * In-memory sliding-window rate limiter (used for fast local checks & fallback).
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

/**
 * Serverless-safe PostgreSQL-backed rate limiter (SEC-08).
 * Shared across cold starts & parallel Vercel invocations with zero Redis cost.
 * Falls back gracefully to in-memory if the DB or table is temporarily unavailable.
 */
export function dbRateLimitMiddleware(opts: {
  name: string;
  maxRequests: number;
  windowMs: number;
  keyFn: (req: Request) => string;
}) {
  const memFallback = new SlidingWindowRateLimiter(opts.maxRequests, opts.windowMs);
  const windowSeconds = Math.max(1, Math.ceil(opts.windowMs / 1000));

  return async (req: Request, res: Response, next: NextFunction) => {
    const rawKey = `${opts.name}:${opts.keyFn(req)}`.slice(0, 200);
    if (!hasDb()) {
      const r = memFallback.check(rawKey);
      if (!r.allowed) {
        res.setHeader('Retry-After', String(r.retryAfterSeconds));
        return next(
          AppError.tooManyRequests(
            'RATE_LIMITED',
            `Too many requests. Please try again in ${r.retryAfterSeconds} seconds.`
          )
        );
      }
      return next();
    }

    try {
      const db = getDb();
      const result = await db.query<{ count: number; window_start: string }>(
        `insert into rate_limit_buckets (bucket_key, window_start, count, updated_at)
         values ($1, now(), 1, now())
         on conflict (bucket_key) do update
         set count = case
               when rate_limit_buckets.window_start + ($2::text || ' seconds')::interval <= now()
                 then 1
               else rate_limit_buckets.count + 1
             end,
             window_start = case
               when rate_limit_buckets.window_start + ($2::text || ' seconds')::interval <= now()
                 then now()
               else rate_limit_buckets.window_start
             end,
             updated_at = now()
         returning count, window_start`,
        [rawKey, String(windowSeconds)]
      );
      const row = result.rows[0];
      if (row && Number(row.count) > opts.maxRequests) {
        const ws = new Date(row.window_start).getTime();
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((ws + opts.windowMs - Date.now()) / 1000)
        );
        res.setHeader('Retry-After', String(retryAfterSeconds));
        return next(
          AppError.tooManyRequests(
            'RATE_LIMITED',
            `Too many requests. Please try again in ${retryAfterSeconds} seconds.`
          )
        );
      }
      // Best-effort occasional cleanup (1% of requests)
      if (Math.random() < 0.01) {
        void db.query(`delete from rate_limit_buckets where updated_at < now() - interval '1 hour'`).catch(() => {});
      }
      return next();
    } catch {
      const r = memFallback.check(rawKey);
      if (!r.allowed) {
        res.setHeader('Retry-After', String(r.retryAfterSeconds));
        return next(
          AppError.tooManyRequests(
            'RATE_LIMITED',
            `Too many requests. Please try again in ${r.retryAfterSeconds} seconds.`
          )
        );
      }
      return next();
    }
  };
}
