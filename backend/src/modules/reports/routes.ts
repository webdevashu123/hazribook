import { Router } from 'express';
import { z } from 'zod';
import { withOrgTransaction } from '../../db/context';
import { requireAuth, requirePermission } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { buildWhatsAppSummaryMessage, calculateLedgerBalance, formatINRPaise } from '../../calc/engine';
import { formatMonthLabel, todayIST, toISODateString } from '../../lib/dates';
import { newId } from '../../lib/crypto';
import { AppError } from '../../lib/errors';

const router = Router();
router.use(requireAuth);

const workerStmtSchema = z.object({
  worker_id: z.string().uuid(),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const siteSummarySchema = z.object({
  site_id: z.string().uuid(),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const musterSchema = z.object({
  site_id: z.string().uuid().optional(),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const receiptSchema = z.object({
  transaction_id: z.string().uuid(),
});

/** GET /api/v1/dashboard/summary?date=YYYY-MM-DD (PRD H5) */
router.get('/dashboard/summary', async (req, res, next) => {
  try {
    const dateStr = typeof req.query.date === 'string' ? req.query.date.trim() : todayIST();
    const monthStart = `${dateStr.slice(0, 7)}-01`;
    const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;

    const summary = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const todayAtt = await tx.query<{ present: string; absent: string; units: string; cost: string }>(
        `select
           count(*) filter (where units > 0)::int as present,
           count(*) filter (where units = 0)::int as absent,
           coalesce(sum(units), 0) as units,
           coalesce(sum(earned_paise), 0)::bigint as cost
         from attendance
         where org_id = $1 and work_date = $2::date and deleted_at is null`,
        [req.auth!.orgId, dateStr]
      );

      const totals = await tx.query<{ workers: string; outstanding: string; advance_excess: string }>(
        `select
           count(*)::int as workers,
           coalesce(sum(case when balance_paise > 0 then balance_paise else 0 end), 0)::bigint as outstanding,
           coalesce(sum(case when balance_paise < 0 then abs(balance_paise) else 0 end), 0)::bigint as advance_excess
         from worker_balance where org_id = $1`,
        [req.auth!.orgId]
      );

      const advMonth = await tx.query<{ s: string }>(
        `select coalesce(sum(amount_paise), 0)::bigint as s from transactions
         where org_id = $1 and type = 'advance' and direction = 'debit'
           and txn_date between $2::date and $3::date and deleted_at is null`,
        [req.auth!.orgId, monthStart, dateStr]
      );

      const topBaaki = canSeeMoney
        ? await tx.query(
            `select w.id, w.name, w.category, w.phone_e164, wb.balance_paise
             from worker_balance wb
             join workers w on w.id = wb.worker_id
             where wb.org_id = $1 and wb.balance_paise <> 0
             order by abs(wb.balance_paise) desc
             limit 5`,
            [req.auth!.orgId]
          )
        : { rows: [] };

      return {
        date: dateStr,
        today: {
          present_count: Number(todayAtt.rows[0].present),
          absent_count: Number(todayAtt.rows[0].absent),
          total_units: Number(todayAtt.rows[0].units),
          cost_paise: canSeeMoney ? Number(todayAtt.rows[0].cost) : null,
          hazri_marked: Number(todayAtt.rows[0].present) + Number(todayAtt.rows[0].absent) > 0,
        },
        totals: {
          active_workers: Number(totals.rows[0].workers),
          total_outstanding_paise: canSeeMoney ? Number(totals.rows[0].outstanding) : null,
          total_advance_excess_paise: canSeeMoney ? Number(totals.rows[0].advance_excess) : null,
          advances_this_month_paise: canSeeMoney ? Number(advMonth.rows[0].s) : null,
        },
        top_baaki: topBaaki.rows.map((r) => ({
          ...r,
          balance_paise: Number(r.balance_paise),
          balance_formatted: formatINRPaise(Number(r.balance_paise)),
        })),
      };
    });

    res.json(summary);
  } catch (err) {
    next(err);
  }
});

/** POST /api/v1/reports/worker-statement (PRD H1 + fixed WhatsApp message!) */
router.post(
  '/reports/worker-statement',
  requirePermission('canGenerateReports'),
  validateBody(workerStmtSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof workerStmtSchema>;
      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const orgRes = await tx.query<{ name: string }>(`select name from organizations where id = $1`, [req.auth!.orgId]);
        const wRes = await tx.query(
          `select id, name, phone_e164, category from workers where id = $1 and org_id = $2 and deleted_at is null`,
          [b.worker_id, req.auth!.orgId]
        );
        if (!wRes.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found');
        const worker = wRes.rows[0];

        const prevAtt = await tx.query<{ s: string }>(
          `select coalesce(sum(earned_paise), 0)::bigint as s from attendance
           where org_id = $1 and worker_id = $2 and work_date < $3::date and deleted_at is null`,
          [req.auth!.orgId, worker.id, b.period_start]
        );
        const prevPiece = await tx.query<{ s: string }>(
          `select coalesce(sum(amount_paise), 0)::bigint as s from work_logs
           where org_id = $1 and worker_id = $2 and counts_for_pay and work_date < $3::date and deleted_at is null`,
          [req.auth!.orgId, worker.id, b.period_start]
        );
        const prevTxn = await tx.query<{ s: string }>(
          `select coalesce(sum(case when direction = 'credit' then amount_paise else -amount_paise end), 0)::bigint as s
           from transactions where org_id = $1 and worker_id = $2 and txn_date < $3::date and deleted_at is null`,
          [req.auth!.orgId, worker.id, b.period_start]
        );
        const openingPaise =
          Number(prevAtt.rows[0].s) + Number(prevPiece.rows[0].s) + Number(prevTxn.rows[0].s);

        const att = await tx.query(
          `select work_date::text as work_date, mark, units, ot_hours, day_rate_paise, earned_paise, note
           from attendance
           where org_id = $1 and worker_id = $2 and work_date between $3::date and $4::date and deleted_at is null
           order by work_date asc`,
          [req.auth!.orgId, worker.id, b.period_start, b.period_end]
        );
        const work = await tx.query(
          `select l.work_date::text as work_date, wt.name as work_type, l.quantity, l.unit, l.amount_paise, l.counts_for_pay
           from work_logs l join work_types wt on wt.id = l.work_type_id
           where l.org_id = $1 and l.worker_id = $2 and l.work_date between $3::date and $4::date and l.deleted_at is null
           order by l.work_date asc`,
          [req.auth!.orgId, worker.id, b.period_start, b.period_end]
        );
        const txns = await tx.query(
          `select id, txn_date::text as txn_date, type, direction, amount_paise, mode, note
           from transactions
           where org_id = $1 and worker_id = $2 and txn_date between $3::date and $4::date and deleted_at is null
           order by txn_date asc, created_at asc`,
          [req.auth!.orgId, worker.id, b.period_start, b.period_end]
        );

        const calc = calculateLedgerBalance({
          openingPaise,
          attendanceEarningsPaise: att.rows.map((a) => Number(a.earned_paise)),
          pieceEarningsPaise: work.rows.filter((w) => w.counts_for_pay).map((w) => Number(w.amount_paise)),
          transactions: txns.rows.map((t) => ({
            type: t.type,
            direction: t.direction,
            amountPaise: Number(t.amount_paise),
          })),
        });

        const totalUnits = Number(att.rows.reduce((acc, r) => acc + Number(r.units), 0).toFixed(2));
        const periodLabel = formatMonthLabel(b.period_start);
        const whatsappMessage = buildWhatsAppSummaryMessage({
          workerName: worker.name,
          periodLabel,
          totalUnits,
          openingPaise: calc.openingPaise,
          earnedPaise: calc.earnedPaise,
          bonusPaise: calc.bonusPaise,
          advancesPaise: calc.advancesPaise,
          paymentsPaise: calc.paymentsPaise,
          deductionsPaise: calc.deductionsPaise,
          balancePaise: calc.balancePaise,
        });

        const payload = {
          business_name: orgRes.rows[0]?.name ?? 'HazriBook',
          worker,
          period_start: b.period_start,
          period_end: b.period_end,
          totals: {
            ...calc,
            days_worked: att.rows.filter((r) => Number(r.units) > 0).length,
            absent_days: att.rows.filter((r) => Number(r.units) === 0).length,
            total_units: totalUnits,
          },
          attendance: att.rows.map((r) => ({
            ...r,
            units: Number(r.units),
            ot_hours: Number(r.ot_hours),
            day_rate_paise: Number(r.day_rate_paise),
            earned_paise: Number(r.earned_paise),
          })),
          work_done: work.rows.map((r) => ({
            ...r,
            quantity: Number(r.quantity),
            amount_paise: Number(r.amount_paise),
          })),
          transactions: txns.rows.map((r) => ({
            ...r,
            amount_paise: Number(r.amount_paise),
          })),
        };

        const exportId = newId();
        await tx.query(
          `insert into exports (id, org_id, report_type, params, payload, whatsapp_message, status, created_by)
           values ($1, $2, 'worker_statement', $3::jsonb, $4::jsonb, $5, 'ready', $6)`,
          [exportId, req.auth!.orgId, JSON.stringify(b), JSON.stringify(payload), whatsappMessage, req.auth!.userId]
        );

        return { export_id: exportId, status: 'ready', whatsapp_message: whatsappMessage, statement: payload };
      });
      res.status(201).json(data);
    } catch (err) {
      next(err);
    }
  }
);

/** POST /api/v1/reports/site-summary (PRD C3 & H3) */
router.post(
  '/reports/site-summary',
  requirePermission('canViewRatesAndBalances'),
  validateBody(siteSummarySchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof siteSummarySchema>;
      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const siteRes = await tx.query(`select id, name from sites where id = $1 and org_id = $2 and deleted_at is null`, [
          b.site_id,
          req.auth!.orgId,
        ]);
        if (!siteRes.rows[0]) throw AppError.notFound('SITE_NOT_FOUND', 'Site not found');

        const rows = await tx.query(
          `select w.id as worker_id, w.name as worker_name, w.category,
                  count(*) filter (where a.units > 0)::int as days_worked,
                  coalesce(sum(a.units), 0) as total_units,
                  coalesce(sum(a.earned_paise), 0)::bigint as earned_paise
           from attendance a
           join workers w on w.id = a.worker_id
           where a.org_id = $1 and a.site_id = $2
             and a.work_date between $3::date and $4::date and a.deleted_at is null
           group by w.id, w.name, w.category
           order by w.name asc`,
          [req.auth!.orgId, b.site_id, b.period_start, b.period_end]
        );
        const workers = rows.rows.map((r) => ({
          ...r,
          total_units: Number(r.total_units),
          earned_paise: Number(r.earned_paise),
        }));
        const totalCostPaise = workers.reduce((s, w) => s + w.earned_paise, 0);
        const totalUnits = Number(workers.reduce((s, w) => s + w.total_units, 0).toFixed(2));
        const exportId = newId();
        const payload = {
          site: siteRes.rows[0],
          period_start: b.period_start,
          period_end: b.period_end,
          total_units: totalUnits,
          total_cost_paise: totalCostPaise,
          workers,
        };
        await tx.query(
          `insert into exports (id, org_id, report_type, params, payload, status, created_by)
           values ($1, $2, 'site_summary', $3::jsonb, $4::jsonb, 'ready', $5)`,
          [exportId, req.auth!.orgId, JSON.stringify(b), JSON.stringify(payload), req.auth!.userId]
        );
        return { export_id: exportId, status: 'ready', summary: payload };
      });
      res.status(201).json(data);
    } catch (err) {
      next(err);
    }
  }
);

/** POST /api/v1/reports/muster-roll */
router.post(
  '/reports/muster-roll',
  requirePermission('canGenerateReports'),
  validateBody(musterSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof musterSchema>;
      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const params: unknown[] = [req.auth!.orgId, b.period_start, b.period_end];
        let siteClause = '';
        if (b.site_id) {
          params.push(b.site_id);
          siteClause = `and a.site_id = $${params.length}`;
        }
        const rows = await tx.query(
          `select w.id as worker_id, w.name as worker_name, a.work_date::text as work_date,
                  a.mark, a.units, a.earned_paise
           from attendance a
           join workers w on w.id = a.worker_id
           where a.org_id = $1 and a.work_date between $2::date and $3::date and a.deleted_at is null ${siteClause}
           order by w.name asc, a.work_date asc`,
          params
        );
        const byWorker = new Map<string, { worker_id: string; worker_name: string; days: Record<string, number>; total_units: number; total_earned_paise: number }>();
        for (const r of rows.rows) {
          let entry = byWorker.get(r.worker_id);
          if (!entry) {
            entry = { worker_id: r.worker_id, worker_name: r.worker_name, days: {}, total_units: 0, total_earned_paise: 0 };
            byWorker.set(r.worker_id, entry);
          }
          entry.days[r.work_date] = (entry.days[r.work_date] ?? 0) + Number(r.units);
          entry.total_units = Number((entry.total_units + Number(r.units)).toFixed(2));
          entry.total_earned_paise += Number(r.earned_paise);
        }
        const payload = {
          period_start: b.period_start,
          period_end: b.period_end,
          rows: Array.from(byWorker.values()),
        };
        const exportId = newId();
        await tx.query(
          `insert into exports (id, org_id, report_type, params, payload, status, created_by)
           values ($1, $2, 'muster_roll', $3::jsonb, $4::jsonb, 'ready', $5)`,
          [exportId, req.auth!.orgId, JSON.stringify(b), JSON.stringify(payload), req.auth!.userId]
        );
        return { export_id: exportId, status: 'ready', muster_roll: payload };
      });
      res.status(201).json(data);
    } catch (err) {
      next(err);
    }
  }
);

/** POST /api/v1/reports/outstanding */
router.post(
  '/reports/outstanding',
  requirePermission('canViewRatesAndBalances'),
  async (req, res, next) => {
    try {
      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const rows = await tx.query(
          `select w.id as worker_id, w.name as worker_name, w.phone_e164, w.category, wb.balance_paise
           from worker_balance wb
           join workers w on w.id = wb.worker_id
           where wb.org_id = $1 and wb.balance_paise <> 0
           order by wb.balance_paise desc`,
          [req.auth!.orgId]
        );
        const denaHai = rows.rows.filter((r) => Number(r.balance_paise) > 0);
        const lenaHai = rows.rows.filter((r) => Number(r.balance_paise) < 0);
        const payload = {
          total_to_pay_paise: denaHai.reduce((s, r) => s + Number(r.balance_paise), 0),
          total_advance_excess_paise: lenaHai.reduce((s, r) => s + Math.abs(Number(r.balance_paise)), 0),
          to_pay: denaHai.map((r) => ({ ...r, balance_paise: Number(r.balance_paise) })),
          to_collect: lenaHai.map((r) => ({ ...r, balance_paise: Number(r.balance_paise) })),
        };
        const exportId = newId();
        await tx.query(
          `insert into exports (id, org_id, report_type, payload, status, created_by)
           values ($1, $2, 'outstanding', $3::jsonb, 'ready', $4)`,
          [exportId, req.auth!.orgId, JSON.stringify(payload), req.auth!.userId]
        );
        return { export_id: exportId, status: 'ready', report: payload };
      });
      res.status(201).json(data);
    } catch (err) {
      next(err);
    }
  }
);

/** POST /api/v1/reports/payment-receipt */
router.post(
  '/reports/payment-receipt',
  requirePermission('canViewRatesAndBalances'),
  validateBody(receiptSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof receiptSchema>;
      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const tRes = await tx.query(
          `select t.*, w.name as worker_name, w.phone_e164, o.name as business_name
           from transactions t
           join workers w on w.id = t.worker_id
           join organizations o on o.id = t.org_id
           where t.id = $1 and t.org_id = $2 and t.deleted_at is null`,
          [b.transaction_id, req.auth!.orgId]
        );
        if (!tRes.rows[0]) throw AppError.notFound('TXN_NOT_FOUND', 'Transaction not found');
        const balRes = await tx.query<{ balance_paise: string }>(
          `select balance_paise from worker_balance where worker_id = $1 and org_id = $2`,
          [tRes.rows[0].worker_id, req.auth!.orgId]
        );
        const payload = {
          business_name: tRes.rows[0].business_name,
          transaction_id: tRes.rows[0].id,
          txn_date: toISODateString(tRes.rows[0].txn_date),
          worker_name: tRes.rows[0].worker_name,
          worker_phone: tRes.rows[0].phone_e164,
          type: tRes.rows[0].type,
          direction: tRes.rows[0].direction,
          amount_paise: Number(tRes.rows[0].amount_paise),
          mode: tRes.rows[0].mode,
          note: tRes.rows[0].note,
          current_balance_paise: Number(balRes.rows[0]?.balance_paise ?? 0),
        };
        const exportId = newId();
        await tx.query(
          `insert into exports (id, org_id, report_type, params, payload, status, created_by)
           values ($1, $2, 'payment_receipt', $3::jsonb, $4::jsonb, 'ready', $5)`,
          [exportId, req.auth!.orgId, JSON.stringify(b), JSON.stringify(payload), req.auth!.userId]
        );
        return { export_id: exportId, status: 'ready', receipt: payload };
      });
      res.status(201).json(data);
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/exports/:id */
router.get('/exports/:id', async (req, res, next) => {
  try {
    const exp = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const r = await tx.query(
        `select id, report_type, status, payload, whatsapp_message, created_at
         from exports where id = $1 and org_id = $2`,
        [req.params.id, req.auth!.orgId]
      );
      return r.rows[0];
    });
    if (!exp) throw AppError.notFound('EXPORT_NOT_FOUND', 'Export not found');
    res.json({ export: exp });
  } catch (err) {
    next(err);
  }
});

export default router;
