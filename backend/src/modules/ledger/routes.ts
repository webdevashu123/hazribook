import { Router } from 'express';
import { z } from 'zod';
import {
  acquireTxLock,
  withOrgTransaction,
  findClosedSettlementForDate,
  recordAuditLog,
  recordChangeLog,
} from '../../db/context';
import { requireAuth, requirePermission } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { getDefaultTxnDirection } from '../../calc/engine';
import { newId } from '../../lib/crypto';
import { todayIST, toISODateString } from '../../lib/dates';
import { AppError } from '../../lib/errors';

const router = Router();
router.use(requireAuth);

const createTxnSchema = z.object({
  id: z.string().uuid().optional(),
  worker_id: z.string().uuid(),
  site_id: z.string().uuid().nullable().optional(),
  txn_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(['advance', 'payment', 'deduction', 'bonus', 'opening']),
  direction: z.enum(['credit', 'debit']).optional(),
  amount_paise: z.number().int().positive(),
  mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'other']).nullable().optional(),
  note: z.string().max(400).optional(),
  confirm_overpay: z.boolean().optional(),
});

const reverseSchema = z.object({
  reason: z.string().trim().min(1, 'Reason is required for reversal').max(300),
});

const editTxnSchema = z.object({
  worker_id: z.string().uuid().optional(),
  site_id: z.string().uuid().nullable().optional(),
  txn_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  type: z.enum(['advance', 'payment', 'deduction', 'bonus']).optional(),
  amount_paise: z.number().int().positive().optional(),
  mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'other']).nullable().optional(),
  note: z.string().max(400).nullable().optional(),
  reason: z.string().trim().max(300).optional(),
});

/** GET /api/v1/transactions?worker=&type=&from=&to= */
router.get(
  '/transactions',
  requirePermission('canViewRatesAndBalances'),
  async (req, res, next) => {
    try {
      const workerId = typeof req.query.worker === 'string' ? req.query.worker.trim() : '';
      const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
      const fromDate = typeof req.query.from === 'string' ? req.query.from.trim() : '';
      const toDate = typeof req.query.to === 'string' ? req.query.to.trim() : '';

      const rows = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const params: unknown[] = [req.auth!.orgId];
        const where: string[] = ['t.org_id = $1', 't.deleted_at is null'];
        if (workerId) {
          params.push(workerId);
          where.push(`t.worker_id = $${params.length}`);
        }
        if (type) {
          params.push(type);
          where.push(`t.type = $${params.length}::txn_type`);
        }
        if (fromDate) {
          params.push(fromDate);
          where.push(`t.txn_date >= $${params.length}::date`);
        }
        if (toDate) {
          params.push(toDate);
          where.push(`t.txn_date <= $${params.length}::date`);
        }

        const r = await tx.query(
          `select t.id, t.worker_id, w.name as worker_name, t.site_id, t.txn_date::text as txn_date,
                  t.type, t.direction, t.amount_paise, t.mode, t.note, t.reverses_txn_id,
                  t.settlement_id, t.created_by, t.created_at,
                  exists(select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null) as is_reversed
           from transactions t
           join workers w on w.id = t.worker_id
           where ${where.join(' and ')}
           order by t.txn_date desc, t.created_at desc`,
          params
        );
        return r.rows.map((x) => ({ ...x, amount_paise: Number(x.amount_paise) }));
      });
      res.json({ transactions: rows });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/v1/transactions
 * Append-only ledger entry (PRD Section 9 & 11). Never overwrites existing rows.
 */
router.post(
  '/transactions',
  requirePermission('canRecordMoney'),
  validateBody(createTxnSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof createTxnSchema>;
      const result = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        if (b.txn_date > todayIST()) {
          throw AppError.unprocessable('FUTURE_DATE_NOT_ALLOWED', 'Cannot record a transaction for a future date.');
        }
        const w = await tx.query<{ id: string }>(
          `select id from workers where id = $1 and org_id = $2 and deleted_at is null`,
          [b.worker_id, req.auth!.orgId]
        );
        if (!w.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found');
        if (b.site_id) {
          const s = await tx.query<{ id: string }>(
            `select id from sites where id = $1 and org_id = $2 and deleted_at is null`,
            [b.site_id, req.auth!.orgId]
          );
          if (!s.rows[0]) throw AppError.notFound('SITE_NOT_FOUND', 'Site not found');
        }

        await acquireTxLock(tx, `period:${req.auth!.orgId}:${b.txn_date}`);
        const locked = await findClosedSettlementForDate(tx, req.auth!.orgId, b.txn_date);
        if (locked) {
          throw AppError.conflict(
            'PERIOD_LOCKED',
            'Transaction date falls inside a closed settlement.'
          );
        }

        const direction =
          b.type === 'opening' && b.direction
            ? b.direction
            : getDefaultTxnDirection(b.type);

        // Current balance before saving
        const balBeforeRes = await tx.query<{ balance_paise: string }>(
          `select balance_paise from worker_balance where worker_id = $1 and org_id = $2`,
          [b.worker_id, req.auth!.orgId]
        );
        const balanceBefore = Number(balBeforeRes.rows[0]?.balance_paise ?? 0);
        const id = b.id ?? newId();

        const r = await tx.query(
          `insert into transactions (
             id, org_id, worker_id, site_id, txn_date, type, direction,
             amount_paise, mode, note, created_by, updated_by
           ) values ($1, $2, $3, $4, $5::date, $6::txn_type, $7, $8, $9, $10, $11, $11)
           returning id, worker_id, site_id, txn_date::text as txn_date, type, direction,
                     amount_paise, mode, note, created_by, rev, created_at`,
          [
            id,
            req.auth!.orgId,
            b.worker_id,
            b.site_id ?? null,
            b.txn_date,
            b.type,
            direction,
            b.amount_paise,
            b.mode ?? null,
            b.note ?? null,
            req.auth!.userId,
          ]
        );

        const row = { ...r.rows[0], amount_paise: Number(r.rows[0].amount_paise) };
        const balanceAfter =
          balanceBefore + (direction === 'credit' ? b.amount_paise : -b.amount_paise);

        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'transaction',
          entityId: id,
          action: 'upsert',
          rev: 1,
          data: row,
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'transaction',
          entityId: id,
          action: 'create',
          newValue: row,
        });

        return {
          transaction: row,
          balance_before_paise: balanceBefore,
          balance_after_paise: balanceAfter,
          overpaid_warning: direction === 'debit' && balanceBefore >= 0 && balanceAfter < 0,
        };
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/v1/transactions/:id/reverse
 * Corrections are NEW reversing entries — money history is NEVER edited or deleted (PRD Section 11).
 */
router.post(
  '/transactions/:id/reverse',
  requirePermission('canRecordMoney'),
  validateBody(reverseSchema),
  async (req, res, next) => {
    try {
      const { reason } = req.body as z.infer<typeof reverseSchema>;
      const result = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const curRes = await tx.query(
          `select * from transactions where id = $1 and org_id = $2 and deleted_at is null`,
          [req.params.id, req.auth!.orgId]
        );
        const orig = curRes.rows[0];
        if (!orig) throw AppError.notFound('TXN_NOT_FOUND', 'Transaction not found');
        if (orig.type === 'reversal') {
          throw AppError.unprocessable('CANNOT_REVERSE_REVERSAL', 'Cannot reverse a reversal entry.');
        }
        if (orig.type === 'opening') {
          throw AppError.unprocessable(
            'CANNOT_REVERSE_OPENING',
            'Opening balance entries cannot be reversed. Add an adjustment entry instead.'
          );
        }

        const already = await tx.query(
          `select 1 from transactions where reverses_txn_id = $1 and deleted_at is null`,
          [orig.id]
        );
        if (already.rows.length > 0) {
          throw AppError.conflict('ALREADY_REVERSED', 'This transaction has already been reversed.');
        }

        const txnDate = toISODateString(orig.txn_date);
        const locked = await findClosedSettlementForDate(tx, req.auth!.orgId, txnDate);
        if (locked && !req.auth!.permissions.canEditLockedEntries) {
          throw AppError.conflict('PERIOD_LOCKED', 'Cannot reverse a transaction inside a closed settlement.');
        }

        const flipDir = orig.direction === 'credit' ? 'debit' : 'credit';
        const revId = newId();
        const r = await tx.query(
          `insert into transactions (
             id, org_id, worker_id, site_id, txn_date, type, direction,
             amount_paise, mode, note, reverses_txn_id, created_by, updated_by
           ) values ($1, $2, $3, $4, $5::date, 'reversal', $6, $7, $8, $9, $10, $11, $11)
           returning id, worker_id, site_id, txn_date::text as txn_date, type, direction,
                     amount_paise, mode, note, reverses_txn_id, created_by, rev, created_at`,
          [
            revId,
            req.auth!.orgId,
            orig.worker_id,
            orig.site_id,
            txnDate,
            flipDir,
            orig.amount_paise,
            orig.mode,
            `Reversal: ${reason}`,
            orig.id,
            req.auth!.userId,
          ]
        );

        const row = { ...r.rows[0], amount_paise: Number(r.rows[0].amount_paise) };
        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'transaction',
          entityId: revId,
          action: 'upsert',
          rev: 1,
          data: row,
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'transaction',
          entityId: orig.id,
          action: 'reverse',
          reason,
          oldValue: { id: orig.id, type: orig.type, amount_paise: Number(orig.amount_paise) },
          newValue: row,
        });

        const balRes = await tx.query<{ balance_paise: string }>(
          `select balance_paise from worker_balance where worker_id = $1 and org_id = $2`,
          [orig.worker_id, req.auth!.orgId]
        );

        return { reversal: row, balance_paise: Number(balRes.rows[0]?.balance_paise ?? 0) };
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /api/v1/transactions/:id
 * Append-only edit: atomically inserts a reversal for the original transaction
 * and a new corrected transaction inside one DB transaction.
 * Supports fixing wrong worker, wrong amount, wrong type, wrong mode, wrong date, or note.
 */
router.patch(
  '/transactions/:id',
  requirePermission('canRecordMoney'),
  validateBody(editTxnSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof editTxnSchema>;
      const result = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const curRes = await tx.query(
          `select * from transactions where id = $1 and org_id = $2 and deleted_at is null`,
          [req.params.id, req.auth!.orgId]
        );
        const orig = curRes.rows[0];
        if (!orig) throw AppError.notFound('TXN_NOT_FOUND', 'Transaction not found');
        if (orig.type === 'reversal') {
          throw AppError.unprocessable('CANNOT_EDIT_REVERSAL', 'Reversal entries cannot be edited.');
        }
        if (orig.type === 'opening') {
          throw AppError.unprocessable(
            'CANNOT_EDIT_OPENING',
            'Opening balance entries cannot be edited. Add an adjustment entry instead.'
          );
        }

        const already = await tx.query(
          `select 1 from transactions where reverses_txn_id = $1 and deleted_at is null`,
          [orig.id]
        );
        if (already.rows.length > 0) {
          throw AppError.conflict('ALREADY_REVERSED', 'This transaction has already been reversed or edited.');
        }

        const origDate = toISODateString(orig.txn_date);
        const newWorkerId = b.worker_id ?? orig.worker_id;
        const newSiteId = b.site_id !== undefined ? b.site_id : orig.site_id;
        const newDate = b.txn_date ?? origDate;
        const newType = (b.type ?? orig.type) as 'advance' | 'payment' | 'deduction' | 'bonus';
        const newDirection = getDefaultTxnDirection(newType);
        const newAmountPaise = b.amount_paise ?? Number(orig.amount_paise);
        const newMode = b.mode !== undefined ? b.mode : orig.mode;
        const newNote = b.note !== undefined ? (b.note?.trim() || null) : orig.note;

        if (newWorkerId !== orig.worker_id) {
          const wRes = await tx.query<{ id: string }>(
            `select id from workers where id = $1 and org_id = $2 and deleted_at is null`,
            [newWorkerId, req.auth!.orgId]
          );
          if (!wRes.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Target worker not found');
        }

        const origLocked = await findClosedSettlementForDate(tx, req.auth!.orgId, origDate);
        const newLocked = newDate !== origDate
          ? await findClosedSettlementForDate(tx, req.auth!.orgId, newDate)
          : origLocked;
        if ((origLocked || newLocked) && !req.auth!.permissions.canEditLockedEntries) {
          throw AppError.conflict(
            'PERIOD_LOCKED',
            'Cannot edit a transaction inside a closed settlement.'
          );
        }

        const nothingChanged =
          newWorkerId === orig.worker_id &&
          newSiteId === orig.site_id &&
          newDate === origDate &&
          newType === orig.type &&
          newAmountPaise === Number(orig.amount_paise) &&
          newMode === orig.mode &&
          (newNote ?? null) === (orig.note ?? null);

        if (nothingChanged) {
          const balRes = await tx.query<{ balance_paise: string }>(
            `select balance_paise from worker_balance where worker_id = $1 and org_id = $2`,
            [orig.worker_id, req.auth!.orgId]
          );
          return {
            reversal: null,
            transaction: {
              ...orig,
              txn_date: origDate,
              amount_paise: Number(orig.amount_paise),
            },
            balance_after_paise: Number(balRes.rows[0]?.balance_paise ?? 0),
            unchanged: true,
          };
        }

        const flipDir = orig.direction === 'credit' ? 'debit' : 'credit';
        const reasonText = b.reason?.trim() || 'Corrected entry';
        const revNote = `Reversal (Edit): ${reasonText}`.slice(0, 400);
        const revId = newId();
        const revRes = await tx.query(
          `insert into transactions (
             id, org_id, worker_id, site_id, txn_date, type, direction,
             amount_paise, mode, note, reverses_txn_id, created_by, updated_by
           ) values ($1, $2, $3, $4, $5::date, 'reversal', $6, $7, $8, $9, $10, $11, $11)
           returning id, worker_id, site_id, txn_date::text as txn_date, type, direction,
                     amount_paise, mode, note, reverses_txn_id, created_by, rev, created_at`,
          [
            revId,
            req.auth!.orgId,
            orig.worker_id,
            orig.site_id,
            origDate,
            flipDir,
            orig.amount_paise,
            orig.mode,
            revNote,
            orig.id,
            req.auth!.userId,
          ]
        );
        const revRow = { ...revRes.rows[0], amount_paise: Number(revRes.rows[0].amount_paise) };

        const newTxnId = newId();
        const newRes = await tx.query(
          `insert into transactions (
             id, org_id, worker_id, site_id, txn_date, type, direction,
             amount_paise, mode, note, created_by, updated_by
           ) values ($1, $2, $3, $4, $5::date, $6::txn_type, $7, $8, $9, $10, $11, $11)
           returning id, worker_id, site_id, txn_date::text as txn_date, type, direction,
                     amount_paise, mode, note, reverses_txn_id, created_by, rev, created_at`,
          [
            newTxnId,
            req.auth!.orgId,
            newWorkerId,
            newSiteId,
            newDate,
            newType,
            newDirection,
            newAmountPaise,
            newMode,
            newNote,
            req.auth!.userId,
          ]
        );
        const newRow = { ...newRes.rows[0], amount_paise: Number(newRes.rows[0].amount_paise) };

        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'transaction',
          entityId: revId,
          action: 'upsert',
          rev: 1,
          data: revRow,
        });
        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'transaction',
          entityId: newTxnId,
          action: 'upsert',
          rev: 1,
          data: newRow,
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'transaction',
          entityId: orig.id,
          action: 'update',
          reason: reasonText,
          oldValue: {
            id: orig.id,
            worker_id: orig.worker_id,
            txn_date: origDate,
            type: orig.type,
            direction: orig.direction,
            amount_paise: Number(orig.amount_paise),
            mode: orig.mode,
            note: orig.note,
          },
          newValue: newRow,
        });

        const newBalRes = await tx.query<{ balance_paise: string }>(
          `select balance_paise from worker_balance where worker_id = $1 and org_id = $2`,
          [newWorkerId, req.auth!.orgId]
        );
        const oldBalRes = newWorkerId !== orig.worker_id
          ? await tx.query<{ balance_paise: string }>(
              `select balance_paise from worker_balance where worker_id = $1 and org_id = $2`,
              [orig.worker_id, req.auth!.orgId]
            )
          : newBalRes;

        return {
          reversal: revRow,
          transaction: newRow,
          balance_after_paise: Number(newBalRes.rows[0]?.balance_paise ?? 0),
          old_worker_balance_paise: Number(oldBalRes.rows[0]?.balance_paise ?? 0),
        };
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/v1/workers/:id/ledger?from=&to=
 * Chronological worker ledger with running balance (PRD F2).
 */
router.get(
  '/workers/:id/ledger',
  requirePermission('canViewRatesAndBalances'),
  async (req, res, next) => {
    try {
      const fromDate = typeof req.query.from === 'string' ? req.query.from.trim() : '';
      const toDate = typeof req.query.to === 'string' ? req.query.to.trim() : '';

      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const wRes = await tx.query(
          `select id, name, phone_e164, category from workers where id = $1 and org_id = $2 and deleted_at is null`,
          [req.params.id, req.auth!.orgId]
        );
        if (!wRes.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found');

        const attRes = await tx.query(
          `select id, work_date::text as date, mark, units, ot_hours, earned_paise, note, created_at
           from attendance
           where org_id = $1 and worker_id = $2 and deleted_at is null and earned_paise > 0`,
          [req.auth!.orgId, req.params.id]
        );
        const pieceRes = await tx.query(
          `select l.id, l.work_date::text as date, wt.name as work_type_name, l.quantity, l.unit, l.amount_paise, l.note, l.created_at
           from work_logs l
           join work_types wt on wt.id = l.work_type_id
           where l.org_id = $1 and l.worker_id = $2 and l.counts_for_pay and l.deleted_at is null and l.amount_paise > 0`,
          [req.auth!.orgId, req.params.id]
        );
        const txnRes = await tx.query(
          `select id, txn_date::text as date, type, direction, amount_paise, mode, note, reverses_txn_id, created_at
           from transactions
           where org_id = $1 and worker_id = $2 and deleted_at is null`,
          [req.auth!.orgId, req.params.id]
        );

        type LedgerRow = {
          id: string;
          date: string;
          kind: string;
          description: string;
          mode: string | null;
          credit_paise: number;
          debit_paise: number;
          sort_ts: number;
          note: string | null;
          reverses_txn_id?: string | null;
        };

        const all: LedgerRow[] = [];
        for (const a of attRes.rows) {
          const otPart = Number(a.ot_hours) > 0 ? ` + ${Number(a.ot_hours)}h OT` : '';
          all.push({
            id: a.id,
            date: a.date,
            kind: 'attendance',
            description: `Hazri ${Number(a.units)}${otPart}`,
            mode: null,
            credit_paise: Number(a.earned_paise),
            debit_paise: 0,
            sort_ts: new Date(a.created_at).getTime(),
            note: a.note ?? null,
          });
        }
        for (const p of pieceRes.rows) {
          all.push({
            id: p.id,
            date: p.date,
            kind: 'piece_work',
            description: `${p.work_type_name} (${Number(p.quantity)} ${p.unit})`,
            mode: null,
            credit_paise: Number(p.amount_paise),
            debit_paise: 0,
            sort_ts: new Date(p.created_at).getTime(),
            note: p.note ?? null,
          });
        }
        for (const t of txnRes.rows) {
          const amt = Number(t.amount_paise);
          const label = t.type.charAt(0).toUpperCase() + t.type.slice(1);
          all.push({
            id: t.id,
            date: t.date,
            kind: t.type,
            description: t.mode ? `${label} - ${t.mode}` : label,
            mode: t.mode ?? null,
            credit_paise: t.direction === 'credit' ? amt : 0,
            debit_paise: t.direction === 'debit' ? amt : 0,
            sort_ts: new Date(t.created_at).getTime(),
            note: t.note ?? null,
            reverses_txn_id: t.reverses_txn_id ?? null,
          });
        }

        // Chronological order (opening entries come first on the same date)
        all.sort((a, b) => {
          if (a.date !== b.date) return a.date.localeCompare(b.date);
          if (a.kind === 'opening' && b.kind !== 'opening') return -1;
          if (b.kind === 'opening' && a.kind !== 'opening') return 1;
          return a.sort_ts - b.sort_ts;
        });

        let running = 0;
        let openingBeforeFilter = 0;
        const rowsOut: Array<Omit<LedgerRow, 'sort_ts'> & { running_balance_paise: number }> = [];

        for (const item of all) {
          const delta = item.credit_paise - item.debit_paise;
          if (fromDate && item.date < fromDate) {
            running += delta;
            openingBeforeFilter = running;
            continue;
          }
          if (toDate && item.date > toDate) {
            continue;
          }
          running += delta;
          const { sort_ts: _ignore, ...clean } = item;
          rowsOut.push({ ...clean, running_balance_paise: running });
        }

        return {
          worker: wRes.rows[0],
          period: { from: fromDate || null, to: toDate || null },
          opening_balance_paise: openingBeforeFilter,
          closing_balance_paise: running,
          entries: rowsOut,
        };
      });

      res.json(data);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
