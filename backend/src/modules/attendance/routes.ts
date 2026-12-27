import { Router } from 'express';
import { z } from 'zod';
import {
  acquireTxLock,
  withOrgTransaction,
  findClosedSettlementForDate,
  getOrgSettings,
  getWorkerDayRateOnDate,
  isUserAssignedToSite,
  isUserAssignedToWorker,
  recordAuditLog,
  recordChangeLog,
} from '../../db/context';
import { requireAuth, requirePermission } from '../../middleware/auth';
import { validateBody, validateUuidParam } from '../../middleware/validate';
import { calculateDailyEarnings, inferMarkFromUnits } from '../../calc/engine';
import { diffDays, isValidISODate, monthBounds, todayIST, toISODateString } from '../../lib/dates';
import { newId } from '../../lib/crypto';
import { AppError } from '../../lib/errors';

const router = Router();
router.use(requireAuth);

const entrySchema = z.object({
  id: z.string().uuid().optional(),
  worker_id: z.string().uuid(),
  units: z.number().min(0).max(3),
  mark: z.enum(['P', 'H', 'A', 'L', 'WO', 'X']).optional(),
  ot_hours: z.number().min(0).max(16).default(0),
  in_time: z.string().max(10).nullable().optional(),
  out_time: z.string().max(10).nullable().optional(),
  note: z.string().max(300).nullable().optional(),
  reason: z.string().max(300).optional(), // required for owner editing locked past entry
});

const saveDaySchema = z.object({
  site_id: z.string().uuid(),
  work_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  entries: z.array(entrySchema).min(1).max(1000),
  reason: z.string().max(300).optional(),
});

const copySchema = z.object({
  site_id: z.string().uuid(),
  from_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const siteDateSchema = z.object({
  site_id: z.string().uuid(),
  work_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

function enforceAttendanceDateRules(
  role: 'owner' | 'munshi' | 'accountant',
  workDate: string,
  backdateDays: number
) {
  if (!isValidISODate(workDate)) {
    throw AppError.badRequest('INVALID_DATE', 'work_date must be a valid YYYY-MM-DD date.');
  }
  const today = todayIST();
  if (workDate > today) {
    throw AppError.unprocessable('FUTURE_DATE_NOT_ALLOWED', 'Cannot mark attendance for a future date.');
  }
  if (role === 'munshi') {
    const age = diffDays(today, workDate);
    if (age > backdateDays) {
      throw AppError.forbidden(
        'BACKDATE_LIMIT_EXCEEDED',
        `Munshi can only mark or edit attendance for the last ${backdateDays} day(s).`
      );
    }
  }
}

/** GET /api/v1/attendance?site=&date= */
router.get('/attendance', async (req, res, next) => {
  try {
    const siteId = typeof req.query.site === 'string' ? req.query.site.trim() : '';
    const workDate = typeof req.query.date === 'string' ? req.query.date.trim() : todayIST();
    if (!siteId) throw AppError.badRequest('MISSING_SITE', 'Query param "site" is required.');
    if (!isValidISODate(workDate)) throw AppError.badRequest('INVALID_DATE', 'Query param "date" must be YYYY-MM-DD.');

    const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;

    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      if (req.auth!.role === 'munshi') {
        const assigned = await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, siteId);
        if (!assigned) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this site.');
      }

      const locked = await findClosedSettlementForDate(tx, req.auth!.orgId, workDate);
      const r = await tx.query(
        `select a.id, a.worker_id, w.name as worker_name, w.category as worker_category,
                a.site_id, a.work_date::text as work_date, a.mark, a.units, a.ot_hours,
                a.in_time, a.out_time, a.day_rate_paise, a.ot_multiplier, a.earned_paise,
                a.note, a.state, a.settlement_id, a.rev, a.updated_at
         from attendance a
         join workers w on w.id = a.worker_id
         where a.org_id = $1 and a.site_id = $2 and a.work_date = $3::date and a.deleted_at is null
         order by w.name asc`,
        [req.auth!.orgId, siteId, workDate]
      );

      let present = 0;
      let absent = 0;
      let unitsTotal = 0;
      let costPaise = 0;

      const entries = r.rows.map((row) => {
        const units = Number(row.units);
        const earned = Number(row.earned_paise);
        if (units > 0) present++;
        else absent++;
        unitsTotal += units;
        costPaise += earned;
        return {
          ...row,
          units,
          ot_hours: Number(row.ot_hours),
          ot_multiplier: Number(row.ot_multiplier),
          day_rate_paise: canSeeMoney ? Number(row.day_rate_paise) : null,
          earned_paise: canSeeMoney ? earned : null,
        };
      });

      return {
        site_id: siteId,
        work_date: workDate,
        is_locked: Boolean(locked),
        settlement_id: locked?.id ?? null,
        summary: {
          present,
          absent,
          units: Number(unitsTotal.toFixed(2)),
          cost_paise: canSeeMoney ? costPaise : null,
        },
        entries,
      };
    });

    res.json(data);
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/v1/attendance/day
 * Save a whole site's hazri in ONE transaction (PRD p. 34 exact shape).
 * Copies day_rate_paise onto each row at save time so future rate changes never rewrite history.
 */
router.put(
  '/attendance/day',
  requirePermission('canMarkAttendance'),
  validateBody(saveDaySchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof saveDaySchema>;
      const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;

      const result = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const settings = await getOrgSettings(tx, req.auth!.orgId);
        if (!settings) throw AppError.notFound('ORG_NOT_FOUND', 'Organization not found');

        enforceAttendanceDateRules(req.auth!.role, b.work_date, settings.munshi_backdate_days);
        await acquireTxLock(tx, `period:${req.auth!.orgId}:${b.work_date}`);

        if (req.auth!.role === 'munshi') {
          const assigned = await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, b.site_id);
          if (!assigned) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this site.');
        }

        const lockedSettlement = await findClosedSettlementForDate(tx, req.auth!.orgId, b.work_date);
        if (lockedSettlement) {
          if (!req.auth!.permissions.canEditLockedEntries) {
            throw AppError.conflict(
              'PERIOD_LOCKED',
              'Entry is inside a closed settlement. Only the owner can edit with a reason.'
            );
          }
          if (!b.reason?.trim()) {
            throw AppError.unprocessable(
              'REASON_REQUIRED',
              'A written reason is required to edit entries inside a closed settlement.'
            );
          }
        }

        const otMultiplier = Number(settings.ot_multiplier);
        const warnings: Array<{ worker_id: string; warning: string }> = [];
        const savedEntries: Array<{ id: string; worker_id: string; rev: number; earned_paise: number | null }> = [];
        let present = 0;
        let absent = 0;
        let totalUnits = 0;
        let costPaise = 0;

        for (const item of b.entries) {
          // Verify worker belongs to this org
          const wRes = await tx.query<{ id: string; category: string }>(
            `select id, category from workers where id = $1 and org_id = $2 and deleted_at is null`,
            [item.worker_id, req.auth!.orgId]
          );
          if (!wRes.rows[0]) {
            throw AppError.notFound('WORKER_NOT_FOUND', `Worker ${item.worker_id} not found.`);
          }
          const workerCat = wRes.rows[0].category;

          // Resolve effective units for paid/unpaid leave & weekly off
          let effectiveUnits = item.units;
          const mark = item.mark ?? inferMarkFromUnits(item.units);
          if (mark === 'L') {
            const paid = workerCat === 'staff' ? settings.leave_paid_for_staff : settings.leave_paid_for_labour;
            effectiveUnits = paid ? 1 : 0;
          } else if (mark === 'WO') {
            const paid = workerCat === 'staff' ? settings.wo_paid_for_staff : settings.wo_paid_for_labour;
            effectiveUnits = paid ? 1 : 0;
          }

          // Cross-site total check: same worker cannot exceed 3 units across all sites on one day
          const otherUnitsRes = await tx.query<{ other_units: string }>(
            `select coalesce(sum(units), 0) as other_units
             from attendance
             where org_id = $1 and worker_id = $2 and work_date = $3::date
               and site_id <> $4 and deleted_at is null`,
            [req.auth!.orgId, item.worker_id, b.work_date, b.site_id]
          );
          const otherUnits = Number(otherUnitsRes.rows[0]?.other_units ?? 0);
          if (otherUnits + effectiveUnits > 3) {
            throw AppError.unprocessable(
              'DAILY_UNIT_LIMIT_EXCEEDED',
              `Worker already has ${otherUnits} units at another site on ${b.work_date}. Combined units cannot exceed 3.`
            );
          }

          const { ratePaise } = await getWorkerDayRateOnDate(
            tx,
            req.auth!.orgId,
            item.worker_id,
            b.work_date,
            settings.monthly_divisor
          );

          const calc = calculateDailyEarnings({
            units: effectiveUnits,
            dayRatePaise: ratePaise,
            otHours: item.ot_hours,
            otMultiplier,
          });
          for (const w of calc.warnings) {
            warnings.push({ worker_id: item.worker_id, warning: w });
          }

          const existingRes = await tx.query<{ id: string; rev: number; state: string; units: string; earned_paise: string }>(
            `select id, rev, state, units, earned_paise
             from attendance
             where org_id = $1 and worker_id = $2 and site_id = $3 and work_date = $4::date and deleted_at is null`,
            [req.auth!.orgId, item.worker_id, b.site_id, b.work_date]
          );

          let savedRow;
          if (existingRes.rows[0]) {
            const existing = existingRes.rows[0];
            if (existing.state === 'locked' && !req.auth!.permissions.canEditLockedEntries) {
              throw AppError.conflict('ENTRY_LOCKED', 'This attendance day is locked by the owner.');
            }
            if (existing.state === 'locked' && !b.reason?.trim() && !item.reason?.trim()) {
              throw AppError.unprocessable('REASON_REQUIRED', 'Reason is required to edit a locked entry.');
            }

            const upd = await tx.query(
              `update attendance
               set mark = $1, units = $2, ot_hours = $3, in_time = $4, out_time = $5,
                   day_rate_paise = $6, ot_multiplier = $7, earned_paise = $8,
                   note = $9, marked_by = $10, rev = rev + 1, updated_by = $10, updated_at = now()
               where id = $11 and org_id = $12
               returning *`,
              [
                mark,
                effectiveUnits,
                item.ot_hours,
                item.in_time ?? null,
                item.out_time ?? null,
                ratePaise,
                otMultiplier,
                calc.earnedPaise,
                item.note ?? null,
                req.auth!.userId,
                existing.id,
                req.auth!.orgId,
              ]
            );
            savedRow = upd.rows[0];
            await recordAuditLog(tx, {
              orgId: req.auth!.orgId,
              actorUserId: req.auth!.userId,
              entity: 'attendance',
              entityId: savedRow.id,
              action: 'update',
              reason: item.reason ?? b.reason ?? null,
              oldValue: existing,
              newValue: savedRow,
            });
          } else {
            const id = item.id ?? newId();
            const ins = await tx.query(
              `insert into attendance (
                 id, org_id, worker_id, site_id, work_date, mark, units, ot_hours,
                 in_time, out_time, day_rate_paise, ot_multiplier, earned_paise,
                 note, state, settlement_id, marked_by, created_by, updated_by
               ) values (
                 $1, $2, $3, $4, $5::date, $6, $7, $8,
                 $9, $10, $11, $12, $13,
                 $14, $15, $16, $17, $17, $17
               ) returning *`,
              [
                id,
                req.auth!.orgId,
                item.worker_id,
                b.site_id,
                b.work_date,
                mark,
                effectiveUnits,
                item.ot_hours,
                item.in_time ?? null,
                item.out_time ?? null,
                ratePaise,
                otMultiplier,
                calc.earnedPaise,
                item.note ?? null,
                lockedSettlement ? 'locked' : 'open',
                lockedSettlement?.id ?? null,
                req.auth!.userId,
              ]
            );
            savedRow = ins.rows[0];
            await recordAuditLog(tx, {
              orgId: req.auth!.orgId,
              actorUserId: req.auth!.userId,
              entity: 'attendance',
              entityId: savedRow.id,
              action: 'create',
              reason: item.reason ?? b.reason ?? null,
              newValue: savedRow,
            });
          }

          await recordChangeLog(tx, {
            orgId: req.auth!.orgId,
            entity: 'attendance',
            entityId: savedRow.id,
            action: 'upsert',
            rev: savedRow.rev,
            data: savedRow,
          });

          if (effectiveUnits > 0) present++;
          else absent++;
          totalUnits += effectiveUnits;
          costPaise += calc.earnedPaise;

          savedEntries.push({
            id: savedRow.id,
            worker_id: savedRow.worker_id,
            rev: savedRow.rev,
            earned_paise: canSeeMoney ? Number(savedRow.earned_paise) : null,
          });
        }

        return {
          saved: savedEntries.length,
          summary: {
            present,
            absent,
            units: Number(totalUnits.toFixed(2)),
            cost_paise: canSeeMoney ? costPaise : null,
          },
          entries: savedEntries,
          warnings,
        };
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

/** PUT /api/v1/attendance/:id — SEC-05 & SEC-20: enforce site scoping, 3-unit cap & advisory lock */
router.put(
  '/attendance/:id',
  validateUuidParam('id'),
  requirePermission('canMarkAttendance'),
  validateBody(entrySchema.omit({ worker_id: true }).partial()),
  async (req, res, next) => {
    try {
      const b = req.body as Partial<z.infer<typeof entrySchema>>;
      const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;

      const updated = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const curRes = await tx.query(
          `select * from attendance where id = $1 and org_id = $2 and deleted_at is null`,
          [req.params.id, req.auth!.orgId]
        );
        const cur = curRes.rows[0];
        if (!cur) throw AppError.notFound('ATTENDANCE_NOT_FOUND', 'Attendance row not found');

        if (req.auth!.role === 'munshi') {
          const assigned = await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, cur.site_id);
          if (!assigned) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this site.');
        }

        const settings = await getOrgSettings(tx, req.auth!.orgId);
        const workDate = toISODateString(cur.work_date);
        enforceAttendanceDateRules(req.auth!.role, workDate, settings?.munshi_backdate_days ?? 2);
        await acquireTxLock(tx, `period:${req.auth!.orgId}:${workDate}`);

        const lockedSettlement = await findClosedSettlementForDate(tx, req.auth!.orgId, workDate);
        if (lockedSettlement || cur.state === 'locked') {
          if (!req.auth!.permissions.canEditLockedEntries) {
            throw AppError.conflict('PERIOD_LOCKED', 'Entry is locked inside a closed settlement.');
          }
          if (!b.reason?.trim()) {
            throw AppError.unprocessable('REASON_REQUIRED', 'Reason is required to edit a locked entry.');
          }
        }

        const units = b.units ?? Number(cur.units);
        const otherUnitsRes = await tx.query<{ other_units: string }>(
          `select coalesce(sum(units), 0) as other_units
           from attendance
           where org_id = $1 and worker_id = $2 and work_date = $3::date
             and site_id <> $4 and deleted_at is null`,
          [req.auth!.orgId, cur.worker_id, workDate, cur.site_id]
        );
        const otherUnits = Number(otherUnitsRes.rows[0]?.other_units ?? 0);
        if (otherUnits + units > 3) {
          throw AppError.unprocessable(
            'DAILY_UNIT_LIMIT_EXCEEDED',
            `Worker already has ${otherUnits} units at another site on ${workDate}. Combined units cannot exceed 3.`
          );
        }
        const otHours = b.ot_hours ?? Number(cur.ot_hours);
        const mark = b.mark ?? inferMarkFromUnits(units);
        const dayRatePaise = Number(cur.day_rate_paise);
        const otMultiplier = Number(cur.ot_multiplier);

        const calc = calculateDailyEarnings({ units, dayRatePaise, otHours, otMultiplier });
        const upd = await tx.query(
          `update attendance
           set mark = $1, units = $2, ot_hours = $3,
               in_time = coalesce($4, in_time), out_time = coalesce($5, out_time),
               earned_paise = $6, note = coalesce($7, note),
               rev = rev + 1, updated_by = $8, updated_at = now()
           where id = $9 and org_id = $10
           returning *`,
          [
            mark,
            units,
            otHours,
            b.in_time ?? null,
            b.out_time ?? null,
            calc.earnedPaise,
            b.note ?? null,
            req.auth!.userId,
            cur.id,
            req.auth!.orgId,
          ]
        );
        const row = upd.rows[0];

        await recordChangeLog(tx, {
          orgId: req.auth!.orgId,
          entity: 'attendance',
          entityId: row.id,
          action: 'upsert',
          rev: row.rev,
          data: row,
        });
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'attendance',
          entityId: row.id,
          action: 'update',
          reason: b.reason ?? null,
          oldValue: cur,
          newValue: row,
        });

        return {
          ...row,
          units: Number(row.units),
          ot_hours: Number(row.ot_hours),
          day_rate_paise: canSeeMoney ? Number(row.day_rate_paise) : null,
          earned_paise: canSeeMoney ? Number(row.earned_paise) : null,
          warnings: calc.warnings,
        };
      });

      res.json({ entry: updated });
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/attendance/month?worker=&month=YYYY-MM */
router.get('/attendance/month', async (req, res, next) => {
  try {
    const workerId = typeof req.query.worker === 'string' ? req.query.worker.trim() : '';
    const monthStr = typeof req.query.month === 'string' ? req.query.month.trim() : todayIST().slice(0, 7);
    if (!workerId) throw AppError.badRequest('MISSING_WORKER', 'Query param "worker" is required.');
    const bounds = monthBounds(monthStr);
    const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;

    const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      if (req.auth!.role === 'munshi') {
        const assigned = await isUserAssignedToWorker(tx, req.auth!.orgId, req.auth!.userId, workerId);
        if (!assigned) throw AppError.forbidden('WORKER_NOT_ASSIGNED', 'You are not assigned to this worker.');
      }
      const r = await tx.query(
        `select id, site_id, work_date::text as work_date, mark, units, ot_hours,
                day_rate_paise, earned_paise, note, state
         from attendance
         where org_id = $1 and worker_id = $2
           and work_date between $3::date and $4::date
           and deleted_at is null
         order by work_date asc`,
        [req.auth!.orgId, workerId, bounds.start, bounds.end]
      );

      let daysWorked = 0;
      let absentDays = 0;
      let totalUnits = 0;
      let totalOtHours = 0;
      let totalEarnedPaise = 0;

      const rows = r.rows.map((row) => {
        const u = Number(row.units);
        const ot = Number(row.ot_hours);
        const earned = Number(row.earned_paise);
        if (u > 0) daysWorked++;
        else absentDays++;
        totalUnits += u;
        totalOtHours += ot;
        totalEarnedPaise += earned;
        return {
          ...row,
          units: u,
          ot_hours: ot,
          day_rate_paise: canSeeMoney ? Number(row.day_rate_paise) : null,
          earned_paise: canSeeMoney ? earned : null,
        };
      });

      return {
        worker_id: workerId,
        month: monthStr,
        days_in_month: bounds.daysInMonth,
        totals: {
          days_worked: daysWorked,
          absent_days: absentDays,
          total_units: Number(totalUnits.toFixed(2)),
          total_ot_hours: Number(totalOtHours.toFixed(2)),
          earned_paise: canSeeMoney ? totalEarnedPaise : null,
        },
        entries: rows,
      };
    });

    res.json(data);
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/attendance/copy (Copy yesterday / source date to target date) */
router.post(
  '/attendance/copy',
  requirePermission('canMarkAttendance'),
  validateBody(copySchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof copySchema>;
      const result = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        if (req.auth!.role === 'munshi') {
          const assigned = await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, b.site_id);
          if (!assigned) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this site.');
        }
        const settings = await getOrgSettings(tx, req.auth!.orgId);
        if (!settings) throw AppError.notFound('ORG_NOT_FOUND', 'Organization not found');
        enforceAttendanceDateRules(req.auth!.role, b.to_date, settings.munshi_backdate_days);
        await acquireTxLock(tx, `period:${req.auth!.orgId}:${b.to_date}`);

        const locked = await findClosedSettlementForDate(tx, req.auth!.orgId, b.to_date);
        if (locked) throw AppError.conflict('PERIOD_LOCKED', 'Target date is inside a closed settlement.');

        const src = await tx.query(
          `select worker_id, mark, units, ot_hours
           from attendance
           where org_id = $1 and site_id = $2 and work_date = $3::date and deleted_at is null`,
          [req.auth!.orgId, b.site_id, b.from_date]
        );
        if (src.rows.length === 0) {
          return { copied: 0, message: 'No attendance found on source date.' };
        }

        const otMultiplier = Number(settings.ot_multiplier);
        let copied = 0;

        for (const s of src.rows) {
          const exists = await tx.query(
            `select 1 from attendance
             where org_id = $1 and worker_id = $2 and site_id = $3 and work_date = $4::date and deleted_at is null`,
            [req.auth!.orgId, s.worker_id, b.site_id, b.to_date]
          );
          if (exists.rows.length > 0) continue;

          const { ratePaise } = await getWorkerDayRateOnDate(
            tx,
            req.auth!.orgId,
            s.worker_id,
            b.to_date,
            settings.monthly_divisor
          );
          const calc = calculateDailyEarnings({
            units: Number(s.units),
            dayRatePaise: ratePaise,
            otHours: 0,
            otMultiplier,
          });
          const id = newId();
          const ins = await tx.query(
            `insert into attendance (
               id, org_id, worker_id, site_id, work_date, mark, units, ot_hours,
               day_rate_paise, ot_multiplier, earned_paise, state, marked_by, created_by, updated_by
             ) values ($1, $2, $3, $4, $5::date, $6, $7, 0, $8, $9, $10, 'open', $11, $11, $11)
             returning *`,
            [
              id,
              req.auth!.orgId,
              s.worker_id,
              b.site_id,
              b.to_date,
              s.mark,
              s.units,
              ratePaise,
              otMultiplier,
              calc.earnedPaise,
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
          copied++;
        }

        return { copied, from_date: b.from_date, to_date: b.to_date };
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

/** POST /api/v1/attendance/day/submit (Munshi submits the day) */
router.post(
  '/attendance/day/submit',
  requirePermission('canMarkAttendance'),
  validateBody(siteDateSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof siteDateSchema>;
      const result = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        if (req.auth!.role === 'munshi') {
          const assigned = await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, b.site_id);
          if (!assigned) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this site.');
        }
        const r = await tx.query(
          `update attendance set state = 'submitted', rev = rev + 1, updated_by = $1, updated_at = now()
           where org_id = $2 and site_id = $3 and work_date = $4::date and state = 'open' and deleted_at is null
           returning id`,
          [req.auth!.userId, req.auth!.orgId, b.site_id, b.work_date]
        );
        return { submitted: r.rowCount };
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

/** POST /api/v1/attendance/day/lock (Owner locks the day) */
router.post(
  '/attendance/day/lock',
  requirePermission('canLockAttendanceDay'),
  validateBody(siteDateSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof siteDateSchema>;
      const result = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        if (req.auth!.role === 'munshi') {
          const assigned = await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, b.site_id);
          if (!assigned) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this site.');
        }
        const r = await tx.query(
          `update attendance set state = 'locked', rev = rev + 1, updated_by = $1, updated_at = now()
           where org_id = $2 and site_id = $3 and work_date = $4::date and deleted_at is null
           returning id`,
          [req.auth!.userId, req.auth!.orgId, b.site_id, b.work_date]
        );
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'attendance_day',
          entityId: b.site_id,
          action: 'lock',
          newValue: { work_date: b.work_date, locked_count: r.rowCount },
        });
        return { locked: r.rowCount };
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
