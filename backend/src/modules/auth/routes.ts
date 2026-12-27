import { Router } from 'express';
import { z } from 'zod';
import { getDb, type DbExecutor } from '../../db/client';
import { env } from '../../config/env';
import {
  dummyPasswordVerify,
  generateOpaqueToken,
  generateRecoveryCodeUniform,
  hashPasswordAsync,
  newId,
  sha256,
  verifyPasswordAsync,
} from '../../lib/crypto';
import { signAccessToken } from '../../lib/jwt';
import { normalizeIndianPhone } from '../../lib/phone';
import { AppError } from '../../lib/errors';
import { validateBody } from '../../middleware/validate';
import { requireAuth } from '../../middleware/auth';
import { getPermissions, type UserRole } from '../../lib/rbac';
import { dbRateLimitMiddleware } from '../../lib/rateLimit';

const router = Router();

const authRateLimit = dbRateLimitMiddleware({
  name: 'auth',
  maxRequests: env.rateLimitAuthPerMin,
  windowMs: 60_000,
  keyFn: (req) => req.ip ?? 'unknown',
});

const pinRateLimit = dbRateLimitMiddleware({
  name: 'pin',
  maxRequests: 8,
  windowMs: 60_000,
  keyFn: (req) => req.auth?.userId ?? req.ip ?? 'unknown',
});

function lockoutMinutesForFailures(fails: number): number {
  if (fails >= 15) return 24 * 60;
  if (fails >= 10) return 60;
  return 15;
}

const registerSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().email().optional(),
    phone: z.string().trim().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    org_name: z.string().trim().min(1).max(120).optional(),
    language: z.enum(['hi', 'en', 'hinglish']).default('hi'),
    device_name: z.string().trim().max(100).optional(),
    platform: z.enum(['android', 'ios', 'web']).default('android'),
    app_version: z.string().trim().max(32).optional(),
  })
  .refine((d) => Boolean(d.email || d.phone), {
    message: 'Either email or mobile number is required',
  });

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or mobile number'),
  password: z.string().min(1, 'Password is required'),
  org_id: z.string().uuid().optional(),
  device_name: z.string().trim().max(100).optional(),
  platform: z.enum(['android', 'ios', 'web']).default('android'),
  app_version: z.string().trim().max(32).optional(),
});

const googleSchema = z.object({
  id_token: z.string().min(20),
  org_name: z.string().trim().min(1).max(120).optional(),
  org_id: z.string().uuid().optional(),
  device_name: z.string().trim().max(100).optional(),
  platform: z.enum(['android', 'ios', 'web']).default('android'),
  app_version: z.string().trim().max(32).optional(),
});

const joinInviteSchema = z
  .object({
    invite_code: z.string().trim().min(4).max(12),
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().email().optional(),
    phone: z.string().trim().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    device_name: z.string().trim().max(100).optional(),
    platform: z.enum(['android', 'ios', 'web']).default('android'),
    app_version: z.string().trim().max(32).optional(),
  })
  .refine((d) => Boolean(d.email || d.phone), {
    message: 'Either email or mobile number is required',
  });

const refreshSchema = z.object({
  refresh_token: z.string().min(20),
});

const pushTokenSchema = z.object({
  push_token: z.string().trim().min(10).max(512),
  app_version: z.string().trim().max(32).optional(),
});

const appPinSchema = z.object({
  pin: z.string().trim().regex(/^\d{4}$/, 'm-PIN must be exactly 4 digits'),
});

const setAppPinSchema = z.object({
  pin: z.string().trim().regex(/^\d{4}$/, 'm-PIN must be exactly 4 digits'),
  current_password: z.string().min(1).optional(),
  current_pin: z.string().trim().regex(/^\d{4}$/).optional(),
});

const deleteAppPinSchema = z.object({
  current_password: z.string().min(1).optional(),
  current_pin: z.string().trim().regex(/^\d{4}$/).optional(),
}).optional();

const recoveryGenSchema = z.object({
  current_password: z.string().min(1).optional(),
}).optional();

const preferencesSchema = z.object({
  lang: z.enum(['hi', 'en', 'hinglish']).optional(),
});

const resetWithCodeSchema = z.object({
  identifier: z.string().trim().min(3),
  code: z.string().trim().min(6).max(20),
  new_password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

let recoveryTablesReady = false;
async function ensureRecoveryTables(db: ReturnType<typeof getDb>) {
  if (recoveryTablesReady) return;
  await db.exec(`
    create table if not exists recovery_codes (
      id uuid primary key,
      user_id uuid not null references users(id) on delete cascade,
      code_hash text not null,
      code_lookup text,
      used_at timestamptz,
      created_at timestamptz not null default now()
    );
    alter table recovery_codes add column if not exists code_lookup text;
    create table if not exists password_resets (
      id uuid primary key,
      user_id uuid not null references users(id) on delete cascade,
      code_hash text not null,
      code_lookup text,
      expires_at timestamptz not null,
      created_by uuid references users(id),
      used_at timestamptz,
      created_at timestamptz not null default now()
    );
    alter table password_resets add column if not exists code_lookup text;
  `);
  recoveryTablesReady = true;
}

function generateRecoveryCode(): string {
  return generateRecoveryCodeUniform();
}

async function seedDefaultWorkTypes(tx: DbExecutor, orgId: string, userId: string) {
  const defaults = [
    { name: 'Plaster', name_hi: 'प्लास्टर', unit: 'sq ft', rate: 2200 },
    { name: 'Brickwork', name_hi: 'ईंट चिनाई', unit: 'sq ft', rate: 1800 },
    { name: 'Shuttering', name_hi: 'शटरिंग', unit: 'sq ft', rate: 2500 },
    { name: 'Painting', name_hi: 'पेंटिंग', unit: 'sq ft', rate: 1500 },
  ];
  for (const d of defaults) {
    await tx.query(
      `insert into work_types (id, org_id, name, name_hi, unit, default_rate_paise, created_by)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict do nothing`,
      [newId(), orgId, d.name, d.name_hi, d.unit, d.rate, userId]
    );
  }
}

async function issueSession(
  tx: DbExecutor,
  params: {
    userId: string;
    orgId: string;
    role: UserRole;
    deviceName?: string;
    platform?: 'android' | 'ios' | 'web';
    appVersion?: string;
  }
) {
  const deviceId = newId();
  await tx.query(
    `insert into devices (id, org_id, user_id, device_name, platform, app_version)
     values ($1, $2, $3, $4, $5, $6)`,
    [
      deviceId,
      params.orgId,
      params.userId,
      params.deviceName ?? 'Unknown device',
      params.platform ?? 'android',
      params.appVersion ?? null,
    ]
  );

  const rawRefresh = generateOpaqueToken(48);
  const refreshHash = sha256(rawRefresh);
  const expiresAt = new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000);

  await tx.query(
    `insert into refresh_tokens (id, user_id, org_id, device_id, token_hash, expires_at)
     values ($1, $2, $3, $4, $5, $6)`,
    [newId(), params.userId, params.orgId, deviceId, refreshHash, expiresAt.toISOString()]
  );

  const { token: accessToken, expiresIn } = signAccessToken({
    sub: params.userId,
    org_id: params.orgId,
    role: params.role,
    dev: deviceId,
  });

  return {
    access_token: accessToken,
    expires_in: expiresIn,
    refresh_token: rawRefresh,
    refresh_expires_at: expiresAt.toISOString(),
    device_id: deviceId,
  };
}

/**
 * POST /api/v1/auth/register (NO OTP)
 * Creates a new owner account + organization + default work types in a single transaction.
 */
router.post('/auth/register', authRateLimit, validateBody(registerSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof registerSchema>;
    const email = body.email ? body.email.toLowerCase() : null;
    const phoneE164 = body.phone ? normalizeIndianPhone(body.phone) : null;
    const passwordHash = await hashPasswordAsync(body.password);

    const db = getDb();
    const result = await db.transaction(async (tx) => {
      if (email) {
        const dup = await tx.query(
          `select 1 from users where lower(email) = $1 and deleted_at is null`,
          [email]
        );
        if (dup.rows.length > 0) {
          throw AppError.conflict('EMAIL_EXISTS', 'An account with this email already exists.');
        }
      }
      if (phoneE164) {
        const dup = await tx.query(
          `select 1 from users where phone_e164 = $1 and deleted_at is null`,
          [phoneE164]
        );
        if (dup.rows.length > 0) {
          throw AppError.conflict('PHONE_EXISTS', 'An account with this mobile number already exists.');
        }
      }

      const userId = newId();
      const orgId = newId();
      const orgName = body.org_name ?? `${body.name}'s Business`;

      await tx.query(
        `insert into organizations (id, name, owner_name, phone_e164, default_language)
         values ($1, $2, $3, $4, $5)`,
        [orgId, orgName, body.name, phoneE164, body.language]
      );

      await tx.query(
        `insert into users (id, name, email, phone_e164, password_hash, preferred_language, last_login_at)
         values ($1, $2, $3, $4, $5, $6, now())`,
        [userId, body.name, email, phoneE164, passwordHash, body.language]
      );

      await tx.query(
        `insert into memberships (id, org_id, user_id, role, status)
         values ($1, $2, $3, 'owner', 'active')`,
        [newId(), orgId, userId]
      );

      await seedDefaultWorkTypes(tx, orgId, userId);

      const session = await issueSession(tx, {
        userId,
        orgId,
        role: 'owner',
        deviceName: body.device_name,
        platform: body.platform,
        appVersion: body.app_version,
      });

      return {
        ...session,
        user: {
          id: userId,
          name: body.name,
          email,
          phone_e164: phoneE164,
          preferred_language: body.language,
        },
        org: { id: orgId, name: orgName, role: 'owner' as UserRole },
      };
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/login (NO OTP)
 * Login with Email or Mobile (+91) + Password. 5 wrong attempts lock for 15 minutes (PRD Section 13).
 */
router.post('/auth/login', authRateLimit, validateBody(loginSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof loginSchema>;
    const isEmail = body.identifier.includes('@');
    const lookupEmail = isEmail ? body.identifier.toLowerCase() : null;
    const lookupPhone = isEmail ? null : normalizeIndianPhone(body.identifier);

    const db = getDb();
    const result = await db.transaction(async (tx) => {
      const userRes = await tx.query<{
        id: string;
        name: string;
        email: string | null;
        phone_e164: string | null;
        password_hash: string | null;
        preferred_language: string;
        failed_login_count: number;
        locked_until: string | null;
      }>(
        isEmail
          ? `select id, name, email, phone_e164, password_hash, preferred_language, failed_login_count, locked_until
             from users where lower(email) = $1 and deleted_at is null`
          : `select id, name, email, phone_e164, password_hash, preferred_language, failed_login_count, locked_until
             from users where phone_e164 = $1 and deleted_at is null`,
        [isEmail ? lookupEmail : lookupPhone]
      );

      const user = userRes.rows[0];
      if (!user) {
        await dummyPasswordVerify(body.password);
        throw AppError.unauthorized('INVALID_CREDENTIALS', 'Invalid email/mobile or password.');
      }

      if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
        const minsLeft = Math.max(
          1,
          Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60_000)
        );
        throw AppError.tooManyRequests(
          'ACCOUNT_LOCKED',
          `Too many wrong attempts. Account locked for ${minsLeft} more minute(s).`
        );
      }

      if (!(await verifyPasswordAsync(body.password, user.password_hash))) {
        const fails = (user.failed_login_count ?? 0) + 1;
        const lockUntil =
          fails >= 5
            ? new Date(Date.now() + lockoutMinutesForFailures(fails) * 60_000).toISOString()
            : null;
        await tx.query(
          `update users set failed_login_count = $1, locked_until = $2, updated_at = now() where id = $3`,
          [fails, lockUntil, user.id]
        );
        throw AppError.unauthorized('INVALID_CREDENTIALS', 'Invalid email/mobile or password.');
      }

      await tx.query(
        `update users set failed_login_count = 0, locked_until = null, last_login_at = now(), updated_at = now()
         where id = $1`,
        [user.id]
      );

      const memRes = await tx.query<{
        org_id: string;
        org_name: string;
        role: UserRole;
      }>(
        `select m.org_id, o.name as org_name, m.role
         from memberships m
         join organizations o on o.id = m.org_id
         where m.user_id = $1 and m.status = 'active' and m.deleted_at is null and o.deleted_at is null
         order by m.created_at asc`,
        [user.id]
      );

      if (memRes.rows.length === 0) {
        throw AppError.forbidden('NO_ACTIVE_ORG', 'No active organization found for this user.');
      }

      const targetMem = body.org_id
        ? memRes.rows.find((m) => m.org_id === body.org_id) ?? memRes.rows[0]
        : memRes.rows[0];

      const session = await issueSession(tx, {
        userId: user.id,
        orgId: targetMem.org_id,
        role: targetMem.role,
        deviceName: body.device_name,
        platform: body.platform,
        appVersion: body.app_version,
      });

      return {
        ...session,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone_e164: user.phone_e164,
          preferred_language: user.preferred_language,
        },
        org: { id: targetMem.org_id, name: targetMem.org_name, role: targetMem.role },
      };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/google (₹0 lifetime free Google Sign-In)
 * Verifies Google ID token using Google's public tokeninfo endpoint.
 */
router.post('/auth/google', authRateLimit, validateBody(googleSchema), async (req, res, next) => {
  try {
    if (!env.googleClientId) {
      throw new AppError(503, 'GOOGLE_AUTH_DISABLED', 'Google Sign-In is not configured on this server.');
    }
    const body = req.body as z.infer<typeof googleSchema>;
    const verifyResp = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(body.id_token)}`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (!verifyResp.ok) {
      throw AppError.unauthorized('INVALID_GOOGLE_TOKEN', 'Google sign-in token could not be verified.');
    }
    const claims = (await verifyResp.json()) as {
      sub?: string;
      email?: string;
      email_verified?: string;
      name?: string;
      aud?: string;
      iss?: string;
      exp?: string;
    };
    const validIss =
      claims.iss === 'accounts.google.com' || claims.iss === 'https://accounts.google.com';
    const expSec = Number(claims.exp ?? 0);
    if (
      !claims.sub ||
      !claims.email ||
      claims.email_verified !== 'true' ||
      !validIss ||
      !Number.isFinite(expSec) ||
      expSec * 1000 < Date.now()
    ) {
      throw AppError.unauthorized('INVALID_GOOGLE_TOKEN', 'Google account token is invalid or expired.');
    }
    if (claims.aud !== env.googleClientId) {
      throw AppError.unauthorized('INVALID_GOOGLE_AUD', 'Google token audience mismatch.');
    }

    const db = getDb();
    const result = await db.transaction(async (tx) => {
      const userRes = await tx.query<{
        id: string;
        name: string;
        email: string | null;
        google_sub: string | null;
        password_hash: string | null;
        preferred_language: string;
      }>(
        `select id, name, email, google_sub, password_hash, preferred_language from users
         where (google_sub = $1 or lower(email) = $2) and deleted_at is null
         limit 1`,
        [claims.sub, claims.email!.toLowerCase()]
      );

      let userId: string;
      let userName: string;
      let orgId: string;
      let orgName: string;
      let role: UserRole;

      if (userRes.rows.length === 0) {
        userId = newId();
        userName = claims.name ?? claims.email!.split('@')[0];
        orgId = newId();
        orgName = body.org_name ?? `${userName}'s Business`;
        role = 'owner';

        await tx.query(
          `insert into organizations (id, name, owner_name) values ($1, $2, $3)`,
          [orgId, orgName, userName]
        );
        await tx.query(
          `insert into users (id, name, email, google_sub, last_login_at)
           values ($1, $2, $3, $4, now())`,
          [userId, userName, claims.email!.toLowerCase(), claims.sub]
        );
        await tx.query(
          `insert into memberships (id, org_id, user_id, role, status)
           values ($1, $2, $3, 'owner', 'active')`,
          [newId(), orgId, userId]
        );
        await seedDefaultWorkTypes(tx, orgId, userId);
      } else {
        const existingUser = userRes.rows[0];
        // SEC-03: Block silent pre-account takeover! Do not auto-link a Google sub onto an unverified password account.
        if (!existingUser.google_sub && existingUser.password_hash) {
          throw AppError.conflict(
            'ACCOUNT_EXISTS_WITH_PASSWORD',
            'This email is already registered with a password. Please sign in using your password.'
          );
        }
        if (existingUser.google_sub && existingUser.google_sub !== claims.sub) {
          throw AppError.unauthorized('INVALID_GOOGLE_TOKEN', 'Google account mismatch.');
        }
        userId = existingUser.id;
        userName = existingUser.name;
        await tx.query(
          `update users set last_login_at = now(), updated_at = now() where id = $1`,
          [userId]
        );

        const memRes = await tx.query<{ org_id: string; org_name: string; role: UserRole }>(
          `select m.org_id, o.name as org_name, m.role
           from memberships m join organizations o on o.id = m.org_id
           where m.user_id = $1 and m.status = 'active' and m.deleted_at is null and o.deleted_at is null
           order by m.created_at asc`,
          [userId]
        );
        if (memRes.rows.length === 0) {
          throw AppError.forbidden('NO_ACTIVE_ORG', 'No active organization found.');
        }
        const chosen = body.org_id
          ? memRes.rows.find((m) => m.org_id === body.org_id) ?? memRes.rows[0]
          : memRes.rows[0];
        orgId = chosen.org_id;
        orgName = chosen.org_name;
        role = chosen.role;
      }

      const session = await issueSession(tx, {
        userId,
        orgId,
        role,
        deviceName: body.device_name,
        platform: body.platform,
        appVersion: body.app_version,
      });

      return {
        ...session,
        user: { id: userId, name: userName, email: claims.email!.toLowerCase() },
        org: { id: orgId, name: orgName, role },
      };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/join-invite (NO OTP!)
 * Munshi or Accountant joins an organization using a 6-char WhatsApp invite code from the Owner.
 */
router.post('/auth/join-invite', authRateLimit, validateBody(joinInviteSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof joinInviteSchema>;
    const code = body.invite_code.toUpperCase();
    const email = body.email ? body.email.toLowerCase() : null;
    const phoneE164 = body.phone ? normalizeIndianPhone(body.phone) : null;

    const db = getDb();
    const result = await db.transaction(async (tx) => {
      const invRes = await tx.query<{
        id: string;
        org_id: string;
        role: UserRole;
        site_ids: string[];
        expires_at: string;
        org_name: string;
      }>(
        `select i.id, i.org_id, i.role, i.site_ids, i.expires_at, o.name as org_name
         from invitations i
         join organizations o on o.id = i.org_id
         where upper(i.code) = $1 and i.accepted_at is null and i.revoked_at is null and o.deleted_at is null`,
        [code]
      );

      const invite = invRes.rows[0];
      if (!invite) {
        throw AppError.notFound('INVALID_INVITE', 'Invite code is invalid or already used.');
      }
      if (new Date(invite.expires_at).getTime() < Date.now()) {
        throw AppError.badRequest('INVITE_EXPIRED', 'This invite code has expired. Ask the owner for a new one.');
      }

      if (email) {
        const dup = await tx.query(`select 1 from users where lower(email) = $1 and deleted_at is null`, [email]);
        if (dup.rows.length > 0) {
          throw AppError.conflict('EMAIL_EXISTS', 'An account with this email already exists.');
        }
      }
      if (phoneE164) {
        const dup = await tx.query(`select 1 from users where phone_e164 = $1 and deleted_at is null`, [phoneE164]);
        if (dup.rows.length > 0) {
          throw AppError.conflict('PHONE_EXISTS', 'An account with this mobile number already exists.');
        }
      }

      const userId = newId();
      const pwHash = await hashPasswordAsync(body.password);
      await tx.query(
        `insert into users (id, name, email, phone_e164, password_hash, last_login_at)
         values ($1, $2, $3, $4, $5, now())`,
        [userId, body.name, email, phoneE164, pwHash]
      );

      await tx.query(
        `insert into memberships (id, org_id, user_id, role, status)
         values ($1, $2, $3, $4, 'active')`,
        [newId(), invite.org_id, userId, invite.role]
      );

      // Assign any pre-selected sites (e.g. for a munshi)
      const siteIds = Array.isArray(invite.site_ids) ? invite.site_ids : [];
      for (const siteId of siteIds) {
        await tx.query(
          `insert into site_members (id, org_id, site_id, user_id)
           values ($1, $2, $3, $4)
           on conflict do nothing`,
          [newId(), invite.org_id, siteId, userId]
        );
      }

      await tx.query(
        `update invitations set accepted_by = $1, accepted_at = now() where id = $2`,
        [userId, invite.id]
      );

      const session = await issueSession(tx, {
        userId,
        orgId: invite.org_id,
        role: invite.role,
        deviceName: body.device_name,
        platform: body.platform,
        appVersion: body.app_version,
      });

      return {
        ...session,
        user: { id: userId, name: body.name, email, phone_e164: phoneE164 },
        org: { id: invite.org_id, name: invite.org_name, role: invite.role },
      };
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/refresh
 * Rotates the refresh token on every use (PRD Section 12).
 */
router.post('/auth/refresh', authRateLimit, validateBody(refreshSchema), async (req, res, next) => {
  try {
    const { refresh_token } = req.body as z.infer<typeof refreshSchema>;
    const tokenHash = sha256(refresh_token);

    const db = getDb();
    const result = await db.transaction(async (tx) => {
      const tokRes = await tx.query<{
        id: string;
        user_id: string;
        org_id: string;
        device_id: string | null;
        expires_at: string;
        revoked_at: string | null;
      }>(
        `select id, user_id, org_id, device_id, expires_at, revoked_at
         from refresh_tokens where token_hash = $1`,
        [tokenHash]
      );

      const tok = tokRes.rows[0];
      if (!tok) {
        throw AppError.unauthorized('INVALID_REFRESH_TOKEN', 'Session expired. Please log in again.');
      }
      // B14: Refresh-token reuse detection — presenting an already-revoked token revokes the entire user family!
      if (tok.revoked_at) {
        await tx.query(
          `update refresh_tokens set revoked_at = now() where user_id = $1 and revoked_at is null`,
          [tok.user_id]
        );
        throw AppError.unauthorized('REFRESH_TOKEN_REUSED', 'Security warning: session revoked. Please log in again.');
      }
      if (new Date(tok.expires_at).getTime() < Date.now()) {
        throw AppError.unauthorized('INVALID_REFRESH_TOKEN', 'Session expired. Please log in again.');
      }

      const memRes = await tx.query<{ role: UserRole; status: string }>(
        `select role, status from memberships
         where org_id = $1 and user_id = $2 and deleted_at is null`,
        [tok.org_id, tok.user_id]
      );
      if (!memRes.rows[0] || memRes.rows[0].status !== 'active') {
        throw AppError.forbidden('MEMBERSHIP_REVOKED', 'Access revoked.');
      }

      const newRawRefresh = generateOpaqueToken(48);
      const newRefreshId = newId();
      // Preserve the original 1-day session deadline (non-rolling) so the user must re-login the next day.
      const newExpiresAt = new Date(tok.expires_at);

      await tx.query(
        `insert into refresh_tokens (id, user_id, org_id, device_id, token_hash, expires_at)
         values ($1, $2, $3, $4, $5, $6)`,
        [newRefreshId, tok.user_id, tok.org_id, tok.device_id, sha256(newRawRefresh), newExpiresAt.toISOString()]
      );
      await tx.query(
        `update refresh_tokens set revoked_at = now(), replaced_by_id = $1 where id = $2`,
        [newRefreshId, tok.id]
      );

      const { token: accessToken, expiresIn } = signAccessToken({
        sub: tok.user_id,
        org_id: tok.org_id,
        role: memRes.rows[0].role,
        dev: tok.device_id ?? undefined,
      });

      return {
        access_token: accessToken,
        expires_in: expiresIn,
        refresh_token: newRawRefresh,
        refresh_expires_at: newExpiresAt.toISOString(),
      };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/logout (?all=true ends every device session)
 */
router.post('/auth/logout', requireAuth, async (req, res, next) => {
  try {
    const logoutAll = req.query.all === 'true';
    const db = getDb();

    if (logoutAll) {
      await db.query(
        `update refresh_tokens set revoked_at = now() where user_id = $1 and revoked_at is null`,
        [req.auth!.userId]
      );
    } else if (req.auth!.deviceId) {
      await db.query(
        `update refresh_tokens set revoked_at = now()
         where user_id = $1 and device_id = $2 and revoked_at is null`,
        [req.auth!.userId, req.auth!.deviceId]
      );
    }

    res.json({ ok: true, revoked_all: logoutAll });
  } catch (err) {
    next(err);
  }
});

/** GET /api/v1/me */
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const userRes = await db.query<{
      id: string;
      name: string;
      email: string | null;
      phone_e164: string | null;
      preferred_language: string;
      app_pin_hash: string | null;
    }>(
      `select id, name, email, phone_e164, preferred_language, app_pin_hash
       from users where id = $1 and deleted_at is null`,
      [req.auth!.userId]
    );
    const orgsRes = await db.query<{
      org_id: string;
      org_name: string;
      role: UserRole;
      munshi_can_view_rates: boolean;
    }>(
      `select m.org_id, o.name as org_name, m.role, o.munshi_can_view_rates
       from memberships m
       join organizations o on o.id = m.org_id
       where m.user_id = $1 and m.status = 'active' and m.deleted_at is null and o.deleted_at is null`,
      [req.auth!.userId]
    );

    const row = userRes.rows[0];
    const hasAppPin = Boolean(row?.app_pin_hash);
    const user = row
      ? {
          id: row.id,
          name: row.name,
          email: row.email,
          phone_e164: row.phone_e164,
          preferred_language: row.preferred_language,
        }
      : undefined;

    res.json({
      user,
      has_app_pin: hasAppPin,
      current_org_id: req.auth!.orgId,
      role: req.auth!.role,
      permissions: req.auth!.permissions,
      organizations: orgsRes.rows.map((o) => ({
        id: o.org_id,
        name: o.org_name,
        role: o.role,
        permissions: getPermissions(o.role, o.munshi_can_view_rates),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/** PUT /api/v1/me/pin — set or update server-synced 4-digit m-PIN (scrypt hashed, re-auth required — SEC-09) */
router.put('/me/pin', requireAuth, pinRateLimit, validateBody(setAppPinSchema), async (req, res, next) => {
  try {
    const { pin, current_password, current_pin } = req.body as z.infer<typeof setAppPinSchema>;
    const db = getDb();
    const uRes = await db.query<{ password_hash: string | null; app_pin_hash: string | null }>(
      `select password_hash, app_pin_hash from users where id = $1 and deleted_at is null`,
      [req.auth!.userId]
    );
    const u = uRes.rows[0];
    if (!u) throw AppError.unauthorized('USER_NOT_FOUND', 'User not found.');

    // Require re-authentication via current password OR current m-PIN
    let verified = false;
    if (current_password && u.password_hash) {
      verified = await verifyPasswordAsync(current_password, u.password_hash);
    } else if (current_pin && u.app_pin_hash) {
      verified = await verifyPasswordAsync(current_pin, u.app_pin_hash);
    } else if (!u.password_hash && !u.app_pin_hash) {
      // Google-only user setting their first m-PIN
      verified = true;
    }
    if (!verified) {
      throw AppError.unauthorized(
        'REAUTH_REQUIRED',
        'Please confirm your current password (or current m-PIN) to update m-PIN.'
      );
    }

    const pinHash = await hashPasswordAsync(pin);
    await db.query(
      `update users set app_pin_hash = $1, failed_pin_count = 0, pin_locked_until = null, updated_at = now()
       where id = $2 and deleted_at is null`,
      [pinHash, req.auth!.userId]
    );
    res.json({ ok: true, has_app_pin: true });
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/me/pin/verify — verify 4-digit m-PIN with DB-backed brute-force lockout (SEC-09) */
router.post('/me/pin/verify', requireAuth, pinRateLimit, validateBody(appPinSchema), async (req, res, next) => {
  try {
    const { pin } = req.body as z.infer<typeof appPinSchema>;
    const db = getDb();
    const userRes = await db.query<{
      app_pin_hash: string | null;
      failed_pin_count: number;
      pin_locked_until: string | null;
    }>(
      `select app_pin_hash, failed_pin_count, pin_locked_until from users where id = $1 and deleted_at is null`,
      [req.auth!.userId]
    );
    const user = userRes.rows[0];
    if (!user?.app_pin_hash) {
      res.json({ ok: true, has_app_pin: false });
      return;
    }
    if (user.pin_locked_until && new Date(user.pin_locked_until).getTime() > Date.now()) {
      const minsLeft = Math.max(
        1,
        Math.ceil((new Date(user.pin_locked_until).getTime() - Date.now()) / 60_000)
      );
      throw AppError.tooManyRequests(
        'PIN_LOCKED',
        `Too many wrong m-PIN attempts. Locked for ${minsLeft} more minute(s).`
      );
    }
    if (!(await verifyPasswordAsync(pin, user.app_pin_hash))) {
      const fails = Number(user.failed_pin_count ?? 0) + 1;
      const lockUntil =
        fails >= 5
          ? new Date(Date.now() + lockoutMinutesForFailures(fails) * 60_000).toISOString()
          : null;
      await db.query(
        `update users set failed_pin_count = $1, pin_locked_until = $2, updated_at = now() where id = $3`,
        [fails, lockUntil, req.auth!.userId]
      );
      if (fails >= 10) {
        // Force re-login after 10 wrong PIN guesses
        await db.query(
          `update refresh_tokens set revoked_at = now() where user_id = $1 and revoked_at is null`,
          [req.auth!.userId]
        );
      }
      throw AppError.unauthorized('INVALID_PIN', 'Wrong m-PIN');
    }
    await db.query(
      `update users set failed_pin_count = 0, pin_locked_until = null where id = $1`,
      [req.auth!.userId]
    );
    res.json({ ok: true, has_app_pin: true });
  } catch (err) {
    next(err);
  }
});

/** DELETE /api/v1/me/pin — disable server-synced 4-digit m-PIN (re-auth required — SEC-09) */
router.delete('/me/pin', requireAuth, pinRateLimit, async (req, res, next) => {
  try {
    const parsed = deleteAppPinSchema.safeParse(req.body);
    const body = parsed.success ? parsed.data : undefined;
    const db = getDb();
    const uRes = await db.query<{ password_hash: string | null; app_pin_hash: string | null }>(
      `select password_hash, app_pin_hash from users where id = $1 and deleted_at is null`,
      [req.auth!.userId]
    );
    const u = uRes.rows[0];
    if (!u) throw AppError.unauthorized('USER_NOT_FOUND', 'User not found.');
    if (u.app_pin_hash) {
      let verified = false;
      if (body?.current_password && u.password_hash) {
        verified = await verifyPasswordAsync(body.current_password, u.password_hash);
      } else if (body?.current_pin) {
        verified = await verifyPasswordAsync(body.current_pin, u.app_pin_hash);
      }
      if (!verified) {
        throw AppError.unauthorized(
          'REAUTH_REQUIRED',
          'Please confirm your current password or m-PIN to disable m-PIN.'
        );
      }
    }
    await db.query(
      `update users set app_pin_hash = null, failed_pin_count = 0, pin_locked_until = null, updated_at = now()
       where id = $1 and deleted_at is null`,
      [req.auth!.userId]
    );
    res.json({ ok: true, has_app_pin: false });
  } catch (err) {
    next(err);
  }
});

/** PATCH /api/v1/me/preferences (B12: language persisted server-side) */
router.patch('/me/preferences', requireAuth, validateBody(preferencesSchema), async (req, res, next) => {
  try {
    const { lang } = req.body as z.infer<typeof preferencesSchema>;
    const db = getDb();
    if (lang) {
      await db.query(
        `update users set preferred_language = $1, updated_at = now() where id = $2 and deleted_at is null`,
        [lang, req.auth!.userId]
      );
    }
    res.json({ ok: true, lang: lang ?? null });
  } catch (err) {
    next(err);
  }
});

/** GET /api/v1/invites/:code/preview (B8 / AU-4: public, NO PII — only org name & role) */
router.get('/invites/:code/preview', authRateLimit, async (req, res, next) => {
  try {
    const code = String(req.params.code ?? '').trim().toUpperCase();
    if (code.length < 4 || code.length > 12) {
      throw AppError.notFound('INVALID_INVITE', 'Invalid invite code.');
    }
    const db = getDb();
    const r = await db.query<{ org_name: string; role: UserRole; expires_at: string; accepted_at: string | null; revoked_at: string | null }>(
      `select o.name as org_name, i.role, i.expires_at, i.accepted_at, i.revoked_at
       from invitations i
       join organizations o on o.id = i.org_id
       where upper(i.code) = $1`,
      [code]
    );
    const inv = r.rows[0];
    if (!inv || inv.revoked_at || inv.accepted_at || new Date(inv.expires_at).getTime() < Date.now()) {
      throw AppError.notFound('INVALID_INVITE', 'Invite code is invalid or expired.');
    }
    res.json({ org_name: inv.org_name, role: inv.role, expires_at: inv.expires_at });
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/auth/recovery-codes/generate (B1: 10 one-time scrypt-hashed recovery codes with SHA-256 lookup index) */
router.post('/auth/recovery-codes/generate', requireAuth, authRateLimit, async (req, res, next) => {
  try {
    const parsed = recoveryGenSchema.safeParse(req.body);
    const currentPassword = parsed.success ? parsed.data?.current_password : undefined;
    const db = getDb();
    await ensureRecoveryTables(db);

    const uRes = await db.query<{ password_hash: string | null }>(
      `select password_hash from users where id = $1 and deleted_at is null`,
      [req.auth!.userId]
    );
    const pwHash = uRes.rows[0]?.password_hash;
    if (pwHash) {
      if (!currentPassword || !(await verifyPasswordAsync(currentPassword, pwHash))) {
        throw AppError.unauthorized(
          'REAUTH_REQUIRED',
          'Please confirm your current password to generate new recovery codes.'
        );
      }
    }

    const codes: string[] = [];
    for (let i = 0; i < 10; i++) {
      codes.push(generateRecoveryCode());
    }
    await db.transaction(async (tx) => {
      await tx.query(`delete from recovery_codes where user_id = $1`, [req.auth!.userId]);
      for (const code of codes) {
        const norm = code.replace(/-/g, '').toUpperCase();
        await tx.query(
          `insert into recovery_codes (id, user_id, code_hash, code_lookup) values ($1, $2, $3, $4)`,
          [newId(), req.auth!.userId, await hashPasswordAsync(norm), sha256(norm)]
        );
      }
    });
    res.status(201).json({ codes, count: codes.length });
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/auth/reset-with-code (B1: indexed 1-scrypt lookup + escalating lockout + async scrypt) */
router.post('/auth/reset-with-code', authRateLimit, validateBody(resetWithCodeSchema), async (req, res, next) => {
  try {
    const b = req.body as z.infer<typeof resetWithCodeSchema>;
    const normalizedCode = b.code.replace(/-/g, '').toUpperCase();
    const lookupHash = sha256(normalizedCode);
    const isEmail = b.identifier.includes('@');
    const lookup = isEmail ? b.identifier.toLowerCase() : normalizeIndianPhone(b.identifier);
    const db = getDb();
    await ensureRecoveryTables(db);

    const userRes = await db.query<{
      id: string;
      failed_login_count: number;
      locked_until: string | null;
    }>(
      isEmail
        ? `select id, failed_login_count, locked_until from users where lower(email) = $1 and deleted_at is null`
        : `select id, failed_login_count, locked_until from users where phone_e164 = $1 and deleted_at is null`,
      [lookup]
    );
    const user = userRes.rows[0];
    if (!user) {
      await dummyPasswordVerify(normalizedCode);
      throw AppError.unauthorized('INVALID_RECOVERY_CODE', 'Invalid or already used recovery code.');
    }
    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      await dummyPasswordVerify(normalizedCode);
      throw AppError.unauthorized('INVALID_RECOVERY_CODE', 'Invalid or already used recovery code.');
    }

    // Indexed lookup runs at most 1 async scrypt check per request (avoids 10x CPU amplification DoS — SEC-13)
    const rcRes = await db.query<{ id: string; code_hash: string }>(
      `select id, code_hash from recovery_codes
       where user_id = $1 and used_at is null and (code_lookup = $2 or code_lookup is null)
       limit 2`,
      [user.id, lookupHash]
    );
    let matched: { table: 'recovery_codes' | 'password_resets'; id: string } | null = null;
    for (const row of rcRes.rows) {
      if (await verifyPasswordAsync(normalizedCode, row.code_hash)) {
        matched = { table: 'recovery_codes', id: row.id };
        break;
      }
    }
    if (!matched) {
      const prRes = await db.query<{ id: string; code_hash: string }>(
        `select id, code_hash from password_resets
         where user_id = $1 and used_at is null and expires_at > now() and (code_lookup = $2 or code_lookup is null)
         limit 2`,
        [user.id, lookupHash]
      );
      for (const row of prRes.rows) {
        if (await verifyPasswordAsync(normalizedCode, row.code_hash)) {
          matched = { table: 'password_resets', id: row.id };
          break;
        }
      }
    }

    if (!matched) {
      const fails = Number(user.failed_login_count ?? 0) + 1;
      const lock =
        fails >= 5
          ? new Date(Date.now() + lockoutMinutesForFailures(fails) * 60_000).toISOString()
          : null;
      await db.query(
        `update users set failed_login_count = $1, locked_until = $2 where id = $3`,
        [fails, lock, user.id]
      );
      throw AppError.unauthorized('INVALID_RECOVERY_CODE', 'Invalid or already used recovery code.');
    }

    const newHash = await hashPasswordAsync(b.new_password);
    await db.transaction(async (tx) => {
      await tx.query(`update ${matched!.table} set used_at = now() where id = $1`, [matched!.id]);
      await tx.query(
        `update users set password_hash = $1, failed_login_count = 0, locked_until = null, updated_at = now() where id = $2`,
        [newHash, user.id]
      );
      await tx.query(`update refresh_tokens set revoked_at = now() where user_id = $1 and revoked_at is null`, [user.id]);
    });

    res.json({ ok: true, message: 'Password updated. All previous sessions were signed out.' });
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/auth/change-password (MO-4: change password while logged in) */
router.post('/auth/change-password', requireAuth, authRateLimit, validateBody(changePasswordSchema), async (req, res, next) => {
  try {
    const b = req.body as z.infer<typeof changePasswordSchema>;
    const db = getDb();
    const uRes = await db.query<{ password_hash: string | null }>(
      `select password_hash from users where id = $1 and deleted_at is null`,
      [req.auth!.userId]
    );
    const curHash = uRes.rows[0]?.password_hash;
    if (!curHash || !(await verifyPasswordAsync(b.current_password, curHash))) {
      throw AppError.unauthorized('WRONG_PASSWORD', 'Current password is incorrect.');
    }
    const newHash = await hashPasswordAsync(b.new_password);
    await db.transaction(async (tx) => {
      await tx.query(`update users set password_hash = $1, updated_at = now() where id = $2`, [
        newHash,
        req.auth!.userId,
      ]);
      if (req.auth!.deviceId) {
        await tx.query(
          `update refresh_tokens set revoked_at = now() where user_id = $1 and device_id <> $2 and revoked_at is null`,
          [req.auth!.userId, req.auth!.deviceId]
        );
      }
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/** GET /api/v1/app/config (public version gate & feature flags, PRD Section 12) */
router.get('/app/config', (_req, res) => {
  res.json({
    min_app_version: env.minAppVersion,
    latest_app_version: env.latestAppVersion,
    server_time: new Date().toISOString(),
    auth_methods: {
      otp_enabled: false,
      password_enabled: true,
      google_enabled: Boolean(env.googleClientId),
      invite_code_enabled: true,
    },
    feature_flags: {
      offline_sync: true,
      pdf_on_device: true,
      whatsapp_share: true,
    },
  });
});

/** POST /api/v1/devices/push-token */
router.post('/devices/push-token', requireAuth, validateBody(pushTokenSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof pushTokenSchema>;
    if (!req.auth!.deviceId) {
      throw AppError.badRequest('MISSING_DEVICE', 'Device ID missing from token.');
    }
    const db = getDb();
    await db.query(
      `update devices set push_token = $1, app_version = coalesce($2, app_version), last_seen_at = now()
       where id = $3 and user_id = $4`,
      [body.push_token, body.app_version ?? null, req.auth!.deviceId, req.auth!.userId]
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
