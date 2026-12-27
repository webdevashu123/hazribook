import { Router } from 'express';
import { z } from 'zod';
import { acquireTxLock, withOrgTransaction, recordAuditLog, recordChangeLog } from '../../db/context';
import { requireAuth, requirePermission } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { summarizeWorkerPeriod } from '../../calc/engine';
import { newId } from '../../lib/crypto';
import { AppError } from '../../lib/errors';

const router = Router();
router.use('/settlements', requireAuth, requirePermission('canManageSettlements'));

const periodSchema = z.object({
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  site_id: z.string().uuid().optional(),
  notes: z.string().max(400).optional(),
});

const closeSchema = z.object({
  mark_all_paid: z.boolean().default(false),
  mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'other']).default('cash'),
});

const batchPaymentsSchema = z.object({
  payments: z.array(
    z.object({
      worker_id: z.string().uuid(),
      amount_paise: z.number().int().positive(),
      mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'other']).default('cash'),
      txn_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      note: z.string().max(300).optional(),
    })
  ).min(1),
});

const reopenSchema = z.object({
  reason: z.string().trim().min(3, 'Reason is required to reopen a closed settlement').max(300),
});

async function computeSettlementPreview(
  tx: Parameters<Parameters<typeof withOrgTransaction>[1]>[0],
  orgId: string,
  periodStart: string,
  periodEnd: string,
  siteId?: string
) {
  if (periodEnd < periodStart) {
    throw AppError.badRequest('INVALID_PERIOD', 'period_end must be on or after period_start.');
  }

  const wParams: unknown[] = [orgId];
  const wWhere = ['w.org_id = $1', 'w.deleted_at is null'];
  if (siteId) {
    wParams.push(siteId);
    wWhere.push(
      `exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $${wParams.length} and ws.deleted_at is null)`
    );
  }
  const workersRes = await tx.query<{ id: string; name: string; category: string }>(
    `select w.id, w.name, w.category from workers w where ${wWhere.join(' and ')} order by w.name asc`,
    wParams
  );

  const workerIds = workersRes.rows.map((w) => w.id);
  if (workerIds.length === 0) {
    return {
      period_start: periodStart,
      period_end: periodEnd,
      worker_count: 0,
      total_payable_paise: 0,
      lines: [],
    };
  }

  // Batched SQL queries (6 total instead of 6*N!) — eliminates N+1 timeout risk
  const [prevAttRes, prevPieceRes, prevTxnRes, curAttRes, curPieceRes, curTxnRes] = await Promise.all([
    tx.query<{ worker_id: string; s: string }>(
      `select worker_id, coalesce(sum(earned_paise), 0)::bigint as s from attendance
       where org_id = $1 and worker_id = any($2::uuid[]) and work_date < $3::date and deleted_at is null
       group by worker_id`,
      [orgId, workerIds, periodStart]
    ),
    tx.query<{ worker_id: string; s: string }>(
      `select worker_id, coalesce(sum(amount_paise), 0)::bigint as s from work_logs
       where org_id = $1 and worker_id = any($2::uuid[]) and counts_for_pay and work_date < $3::date and deleted_at is null
       group by worker_id`,
      [orgId, workerIds, periodStart]
    ),
    tx.query<{ worker_id: string; s: string }>(
      `select worker_id, coalesce(sum(case when direction = 'credit' then amount_paise else -amount_paise end), 0)::bigint as s
       from transactions
       where org_id = $1 and worker_id = any($2::uuid[]) and txn_date < $3::date and deleted_at is null
       group by worker_id`,
      [orgId, workerIds, periodStart]
    ),
    tx.query<{ worker_id: string; earned_paise: string }>(
      `select worker_id, earned_paise from attendance
       where org_id = $1 and worker_id = any($2::uuid[]) and work_date between $3::date and $4::date and deleted_at is null`,
      [orgId, workerIds, periodStart, periodEnd]
    ),
    tx.query<{ worker_id: string; amount_paise: string }>(
      `select worker_id, amount_paise from work_logs
       where org_id = $1 and worker_id = any($2::uuid[]) and counts_for_pay and work_date between $3::date and $4::date and deleted_at is null`,
      [orgId, workerIds, periodStart, periodEnd]
    ),
    tx.query<{ worker_id: string; type: any; direction: any; amount_paise: string }>(
      `select t.worker_id, t.type, t.direction, t.amount_paise from transactions t
       where t.org_id = $1 and t.worker_id = any($2::uuid[]) and t.txn_date between $3::date and $4::date and t.deleted_at is null
         and t.type <> 'reversal'
         and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)`,
      [orgId, workerIds, periodStart, periodEnd]
    ),
  ]);

  const openingMap = new Map<string, number>();
  for (const r of prevAttRes.rows) openingMap.set(r.worker_id, (openingMap.get(r.worker_id) ?? 0) + Number(r.s));
  for (const r of prevPieceRes.rows) openingMap.set(r.worker_id, (openingMap.get(r.worker_id) ?? 0) + Number(r.s));
  for (const r of prevTxnRes.rows) openingMap.set(r.worker_id, (openingMap.get(r.worker_id) ?? 0) + Number(r.s));

  const attMap = new Map<string, Array<{ earnedPaise: number }>>();
  for (const r of curAttRes.rows) {
    const arr = attMap.get(r.worker_id) ?? [];
    arr.push({ earnedPaise: Number(r.earned_paise) });
    attMap.set(r.worker_id, arr);
  }
  const pieceMap = new Map<string, number[]>();
  for (const r of curPieceRes.rows) {
    const arr = pieceMap.get(r.worker_id) ?? [];
    arr.push(Number(r.amount_paise));
    pieceMap.set(r.worker_id, arr);
  }
  const txnMap = new Map<string, Array<{ type: any; direction: any; amountPaise: number }>>();
  for (const r of curTxnRes.rows) {
    const arr = txnMap.get(r.worker_id) ?? [];
    arr.push({ type: r.type, direction: r.direction, amountPaise: Number(r.amount_paise) });
    txnMap.set(r.worker_id, arr);
  }

  const lines = [];
  let totalPayablePaise = 0;

  for (const w of workersRes.rows) {
    const summary = summarizeWorkerPeriod({
      openingPaise: openingMap.get(w.id) ?? 0,
      attendanceRows: attMap.get(w.id) ?? [],
      pieceEarningsPaise: pieceMap.get(w.id) ?? [],
      transactions: txnMap.get(w.id) ?? [],
    });

    totalPayablePaise += summary.payablePaise;
    lines.push({
      worker_id: w.id,
      worker_name: w.name,
      category: w.category,
      opening_paise: summary.openingPaise + summary.periodOpeningTxnPaise,
      prior_opening_paise: summary.openingPaise,
      period_opening_txn_paise: summary.periodOpeningTxnPaise,
      attendance_earned_paise: summary.attendanceEarnedPaise,
      piece_earned_paise: summary.pieceEarnedPaise,
      earned_paise: summary.earnedPaise,
      bonus_paise: summary.bonusPaise,
      advances_paise: summary.advancesPaise,
      payments_paise: summary.paidPaise,
      deductions_paise: summary.deductionsPaise,
      reversals_net_paise: summary.reversalsNetPaise,
      payable_paise: summary.payablePaise,
    });
  }

  return {
    period_start: periodStart,
    period_end: periodEnd,
    worker_count: lines.length,
    total_payable_paise: totalPayablePaise,
    lines,
  };
}

/** POST /api/v1/settlements/preview */
router.post('/settlements/preview', validateBody(periodSchema), async (req, res, next) => {
  try {
    const b = req.body as z.infer<typeof periodSchema>;
    const preview = await withOrgTransaction(req.auth!.orgId, (tx) =>
      computeSettlementPreview(tx, req.auth!.orgId, b.period_start, b.period_end, b.site_id)
    );
    res.json(preview);
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/settlements */
router.post('/settlements', validateBody(periodSchema), async (req, res, next) => {
  try {
    const b = req.body as z.infer<typeof periodSchema>;
    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const preview = await computeSettlementPreview(
        tx,
        req.auth!.orgId,
        b.period_start,
        b.period_end,
        b.site_id
      );

      const settlementId = newId();
      const sRes = await tx.query(
        `insert into settlements (id, org_id, period_start, period_end, status, notes, created_by, updated_by)
         values ($1, $2, $3::date, $4::date, 'open', $5, $6, $6)
         returning id, period_start::text as period_start, period_end::text as period_end, status, notes, created_at`,
        [settlementId, req.auth!.orgId, b.period_start, b.period_end, b.notes ?? null, req.auth!.userId]
      );

      for (const l of preview.lines) {
        await tx.query(
          `insert into settlement_lines (
             id, org_id, settlement_id, worker_id, opening_paise, earned_paise,
             bonus_paise, advances_paise, payments_paise, deductions_paise, payable_paise, paid_paise
           ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0)`,
          [
            newId(),
            req.auth!.orgId,
            settlementId,
            l.worker_id,
            l.opening_paise,
            l.earned_paise,
            l.bonus_paise,
            l.advances_paise,
            l.payments_paise,
            l.deductions_paise,
            l.payable_paise,
          ]
        );
      }

      await recordAuditLog(tx, {
        orgId: req.auth!.orgId,
        actorUserId: req.auth!.userId,
        entity: 'settlement',
        entityId: settlementId,
        action: 'create',
        newValue: { period_start: b.period_start, period_end: b.period_end, worker_count: preview.worker_count },
      });

      return { settlement: sRes.rows[0], lines: preview.lines };
    });

    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/settlements/:id/close (optionally marks all payable paid + locks period!) */
router.post('/settlements/:id/close', validateBody(closeSchema), async (req, res, next) => {
  try {
    const b = req.body as z.infer<typeof closeSchema>;
    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const sRes = await tx.query<{ id: string; period_start: string; period_end: string; status: string }>(
        `select id, period_start::text as period_start, period_end::text as period_end, status
         from settlements where id = $1 and org_id = $2 and deleted_at is null`,
        [req.params.id, req.auth!.orgId]
      );
      const settlement = sRes.rows[0];
      if (!settlement) throw AppError.notFound('SETTLEMENT_NOT_FOUND', 'Settlement not found');
      if (settlement.status === 'closed') {
        throw AppError.conflict('ALREADY_CLOSED', 'Settlement period is already closed.');
      }
      await acquireTxLock(tx, `settlement:${req.auth!.orgId}`);

      let autoPaymentsCreated = 0;
      if (b.mark_all_paid) {
        const linesRes = await tx.query<{ id: string; worker_id: string; payable_paise: string }>(
          `select id, worker_id, payable_paise from settlement_lines where settlement_id = $1 and org_id = $2`,
          [settlement.id, req.auth!.orgId]
        );
        for (const l of linesRes.rows) {
          const payable = Number(l.payable_paise);
          if (payable > 0) {
            const txnId = newId();
            const txnIns = await tx.query(
              `insert into transactions (
                 id, org_id, worker_id, txn_date, type, direction, amount_paise, mode, note, settlement_id, created_by
               ) values ($1, $2, $3, $4::date, 'payment', 'debit', $5, $6, $7, $8, $9)
               returning *`,
              [
                txnId,
                req.auth!.orgId,
                l.worker_id,
                settlement.period_end,
                payable,
                b.mode,
                `Final settlement (${settlement.period_start} to ${settlement.period_end})`,
                settlement.id,
                req.auth!.userId,
              ]
            );
            await tx.query(`update settlement_lines set paid_paise = $1 where id = $2`, [payable, l.id]);
            await recordChangeLog(tx, {
              orgId: req.auth!.orgId,
              entity: 'transaction',
              entityId: txnId,
              action: 'upsert',
              rev: 1,
              data: txnIns.rows[0],
            });
            autoPaymentsCreated++;
          }
        }
      }

      // Lock all attendance & transactions inside the closed period
      const attLock = await tx.query(
        `update attendance set state = 'locked', settlement_id = $1, rev = rev + 1, updated_at = now()
         where org_id = $2 and work_date between $3::date and $4::date and deleted_at is null`,
        [settlement.id, req.auth!.orgId, settlement.period_start, settlement.period_end]
      );
      await tx.query(
        `update transactions set settlement_id = $1
         where org_id = $2 and txn_date between $3::date and $4::date and settlement_id is null and deleted_at is null`,
        [settlement.id, req.auth!.orgId, settlement.period_start, settlement.period_end]
      );
      await tx.query(
        `update work_logs set settlement_id = $1
         where org_id = $2 and work_date between $3::date and $4::date and settlement_id is null and deleted_at is null`,
        [settlement.id, req.auth!.orgId, settlement.period_start, settlement.period_end]
      );

      const closed = await tx.query(
        `update settlements set status = 'closed', closed_by = $1, closed_at = now(), rev = rev + 1, updated_at = now()
         where id = $2 and org_id = $3
         returning id, period_start::text as period_start, period_end::text as period_end, status, closed_at`,
        [req.auth!.userId, settlement.id, req.auth!.orgId]
      );

      await recordAuditLog(tx, {
        orgId: req.auth!.orgId,
        actorUserId: req.auth!.userId,
        entity: 'settlement',
        entityId: settlement.id,
        action: 'close',
        newValue: { locked_attendance_rows: attLock.rowCount, auto_payments_created: autoPaymentsCreated },
      });

      return {
        settlement: closed.rows[0],
        locked_attendance_rows: attLock.rowCount,
        auto_payments_created: autoPaymentsCreated,
      };
    });

    res.json(data);
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/settlements/:id/payments (B6: batch payments linked to settlement) */
router.post('/settlements/:id/payments', validateBody(batchPaymentsSchema), async (req, res, next) => {
  try {
    const b = req.body as z.infer<typeof batchPaymentsSchema>;
    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const sRes = await tx.query<{ id: string; period_start: string; period_end: string; status: string }>(
        `select id, period_start::text as period_start, period_end::text as period_end, status
         from settlements where id = $1 and org_id = $2 and deleted_at is null`,
        [req.params.id, req.auth!.orgId]
      );
      const settlement = sRes.rows[0];
      if (!settlement) throw AppError.notFound('SETTLEMENT_NOT_FOUND', 'Settlement not found');
      if (settlement.status === 'closed') {
        throw AppError.conflict('ALREADY_CLOSED', 'Reopen this settlement before adding batch payments.');
      }

      const created: any[] = [];
      for (const p of b.payments) {
        const wCheck = await tx.query(`select 1 from workers where id = $1 and org_id = $2 and deleted_at is null`, [
          p.worker_id,
          req.auth!.orgId,
        ]);
        if (!wCheck.rows[0]) {
          throw AppError.notFound('WORKER_NOT_FOUND', 'Worker does not belong to this organization.');
        }
        const txnId = newId();
        const txnDate = p.txn_date ?? settlement.period_end;
        const ins = await tx.query(
          `insert into transactions (
             id, org_id, worker_id, txn_date, type, direction, amount_paise, mode, note, settlement_id, created_by, updated_by
           ) values ($1, $2, $3, $4::date, 'payment', 'debit', $5, $6, $7, $8, $9, $9)
           returning id, worker_id, txn_date::text as txn_date, type, direction, amount_paise, mode, note`,
          [
            txnId,
            req.auth!.orgId,
            p.worker_id,
            txnDate,
            p.amount_paise,
            p.mode,
            p.note ?? `Settlement payment (${settlement.period_start} to ${settlement.period_end})`,
            settlement.id,
            req.auth!.userId,
          ]
        );
        await tx.query(
          `update settlement_lines
           set paid_paise = paid_paise + $1
           where settlement_id = $2 and worker_id = $3 and org_id = $4`,
          [p.amount_paise, settlement.id, p.worker_id, req.auth!.orgId]
        );
        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'transaction',
          entityId: txnId,
          action: 'upsert',
          rev: 1,
          data: ins.rows[0],
        });
        created.push({ ...ins.rows[0], amount_paise: Number(ins.rows[0].amount_paise) });
      }

      await recordAuditLog(tx, {
        orgId: req.auth!.orgId,
        actorUserId: req.auth!.userId,
        entity: 'settlement',
        entityId: settlement.id,
        action: 'update',
        reason: 'batch_payments',
        newValue: { count: created.length, total_paise: created.reduce((s, x) => s + x.amount_paise, 0) },
      });

      return { created, count: created.length };
    });
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/settlements/:id/reopen (B6: owner-only reopen with audit log) */
router.post(
  '/settlements/:id/reopen',
  requirePermission('canEditLockedEntries'),
  validateBody(reopenSchema),
  async (req, res, next) => {
    try {
      const { reason } = req.body as z.infer<typeof reopenSchema>;
      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const sRes = await tx.query<{ id: string; status: string }>(
          `select id, status from settlements where id = $1 and org_id = $2 and deleted_at is null`,
          [req.params.id, req.auth!.orgId]
        );
        const settlement = sRes.rows[0];
        if (!settlement) throw AppError.notFound('SETTLEMENT_NOT_FOUND', 'Settlement not found');
        if (settlement.status !== 'closed') {
          throw AppError.conflict('NOT_CLOSED', 'Settlement is already open.');
        }

        const attUnlock = await tx.query(
          `update attendance set state = 'open', settlement_id = null, rev = rev + 1, updated_at = now()
           where org_id = $1 and settlement_id = $2 and deleted_at is null`,
          [req.auth!.orgId, settlement.id]
        );
        await tx.query(
          `update transactions set settlement_id = null
           where org_id = $1 and settlement_id = $2 and deleted_at is null`,
          [req.auth!.orgId, settlement.id]
        );
        await tx.query(
          `update work_logs set settlement_id = null
           where org_id = $1 and settlement_id = $2 and deleted_at is null`,
          [req.auth!.orgId, settlement.id]
        );

        const opened = await tx.query(
          `update settlements set status = 'open', closed_by = null, closed_at = null, rev = rev + 1, updated_at = now()
           where id = $1 and org_id = $2
           returning id, period_start::text as period_start, period_end::text as period_end, status`,
          [settlement.id, req.auth!.orgId]
        );

        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'settlement',
          entityId: settlement.id,
          action: 'update',
          reason: `reopen: ${reason}`,
          newValue: { unlocked_attendance_rows: attUnlock.rowCount },
        });

        return { settlement: opened.rows[0], unlocked_attendance_rows: attUnlock.rowCount };
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/settlements */
router.get('/settlements', async (req, res, next) => {
  try {
    const rows = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const r = await tx.query(
        `select s.id, s.period_start::text as period_start, s.period_end::text as period_end,
                s.status, s.notes, s.closed_at, s.created_at,
                (select count(*)::int from settlement_lines sl where sl.settlement_id = s.id) as worker_count,
                coalesce((select sum(sl.payable_paise) from settlement_lines sl where sl.settlement_id = s.id), 0)::bigint as total_payable_paise
         from settlements s
         where s.org_id = $1 and s.deleted_at is null
         order by s.period_end desc, s.created_at desc`,
        [req.auth!.orgId]
      );
      return r.rows.map((x) => ({ ...x, total_payable_paise: Number(x.total_payable_paise) }));
    });
    res.json({ settlements: rows });
  } catch (err) {
    next(err);
  }
});

/** GET /api/v1/settlements/:id */
router.get('/settlements/:id', async (req, res, next) => {
  try {
    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const sRes = await tx.query(
        `select id, period_start::text as period_start, period_end::text as period_end,
                status, notes, closed_by, closed_at, created_at
         from settlements where id = $1 and org_id = $2 and deleted_at is null`,
        [req.params.id, req.auth!.orgId]
      );
      if (!sRes.rows[0]) throw AppError.notFound('SETTLEMENT_NOT_FOUND', 'Settlement not found');
      const linesRes = await tx.query(
        `select sl.*, w.name as worker_name, w.category
         from settlement_lines sl join workers w on w.id = sl.worker_id
         where sl.settlement_id = $1 and sl.org_id = $2
         order by w.name asc`,
        [req.params.id, req.auth!.orgId]
      );
      return {
        settlement: sRes.rows[0],
        lines: linesRes.rows.map((l) => ({
          ...l,
          opening_paise: Number(l.opening_paise),
          earned_paise: Number(l.earned_paise),
          bonus_paise: Number(l.bonus_paise),
          advances_paise: Number(l.advances_paise),
          payments_paise: Number(l.payments_paise),
          deductions_paise: Number(l.deductions_paise),
          payable_paise: Number(l.payable_paise),
          paid_paise: Number(l.paid_paise),
        })),
      };
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
