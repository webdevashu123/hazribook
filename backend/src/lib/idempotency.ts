import type { Request, Response, NextFunction } from 'express';
import { getDb } from '../db/client';
import { sha256 } from './crypto';
import { AppError } from './errors';

const MAX_IDEM_KEY_LENGTH = 128;

/**
 * PRD Section 12 Idempotency-Key support (hardened per SEC-18):
 * - Caps key length to prevent DB bloat
 * - Hashes method + path + request body to reject conflicting key reuse with 409
 * - Stores cached responses only for < 500 outcomes
 */
export function idempotencyMiddleware() {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'POST' && req.method !== 'PUT') return next();
    const idemKey = req.header('Idempotency-Key')?.trim();
    if (!idemKey || !req.auth) return next();

    if (idemKey.length > MAX_IDEM_KEY_LENGTH) {
      return next(
        AppError.badRequest(
          'INVALID_IDEMPOTENCY_KEY',
          `Idempotency-Key must be at most ${MAX_IDEM_KEY_LENGTH} characters.`
        )
      );
    }

    const requestHash = sha256(
      JSON.stringify({
        m: req.method,
        p: req.originalUrl,
        b: req.body ?? null,
      })
    );

    try {
      const db = getDb();
      const existing = await db.query<{
        status_code: number;
        response_body: unknown;
        request_hash: string | null;
      }>(
        `select status_code, response_body, request_hash
         from idempotency_keys
         where org_id = $1 and user_id = $2 and idem_key = $3`,
        [req.auth.orgId, req.auth.userId, idemKey]
      );

      if (existing.rows.length > 0) {
        const cached = existing.rows[0];
        if (cached.request_hash && cached.request_hash !== requestHash) {
          return next(
            AppError.conflict(
              'IDEMPOTENCY_CONFLICT',
              'This Idempotency-Key was already used with a different request payload.'
            )
          );
        }
        res.setHeader('X-Idempotent-Replay', 'true');
        return res.status(cached.status_code).json(cached.response_body);
      }

      const originalJson = res.json.bind(res);
      res.json = (body: unknown) => {
        if (res.statusCode < 500 && req.auth) {
          void db
            .query(
              `insert into idempotency_keys (org_id, user_id, idem_key, method, path, status_code, response_body, request_hash)
               values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
               on conflict (org_id, user_id, idem_key) do nothing`,
              [
                req.auth.orgId,
                req.auth.userId,
                idemKey,
                req.method,
                req.originalUrl,
                res.statusCode,
                JSON.stringify(body),
                requestHash,
              ]
            )
            .catch(() => {});
        }
        return originalJson(body);
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}
