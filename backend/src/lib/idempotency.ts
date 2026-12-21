import type { Request, Response, NextFunction } from 'express';
import { getDb } from '../db/client';

/**
 * PRD Section 12 Idempotency-Key support:
 * Every mutating POST or PUT request accepts an `Idempotency-Key` header.
 * Repeating the same key returns the cached status and JSON body without re-running the write.
 */
export function idempotencyMiddleware() {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'POST' && req.method !== 'PUT') return next();
    const idemKey = req.header('Idempotency-Key')?.trim();
    if (!idemKey || !req.auth) return next();

    try {
      const db = getDb();
      const existing = await db.query<{ status_code: number; response_body: unknown }>(
        `select status_code, response_body
         from idempotency_keys
         where org_id = $1 and user_id = $2 and idem_key = $3`,
        [req.auth.orgId, req.auth.userId, idemKey]
      );

      if (existing.rows.length > 0) {
        res.setHeader('X-Idempotent-Replay', 'true');
        return res.status(existing.rows[0].status_code).json(existing.rows[0].response_body);
      }

      const originalJson = res.json.bind(res);
      res.json = (body: unknown) => {
        // Persist successful and deterministic 4xx client responses
        if (res.statusCode < 500 && req.auth) {
          void db
            .query(
              `insert into idempotency_keys (org_id, user_id, idem_key, method, path, status_code, response_body)
               values ($1, $2, $3, $4, $5, $6, $7::jsonb)
               on conflict (org_id, user_id, idem_key) do nothing`,
              [
                req.auth.orgId,
                req.auth.userId,
                idemKey,
                req.method,
                req.originalUrl,
                res.statusCode,
                JSON.stringify(body),
              ]
            )
            .catch(() => {
              // Do not fail the HTTP response if caching idempotency key fails
            });
        }
        return originalJson(body);
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}
