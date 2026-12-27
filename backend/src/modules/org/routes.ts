import { Router } from 'express';
import { z } from 'zod';
import { withOrgTransaction, recordAuditLog } from '../../db/context';
import { requireAuth, requirePermission } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { generateInviteCode, newId } from '../../lib/crypto';
import { normalizeIndianPhone } from '../../lib/phone';
import { AppError } from '../../lib/errors';
import { env } from '../../config/env';

const router = Router();
router.use(requireAuth);

const patchOrgSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  owner_name: z.string().trim().max(100).optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().max(300).optional(),
});

const patchSettingsSchema = z.object({
  pay_cycle: z.enum(['weekly', 'fortnightly', 'monthly', 'custom']).optional(),
  ot_multiplier: z.number().min(1).max(4).optional(),
  monthly_divisor: z.enum(['26', '30', 'actual']).optional(),
  leave_paid_for_staff: z.boolean().optional(),
  wo_paid_for_staff: z.boolean().optional(),
  leave_paid_for_labour: z.boolean().optional(),
  wo_paid_for_labour: z.boolean().optional(),
  munshi_backdate_days: z.number().int().min(0).max(30).optional(),
  munshi_can_view_rates: z.boolean().optional(),
  default_language: z.enum(['hi', 'en', 'hinglish']).optional(),
});

const inviteSchema = z.object({
  role: z.enum(['munshi', 'accountant']),
  invited_name: z.string().trim().max(100).optional(),
  invited_phone: z.string().trim().optional(),
  site_ids: z.array(z.string().uuid()).default([]),
  expires_in_days: z.number().int().min(1).max(30).default(7),
});

const patchMemberSchema = z.object({
  role: z.enum(['owner', 'munshi', 'accountant']).optional(),
  can_view_rates: z.boolean().nullable().optional(),
  status: z.enum(['active', 'disabled']).optional(),
});

/** GET /api/v1/org */
router.get('/org', async (req, res, next) => {
  try {
    const row = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const r = await tx.query(
        `select id, name, owner_name, phone_e164, address, logo_file_id,
                pay_cycle, ot_multiplier, monthly_divisor, default_language,
                created_at, updated_at
         from organizations where id = $1 and deleted_at is null`,
        [req.auth!.orgId]
      );
      return r.rows[0];
    });
    res.json({ org: row });
  } catch (err) {
    next(err);
  }
});

/** PATCH /api/v1/org */
router.patch(
  '/org',
  requirePermission('canManageUsersAndSites'),
  validateBody(patchOrgSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof patchOrgSchema>;
      const phone = body.phone ? normalizeIndianPhone(body.phone) : undefined;

      const updated = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const r = await tx.query(
          `update organizations
           set name = coalesce($1, name),
               owner_name = coalesce($2, owner_name),
               phone_e164 = coalesce($3, phone_e164),
               address = coalesce($4, address),
               rev = rev + 1,
               updated_at = now()
           where id = $5 and deleted_at is null
           returning id, name, owner_name, phone_e164, address, rev, updated_at`,
          [body.name ?? null, body.owner_name ?? null, phone ?? null, body.address ?? null, req.auth!.orgId]
        );
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'organization',
          entityId: req.auth!.orgId,
          action: 'update',
          newValue: body as Record<string, unknown>,
        });
        return r.rows[0];
      });

      res.json({ org: updated });
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/org/settings */
router.get('/org/settings', async (req, res, next) => {
  try {
    const settings = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const r = await tx.query(
        `select pay_cycle, ot_multiplier, monthly_divisor,
                leave_paid_for_staff, wo_paid_for_staff,
                leave_paid_for_labour, wo_paid_for_labour,
                munshi_backdate_days, munshi_can_view_rates,
                default_language, rounding_mode
         from organizations where id = $1 and deleted_at is null`,
        [req.auth!.orgId]
      );
      return r.rows[0];
    });
    res.json({ settings: { ...settings, ot_multiplier: Number(settings.ot_multiplier) } });
  } catch (err) {
    next(err);
  }
});

/** PATCH /api/v1/org/settings */
router.patch(
  '/org/settings',
  requirePermission('canManageUsersAndSites'),
  validateBody(patchSettingsSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof patchSettingsSchema>;
      const updated = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const r = await tx.query(
          `update organizations
           set pay_cycle = coalesce($1, pay_cycle),
               ot_multiplier = coalesce($2, ot_multiplier),
               monthly_divisor = coalesce($3, monthly_divisor),
               leave_paid_for_staff = coalesce($4, leave_paid_for_staff),
               wo_paid_for_staff = coalesce($5, wo_paid_for_staff),
               leave_paid_for_labour = coalesce($6, leave_paid_for_labour),
               wo_paid_for_labour = coalesce($7, wo_paid_for_labour),
               munshi_backdate_days = coalesce($8, munshi_backdate_days),
               munshi_can_view_rates = coalesce($9, munshi_can_view_rates),
               default_language = coalesce($10, default_language),
               rev = rev + 1,
               updated_at = now()
           where id = $11 and deleted_at is null
           returning pay_cycle, ot_multiplier, monthly_divisor,
                     leave_paid_for_staff, wo_paid_for_staff,
                     leave_paid_for_labour, wo_paid_for_labour,
                     munshi_backdate_days, munshi_can_view_rates,
                     default_language, rounding_mode`,
          [
            b.pay_cycle ?? null,
            b.ot_multiplier ?? null,
            b.monthly_divisor ?? null,
            b.leave_paid_for_staff ?? null,
            b.wo_paid_for_staff ?? null,
            b.leave_paid_for_labour ?? null,
            b.wo_paid_for_labour ?? null,
            b.munshi_backdate_days ?? null,
            b.munshi_can_view_rates ?? null,
            b.default_language ?? null,
            req.auth!.orgId,
          ]
        );
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'organization_settings',
          entityId: req.auth!.orgId,
          action: 'update',
          newValue: b as Record<string, unknown>,
        });
        return r.rows[0];
      });
      res.json({ settings: { ...updated, ot_multiplier: Number(updated.ot_multiplier) } });
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/org/members — SEC-06: redact PII & hide pending invite codes from non-owners! */
router.get('/org/members', async (req, res, next) => {
  try {
    const isAdmin = req.auth!.permissions.canManageUsersAndSites;
    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const members = await tx.query(
        `select m.id, m.user_id, u.name, u.email, u.phone_e164, m.role,
                m.can_view_rates, m.status, m.created_at
         from memberships m
         join users u on u.id = m.user_id
         where m.org_id = $1 and m.deleted_at is null
         order by m.created_at asc`,
        [req.auth!.orgId]
      );
      const invites = isAdmin
        ? await tx.query(
            `select id, code, role, invited_name, invited_phone_e164, site_ids, expires_at, created_at
             from invitations
             where org_id = $1 and accepted_at is null and revoked_at is null and expires_at > now()
             order by created_at desc`,
            [req.auth!.orgId]
          )
        : { rows: [] };
      return {
        members: isAdmin
          ? members.rows
          : members.rows.map((m) => ({
              id: m.id,
              user_id: m.user_id,
              name: m.name,
              email: m.user_id === req.auth!.userId ? m.email : null,
              phone_e164: m.user_id === req.auth!.userId ? m.phone_e164 : null,
              role: m.role,
              can_view_rates: null,
              status: m.status,
              created_at: m.created_at,
            })),
        pending_invites: invites.rows,
      };
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/org/members/invite (NO SMS OTP!)
 * Generates a 6-char invite code + join link + ready WhatsApp share text.
 */
router.post(
  '/org/members/invite',
  requirePermission('canManageUsersAndSites'),
  validateBody(inviteSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof inviteSchema>;
      const invitedPhone = body.invited_phone ? normalizeIndianPhone(body.invited_phone) : null;

      const created = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const orgRes = await tx.query<{ name: string }>(
          `select name from organizations where id = $1`,
          [req.auth!.orgId]
        );
        const orgName = orgRes.rows[0]?.name ?? 'HazriBook';
        const code = generateInviteCode(6);
        const id = newId();
        const expiresAt = new Date(Date.now() + body.expires_in_days * 24 * 60 * 60 * 1000);

        const r = await tx.query(
          `insert into invitations (id, org_id, code, role, invited_name, invited_phone_e164, site_ids, created_by, expires_at)
           values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
           returning id, code, role, invited_name, invited_phone_e164, site_ids, expires_at, created_at`,
          [
            id,
            req.auth!.orgId,
            code,
            body.role,
            body.invited_name ?? null,
            invitedPhone,
            JSON.stringify(body.site_ids),
            req.auth!.userId,
            expiresAt.toISOString(),
          ]
        );

        const joinLink = `${env.appJoinBaseUrl}?code=${code}`;
        const whatsappText =
          `Namaste${body.invited_name ? ` ${body.invited_name} ji` : ''},\n` +
          `Aapko "${orgName}" HazriBook team me ${body.role} role se joda gaya hai.\n` +
          `Invite Code: ${code}\n` +
          `Join link: ${joinLink}\n` +
          `App khol kar "Invite Code" chunein aur apna password set karein.`;

        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'invitation',
          entityId: id,
          action: 'create',
          newValue: { role: body.role, code },
        });

        return {
          invite: r.rows[0],
          join_link: joinLink,
          whatsapp_message: whatsappText,
        };
      });

      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  }
);

/** PATCH /api/v1/org/members/:id — SEC-17: sole-owner guard, audit log, & refresh-token revocation */
router.patch(
  '/org/members/:id',
  requirePermission('canManageUsersAndSites'),
  validateBody(patchMemberSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof patchMemberSchema>;
      const memberId = String(req.params.id);
      const updated = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const cur = await tx.query<{
          id: string;
          user_id: string;
          role: string;
          can_view_rates: boolean | null;
          status: string;
        }>(
          `select id, user_id, role, can_view_rates, status from memberships
           where id = $1 and org_id = $2 and deleted_at is null`,
          [memberId, req.auth!.orgId]
        );
        const existing = cur.rows[0];
        if (!existing) throw AppError.notFound('MEMBER_NOT_FOUND', 'Team member not found');

        const demotingOwner =
          existing.role === 'owner' &&
          ((body.role && body.role !== 'owner') || body.status === 'disabled');
        if (demotingOwner) {
          const owners = await tx.query<{ c: number }>(
            `select count(*)::int as c from memberships
             where org_id = $1 and role = 'owner' and status = 'active' and deleted_at is null`,
            [req.auth!.orgId]
          );
          if (Number(owners.rows[0]?.c ?? 0) <= 1) {
            throw AppError.badRequest(
              'LAST_OWNER',
              'Cannot disable or demote the last active owner of this organization.'
            );
          }
        }

        const r = await tx.query(
          `update memberships
           set role = coalesce($1, role),
               can_view_rates = case when $2::boolean is not null then $2::boolean else can_view_rates end,
               status = coalesce($3, status),
               updated_at = now()
           where id = $4 and org_id = $5
           returning id, user_id, role, can_view_rates, status`,
          [
            body.role ?? null,
            body.can_view_rates === undefined ? null : body.can_view_rates,
            body.status ?? null,
            memberId,
            req.auth!.orgId,
          ]
        );
        const nextRow = r.rows[0];

        if (body.status === 'disabled' || (body.role && body.role !== existing.role)) {
          await tx.query(
            `update refresh_tokens set revoked_at = now()
             where user_id = $1 and org_id = $2 and revoked_at is null`,
            [existing.user_id, req.auth!.orgId]
          );
        }

        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'membership',
          entityId: memberId,
          action: 'update',
          oldValue: existing as Record<string, unknown>,
          newValue: nextRow as Record<string, unknown>,
        });
        return nextRow;
      });
      res.json({ member: updated });
    } catch (err) {
      next(err);
    }
  }
);

/** DELETE /api/v1/org/members/:id (soft remove + revoke refresh tokens) */
router.delete(
  '/org/members/:id',
  requirePermission('canManageUsersAndSites'),
  async (req, res, next) => {
    try {
      const memberId = String(req.params.id);
      await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const cur = await tx.query<{ user_id: string; role: string }>(
          `select user_id, role from memberships
           where id = $1 and org_id = $2 and deleted_at is null`,
          [memberId, req.auth!.orgId]
        );
        if (!cur.rows[0]) throw AppError.notFound('MEMBER_NOT_FOUND', 'Team member not found');
        if (cur.rows[0].user_id === req.auth!.userId) {
          throw AppError.badRequest('CANNOT_REMOVE_SELF', 'You cannot remove yourself from the organization.');
        }

        await tx.query(
          `update memberships set status = 'disabled', deleted_at = now(), updated_at = now()
           where id = $1 and org_id = $2`,
          [memberId, req.auth!.orgId]
        );
        await tx.query(
          `update refresh_tokens set revoked_at = now()
           where user_id = $1 and org_id = $2 and revoked_at is null`,
          [cur.rows[0].user_id, req.auth!.orgId]
        );
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'membership',
          entityId: memberId,
          action: 'delete',
        });
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
