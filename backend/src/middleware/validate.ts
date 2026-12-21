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
