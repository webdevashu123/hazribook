import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../lib/errors';

export function validateBody<T extends z.ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(
        AppError.badRequest('VALIDATION_ERROR', 'Invalid request body', {
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        })
      );
    }
    req.body = parsed.data;
    next();
  };
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(val: unknown): val is string {
  return typeof val === 'string' && UUID_REGEX.test(val);
}

export function validateUuidParam(paramName = 'id') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const val = req.params[paramName];
    if (!isUuid(val)) {
      return next(AppError.badRequest('INVALID_ID', `Invalid UUID for parameter '${paramName}'.`));
    }
    next();
  };
}
