import { Router } from 'express';
import { z } from 'zod';
import {
  withOrgTransaction,
  findClosedSettlementForDate,
  getOrgSettings,
  isUserAssignedToSite,
  isUserAssignedToWorker,
  recordAuditLog,
  recordChangeLog,
} from '../../db/context';
import { requireAuth, requirePermission } from '../../middleware/auth';
import { validateBody, validateUuidParam } from '../../middleware/validate';
import { calculatePieceWorkEarnings } from '../../calc/engine';
import { diffDays, isValidISODate, todayIST, toISODateString } from '../../lib/dates';
import { newId } from '../../lib/crypto';
import { AppError } from '../../lib/errors';

const router = Router();
router.use(requireAuth);

const workTypeSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(80),
  name_hi: z.string().trim().max(80).optional(),
  unit: z.string().trim().min(1).max(20).default('sq ft'),
  default_rate_paise: z.number().int().min(0).default(0),
});

const workLogSchema = z.object({
  id: z.string().uuid().optional(),
  worker_id: z.string().uuid(),
  site_id: z.string().uuid().nullable().optional(),
  work_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  work_type_id: z.string().uuid(),
  quantity: z.number().min(0),
  unit: z.string().trim().min(1).max(20),
  rate_paise: z.number().int().min(0).optional(),
  counts_for_pay: z.boolean().default(false),
  note: z.string().max(400).optional(),
});

/** GET /api/v1/work-types */
router.get('/work-types', async (req, res, next) => {
  try {
    const types = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const r = await tx.query(
        `select id, name, name_hi, unit, default_rate_paise, rev
         from work_types where org_id = $1 and deleted_at is null order by name asc`,
        [req.auth!.orgId]
      );
      return r.rows.map((x) => ({ ...x, default_rate_paise: Number(x.default_rate_paise) }));
    });
    res.json({ work_types: types });
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/work-types */
router.post(
  '/work-types',
  requirePermission('canAddWorker'),
  validateBody(workTypeSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof workTypeSchema>;
      const wt = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const id = b.id ?? newId();
        const r = await tx.query(
          `insert into work_types (id, org_id, name, name_hi, unit, default_rate_paise, created_by, updated_by)
           values ($1, $2, $3, $4, $5, $6, $7, $7)
           returning id, name, name_hi, unit, default_rate_paise, rev`,
          [id, req.auth!.orgId, b.name, b.name_hi ?? null, b.unit, b.default_rate_paise, req.auth!.userId]
        );
        return { ...r.rows[0], default_rate_paise: Number(r.rows[0].default_rate_paise) };
      });
      res.status(201).json({ work_type: wt });
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/worklogs — SEC-05: enforce munshi site scoping & hide rates/amounts */
router.get('/worklogs', async (req, res, next) => {
  try {
    const workerId = typeof req.query.worker === 'string' ? req.query.worker.trim() : '';
    const siteId = typeof req.query.site === 'string' ? req.query.site.trim() : '';
    const fromDate = typeof req.query.from === 'string' ? req.query.from.trim() : '';
    const toDate = typeof req.query.to === 'string' ? req.query.to.trim() : '';
    const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;

    const logs = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      if (req.auth!.role === 'munshi' && siteId) {
        const assigned = await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, siteId);
        if (!assigned) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this site.');
      }
      const params: unknown[] = [req.auth!.orgId];
      const where: string[] = ['l.org_id = $1', 'l.deleted_at is null'];
      if (workerId) {
        params.push(workerId);
        where.push(`l.worker_id = $${params.length}`);
      }
      if (siteId) {
        params.push(siteId);
        where.push(`l.site_id = $${params.length}`);
      }
      if (fromDate) {
        params.push(fromDate);
        where.push(`l.work_date >= $${params.length}::date`);
      }
      if (toDate) {
        params.push(toDate);
        where.push(`l.work_date <= $${params.length}::date`);
      }
      if (req.auth!.role === 'munshi') {
        params.push(req.auth!.userId);
        where.push(
          `exists (select 1 from site_members sm where sm.org_id = l.org_id and sm.site_id = l.site_id and sm.user_id = $${params.length} and sm.deleted_at is null)`
        );
      }

      const r = await tx.query(
        `select l.id, l.worker_id, w.name as worker_name, l.site_id, l.work_date::text as work_date,
                l.work_type_id, wt.name as work_type_name, wt.name_hi as work_type_name_hi,
                l.quantity, l.unit, l.rate_paise, l.amount_paise, l.counts_for_pay, l.note, l.rev
         from work_logs l
         join workers w on w.id = l.worker_id
         join work_types wt on wt.id = l.work_type_id
         where ${where.join(' and ')}
         order by l.work_date desc, l.created_at desc`,
        params
      );
      return r.rows.map((x) => ({
        ...x,
        quantity: Number(x.quantity),
        rate_paise: canSeeMoney ? Number(x.rate_paise) : null,
        amount_paise: canSeeMoney ? Number(x.amount_paise) : null,
      }));
    });
    res.json({ work_logs: logs });
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/worklogs — SEC-05 & SEC-07: verify org ownership, site scoping, date rules */
router.post(
  '/worklogs',
  requirePermission('canMarkAttendance'),
  validateBody(workLogSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof workLogSchema>;
      const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;
      const log = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        if (!isValidISODate(b.work_date)) {
          throw AppError.badRequest('INVALID_DATE', 'work_date must be a valid YYYY-MM-DD date.');
        }
        const today = todayIST();
        if (b.work_date > today) {
          throw AppError.unprocessable('FUTURE_DATE_NOT_ALLOWED', 'Cannot add work log for a future date.');
        }
        if (req.auth!.role === 'munshi') {
          const settings = await getOrgSettings(tx, req.auth!.orgId);
          if (diffDays(today, b.work_date) > (settings?.munshi_backdate_days ?? 2)) {
            throw AppError.forbidden('BACKDATE_LIMIT_EXCEEDED', 'Backdate limit exceeded for work log.');
          }
          if (!b.site_id) {
            throw AppError.badRequest('MISSING_SITE', 'site_id is required for munshi work logs.');
          }
          const assigned = await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, b.site_id);
          if (!assigned) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this site.');
        }

        const wCheck = await tx.query(`select 1 from workers where id = $1 and org_id = $2 and deleted_at is null`, [
          b.worker_id,
          req.auth!.orgId,
        ]);
        if (!wCheck.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found.');
        if (b.site_id) {
          const sCheck = await tx.query(`select 1 from sites where id = $1 and org_id = $2 and deleted_at is null`, [
            b.site_id,
            req.auth!.orgId,
          ]);
          if (!sCheck.rows[0]) throw AppError.notFound('SITE_NOT_FOUND', 'Site not found.');
        }

        const locked = await findClosedSettlementForDate(tx, req.auth!.orgId, b.work_date);
        if (locked) throw AppError.conflict('PERIOD_LOCKED', 'Date is inside a closed settlement.');

        const wtRes = await tx.query<{ default_rate_paise: string }>(
          `select default_rate_paise from work_types where id = $1 and org_id = $2 and deleted_at is null`,
          [b.work_type_id, req.auth!.orgId]
        );
        if (!wtRes.rows[0]) throw AppError.notFound('WORK_TYPE_NOT_FOUND', 'Work type not found');

        const ratePaise = canSeeMoney ? (b.rate_paise ?? Number(wtRes.rows[0].default_rate_paise)) : Number(wtRes.rows[0].default_rate_paise);
        const amountPaise = b.counts_for_pay ? calculatePieceWorkEarnings(b.quantity, ratePaise) : 0;
        const id = b.id ?? newId();

        const r = await tx.query(
          `insert into work_logs (
             id, org_id, worker_id, site_id, work_date, work_type_id,
             quantity, unit, rate_paise, amount_paise, counts_for_pay, note,
             created_by, updated_by
           ) values ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, $11, $12, $13, $13)
           returning *`,
          [
            id,
            req.auth!.orgId,
            b.worker_id,
            b.site_id ?? null,
            b.work_date,
            b.work_type_id,
            b.quantity,
            b.unit,
            ratePaise,
            amountPaise,
            b.counts_for_pay,
            b.note ?? null,
            req.auth!.userId,
          ]
        );
        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'work_log',
          entityId: id,
          action: 'upsert',
          rev: 1,
          data: r.rows[0],
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'work_log',
          entityId: id,
          action: 'create',
          newValue: r.rows[0],
        });
        return {
          ...r.rows[0],
          quantity: Number(r.rows[0].quantity),
          rate_paise: canSeeMoney ? Number(r.rows[0].rate_paise) : null,
          amount_paise: canSeeMoney ? Number(r.rows[0].amount_paise) : null,
        };
      });
      res.status(201).json({ work_log: log });
    } catch (err) {
      next(err);
    }
  }
);

/** PATCH /api/v1/worklogs/:id — SEC-05: enforce site scoping, locked settlement check & rate hiding */
router.patch(
  '/worklogs/:id',
  validateUuidParam('id'),
  requirePermission('canMarkAttendance'),
  validateBody(workLogSchema.partial()),
  async (req, res, next) => {
    try {
      const b = req.body as Partial<z.infer<typeof workLogSchema>>;
      const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;
      const log = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const curRes = await tx.query(
          `select * from work_logs where id = $1 and org_id = $2 and deleted_at is null`,
          [req.params.id, req.auth!.orgId]
        );
        const cur = curRes.rows[0];
        if (!cur) throw AppError.notFound('WORK_LOG_NOT_FOUND', 'Work log not found');

        if (req.auth!.role === 'munshi') {
          const ok = cur.site_id
            ? await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, cur.site_id)
            : await isUserAssignedToWorker(tx, req.auth!.orgId, req.auth!.userId, cur.worker_id);
          if (!ok) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this work log.');
        }

        const workDate = toISODateString(cur.work_date);
        const locked = await findClosedSettlementForDate(tx, req.auth!.orgId, workDate);
        if (locked) {
          throw AppError.conflict('PERIOD_LOCKED', 'Cannot edit a work log inside a closed settlement.');
        }

        const quantity = b.quantity ?? Number(cur.quantity);
        const ratePaise = canSeeMoney ? (b.rate_paise ?? Number(cur.rate_paise)) : Number(cur.rate_paise);
        const countsForPay = b.counts_for_pay ?? Boolean(cur.counts_for_pay);
        const amountPaise = countsForPay ? calculatePieceWorkEarnings(quantity, ratePaise) : 0;

        const r = await tx.query(
          `update work_logs
           set quantity = $1, unit = coalesce($2, unit), rate_paise = $3,
               amount_paise = $4, counts_for_pay = $5, note = coalesce($6, note),
               rev = rev + 1, updated_by = $7, updated_at = now()
           where id = $8 and org_id = $9
           returning *`,
          [
            quantity,
            b.unit ?? null,
            ratePaise,
            amountPaise,
            countsForPay,
            b.note ?? null,
            req.auth!.userId,
            cur.id,
            req.auth!.orgId,
          ]
        );
        return {
          ...r.rows[0],
          quantity: Number(r.rows[0].quantity),
          rate_paise: canSeeMoney ? Number(r.rows[0].rate_paise) : null,
          amount_paise: canSeeMoney ? Number(r.rows[0].amount_paise) : null,
        };
      });
      res.json({ work_log: log });
    } catch (err) {
      next(err);
    }
  }
);

/** DELETE /api/v1/worklogs/:id (soft delete, owner only) */
router.delete('/worklogs/:id', requirePermission('canSoftDelete'), async (req, res, next) => {
  try {
    await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const r = await tx.query(
        `update work_logs set deleted_at = now(), rev = rev + 1, updated_by = $1, updated_at = now()
         where id = $2 and org_id = $3 and deleted_at is null returning id`,
        [req.auth!.userId, req.params.id, req.auth!.orgId]
      );
      if (!r.rows[0]) throw AppError.notFound('WORK_LOG_NOT_FOUND', 'Work log not found');
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
