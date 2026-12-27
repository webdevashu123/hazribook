import { Router } from 'express';
import { z } from 'zod';
import { isUserAssignedToSite, withOrgTransaction, recordAuditLog, recordChangeLog } from '../../db/context';
import { requireAuth, requirePermission } from '../../middleware/auth';
import { validateBody, validateUuidParam } from '../../middleware/validate';
import { newId } from '../../lib/crypto';
import { AppError } from '../../lib/errors';

const router = Router();
router.use(requireAuth);

const createSiteSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  client_name: z.string().trim().max(120).optional(),
  address: z.string().trim().max(300).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

const patchSiteSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  client_name: z.string().trim().max(120).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  status: z.enum(['active', 'archived']).optional(),
});

const assignIdsSchema = z.object({
  user_ids: z.array(z.string().uuid()).optional(),
  worker_ids: z.array(z.string().uuid()).optional(),
});

/** GET /api/v1/sites */
router.get('/sites', async (req, res, next) => {
  try {
    const sites = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      // Munshi only sees assigned sites (PRD Section 2)
      if (req.auth!.role === 'munshi') {
        const r = await tx.query(
          `select s.*,
                  (select count(*)::int from worker_sites ws
                   join workers w on w.id = ws.worker_id and w.deleted_at is null and w.status = 'active'
                   where ws.site_id = s.id and ws.deleted_at is null) as worker_count
           from sites s
           join site_members sm on sm.site_id = s.id and sm.user_id = $2 and sm.deleted_at is null
           where s.org_id = $1 and s.deleted_at is null
           order by s.created_at asc`,
          [req.auth!.orgId, req.auth!.userId]
        );
        return r.rows;
      }

      const r = await tx.query(
        `select s.*,
                (select count(*)::int from worker_sites ws
                 join workers w on w.id = ws.worker_id and w.deleted_at is null and w.status = 'active'
                 where ws.site_id = s.id and ws.deleted_at is null) as worker_count
         from sites s
         where s.org_id = $1 and s.deleted_at is null
         order by s.created_at asc`,
        [req.auth!.orgId]
      );
      return r.rows;
    });
    res.json({ sites });
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/sites */
router.post(
  '/sites',
  requirePermission('canManageUsersAndSites'),
  validateBody(createSiteSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof createSiteSchema>;
      const site = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const id = b.id ?? newId();
        const r = await tx.query(
          `insert into sites (id, org_id, name, client_name, address, lat, lng, created_by, updated_by)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $8)
           returning *`,
          [
            id,
            req.auth!.orgId,
            b.name,
            b.client_name ?? null,
            b.address ?? null,
            b.lat ?? null,
            b.lng ?? null,
            req.auth!.userId,
          ]
        );
        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'site',
          entityId: id,
          action: 'upsert',
          rev: 1,
          data: r.rows[0],
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'site',
          entityId: id,
          action: 'create',
          newValue: r.rows[0],
        });
        return r.rows[0];
      });
      res.status(201).json({ site });
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/sites/:id — SEC-05: enforce munshi site scoping */
router.get('/sites/:id', validateUuidParam('id'), async (req, res, next) => {
  try {
    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      if (req.auth!.role === 'munshi') {
        const assigned = await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, String(req.params.id));
        if (!assigned) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this site.');
      }
      const siteRes = await tx.query(
        `select * from sites where id = $1 and org_id = $2 and deleted_at is null`,
        [req.params.id, req.auth!.orgId]
      );
      if (!siteRes.rows[0]) throw AppError.notFound('SITE_NOT_FOUND', 'Site not found');
      const members = await tx.query(
        `select u.id, u.name, m.role from site_members sm
         join users u on u.id = sm.user_id
         join memberships m on m.user_id = u.id and m.org_id = sm.org_id
         where sm.site_id = $1 and sm.org_id = $2 and sm.deleted_at is null`,
        [req.params.id, req.auth!.orgId]
      );
      const workers = await tx.query(
        `select w.id, w.name, w.category, w.phone_e164
         from worker_sites ws
         join workers w on w.id = ws.worker_id
         where ws.site_id = $1 and ws.org_id = $2 and ws.deleted_at is null and w.deleted_at is null`,
        [req.params.id, req.auth!.orgId]
      );
      return { site: siteRes.rows[0], members: members.rows, workers: workers.rows };
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

/** PATCH /api/v1/sites/:id */
router.patch(
  '/sites/:id',
  requirePermission('canManageUsersAndSites'),
  validateBody(patchSiteSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof patchSiteSchema>;
      const site = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const cur = await tx.query(
          `select * from sites where id = $1 and org_id = $2 and deleted_at is null`,
          [req.params.id, req.auth!.orgId]
        );
        if (!cur.rows[0]) throw AppError.notFound('SITE_NOT_FOUND', 'Site not found');

        const r = await tx.query(
          `update sites
           set name = coalesce($1, name),
               client_name = case when $2::text is not null then $2::text else client_name end,
               address = case when $3::text is not null then $3::text else address end,
               lat = case when $4::numeric is not null then $4::numeric else lat end,
               lng = case when $5::numeric is not null then $5::numeric else lng end,
               status = coalesce($6, status),
               rev = rev + 1,
               updated_by = $7,
               updated_at = now()
           where id = $8 and org_id = $9
           returning *`,
          [
            b.name ?? null,
            b.client_name ?? null,
            b.address ?? null,
            b.lat ?? null,
            b.lng ?? null,
            b.status ?? null,
            req.auth!.userId,
            req.params.id,
            req.auth!.orgId,
          ]
        );
        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'site',
          entityId: r.rows[0].id,
          action: 'upsert',
          rev: r.rows[0].rev,
          data: r.rows[0],
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'site',
          entityId: r.rows[0].id,
          action: 'update',
          oldValue: cur.rows[0],
          newValue: r.rows[0],
        });
        return r.rows[0];
      });
      res.json({ site });
    } catch (err) {
      next(err);
    }
  }
);

/** DELETE /api/v1/sites/:id (soft delete, owner only) */
router.delete(
  '/sites/:id',
  requirePermission('canSoftDelete'),
  async (req, res, next) => {
    try {
      await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const r = await tx.query(
          `update sites set deleted_at = now(), status = 'archived', rev = rev + 1, updated_by = $1, updated_at = now()
           where id = $2 and org_id = $3 and deleted_at is null
           returning id, rev`,
          [req.auth!.userId, req.params.id, req.auth!.orgId]
        );
        if (!r.rows[0]) throw AppError.notFound('SITE_NOT_FOUND', 'Site not found');
        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'site',
          entityId: r.rows[0].id,
          action: 'delete',
          rev: r.rows[0].rev,
          data: { id: r.rows[0].id, deleted: true },
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'site',
          entityId: r.rows[0].id,
          action: 'delete',
        });
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

/** PUT /api/v1/sites/:id/members — SEC-07: verify every user_id belongs to this org */
router.put(
  '/sites/:id/members',
  validateUuidParam('id'),
  requirePermission('canManageUsersAndSites'),
  validateBody(assignIdsSchema),
  async (req, res, next) => {
    try {
      const userIds = Array.from(new Set((req.body as z.infer<typeof assignIdsSchema>).user_ids ?? []));
      await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const s = await tx.query(`select 1 from sites where id = $1 and org_id = $2 and deleted_at is null`, [
          req.params.id,
          req.auth!.orgId,
        ]);
        if (!s.rows[0]) throw AppError.notFound('SITE_NOT_FOUND', 'Site not found');

        if (userIds.length > 0) {
          const valid = await tx.query<{ user_id: string }>(
            `select user_id from memberships where org_id = $1 and user_id = any($2::uuid[]) and deleted_at is null`,
            [req.auth!.orgId, userIds]
          );
          if (valid.rows.length !== userIds.length) {
            throw AppError.badRequest('INVALID_MEMBER_ID', 'One or more users do not belong to this organization.');
          }
        }

        await tx.query(
          `update site_members set deleted_at = now() where site_id = $1 and org_id = $2 and deleted_at is null`,
          [req.params.id, req.auth!.orgId]
        );
        for (const uid of userIds) {
          await tx.query(
            `insert into site_members (id, org_id, site_id, user_id) values ($1, $2, $3, $4)`,
            [newId(), req.auth!.orgId, req.params.id, uid]
          );
        }
      });
      res.json({ ok: true, assigned_count: userIds.length });
    } catch (err) {
      next(err);
    }
  }
);

/** PUT /api/v1/sites/:id/workers — SEC-07: verify every worker_id belongs to this org */
router.put(
  '/sites/:id/workers',
  validateUuidParam('id'),
  requirePermission('canManageUsersAndSites'),
  validateBody(assignIdsSchema),
  async (req, res, next) => {
    try {
      const workerIds = Array.from(new Set((req.body as z.infer<typeof assignIdsSchema>).worker_ids ?? []));
      await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const s = await tx.query(`select 1 from sites where id = $1 and org_id = $2 and deleted_at is null`, [
          req.params.id,
          req.auth!.orgId,
        ]);
        if (!s.rows[0]) throw AppError.notFound('SITE_NOT_FOUND', 'Site not found');

        if (workerIds.length > 0) {
          const valid = await tx.query<{ id: string }>(
            `select id from workers where org_id = $1 and id = any($2::uuid[]) and deleted_at is null`,
            [req.auth!.orgId, workerIds]
          );
          if (valid.rows.length !== workerIds.length) {
            throw AppError.badRequest('INVALID_WORKER_ID', 'One or more workers do not belong to this organization.');
          }
        }

        await tx.query(
          `update worker_sites set deleted_at = now() where site_id = $1 and org_id = $2 and deleted_at is null`,
          [req.params.id, req.auth!.orgId]
        );
        for (const wid of workerIds) {
          await tx.query(
            `insert into worker_sites (id, org_id, worker_id, site_id) values ($1, $2, $3, $4)`,
            [newId(), req.auth!.orgId, wid, req.params.id]
          );
        }
      });
      res.json({ ok: true, assigned_count: workerIds.length });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
