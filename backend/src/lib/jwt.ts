import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import type { UserRole } from './rbac';

export interface AccessTokenPayload {
  sub: string;     // user_id
  org_id: string;
  role: UserRole;
  dev?: string;    // device_id
}

export function signAccessToken(payload: AccessTokenPayload): { token: string; expiresIn: number } {
  const token = jwt.sign(payload, env.jwtAccessSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtAccessTtlSeconds,
    issuer: 'hazribook-api',
  });
  return { token, expiresIn: env.jwtAccessTtlSeconds };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.jwtAccessSecret, {
    algorithms: ['HS256'],
    issuer: 'hazribook-api',
  }) as jwt.JwtPayload;

  if (!decoded.sub || !decoded.org_id || !decoded.role) {
    throw new Error('Malformed access token');
  }
  return {
    sub: String(decoded.sub),
    org_id: String(decoded.org_id),
    role: decoded.role as UserRole,
    dev: decoded.dev ? String(decoded.dev) : undefined,
  };
}
