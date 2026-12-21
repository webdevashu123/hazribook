import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../lib/errors';
import { env } from '../config/env';

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `No route found for ${req.method} ${req.path}`,
      details: {},
    },
  });
}

/** Global crash-proof error handler. Never logs phone numbers, ID numbers, or amounts. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
  }

  // Handle PostgreSQL unique / check violations gracefully
  const pgCode = (err as { code?: string })?.code;
  if (pgCode === '23505') {
    return res.status(409).json({
      error: {
        code: 'DUPLICATE_RECORD',
        message: 'A record with the same unique value already exists.',
        details: {},
      },
    });
  }
  if (pgCode === '23503') {
    return res.status(422).json({
      error: {
        code: 'INVALID_REFERENCE',
        message: 'Referenced record does not exist.',
        details: {},
      },
    });
  }
  if (pgCode === '22P02') {
    return res.status(400).json({
      error: {
        code: 'INVALID_INPUT_FORMAT',
        message: 'Invalid ID or field format.',
        details: {},
      },
    });
  }

  // Unexpected error — log safe message only (no request body / PII)
  console.error('[error]', err instanceof Error ? err.message : 'Unknown error');
  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: env.isProd
        ? 'Something went wrong. Your saved data is safe.'
        : err instanceof Error
        ? err.message
        : 'Internal server error',
      details: {},
    },
  });
}
