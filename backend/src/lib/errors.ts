/**
 * Standard PRD error envelope (PRD Section 12):
 * { "error": { "code": "PERIOD_LOCKED", "message": "...", "details": {} } }
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(code: string, message: string, details: Record<string, unknown> = {}) {
    return new AppError(400, code, message, details);
  }

  static unauthorized(code = 'UNAUTHORIZED', message = 'Authentication required') {
    return new AppError(401, code, message);
  }

  static forbidden(code = 'FORBIDDEN', message = 'You do not have permission for this action') {
    return new AppError(403, code, message);
  }

  static notFound(code = 'NOT_FOUND', message = 'Resource not found') {
    return new AppError(404, code, message);
  }

  static conflict(code: string, message: string, details: Record<string, unknown> = {}) {
    return new AppError(409, code, message, details);
  }

  static unprocessable(code: string, message: string, details: Record<string, unknown> = {}) {
    return new AppError(422, code, message, details);
  }

  static tooManyRequests(code = 'RATE_LIMITED', message = 'Too many requests, please wait') {
    return new AppError(429, code, message);
  }
}
