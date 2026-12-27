import { Router } from 'express';
import { z } from 'zod';
import {
  acquireTxLock,
  withOrgTransaction,
  findClosedSettlementForDate,
  getOrgSettings,
  getWorkerDayRateOnDate,
  isUserAssignedToSite,
  recordAuditLog,
  recordChangeLog,
} from '../../db/context';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { calculateDailyEarnings, getDefaultTxnDirection, inferMarkFromUnits } from '../../calc/engine';
import { normalizeIndianPhone } from '../../lib/phone';
import { newId } from '../../lib/crypto';
import { diffDays, isValidISODate, todayIST, toISODateString } from '../../lib/dates';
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

const syncTxnCreateSchema = z.object({
  id: z.string().uuid().optional(),
  worker_id: z.string().uuid(),
  site_id: z.string().uuid().nullable().optional(),
  txn_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(['advance', 'payment', 'deduction', 'bonus', 'opening']),
  direction: z.enum(['credit', 'debit']).optional(),
  amount_paise: z.number().int().positive().max(100_000_000_00),
  mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'other']).nullable().optional(),
  note: z.string().max(400).nullable().optional(),
});

const syncAttCreateSchema = z.object({
  id: z.string().uuid().optional(),
  worker_id: z.string().uuid(),
  site_id: z.string().uuid(),
  work_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  units: z.number().min(0).max(3),
  ot_hours: z.number().min(0).max(16).default(0),
  mark: z.enum(['P', 'H', 'A', 'L', 'WO', 'X']).optional(),
  note: z.string().max(300).nullable().optional(),
});

const syncAttUpdateSchema = z.object({
  id: z.string().uuid(),
  units: z.number().min(0).max(3).optional(),
  ot_hours: z.number().min(0).max(16).optional(),
  mark: z.enum(['P', 'H', 'A', 'L', 'WO', 'X']).optional(),
  note: z.string().max(300).nullable().optional(),
});

const syncWorkerCreateSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(10).optional(),
  phone_e164: z.string().trim().min(10).optional(),
  category: z.enum(['labour', 'skilled', 'staff', 'piece', 'gang_member']).default('labour'),
});

/**
 * GET /api/v1/sync/pull?cursor=0&limit=100
 * SEC-02: Enforces munshi site-scoping & rate/money redaction on change_log pulls.
 */
router.get('/sync/pull', async (req, res, next) => {
  try {
    const cursor = BigInt(typeof req.query.cursor === 'string' && /^\d+$/.test(req.query.cursor) ? req.query.cursor : '0');
    const limitRaw = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.floor(limitRaw)), 500) : 100;
    const isMunshi = req.auth!.role === 'munshi';
    const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;

    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const assignedSiteIds = new Set<string>();
      const assignedWorkerIds = new Set<string>();
      if (isMunshi) {
        const sRes = await tx.query<{ site_id: string }>(
          `select site_id from site_members where org_id = $1 and user_id = $2 and deleted_at is null`,
          [req.auth!.orgId, req.auth!.userId]
        );
        for (const row of sRes.rows) assignedSiteIds.add(row.site_id);
        if (assignedSiteIds.size > 0) {
          const wRes = await tx.query<{ worker_id: string }>(
            `select distinct worker_id from worker_sites
             where org_id = $1 and site_id = any($2::uuid[]) and deleted_at is null`,
            [req.auth!.orgId, Array.from(assignedSiteIds)]
          );
          for (const row of wRes.rows) assignedWorkerIds.add(row.worker_id);
        }
      }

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

      const filteredChanges = r.rows
        .filter((row) => {
          if (!canSeeMoney && (row.entity === 'transaction' || row.entity === 'rate_history')) {
            return false;
          }
          if (isMunshi) {
            const d = row.data ?? {};
            if (row.entity === 'site' && !assignedSiteIds.has(row.entity_id)) return false;
            if (row.entity === 'worker' && !assignedWorkerIds.has(row.entity_id)) return false;
            if (
              (row.entity === 'attendance' || row.entity === 'work_log') &&
              typeof d.site_id === 'string' &&
              !assignedSiteIds.has(d.site_id)
            ) {
              return false;
            }
          }
          return true;
        })
        .map((row) => {
          if (!canSeeMoney && row.data) {
            const d = { ...row.data };
            if (row.entity === 'attendance') {
              delete d.day_rate_paise;
              delete d.earned_paise;
            } else if (row.entity === 'work_log') {
              delete d.rate_paise;
              delete d.amount_paise;
            } else if (row.entity === 'worker') {
              delete d.upi_id;
              delete d.ifsc;
              delete d.id_last4;
              delete d.id_type;
              delete d.id_number_enc;
              delete d.bank_account_enc;
            }
            return { ...row, data: d };
          }
          return row;
        });

      if (req.auth!.deviceId) {
        await tx.query(
          `update devices set last_sync_cursor = greatest(last_sync_cursor, $1::bigint), last_seen_at = now()
           where id = $2 and user_id = $3`,
          [nextCursor, req.auth!.deviceId, req.auth!.userId]
        );
      }

      return {
        changes: filteredChanges,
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
 * SEC-02: Strict per-entity Zod validation, org ownership checks, munshi site/date scoping,
 * append-only direction enforcement, and per-org sync_ops isolation.
 */
router.post('/sync/push', validateBody(syncPushSchema), async (req, res, next) => {
  try {
    const b = req.body as z.infer<typeof syncPushSchema>;
    const deviceId = b.device_id ?? req.auth!.deviceId ?? null;
    const today = todayIST();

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
        // 1. Org-scoped idempotency check (prevents cross-tenant op_id probing/collision)
        const dup = await tx.query<{ status: string; code: string | null; message: string | null; response: any }>(
          `select status, code, message, response from sync_ops where org_id = $1 and op_id = $2`,
          [req.auth!.orgId, op.op_id]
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
              const parsed = syncTxnCreateSchema.safeParse(op.data);
              if (!parsed.success) {
                outcome = { status: 'rejected', code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? 'Invalid transaction data' };
              } else {
                const d = parsed.data;
                if (!isValidISODate(d.txn_date) || d.txn_date > today) {
                  outcome = { status: 'rejected', code: 'INVALID_DATE', message: 'Transaction date must be a valid date up to today.' };
                } else {
                  const wOk = await tx.query(`select 1 from workers where id = $1 and org_id = $2 and deleted_at is null`, [d.worker_id, req.auth!.orgId]);
                  const sOk = d.site_id
                    ? await tx.query(`select 1 from sites where id = $1 and org_id = $2 and deleted_at is null`, [d.site_id, req.auth!.orgId])
                    : { rows: [{}] };
                  if (!wOk.rows[0]) {
                    outcome = { status: 'rejected', code: 'WORKER_NOT_FOUND', message: 'Worker not found in organization' };
                  } else if (!sOk.rows[0]) {
                    outcome = { status: 'rejected', code: 'SITE_NOT_FOUND', message: 'Site not found in organization' };
                  } else {
                    await acquireTxLock(tx, `period:${req.auth!.orgId}:${d.txn_date}`);
                    const locked = await findClosedSettlementForDate(tx, req.auth!.orgId, d.txn_date);
                    if (locked) {
                      outcome = { status: 'rejected', code: 'PERIOD_LOCKED', message: 'Entry is inside a closed settlement' };
                    } else {
                      const txnId = d.id ?? newId();
                      // Only allow caller direction on 'opening'; all other types strictly use canonical direction!
                      const dir = d.type === 'opening' && d.direction ? d.direction : getDefaultTxnDirection(d.type);
                      const ins = await tx.query(
                        `insert into transactions (id, org_id, worker_id, site_id, txn_date, type, direction, amount_paise, mode, note, created_by, updated_by)
                         values ($1, $2, $3, $4, $5::date, $6::txn_type, $7, $8, $9, $10, $11, $11)
                         returning id, worker_id, site_id, txn_date::text as txn_date, type, direction, amount_paise, mode, note, rev`,
                        [
                          txnId,
                          req.auth!.orgId,
                          d.worker_id,
                          d.site_id ?? null,
                          d.txn_date,
                          d.type,
                          dir,
                          d.amount_paise,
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
                }
              }
            }
          } else if (op.entity === 'attendance') {
            if (!req.auth!.permissions.canMarkAttendance) {
              outcome = { status: 'rejected', code: 'PERMISSION_DENIED', message: 'Role cannot mark attendance' };
            } else if (op.action === 'delete') {
              if (!req.auth!.permissions.canSoftDelete) {
                outcome = { status: 'rejected', code: 'PERMISSION_DENIED', message: 'Only owner can delete' };
              } else if (typeof op.data.id !== 'string') {
                outcome = { status: 'rejected', code: 'VALIDATION_ERROR', message: 'Missing attendance id' };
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
              const parsed = syncAttUpdateSchema.safeParse(op.data);
              if (!parsed.success) {
                outcome = { status: 'rejected', code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? 'Invalid attendance update' };
              } else {
                const d = parsed.data;
                const curRes = await tx.query(
                  `select * from attendance where id = $1 and org_id = $2 and deleted_at is null`,
                  [d.id, req.auth!.orgId]
                );
                const cur = curRes.rows[0];
                if (!cur) {
                  outcome = { status: 'rejected', code: 'NOT_FOUND', message: 'Attendance row not found' };
                } else {
                  const workDate = toISODateString(cur.work_date);
                  const siteOk =
                    req.auth!.role !== 'munshi' ||
                    (await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, cur.site_id));
                  const backdateBad =
                    req.auth!.role === 'munshi' && diffDays(today, workDate) > settings.munshi_backdate_days;
                  if (!siteOk) {
                    outcome = { status: 'rejected', code: 'SITE_NOT_ASSIGNED', message: 'You are not assigned to this site' };
                  } else if (workDate > today || backdateBad) {
                    outcome = { status: 'rejected', code: 'DATE_NOT_ALLOWED', message: 'Date violates attendance rules' };
                  } else {
                    await acquireTxLock(tx, `period:${req.auth!.orgId}:${workDate}`);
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
                      const units = d.units !== undefined ? d.units : Number(cur.units);
                      const otHours = d.ot_hours !== undefined ? d.ot_hours : Number(cur.ot_hours);
                      const otherRes = await tx.query<{ s: string }>(
                        `select coalesce(sum(units), 0) as s from attendance
                         where org_id = $1 and worker_id = $2 and work_date = $3::date and site_id <> $4 and deleted_at is null`,
                        [req.auth!.orgId, cur.worker_id, workDate, cur.site_id]
                      );
                      if (Number(otherRes.rows[0]?.s ?? 0) + units > 3) {
                        outcome = { status: 'rejected', code: 'DAILY_UNIT_LIMIT_EXCEEDED', message: 'Combined daily units cannot exceed 3.' };
                      } else {
                        const mark = d.mark ?? inferMarkFromUnits(units);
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
                          [mark, units, otHours, calc.earnedPaise, d.note ?? null, req.auth!.userId, cur.id, req.auth!.orgId]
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
                  }
                }
              }
            } else {
              const parsed = syncAttCreateSchema.safeParse(op.data);
              if (!parsed.success) {
                outcome = { status: 'rejected', code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? 'Invalid attendance data' };
              } else {
                const d = parsed.data;
                const siteOk =
                  req.auth!.role !== 'munshi' ||
                  (await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, d.site_id));
                const backdateBad =
                  req.auth!.role === 'munshi' && diffDays(today, d.work_date) > settings.munshi_backdate_days;
                if (!siteOk) {
                  outcome = { status: 'rejected', code: 'SITE_NOT_ASSIGNED', message: 'You are not assigned to this site' };
                } else if (!isValidISODate(d.work_date) || d.work_date > today || backdateBad) {
                  outcome = { status: 'rejected', code: 'DATE_NOT_ALLOWED', message: 'Date violates attendance rules' };
                } else {
                  const wOk = await tx.query(`select 1 from workers where id = $1 and org_id = $2 and deleted_at is null`, [d.worker_id, req.auth!.orgId]);
                  const sOk = await tx.query(`select 1 from sites where id = $1 and org_id = $2 and deleted_at is null`, [d.site_id, req.auth!.orgId]);
                  if (!wOk.rows[0] || !sOk.rows[0]) {
                    outcome = { status: 'rejected', code: 'NOT_FOUND', message: 'Worker or site not found in organization' };
                  } else {
                    await acquireTxLock(tx, `period:${req.auth!.orgId}:${d.work_date}`);
                    const locked = await findClosedSettlementForDate(tx, req.auth!.orgId, d.work_date);
                    if (locked) {
                      outcome = { status: 'rejected', code: 'PERIOD_LOCKED', message: 'Entry is inside a closed settlement' };
                    } else {
                      const otherRes = await tx.query<{ s: string }>(
                        `select coalesce(sum(units), 0) as s from attendance
                         where org_id = $1 and worker_id = $2 and work_date = $3::date and site_id <> $4 and deleted_at is null`,
                        [req.auth!.orgId, d.worker_id, d.work_date, d.site_id]
                      );
                      if (Number(otherRes.rows[0]?.s ?? 0) + d.units > 3) {
                        outcome = { status: 'rejected', code: 'DAILY_UNIT_LIMIT_EXCEEDED', message: 'Combined daily units cannot exceed 3.' };
                      } else {
                        const { ratePaise } = await getWorkerDayRateOnDate(
                          tx,
                          req.auth!.orgId,
                          d.worker_id,
                          d.work_date,
                          settings.monthly_divisor
                        );
                        const calc = calculateDailyEarnings({
                          units: d.units,
                          dayRatePaise: ratePaise,
                          otHours: d.ot_hours,
                          otMultiplier: Number(settings.ot_multiplier),
                        });
                        const id = d.id ?? newId();
                        const ins = await tx.query(
                          `insert into attendance (id, org_id, worker_id, site_id, work_date, mark, units, ot_hours, day_rate_paise, ot_multiplier, earned_paise, note, marked_by, created_by, updated_by)
                           values ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, $11, $12, $13, $13, $13)
                           returning *`,
                          [
                            id,
                            req.auth!.orgId,
                            d.worker_id,
                            d.site_id,
                            d.work_date,
                            d.mark ?? inferMarkFromUnits(d.units),
                            d.units,
                            d.ot_hours,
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
                  }
                }
              }
            }
          } else if (op.entity === 'worker') {
            if (!req.auth!.permissions.canAddWorker) {
              outcome = { status: 'rejected', code: 'PERMISSION_DENIED', message: 'Role cannot edit workers' };
            } else if (op.action === 'create') {
              const parsed = syncWorkerCreateSchema.safeParse(op.data);
              if (!parsed.success || !(parsed.data.phone || parsed.data.phone_e164)) {
                outcome = { status: 'rejected', code: 'VALIDATION_ERROR', message: 'Invalid worker data' };
              } else {
                const d = parsed.data;
                const id = d.id ?? newId();
                const phone = normalizeIndianPhone(String(d.phone ?? d.phone_e164));
                const ins = await tx.query(
                  `insert into workers (id, org_id, name, phone_e164, category, created_by, updated_by)
                   values ($1, $2, $3, $4, $5::worker_category, $6, $6)
                   returning id, name, phone_e164, category, status, rev`,
                  [id, req.auth!.orgId, d.name, phone, d.category, req.auth!.userId]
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
              }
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
