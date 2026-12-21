import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../lib/jwt';
import { AppError } from '../lib/errors';
import { getDb } from '../db/client';
import { getPermissions, type RolePermissions, type UserRole } from '../lib/rbac';
import { idempotencyMiddleware } from '../lib/idempotency';

const checkIdempotency = idempotencyMiddleware();

export interface AuthContext {
  userId: string;
  orgId: string;
  role: UserRole;
  deviceId?: string;
  permissions: RolePermissions;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/** Require a valid Bearer JWT and verify active membership on every request (PRD Section 13). */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.header('Authorization');
    if (!header || !header.startsWith('Bearer ')) {
      throw AppError.unauthorized('MISSING_TOKEN', 'Authorization Bearer token is required');
    }
    const raw = header.slice(7).trim();
    if (!raw) {
      throw AppError.unauthorized('MISSING_TOKEN', 'Authorization Bearer token is empty');
    }

    let payload;
    try {
      payload = verifyAccessToken(raw);
    } catch {
      throw AppError.unauthorized('INVALID_TOKEN', 'Access token is invalid or expired');
    }

    const db = getDb();
    const membershipRes = await db.query<{
      role: UserRole;
      can_view_rates: boolean | null;
      status: string;
      munshi_can_view_rates: boolean;
    }>(
      `select m.role, m.can_view_rates, m.status, o.munshi_can_view_rates
       from memberships m
       join organizations o on o.id = m.org_id
       where m.org_id = $1 and m.user_id = $2 and m.deleted_at is null and o.deleted_at is null`,
      [payload.org_id, payload.sub]
    );

    const membership = membershipRes.rows[0];
    if (!membership || membership.status !== 'active') {
      throw AppError.forbidden('MEMBERSHIP_REVOKED', 'Your access to this organization is inactive');
    }

    const munshiRateAllowed =
      membership.role === 'munshi'
        ? membership.can_view_rates ?? membership.munshi_can_view_rates
        : true;

    req.auth = {
      userId: payload.sub,
      orgId: payload.org_id,
      role: membership.role,
      deviceId: payload.dev,
      permissions: getPermissions(membership.role, munshiRateAllowed),
    };
    return checkIdempotency(req, _res, next);
  } catch (err) {
    next(err);
  }
}

export function requirePermission(perm: keyof RolePermissions) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(AppError.unauthorized());
    if (!req.auth.permissions[perm]) {
      return next(
        AppError.forbidden(
          'PERMISSION_DENIED',
          `Role '${req.auth.role}' is not allowed to perform this action`
        )
      );
    }
    next();
  };
}
