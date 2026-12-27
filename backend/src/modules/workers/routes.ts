import { Router } from 'express';
import { z } from 'zod';
import { isUserAssignedToWorker, withOrgTransaction, recordAuditLog, recordChangeLog } from '../../db/context';
import { requireAuth, requirePermission } from '../../middleware/auth';
import { validateBody, validateUuidParam } from '../../middleware/validate';
import { encryptField, extractLast4, newId } from '../../lib/crypto';
import { normalizeIndianPhone } from '../../lib/phone';
import { todayIST } from '../../lib/dates';
import { AppError } from '../../lib/errors';

const router = Router();
router.use(requireAuth);

const createWorkerSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(10),
  category: z.enum(['labour', 'skilled', 'staff', 'piece', 'gang_member']),
  rate_type: z.enum(['day', 'month', 'hour']).default('day'),
  rate_paise: z.number().int().min(0),
  effective_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  site_ids: z.array(z.string().uuid()).default([]),
  opening_balance_paise: z.number().int().optional(), // + owed to worker, - worker owes contractor
  gang_id: z.string().uuid().nullable().optional(),
  joined_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  address: z.string().trim().max(300).optional(),
  id_type: z.string().trim().max(40).optional(),
  id_number: z.string().trim().max(40).optional(),
  upi_id: z.string().trim().max(100).optional(),
  bank_account: z.string().trim().max(40).optional(),
  ifsc: z.string().trim().max(20).optional(),
  emergency_name: z.string().trim().max(100).optional(),
  emergency_phone: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(500).optional(),
});

const patchWorkerSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().min(10).optional(),
  category: z.enum(['labour', 'skilled', 'staff', 'piece', 'gang_member']).optional(),
  gang_id: z.string().uuid().nullable().optional(),
  joined_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  left_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  id_type: z.string().trim().max(40).nullable().optional(),
  id_number: z.string().trim().max(40).nullable().optional(),
  upi_id: z.string().trim().max(100).nullable().optional(),
  bank_account: z.string().trim().max(40).nullable().optional(),
  ifsc: z.string().trim().max(20).nullable().optional(),
  emergency_name: z.string().trim().max(100).nullable().optional(),
  emergency_phone: z.string().trim().max(20).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  status: z.enum(['active', 'archived']).optional(),
});

const addRateSchema = z.object({
  id: z.string().uuid().optional(),
  effective_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rate_type: z.enum(['day', 'month', 'hour']).default('day'),
  amount_paise: z.number().int().min(0),
  ot_rate_paise: z.number().int().min(0).nullable().optional(),
});

const gangSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  leader_worker_id: z.string().uuid().nullable().optional(),
  pay_through_leader: z.boolean().default(false),
});

/** GET /api/v1/workers (search, filter by site/status/category/balance) */
router.get('/workers', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const siteId = typeof req.query.site === 'string' ? req.query.site.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'active';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const balanceFilter = typeof req.query.balance === 'string' ? req.query.balance.trim() : '';
    const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;

    const workers = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const params: unknown[] = [req.auth!.orgId];
      const where: string[] = ['w.org_id = $1'];

      if (status === 'archived') {
        where.push(`w.status = 'archived'`);
      } else {
        where.push('w.deleted_at is null');
        if (status !== 'all') {
          params.push(status);
          where.push(`w.status = $${params.length}`);
        }
      }
      if (category) {
        params.push(category);
        where.push(`w.category = $${params.length}::worker_category`);
      }
      if (search) {
        params.push(`%${search.toLowerCase()}%`);
        where.push(`(lower(w.name) like $${params.length} or w.phone_e164 like $${params.length})`);
      }
      if (siteId) {
        params.push(siteId);
        where.push(
          `exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $${params.length} and ws.deleted_at is null)`
        );
      }

      // Restrict munshi to workers on their assigned sites
      if (req.auth!.role === 'munshi') {
        params.push(req.auth!.userId);
        where.push(
          `exists (
            select 1 from worker_sites ws
            join site_members sm on sm.site_id = ws.site_id and sm.user_id = $${params.length} and sm.deleted_at is null
            where ws.worker_id = w.id and ws.deleted_at is null
          )`
        );
      }

      const refDate = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : todayIST();
      const monthStart = `${refDate.slice(0, 7)}-01`;
      const monthDaysIn = new Date(Date.UTC(Number(refDate.slice(0, 4)), Number(refDate.slice(5, 7)), 0)).getUTCDate();
      const monthEnd = `${refDate.slice(0, 7)}-${String(monthDaysIn).padStart(2, '0')}`;
      params.push(monthStart, monthEnd);
      const msIdx = params.length - 1;
      const meIdx = params.length;

      const r = await tx.query(
        `select w.id, w.name, w.phone_e164, w.category, w.gang_id, w.joined_on::text as joined_on,
                w.left_on::text as left_on, w.photo_file_id, w.status, w.id_type, w.id_last4,
                w.upi_id, w.ifsc, w.notes, w.rev, w.created_at, w.updated_at,
                coalesce(wb.balance_paise, 0)::bigint as balance_paise,
                (select coalesce(sum(a.units), 0) from attendance a
                 where a.worker_id = w.id and a.org_id = w.org_id and a.work_date between $${msIdx}::date and $${meIdx}::date and a.deleted_at is null) as month_days,
                (select coalesce(sum(a.earned_paise), 0)::bigint from attendance a
                 where a.worker_id = w.id and a.org_id = w.org_id and a.work_date between $${msIdx}::date and $${meIdx}::date and a.deleted_at is null) as month_att_paise,
                (select coalesce(sum(l.amount_paise), 0)::bigint from work_logs l
                 where l.worker_id = w.id and l.org_id = w.org_id and l.counts_for_pay and l.work_date between $${msIdx}::date and $${meIdx}::date and l.deleted_at is null) as month_piece_paise,
                (select max(t.txn_date)::text from transactions t
                 where t.worker_id = w.id and t.org_id = w.org_id and t.type in ('payment', 'advance') and t.deleted_at is null) as last_payment_at,
                (select rh.amount_paise from rate_history rh
                 where rh.worker_id = w.id and rh.deleted_at is null
                 order by rh.effective_from desc, rh.created_at desc limit 1)::bigint as current_rate_paise,
                (select rh.rate_type from rate_history rh
                 where rh.worker_id = w.id and rh.deleted_at is null
                 order by rh.effective_from desc, rh.created_at desc limit 1) as current_rate_type
         from workers w
         left join worker_balance wb on wb.worker_id = w.id
         where ${where.join(' and ')}
         order by w.name asc`,
        params
      );

      let rows = r.rows.map((row) => ({
        ...row,
        balance_paise: canSeeMoney ? Number(row.balance_paise ?? 0) : null,
        month_days: Number(Number(row.month_days ?? 0).toFixed(2)),
        month_earned_paise: canSeeMoney ? Number(row.month_att_paise ?? 0) + Number(row.month_piece_paise ?? 0) : null,
        last_payment_at: row.last_payment_at ?? null,
        current_rate_paise: canSeeMoney && row.current_rate_paise != null ? Number(row.current_rate_paise) : null,
      }));

      if (canSeeMoney && balanceFilter === 'owed') {
        rows = rows.filter((x) => (x.balance_paise ?? 0) > 0);
      } else if (canSeeMoney && balanceFilter === 'advance') {
        rows = rows.filter((x) => (x.balance_paise ?? 0) < 0);
      }

      return rows;
    });

    res.json({ workers });
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/workers (quick or full onboarding + initial rate + optional opening balance) */
router.post(
  '/workers',
  requirePermission('canAddWorker'),
  validateBody(createWorkerSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof createWorkerSchema>;
      const phoneE164 = normalizeIndianPhone(b.phone);
      const effectiveFrom = b.effective_from ?? b.joined_on ?? todayIST();

      const result = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        // Duplicate detection by mobile number within organization (PRD B9)
        const dup = await tx.query<{ id: string; name: string }>(
          `select id, name from workers
           where org_id = $1 and phone_e164 = $2 and deleted_at is null`,
          [req.auth!.orgId, phoneE164]
        );
        if (dup.rows.length > 0) {
          throw AppError.conflict(
            'DUPLICATE_WORKER_PHONE',
            `A worker named "${dup.rows[0].name}" already uses ${phoneE164}.`,
            { existing_worker_id: dup.rows[0].id }
          );
        }

        const workerId = b.id ?? newId();
        const r = await tx.query(
          `insert into workers (
             id, org_id, name, phone_e164, category, gang_id, joined_on, address,
             id_type, id_last4, id_number_enc, upi_id, bank_account_enc, ifsc,
             emergency_name, emergency_phone, notes, created_by, updated_by
           ) values (
             $1, $2, $3, $4, $5::worker_category, $6, $7::date, $8,
             $9, $10, $11, $12, $13, $14,
             $15, $16, $17, $18, $18
           )
           returning id, name, phone_e164, category, gang_id, joined_on::text as joined_on,
                     address, id_type, id_last4, upi_id, ifsc, emergency_name, emergency_phone,
                     notes, status, rev, created_at, updated_at`,
          [
            workerId,
            req.auth!.orgId,
            b.name,
            phoneE164,
            b.category,
            b.gang_id ?? null,
            b.joined_on ?? todayIST(),
            b.address ?? null,
            b.id_type ?? null,
            extractLast4(b.id_number),
            encryptField(b.id_number),
            b.upi_id ?? null,
            encryptField(b.bank_account),
            b.ifsc ?? null,
            b.emergency_name ?? null,
            b.emergency_phone ?? null,
            b.notes ?? null,
            req.auth!.userId,
          ]
        );

        // Initial rate history row
        await tx.query(
          `insert into rate_history (id, org_id, worker_id, effective_from, rate_type, amount_paise, created_by, updated_by)
           values ($1, $2, $3, $4::date, $5, $6, $7, $7)`,
          [newId(), req.auth!.orgId, workerId, effectiveFrom, b.rate_type, b.rate_paise, req.auth!.userId]
        );

        // Assign sites
        for (const siteId of b.site_ids) {
          await tx.query(
            `insert into worker_sites (id, org_id, worker_id, site_id)
             values ($1, $2, $3, $4)
             on conflict do nothing`,
            [newId(), req.auth!.orgId, workerId, siteId]
          );
        }

        // Opening balance ("purani baaki") as a ledger transaction (PRD Rule 3)
        if (b.opening_balance_paise && b.opening_balance_paise !== 0) {
          const direction = b.opening_balance_paise > 0 ? 'credit' : 'debit';
          const absAmt = Math.abs(b.opening_balance_paise);
          await tx.query(
            `insert into transactions (id, org_id, worker_id, site_id, txn_date, type, direction, amount_paise, note, created_by)
             values ($1, $2, $3, $4, $5::date, 'opening', $6, $7, 'Purani baaki', $8)`,
            [
              newId(),
              req.auth!.orgId,
              workerId,
              b.site_ids[0] ?? null,
              effectiveFrom,
              direction,
              absAmt,
              req.auth!.userId,
            ]
          );
        }

        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'worker',
          entityId: workerId,
          action: 'upsert',
          rev: 1,
          data: r.rows[0],
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'worker',
          entityId: workerId,
          action: 'create',
          newValue: { ...r.rows[0], rate_paise: b.rate_paise, opening_balance_paise: b.opening_balance_paise ?? 0 },
        });

        return {
          ...r.rows[0],
          current_rate_paise: b.rate_paise,
          current_rate_type: b.rate_type,
          balance_paise: b.opening_balance_paise ?? 0,
        };
      });

      res.status(201).json({ worker: result });
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/workers/:id — SEC-05: enforce munshi worker access + hide sensitive payout fields */
router.get('/workers/:id', validateUuidParam('id'), async (req, res, next) => {
  try {
    const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;
    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      if (req.auth!.role === 'munshi') {
        const ok = await isUserAssignedToWorker(tx, req.auth!.orgId, req.auth!.userId, String(req.params.id));
        if (!ok) throw AppError.forbidden('WORKER_NOT_ASSIGNED', 'You are not assigned to this worker.');
      }
      const r = await tx.query(
        `select w.id, w.name, w.phone_e164, w.category, w.gang_id, w.joined_on::text as joined_on,
                w.left_on::text as left_on, w.photo_file_id, w.address, w.id_type, w.id_last4,
                w.upi_id, w.ifsc, w.emergency_name, w.emergency_phone, w.notes, w.status, w.rev,
                w.created_at, w.updated_at,
                coalesce(wb.balance_paise, 0)::bigint as balance_paise
         from workers w
         left join worker_balance wb on wb.worker_id = w.id
         where w.id = $1 and w.org_id = $2 and w.deleted_at is null`,
        [req.params.id, req.auth!.orgId]
      );
      if (!r.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found');
      const sites = await tx.query(
        `select s.id, s.name from worker_sites ws
         join sites s on s.id = ws.site_id
         where ws.worker_id = $1 and ws.org_id = $2 and ws.deleted_at is null and s.deleted_at is null`,
        [req.params.id, req.auth!.orgId]
      );
      const wRow = r.rows[0];
      return {
        worker: {
          ...wRow,
          balance_paise: canSeeMoney ? Number(wRow.balance_paise ?? 0) : null,
          upi_id: canSeeMoney ? wRow.upi_id : null,
          ifsc: canSeeMoney ? wRow.ifsc : null,
          id_last4: canSeeMoney ? wRow.id_last4 : null,
          id_type: canSeeMoney ? wRow.id_type : null,
        },
        sites: sites.rows,
      };
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

/** PATCH /api/v1/workers/:id */
router.patch(
  '/workers/:id',
  requirePermission('canAddWorker'),
  validateBody(patchWorkerSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof patchWorkerSchema>;
      const phoneE164 = b.phone ? normalizeIndianPhone(b.phone) : null;

      const worker = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const cur = await tx.query(
          `select * from workers where id = $1 and org_id = $2 and deleted_at is null`,
          [req.params.id, req.auth!.orgId]
        );
        if (!cur.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found');

        if (phoneE164 && phoneE164 !== cur.rows[0].phone_e164) {
          const dup = await tx.query<{ id: string; name: string }>(
            `select id, name from workers
             where org_id = $1 and phone_e164 = $2 and id <> $3 and deleted_at is null`,
            [req.auth!.orgId, phoneE164, req.params.id]
          );
          if (dup.rows.length > 0) {
            throw AppError.conflict(
              'DUPLICATE_WORKER_PHONE',
              `A worker named "${dup.rows[0].name}" already uses ${phoneE164}.`,
              { existing_worker_id: dup.rows[0].id }
            );
          }
        }

        const r = await tx.query(
          `update workers
           set name = coalesce($1, name),
               phone_e164 = coalesce($2, phone_e164),
               category = coalesce($3::worker_category, category),
               gang_id = case when $4::boolean then $5::uuid else gang_id end,
               joined_on = case when $6::boolean then $7::date else joined_on end,
               left_on = case when $8::boolean then $9::date else left_on end,
               address = case when $10::boolean then $11 else address end,
               id_type = case when $12::boolean then $13 else id_type end,
               id_last4 = case when $14::boolean then $15 else id_last4 end,
               id_number_enc = case when $14::boolean then $16 else id_number_enc end,
               upi_id = case when $17::boolean then $18 else upi_id end,
               bank_account_enc = case when $19::boolean then $20 else bank_account_enc end,
               ifsc = case when $21::boolean then $22 else ifsc end,
               emergency_name = case when $23::boolean then $24 else emergency_name end,
               emergency_phone = case when $25::boolean then $26 else emergency_phone end,
               notes = case when $27::boolean then $28 else notes end,
               status = coalesce($29, status),
               rev = rev + 1,
               updated_by = $30,
               updated_at = now()
           where id = $31 and org_id = $32
           returning id, name, phone_e164, category, gang_id, joined_on::text as joined_on,
                     left_on::text as left_on, address, id_type, id_last4, upi_id, ifsc,
                     emergency_name, emergency_phone, notes, status, rev, updated_at`,
          [
            b.name ?? null,
            phoneE164,
            b.category ?? null,
            b.gang_id !== undefined,
            b.gang_id ?? null,
            b.joined_on !== undefined,
            b.joined_on ?? null,
            b.left_on !== undefined,
            b.left_on ?? null,
            b.address !== undefined,
            b.address ?? null,
            b.id_type !== undefined,
            b.id_type ?? null,
            b.id_number !== undefined,
            extractLast4(b.id_number),
            encryptField(b.id_number),
            b.upi_id !== undefined,
            b.upi_id ?? null,
            b.bank_account !== undefined,
            encryptField(b.bank_account),
            b.ifsc !== undefined,
            b.ifsc ?? null,
            b.emergency_name !== undefined,
            b.emergency_name ?? null,
            b.emergency_phone !== undefined,
            b.emergency_phone ?? null,
            b.notes !== undefined,
            b.notes ?? null,
            b.status ?? null,
            req.auth!.userId,
            req.params.id,
            req.auth!.orgId,
          ]
        );
        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'worker',
          entityId: r.rows[0].id,
          action: 'upsert',
          rev: r.rows[0].rev,
          data: r.rows[0],
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'worker',
          entityId: r.rows[0].id,
          action: 'update',
          newValue: r.rows[0],
        });
        return r.rows[0];
      });
      res.json({ worker });
    } catch (err) {
      next(err);
    }
  }
);

/** DELETE /api/v1/workers/:id (soft delete / archive, owner only) */
router.delete(
  '/workers/:id',
  requirePermission('canSoftDelete'),
  async (req, res, next) => {
    try {
      await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const r = await tx.query(
          `update workers set deleted_at = now(), status = 'archived', rev = rev + 1, updated_by = $1, updated_at = now()
           where id = $2 and org_id = $3 and deleted_at is null
           returning id, rev`,
          [req.auth!.userId, req.params.id, req.auth!.orgId]
        );
        if (!r.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found');
        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'worker',
          entityId: r.rows[0].id,
          action: 'delete',
          rev: r.rows[0].rev,
          data: { id: r.rows[0].id, deleted: true },
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'worker',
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

/** POST /api/v1/workers/:id/restore */
router.post(
  '/workers/:id/restore',
  requirePermission('canSoftDelete'),
  async (req, res, next) => {
    try {
      const worker = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const r = await tx.query(
          `update workers set deleted_at = null, status = 'active', rev = rev + 1, updated_by = $1, updated_at = now()
           where id = $2 and org_id = $3
           returning id, name, phone_e164, category, status, rev`,
          [req.auth!.userId, req.params.id, req.auth!.orgId]
        );
        if (!r.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found');
        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'worker',
          entityId: r.rows[0].id,
          action: 'upsert',
          rev: r.rows[0].rev,
          data: r.rows[0],
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'worker',
          entityId: r.rows[0].id,
          action: 'restore',
        });
        return r.rows[0];
      });
      res.json({ worker });
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/workers/:id/balance */
router.get(
  '/workers/:id/balance',
  requirePermission('canViewRatesAndBalances'),
  async (req, res, next) => {
    try {
      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const r = await tx.query(
          `select attendance_earned_paise, piece_earned_paise, txn_net_paise, balance_paise
           from worker_balance
           where worker_id = $1 and org_id = $2`,
          [req.params.id, req.auth!.orgId]
        );
        if (!r.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found');
        const row = r.rows[0];
        return {
          worker_id: req.params.id,
          attendance_earned_paise: Number(row.attendance_earned_paise),
          piece_earned_paise: Number(row.piece_earned_paise),
          txn_net_paise: Number(row.txn_net_paise),
          balance_paise: Number(row.balance_paise),
        };
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/workers/:id/rates */
router.get(
  '/workers/:id/rates',
  requirePermission('canViewRatesAndBalances'),
  async (req, res, next) => {
    try {
      const rates = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const r = await tx.query(
          `select id, worker_id, effective_from::text as effective_from, rate_type, amount_paise, ot_rate_paise, rev, created_at
           from rate_history
           where worker_id = $1 and org_id = $2 and deleted_at is null
           order by effective_from desc, created_at desc`,
          [req.params.id, req.auth!.orgId]
        );
        return r.rows.map((x) => ({
          ...x,
          amount_paise: Number(x.amount_paise),
          ot_rate_paise: x.ot_rate_paise != null ? Number(x.ot_rate_paise) : null,
        }));
      });
      res.json({ rates });
    } catch (err) {
      next(err);
    }
  }
);

/** POST /api/v1/workers/:id/rates (adds a new effective-from rate; NEVER rewrites past rows) */
router.post(
  '/workers/:id/rates',
  requirePermission('canAddWorker'),
  validateBody(addRateSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof addRateSchema>;
      const rate = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const w = await tx.query(`select 1 from workers where id = $1 and org_id = $2 and deleted_at is null`, [
          req.params.id,
          req.auth!.orgId,
        ]);
        if (!w.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found');

        const id = b.id ?? newId();
        const r = await tx.query(
          `insert into rate_history (id, org_id, worker_id, effective_from, rate_type, amount_paise, ot_rate_paise, created_by, updated_by)
           values ($1, $2, $3, $4::date, $5, $6, $7, $8, $8)
           returning id, worker_id, effective_from::text as effective_from, rate_type, amount_paise, ot_rate_paise, rev`,
          [
            id,
            req.auth!.orgId,
            req.params.id,
            b.effective_from,
            b.rate_type,
            b.amount_paise,
            b.ot_rate_paise ?? null,
            req.auth!.userId,
          ]
        );
        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'rate_history',
          entityId: id,
          action: 'upsert',
          rev: 1,
          data: r.rows[0],
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'rate_history',
          entityId: id,
          action: 'create',
          newValue: r.rows[0],
        });
        return {
          ...r.rows[0],
          amount_paise: Number(r.rows[0].amount_paise),
          ot_rate_paise: r.rows[0].ot_rate_paise != null ? Number(r.rows[0].ot_rate_paise) : null,
        };
      });
      res.status(201).json({ rate });
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/gangs */
router.get('/gangs', async (req, res, next) => {
  try {
    const gangs = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const r = await tx.query(
        `select g.*, w.name as leader_name
         from gangs g
         left join workers w on w.id = g.leader_worker_id
         where g.org_id = $1 and g.deleted_at is null
         order by g.name asc`,
        [req.auth!.orgId]
      );
      return r.rows;
    });
    res.json({ gangs });
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/gangs */
router.post(
  '/gangs',
  requirePermission('canAddWorker'),
  validateBody(gangSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof gangSchema>;
      const gang = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const id = b.id ?? newId();
        const r = await tx.query(
          `insert into gangs (id, org_id, name, leader_worker_id, pay_through_leader, created_by, updated_by)
           values ($1, $2, $3, $4, $5, $6, $6)
           returning *`,
          [id, req.auth!.orgId, b.name, b.leader_worker_id ?? null, b.pay_through_leader, req.auth!.userId]
        );
        return r.rows[0];
      });
      res.status(201).json({ gang });
    } catch (err) {
      next(err);
    }
  }
);

/** PATCH /api/v1/gangs/:id */
router.patch(
  '/gangs/:id',
  requirePermission('canAddWorker'),
  validateBody(gangSchema.partial()),
  async (req, res, next) => {
    try {
      const b = req.body as Partial<z.infer<typeof gangSchema>>;
      const gang = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const r = await tx.query(
          `update gangs
           set name = coalesce($1, name),
               leader_worker_id = case when $2::boolean then $3::uuid else leader_worker_id end,
               pay_through_leader = coalesce($4, pay_through_leader),
               rev = rev + 1,
               updated_by = $5,
               updated_at = now()
           where id = $6 and org_id = $7 and deleted_at is null
           returning *`,
          [
            b.name ?? null,
            b.leader_worker_id !== undefined,
            b.leader_worker_id ?? null,
            b.pay_through_leader ?? null,
            req.auth!.userId,
            req.params.id,
            req.auth!.orgId,
          ]
        );
        if (!r.rows[0]) throw AppError.notFound('GANG_NOT_FOUND', 'Gang not found');
        return r.rows[0];
      });
      res.json({ gang });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
