import { Router } from 'express';
import { z } from 'zod';
import {
  withOrgTransaction,
  findClosedSettlementForDate,
  getOrgSettings,
  getWorkerDayRateOnDate,
  recordAuditLog,
  recordChangeLog,
} from '../../db/context';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { calculateDailyEarnings, getDefaultTxnDirection, inferMarkFromUnits } from '../../calc/engine';
import { normalizeIndianPhone } from '../../lib/phone';
import { newId } from '../../lib/crypto';
import { toISODateString } from '../../lib/dates';
import { AppError } from '../../lib/errors';

const router = Router();
router.use(requireAuth);

const syncOpSchema = z.object({
  op_id: z.string().uuid(),
  entity: z.enum(['worker', 'site', 'attendance', 'transaction']),
  action: z.enum(['create', 'update', 'delete']),
  base_rev: z.number().int().positive().optional(),
  data: z.record(z.any()),
});

const syncPushSchema = z.object({
  device_id: z.string().uuid().optional(),
  ops: z.array(syncOpSchema).min(1).max(200),
});

/**
 * GET /api/v1/sync/pull?cursor=0&limit=100
 * Returns per-organization change_log entries strictly after `cursor` (PRD Section 10 & 12).
 */
router.get('/sync/pull', async (req, res, next) => {
  try {
    const cursor = BigInt(typeof req.query.cursor === 'string' && /^\d+$/.test(req.query.cursor) ? req.query.cursor : '0');
    const limitRaw = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.floor(limitRaw)), 500) : 100;

    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const r = await tx.query<{
        seq: string;
        entity: string;
        entity_id: string;
        action: string;
        rev: number;
        data: Record<string, unknown> | null;
        created_at: string;
      }>(
        `select seq::text as seq, entity, entity_id, action, rev, data, created_at
         from change_log
         where org_id = $1 and seq > $2
         order by seq asc
         limit $3`,
        [req.auth!.orgId, cursor.toString(), limit]
      );

      const nextCursor = r.rows.length > 0 ? r.rows[r.rows.length - 1].seq : cursor.toString();

      if (req.auth!.deviceId) {
        await tx.query(
          `update devices set last_sync_cursor = greatest(last_sync_cursor, $1::bigint), last_seen_at = now()
           where id = $2 and user_id = $3`,
          [nextCursor, req.auth!.deviceId, req.auth!.userId]
        );
      }

      return {
        changes: r.rows,
        next_cursor: nextCursor,
        has_more: r.rows.length === limit,
      };
    });

    res.json(data);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/sync/push
 * Idempotent batch push from mobile outbox (PRD p. 34 exact shape).
 * Each operation is processed safely: applied | duplicate | conflict | rejected.
 * Never lets a single bad op block the rest of the batch!
 */
router.post('/sync/push', validateBody(syncPushSchema), async (req, res, next) => {
  try {
    const b = req.body as z.infer<typeof syncPushSchema>;
    const deviceId = b.device_id ?? req.auth!.deviceId ?? null;

    const response = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const settings = await getOrgSettings(tx, req.auth!.orgId);
      if (!settings) throw AppError.notFound('ORG_NOT_FOUND', 'Organization not found');

      const results: Array<{
        op_id: string;
        status: 'applied' | 'duplicate' | 'conflict' | 'rejected';
        rev?: number;
        code?: string;
        message?: string;
      }> = [];

      for (const op of b.ops) {
        // 1. Idempotency check
        const dup = await tx.query<{ status: string; code: string | null; message: string | null; response: any }>(
          `select status, code, message, response from sync_ops where op_id = $1`,
          [op.op_id]
        );
        if (dup.rows[0]) {
          results.push({
            op_id: op.op_id,
            status: 'duplicate',
            rev: dup.rows[0].response?.rev,
            code: dup.rows[0].code ?? undefined,
            message: dup.rows[0].message ?? 'Already processed',
          });
          continue;
        }

        // Savepoint per operation so a single failure never aborts the batch
        const sp = `op_${op.op_id.replace(/-/g, '').slice(0, 12)}`;
        await tx.exec(`savepoint ${sp}`);

        try {
          let outcome: { status: 'applied' | 'conflict' | 'rejected'; rev?: number; code?: string; message?: string };

          if (op.entity === 'transaction') {
            if (!req.auth!.permissions.canRecordMoney) {
              outcome = { status: 'rejected', code: 'PERMISSION_DENIED', message: 'Role cannot record transactions' };
            } else if (op.action !== 'create') {
              outcome = { status: 'rejected', code: 'APPEND_ONLY', message: 'Transactions are append-only; use reversal.' };
            } else {
              const d = op.data;
              const txnDate = String(d.txn_date ?? '');
              const locked = txnDate ? await findClosedSettlementForDate(tx, req.auth!.orgId, txnDate) : null;
              if (locked) {
                outcome = { status: 'rejected', code: 'PERIOD_LOCKED', message: 'Entry is inside a closed settlement' };
              } else {
                const txnId = String(d.id ?? newId());
                const txnType = String(d.type ?? 'advance') as any;
                const dir = d.direction === 'credit' || d.direction === 'debit'
                  ? d.direction
                  : getDefaultTxnDirection(txnType);
                const amountPaise = Number(d.amount_paise);
                const ins = await tx.query(
                  `insert into transactions (id, org_id, worker_id, site_id, txn_date, type, direction, amount_paise, mode, note, created_by, updated_by)
                   values ($1, $2, $3, $4, $5::date, $6::txn_type, $7, $8, $9, $10, $11, $11)
                   returning id, worker_id, site_id, txn_date::text as txn_date, type, direction, amount_paise, mode, note, rev`,
                  [
                    txnId,
                    req.auth!.orgId,
                    d.worker_id,
                    d.site_id ?? null,
                    txnDate,
                    txnType,
                    dir,
                    amountPaise,
                    d.mode ?? null,
                    d.note ?? null,
                    req.auth!.userId,
                  ]
                );
                await recordChangeLog(tx, {
                  orgId: req.auth!.orgId,
                  entity: 'transaction',
                  entityId: txnId,
                  action: 'upsert',
                  rev: 1,
                  data: ins.rows[0],
                });
                outcome = { status: 'applied', rev: 1 };
              }
            }
          } else if (op.entity === 'attendance') {
            if (!req.auth!.permissions.canMarkAttendance) {
              outcome = { status: 'rejected', code: 'PERMISSION_DENIED', message: 'Role cannot mark attendance' };
            } else if (op.action === 'delete') {
              if (!req.auth!.permissions.canSoftDelete) {
                outcome = { status: 'rejected', code: 'PERMISSION_DENIED', message: 'Only owner can delete' };
              } else {
                const del = await tx.query(
                  `update attendance set deleted_at = now(), rev = rev + 1, updated_at = now()
                   where id = $1 and org_id = $2 and deleted_at is null returning id, rev`,
                  [op.data.id, req.auth!.orgId]
                );
                if (!del.rows[0]) {
                  outcome = { status: 'rejected', code: 'NOT_FOUND', message: 'Attendance row not found' };
                } else {
                  await recordChangeLog(tx, {
                    orgId: req.auth!.orgId,
                    entity: 'attendance',
                    entityId: del.rows[0].id,
                    action: 'delete',
                    rev: del.rows[0].rev,
                    data: { id: del.rows[0].id, deleted: true },
                  });
                  outcome = { status: 'applied', rev: del.rows[0].rev };
                }
              }
            } else if (op.action === 'update') {
              const curRes = await tx.query(
                `select * from attendance where id = $1 and org_id = $2 and deleted_at is null`,
                [op.data.id, req.auth!.orgId]
              );
              const cur = curRes.rows[0];
              if (!cur) {
                outcome = { status: 'rejected', code: 'NOT_FOUND', message: 'Attendance row not found' };
              } else {
                const workDate = toISODateString(cur.work_date);
                const locked = await findClosedSettlementForDate(tx, req.auth!.orgId, workDate);
                if (locked || cur.state === 'locked') {
                  outcome = { status: 'rejected', code: 'PERIOD_LOCKED', message: 'Entry is inside a closed settlement' };
                } else if (op.base_rev !== undefined && Number(cur.rev) > op.base_rev) {
                  outcome = {
                    status: 'conflict',
                    rev: Number(cur.rev),
                    code: 'REV_CONFLICT',
                    message: `Server has newer revision ${cur.rev} (base_rev was ${op.base_rev}).`,
                  };
                } else {
                  const units = op.data.units !== undefined ? Number(op.data.units) : Number(cur.units);
                  const otHours = op.data.ot_hours !== undefined ? Number(op.data.ot_hours) : Number(cur.ot_hours);
                  const mark = op.data.mark ?? inferMarkFromUnits(units);
                  const calc = calculateDailyEarnings({
                    units,
                    dayRatePaise: Number(cur.day_rate_paise),
                    otHours,
                    otMultiplier: Number(cur.ot_multiplier),
                  });
                  const upd = await tx.query(
                    `update attendance set mark = $1, units = $2, ot_hours = $3, earned_paise = $4,
                            note = coalesce($5, note), rev = rev + 1, updated_by = $6, updated_at = now()
                     where id = $7 and org_id = $8 returning *`,
                    [mark, units, otHours, calc.earnedPaise, op.data.note ?? null, req.auth!.userId, cur.id, req.auth!.orgId]
                  );
                  await recordChangeLog(tx, {
                    orgId: req.auth!.orgId,
                    entity: 'attendance',
                    entityId: cur.id,
                    action: 'upsert',
                    rev: upd.rows[0].rev,
                    data: upd.rows[0],
                  });
                  outcome = { status: 'applied', rev: upd.rows[0].rev };
                }
              }
            } else {
              // create attendance
              const d = op.data;
              const workDate = String(d.work_date ?? '');
              const locked = await findClosedSettlementForDate(tx, req.auth!.orgId, workDate);
              if (locked) {
                outcome = { status: 'rejected', code: 'PERIOD_LOCKED', message: 'Entry is inside a closed settlement' };
              } else {
                const { ratePaise } = await getWorkerDayRateOnDate(
                  tx,
                  req.auth!.orgId,
                  String(d.worker_id),
                  workDate,
                  settings.monthly_divisor
                );
                const units = Number(d.units ?? 0);
                const otHours = Number(d.ot_hours ?? 0);
                const calc = calculateDailyEarnings({
                  units,
                  dayRatePaise: ratePaise,
                  otHours,
                  otMultiplier: Number(settings.ot_multiplier),
                });
                const id = String(d.id ?? newId());
                const ins = await tx.query(
                  `insert into attendance (id, org_id, worker_id, site_id, work_date, mark, units, ot_hours, day_rate_paise, ot_multiplier, earned_paise, note, marked_by, created_by, updated_by)
                   values ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, $11, $12, $13, $13, $13)
                   returning *`,
                  [
                    id,
                    req.auth!.orgId,
                    d.worker_id,
                    d.site_id,
                    workDate,
                    d.mark ?? inferMarkFromUnits(units),
                    units,
                    otHours,
                    ratePaise,
                    Number(settings.ot_multiplier),
                    calc.earnedPaise,
                    d.note ?? null,
                    req.auth!.userId,
                  ]
                );
                await recordChangeLog(tx, {
                  orgId: req.auth!.orgId,
                  entity: 'attendance',
                  entityId: id,
                  action: 'upsert',
                  rev: 1,
                  data: ins.rows[0],
                });
                outcome = { status: 'applied', rev: 1 };
              }
            }
          } else if (op.entity === 'worker') {
            if (!req.auth!.permissions.canAddWorker) {
              outcome = { status: 'rejected', code: 'PERMISSION_DENIED', message: 'Role cannot edit workers' };
            } else if (op.action === 'create') {
              const id = String(op.data.id ?? newId());
              const phone = normalizeIndianPhone(String(op.data.phone ?? op.data.phone_e164));
              const ins = await tx.query(
                `insert into workers (id, org_id, name, phone_e164, category, created_by, updated_by)
                 values ($1, $2, $3, $4, $5::worker_category, $6, $6)
                 returning id, name, phone_e164, category, status, rev`,
                [id, req.auth!.orgId, op.data.name, phone, op.data.category ?? 'labour', req.auth!.userId]
              );
              await recordChangeLog(tx, {
                orgId: req.auth!.orgId,
                entity: 'worker',
                entityId: id,
                action: 'upsert',
                rev: 1,
                data: ins.rows[0],
              });
              outcome = { status: 'applied', rev: 1 };
            } else {
              outcome = { status: 'rejected', code: 'UNSUPPORTED_OP', message: 'Use REST endpoint for worker updates/deletes' };
            }
          } else {
            outcome = { status: 'rejected', code: 'UNSUPPORTED_OP', message: 'Unsupported sync entity' };
          }

          await tx.exec(`release savepoint ${sp}`);

          await tx.query(
            `insert into sync_ops (op_id, org_id, device_id, user_id, entity, action, status, code, message, response)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)`,
            [
              op.op_id,
              req.auth!.orgId,
              deviceId,
              req.auth!.userId,
              op.entity,
              op.action,
              outcome.status,
              outcome.code ?? null,
              outcome.message ?? null,
              JSON.stringify(outcome),
            ]
          );

          results.push({ op_id: op.op_id, ...outcome });
        } catch (opErr: any) {
          await tx.exec(`rollback to savepoint ${sp}`);
          const msg = opErr?.message ?? 'Operation failed';
          const code = opErr?.code ?? 'OP_FAILED';
          await tx.query(
            `insert into sync_ops (op_id, org_id, device_id, user_id, entity, action, status, code, message, response)
             values ($1, $2, $3, $4, $5, $6, 'rejected', $7, $8, '{}'::jsonb)
             on conflict (op_id) do nothing`,
            [op.op_id, req.auth!.orgId, deviceId, req.auth!.userId, op.entity, op.action, code, msg]
          );
          results.push({ op_id: op.op_id, status: 'rejected', code, message: msg });
        }
      }

      const seqRes = await tx.query<{ change_seq: string }>(
        `select change_seq::text as change_seq from organizations where id = $1`,
        [req.auth!.orgId]
      );

      await recordAuditLog(tx, {
        orgId: req.auth!.orgId,
        actorUserId: req.auth!.userId,
        entity: 'sync',
        entityId: deviceId ?? req.auth!.userId,
        action: 'create',
        newValue: { ops_count: b.ops.length, applied: results.filter((r) => r.status === 'applied').length },
      });

      return {
        results,
        server_cursor: seqRes.rows[0]?.change_seq ?? '0',
      };
    });

    res.json(response);
  } catch (err) {
    next(err);
  }
});

/** GET /api/v1/sync/status */
router.get('/sync/status', async (req, res, next) => {
  try {
    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const seqRes = await tx.query<{ change_seq: string }>(
        `select change_seq::text as change_seq from organizations where id = $1`,
        [req.auth!.orgId]
      );
      const rejected = await tx.query(
        `select op_id, entity, action, status, code, message, created_at
         from sync_ops
         where org_id = $1 and status in ('conflict', 'rejected')
         order by created_at desc
         limit 50`,
        [req.auth!.orgId]
      );
      return {
        server_cursor: seqRes.rows[0]?.change_seq ?? '0',
        needs_attention: rejected.rows,
      };
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
