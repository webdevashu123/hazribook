import { Router } from 'express';
import { z } from 'zod';
import { isUserAssignedToSite, withOrgTransaction, recordAuditLog } from '../../db/context';
import { requireAuth, requirePermission } from '../../middleware/auth';
import { validateBody, validateUuidParam } from '../../middleware/validate';
import { dbRateLimitMiddleware } from '../../lib/rateLimit';
import { buildWhatsAppSummaryMessage, formatINRPaise, summarizeWorkerPeriod } from '../../calc/engine';
import { buildCleanWhatsAppCaption, buildWorkerStatementPdf, buildWorkerStatementPdfFilename } from '../../lib/statementPdf';
import { formatMonthLabel, todayIST, toISODateString } from '../../lib/dates';
import { newId } from '../../lib/crypto';
import { AppError } from '../../lib/errors';

const router = Router();
router.use(requireAuth);

const whatsappRateLimit = dbRateLimitMiddleware({
  name: 'wa_send',
  maxRequests: 10,
  windowMs: 60 * 60_000,
  keyFn: (req) => `${req.auth?.orgId ?? 'anon'}:${String(req.body?.worker_id ?? req.ip ?? 'x')}`,
});

const workerStmtSchema = z.object({
  worker_id: z.string().uuid(),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const siteSummarySchema = z.object({
  site_id: z.string().uuid().optional(),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const monthlyOverviewSchema = z.object({
  site_id: z.string().uuid().optional(),
  months: z.number().int().min(3).max(24).default(12),
});

const musterSchema = z.object({
  site_id: z.string().uuid().optional(),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const receiptSchema = z.object({
  transaction_id: z.string().uuid(),
});

async function fetchWorkerStatementData(
  orgId: string,
  b: z.infer<typeof workerStmtSchema>,
  siteName?: string | null
) {
  return withOrgTransaction(orgId, async (tx) => {
    const orgRes = await tx.query<{ name: string }>(`select name from organizations where id = $1`, [orgId]);
    const wRes = await tx.query(
      `select w.id, w.name, w.phone_e164, w.category,
              (select rh.amount_paise from rate_history rh
               where rh.worker_id = w.id and rh.deleted_at is null
               order by rh.effective_from desc, rh.created_at desc limit 1)::bigint as current_rate_paise,
              (select rh.rate_type from rate_history rh
               where rh.worker_id = w.id and rh.deleted_at is null
               order by rh.effective_from desc, rh.created_at desc limit 1) as current_rate_type,
              (select s.name from worker_sites ws join sites s on s.id = ws.site_id
               where ws.worker_id = w.id and ws.deleted_at is null and s.deleted_at is null
               order by ws.created_at asc limit 1) as primary_site_name
       from workers w where w.id = $1 and w.org_id = $2`,
      [b.worker_id, orgId]
    );
    if (!wRes.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found');
    const worker = {
      id: wRes.rows[0].id as string,
      name: wRes.rows[0].name as string,
      phone_e164: (wRes.rows[0].phone_e164 ?? null) as string | null,
      category: (wRes.rows[0].category ?? null) as string | null,
      current_rate_paise: wRes.rows[0].current_rate_paise != null ? Number(wRes.rows[0].current_rate_paise) : null,
      current_rate_type: (wRes.rows[0].current_rate_type ?? null) as string | null,
    };
    const resolvedSiteName = siteName ?? (wRes.rows[0].primary_site_name as string | null) ?? null;

    const prevAtt = await tx.query<{ s: string }>(
      `select coalesce(sum(earned_paise), 0)::bigint as s from attendance
       where org_id = $1 and worker_id = $2 and work_date < $3::date and deleted_at is null`,
      [orgId, worker.id, b.period_start]
    );
    const prevPiece = await tx.query<{ s: string }>(
      `select coalesce(sum(amount_paise), 0)::bigint as s from work_logs
       where org_id = $1 and worker_id = $2 and counts_for_pay and work_date < $3::date and deleted_at is null`,
      [orgId, worker.id, b.period_start]
    );
    const prevTxn = await tx.query<{ s: string }>(
      `select coalesce(sum(case when direction = 'credit' then amount_paise else -amount_paise end), 0)::bigint as s
       from transactions where org_id = $1 and worker_id = $2 and txn_date < $3::date and deleted_at is null`,
      [orgId, worker.id, b.period_start]
    );
    const openingPaise =
      Number(prevAtt.rows[0].s) + Number(prevPiece.rows[0].s) + Number(prevTxn.rows[0].s);

    const att = await tx.query(
      `select work_date::text as work_date, mark, units, ot_hours, day_rate_paise, earned_paise, note
       from attendance
       where org_id = $1 and worker_id = $2 and work_date between $3::date and $4::date and deleted_at is null
       order by work_date asc`,
      [orgId, worker.id, b.period_start, b.period_end]
    );
    const work = await tx.query(
      `select l.work_date::text as work_date, wt.name as work_type, l.quantity, l.unit, l.amount_paise, l.counts_for_pay
       from work_logs l join work_types wt on wt.id = l.work_type_id
       where l.org_id = $1 and l.worker_id = $2 and l.work_date between $3::date and $4::date and l.deleted_at is null
       order by l.work_date asc`,
      [orgId, worker.id, b.period_start, b.period_end]
    );
    const txns = await tx.query(
      `select t.id, t.txn_date::text as txn_date, t.type, t.direction, t.amount_paise, t.mode, t.note
       from transactions t
       where t.org_id = $1 and t.worker_id = $2 and t.txn_date between $3::date and $4::date and t.deleted_at is null
         and t.type <> 'reversal'
         and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)
       order by t.txn_date asc, t.created_at asc`,
      [orgId, worker.id, b.period_start, b.period_end]
    );

    const summary = summarizeWorkerPeriod({
      openingPaise,
      attendanceRows: att.rows.map((a) => ({
        earnedPaise: Number(a.earned_paise),
        otHours: Number(a.ot_hours ?? 0),
        dayRatePaise: Number(a.day_rate_paise ?? 0),
      })),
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
      openingPaise: summary.openingPaise + summary.periodOpeningTxnPaise,
      earnedPaise: summary.earnedPaise,
      bonusPaise: summary.bonusPaise,
      advancesPaise: summary.advancesPaise,
      paymentsPaise: summary.paidPaise,
      deductionsPaise: summary.deductionsPaise,
      balancePaise: summary.payablePaise,
    });

    const payload = {
      business_name: orgRes.rows[0]?.name ?? 'HazriBook',
      site_name: resolvedSiteName,
      worker,
      period_start: b.period_start,
      period_end: b.period_end,
      totals: {
        openingPaise: summary.openingPaise + summary.periodOpeningTxnPaise,
        priorOpeningPaise: summary.openingPaise,
        periodOpeningTxnPaise: summary.periodOpeningTxnPaise,
        attendanceEarnedPaise: summary.attendanceEarnedPaise,
        baseAttendancePaise: summary.baseAttendancePaise,
        otEarnedPaise: summary.otEarnedPaise,
        pieceEarnedPaise: summary.pieceEarnedPaise,
        earnedPaise: summary.earnedPaise,
        bonusPaise: summary.bonusPaise,
        advancesPaise: summary.advancesPaise,
        paymentsPaise: summary.paidPaise,
        deductionsPaise: summary.deductionsPaise,
        reversalsNetPaise: summary.reversalsNetPaise,
        adjustmentsPaise: summary.adjustmentsPaise,
        periodNetPaise: summary.periodNetPaise,
        balancePaise: summary.payablePaise,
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

    return { payload, whatsappMessage };
  });
}

/** GET /api/v1/sites/:id/overview?date=YYYY-MM-DD (SEC-05: enforce munshi site scoping) */
router.get('/sites/:id/overview', validateUuidParam('id'), async (req, res, next) => {
  try {
    const siteId = String(req.params.id);
    const dateStr = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : todayIST();
    const monthStart = `${dateStr.slice(0, 7)}-01`;
    const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;

    const overview = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      if (req.auth!.role === 'munshi') {
        const assigned = await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, siteId);
        if (!assigned) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this site.');
      }
      const siteCheck = await tx.query<{ id: string; name: string }>(
        `select id, name from sites where id = $1 and org_id = $2 and deleted_at is null`,
        [siteId, req.auth!.orgId]
      );
      if (!siteCheck.rows[0]) throw AppError.notFound('SITE_NOT_FOUND', 'Site not found');

      const totalWorkersRes = await tx.query<{ c: number }>(
        `select count(*)::int as c from workers w
         where w.org_id = $1 and w.status = 'active' and w.deleted_at is null
           and exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $2 and ws.deleted_at is null)`,
        [req.auth!.orgId, siteId]
      );
      const totalWorkers = Number(totalWorkersRes.rows[0]?.c ?? 0);

      const attRes = await tx.query<{ present: number; absent: number; marked: number; units: string; cost: string }>(
        `select
           count(*) filter (where units > 0)::int as present,
           count(*) filter (where units = 0)::int as absent,
           count(*)::int as marked,
           coalesce(sum(units), 0) as units,
           coalesce(sum(earned_paise), 0)::bigint as cost
         from attendance
         where org_id = $1 and site_id = $2 and work_date = $3::date and deleted_at is null`,
        [req.auth!.orgId, siteId, dateStr]
      );

      const balRes = await tx.query<{ due_total: string; due_count: number; adv_total: string }>(
        `select
           coalesce(sum(case when wb.balance_paise > 0 then wb.balance_paise else 0 end), 0)::bigint as due_total,
           count(*) filter (where wb.balance_paise > 0)::int as due_count,
           coalesce(sum(case when wb.balance_paise < 0 then abs(wb.balance_paise) else 0 end), 0)::bigint as adv_total
         from worker_balance wb
         join workers w on w.id = wb.worker_id
         where wb.org_id = $1 and w.status = 'active' and w.deleted_at is null
           and exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $2 and ws.deleted_at is null)`,
        [req.auth!.orgId, siteId]
      );

      const paidMonthRes = await tx.query<{ s: string }>(
        `select coalesce(sum(t.amount_paise), 0)::bigint as s from transactions t
         where t.org_id = $1 and t.site_id = $2 and t.type in ('payment', 'advance') and t.direction = 'debit'
           and t.txn_date between $3::date and $4::date and t.deleted_at is null
           and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)`,
        [req.auth!.orgId, siteId, monthStart, dateStr]
      );

      const topDueRes = canSeeMoney
        ? await tx.query(
            `select w.id, w.name, w.category, w.phone_e164, wb.balance_paise
             from worker_balance wb
             join workers w on w.id = wb.worker_id
             where wb.org_id = $1 and wb.balance_paise > 0 and w.status = 'active' and w.deleted_at is null
               and exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $2 and ws.deleted_at is null)
             order by wb.balance_paise desc
             limit 8`,
            [req.auth!.orgId, siteId]
          )
        : { rows: [] };

      const present = Number(attRes.rows[0]?.present ?? 0);
      const absent = Number(attRes.rows[0]?.absent ?? 0);
      const marked = Number(attRes.rows[0]?.marked ?? 0);

      return {
        site: siteCheck.rows[0],
        date: dateStr,
        today: {
          present,
          absent,
          pending: Math.max(0, totalWorkers - marked),
          total: totalWorkers,
          units: Number(Number(attRes.rows[0]?.units ?? 0).toFixed(2)),
          cost_paise: canSeeMoney ? Number(attRes.rows[0]?.cost ?? 0) : null,
        },
        due_total_paise: canSeeMoney ? Number(balRes.rows[0]?.due_total ?? 0) : null,
        due_count: Number(balRes.rows[0]?.due_count ?? 0),
        advance_excess_paise: canSeeMoney ? Number(balRes.rows[0]?.adv_total ?? 0) : null,
        month_paid_paise: canSeeMoney ? Number(paidMonthRes.rows[0]?.s ?? 0) : null,
        top_due: topDueRes.rows.map((r) => ({ ...r, balance_paise: Number(r.balance_paise) })),
      };
    });

    res.setHeader('Cache-Control', 'private, max-age=30');
    res.json(overview);
  } catch (err) {
    next(err);
  }
});

/** GET /api/v1/dashboard/summary?date=YYYY-MM-DD (SEC-05: munshi scoped to assigned sites) */
router.get('/dashboard/summary', async (req, res, next) => {
  try {
    const dateStr = typeof req.query.date === 'string' ? req.query.date.trim() : todayIST();
    const monthStart = `${dateStr.slice(0, 7)}-01`;
    const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;
    const isMunshi = req.auth!.role === 'munshi';

    const summary = await withOrgTransaction(req.auth!.orgId, async (tx) => {
      const todayAtt = await tx.query<{ present: string; absent: string; units: string; cost: string }>(
        isMunshi
          ? `select
               count(*) filter (where a.units > 0)::int as present,
               count(*) filter (where a.units = 0)::int as absent,
               coalesce(sum(a.units), 0) as units,
               coalesce(sum(a.earned_paise), 0)::bigint as cost
             from attendance a
             join site_members sm on sm.site_id = a.site_id and sm.org_id = a.org_id and sm.user_id = $3 and sm.deleted_at is null
             where a.org_id = $1 and a.work_date = $2::date and a.deleted_at is null`
          : `select
               count(*) filter (where units > 0)::int as present,
               count(*) filter (where units = 0)::int as absent,
               coalesce(sum(units), 0) as units,
               coalesce(sum(earned_paise), 0)::bigint as cost
             from attendance
             where org_id = $1 and work_date = $2::date and deleted_at is null`,
        isMunshi ? [req.auth!.orgId, dateStr, req.auth!.userId] : [req.auth!.orgId, dateStr]
      );

      const totals = await tx.query<{ workers: string; outstanding: string; advance_excess: string }>(
        isMunshi
          ? `select
               count(*)::int as workers,
               0::bigint as outstanding,
               0::bigint as advance_excess
             from workers w
             where w.org_id = $1 and w.deleted_at is null
               and exists (select 1 from worker_sites ws join site_members sm on sm.site_id = ws.site_id and sm.org_id = ws.org_id
                           where ws.worker_id = w.id and sm.user_id = $2 and ws.deleted_at is null and sm.deleted_at is null)`
          : `select
               count(*)::int as workers,
               coalesce(sum(case when balance_paise > 0 then balance_paise else 0 end), 0)::bigint as outstanding,
               coalesce(sum(case when balance_paise < 0 then abs(balance_paise) else 0 end), 0)::bigint as advance_excess
             from worker_balance where org_id = $1`,
        isMunshi ? [req.auth!.orgId, req.auth!.userId] : [req.auth!.orgId]
      );

      const advMonth = await tx.query<{ s: string }>(
        `select coalesce(sum(t.amount_paise), 0)::bigint as s from transactions t
         where t.org_id = $1 and t.type = 'advance' and t.direction = 'debit'
           and t.txn_date between $2::date and $3::date and t.deleted_at is null
           and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)`,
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

/** POST /api/v1/reports/worker-statement (SEC-04: require financial view permission) */
router.post(
  '/reports/worker-statement',
  requirePermission('canViewRatesAndBalances'),
  validateBody(workerStmtSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof workerStmtSchema>;
      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const orgRes = await tx.query<{ name: string }>(`select name from organizations where id = $1`, [req.auth!.orgId]);
        const wRes = await tx.query(
          `select w.id, w.name, w.phone_e164, w.category,
                  (select rh.amount_paise from rate_history rh
                   where rh.worker_id = w.id and rh.deleted_at is null
                   order by rh.effective_from desc, rh.created_at desc limit 1)::bigint as current_rate_paise,
                  (select rh.rate_type from rate_history rh
                   where rh.worker_id = w.id and rh.deleted_at is null
                   order by rh.effective_from desc, rh.created_at desc limit 1) as current_rate_type
           from workers w where w.id = $1 and w.org_id = $2`,
          [b.worker_id, req.auth!.orgId]
        );
        if (!wRes.rows[0]) throw AppError.notFound('WORKER_NOT_FOUND', 'Worker not found');
        const worker = {
          ...wRes.rows[0],
          current_rate_paise: wRes.rows[0].current_rate_paise != null ? Number(wRes.rows[0].current_rate_paise) : null,
        };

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
          `select t.id, t.txn_date::text as txn_date, t.type, t.direction, t.amount_paise, t.mode, t.note
           from transactions t
           where t.org_id = $1 and t.worker_id = $2 and t.txn_date between $3::date and $4::date and t.deleted_at is null
             and t.type <> 'reversal'
             and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)
           order by t.txn_date asc, t.created_at asc`,
          [req.auth!.orgId, worker.id, b.period_start, b.period_end]
        );

        const summary = summarizeWorkerPeriod({
          openingPaise,
          attendanceRows: att.rows.map((a) => ({
            earnedPaise: Number(a.earned_paise),
            otHours: Number(a.ot_hours ?? 0),
            dayRatePaise: Number(a.day_rate_paise ?? 0),
          })),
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
          openingPaise: summary.openingPaise + summary.periodOpeningTxnPaise,
          earnedPaise: summary.earnedPaise,
          bonusPaise: summary.bonusPaise,
          advancesPaise: summary.advancesPaise,
          paymentsPaise: summary.paidPaise,
          deductionsPaise: summary.deductionsPaise,
          balancePaise: summary.payablePaise,
        });

        const payload = {
          business_name: orgRes.rows[0]?.name ?? 'HazriBook',
          worker,
          period_start: b.period_start,
          period_end: b.period_end,
          totals: {
            openingPaise: summary.openingPaise + summary.periodOpeningTxnPaise,
            priorOpeningPaise: summary.openingPaise,
            periodOpeningTxnPaise: summary.periodOpeningTxnPaise,
            attendanceEarnedPaise: summary.attendanceEarnedPaise,
            baseAttendancePaise: summary.baseAttendancePaise,
            otEarnedPaise: summary.otEarnedPaise,
            pieceEarnedPaise: summary.pieceEarnedPaise,
            earnedPaise: summary.earnedPaise,
            bonusPaise: summary.bonusPaise,
            advancesPaise: summary.advancesPaise,
            paymentsPaise: summary.paidPaise,
            deductionsPaise: summary.deductionsPaise,
            reversalsNetPaise: summary.reversalsNetPaise,
            adjustmentsPaise: summary.adjustmentsPaise,
            periodNetPaise: summary.periodNetPaise,
            balancePaise: summary.payablePaise,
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
        return { export_id: exportId, status: 'ready', whatsapp_message: whatsappMessage, statement: payload };
      });
      res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/v1/reports/worker-statement/pdf
 * Renders a crisp single-page A4 PDF purely in memory (NO disk save, NO DB blob storage).
 */
router.post(
  '/reports/worker-statement/pdf',
  requirePermission('canViewRatesAndBalances'),
  validateBody(workerStmtSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof workerStmtSchema>;
      const { payload } = await fetchWorkerStatementData(req.auth!.orgId, b);
      const pdfBuffer = buildWorkerStatementPdf(payload);
      const filename = buildWorkerStatementPdfFilename(payload.worker.name, b.period_start);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Length', String(pdfBuffer.length));
      res.status(200).send(pdfBuffer);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/v1/reports/worker-statement/send-whatsapp
 * Sends the single-page A4 PDF directly to the worker's DB-saved phone_e164 via
 * Meta WhatsApp Business Cloud API when WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID are set.
 * Zero PDF storage in DB or disk — rendered in memory, transmitted, and discarded.
 * Returns an honest structured fallback when WhatsApp Cloud API credentials are not configured.
 */
router.post(
  '/reports/worker-statement/send-whatsapp',
  requirePermission('canRecordMoney'),
  validateBody(workerStmtSchema),
  whatsappRateLimit,
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof workerStmtSchema>;
      const { payload } = await fetchWorkerStatementData(req.auth!.orgId, b);
      const phone = payload.worker.phone_e164?.trim() ?? '';
      const digits = phone.replace(/\D/g, '');
      if (!digits || digits.length < 10) {
        throw AppError.unprocessable(
          'NO_WORKER_PHONE',
          'Worker does not have a valid saved mobile number.'
        );
      }

      const filename = buildWorkerStatementPdfFilename(payload.worker.name, b.period_start);
      const caption = buildCleanWhatsAppCaption(payload);
      const waToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
      const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
      const waVersion = process.env.WHATSAPP_GRAPH_VERSION?.trim() || 'v21.0';

      if (!waToken || !waPhoneId) {
        res.status(200).json({
          sent: false,
          mode: 'fallback',
          reason: 'WHATSAPP_NOT_CONFIGURED',
          recipient: phone,
          recipient_digits: digits,
          filename,
          caption,
          whatsapp_url: `https://wa.me/${digits}?text=${encodeURIComponent(caption)}`,
          pdf_available: true,
        });
        return;
      }

      const pdfBuffer = buildWorkerStatementPdf(payload);

      // 1) Upload PDF buffer directly from memory to Meta WhatsApp Media API
      const form = new FormData();
      form.append('messaging_product', 'whatsapp');
      form.append('type', 'application/pdf');
      const pdfBytes = new Uint8Array(pdfBuffer);
      form.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), filename);

      const uploadRes = await fetch(`https://graph.facebook.com/${waVersion}/${waPhoneId}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${waToken}` },
        body: form,
      });
      const uploadJson = (await uploadRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!uploadRes.ok || !uploadJson.id) {
        res.status(200).json({
          sent: false,
          mode: 'fallback',
          reason: 'WHATSAPP_UPLOAD_FAILED',
          error_detail: uploadJson.error?.message ?? `Media upload failed (${uploadRes.status})`,
          recipient: phone,
          recipient_digits: digits,
          filename,
          caption,
          whatsapp_url: `https://wa.me/${digits}?text=${encodeURIComponent(caption)}`,
          pdf_available: true,
        });
        return;
      }

      // 2) Send PDF document message straight to worker's saved WhatsApp number
      const sendRes = await fetch(`https://graph.facebook.com/${waVersion}/${waPhoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: digits,
          type: 'document',
          document: {
            id: uploadJson.id,
            filename,
            caption,
          },
        }),
      });
      const sendJson = (await sendRes.json().catch(() => ({}))) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      };
      if (!sendRes.ok) {
        res.status(200).json({
          sent: false,
          mode: 'fallback',
          reason: 'WHATSAPP_SEND_FAILED',
          error_detail: sendJson.error?.message ?? `Send failed (${sendRes.status})`,
          recipient: phone,
          recipient_digits: digits,
          filename,
          caption,
          whatsapp_url: `https://wa.me/${digits}?text=${encodeURIComponent(caption)}`,
          pdf_available: true,
        });
        return;
      }

      const messageId = sendJson.messages?.[0]?.id ?? null;

      // 3) Save ONLY lightweight audit record (NEVER the PDF bytes!)
      await withOrgTransaction(req.auth!.orgId, async (tx) => {
        await recordAuditLog(tx, {
          orgId: req.auth!.orgId,
          actorUserId: req.auth!.userId,
          entity: 'worker_statement',
          entityId: payload.worker.id,
          action: 'create',
          reason: `Sent single-page PDF statement on WhatsApp to ${phone}`,
          newValue: {
            channel: 'whatsapp_cloud_api',
            recipient: phone,
            period_start: b.period_start,
            period_end: b.period_end,
            filename,
            message_id: messageId,
          },
        });
      });

      res.status(200).json({
        sent: true,
        mode: 'cloud_api',
        recipient: phone,
        filename,
        message_id: messageId,
      });
    } catch (err) {
      next(err);
    }
  }
);

/** POST /api/v1/reports/site-summary (Rich Site / Org Payroll Summary + Daily Chart) */
router.post(
  '/reports/site-summary',
  requirePermission('canViewRatesAndBalances'),
  validateBody(siteSummarySchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof siteSummarySchema>;
      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const orgRes = await tx.query<{ name: string }>(`select name from organizations where id = $1`, [req.auth!.orgId]);
        let siteRow: { id: string | null; name: string } = { id: null, name: 'All Sites' };
        if (b.site_id) {
          const siteRes = await tx.query(`select id, name from sites where id = $1 and org_id = $2 and deleted_at is null`, [
            b.site_id,
            req.auth!.orgId,
          ]);
          if (!siteRes.rows[0]) throw AppError.notFound('SITE_NOT_FOUND', 'Site not found');
          siteRow = siteRes.rows[0];
        }

        const attParams: unknown[] = [req.auth!.orgId, b.period_start, b.period_end];
        let attSiteFilter = '';
        let wlSiteFilter = '';
        let txnSiteFilter = '';
        if (b.site_id) {
          attParams.push(b.site_id);
          attSiteFilter = `and a.site_id = $4`;
          wlSiteFilter = `and l.site_id = $4`;
          txnSiteFilter = `and t.site_id = $4`;
        }

        const workerListParams: unknown[] = [req.auth!.orgId];
        let workerSiteWhere = '';
        if (b.site_id) {
          workerListParams.push(b.site_id);
          workerSiteWhere = `and exists (select 1 from worker_sites ws where ws.worker_id = w.id and ws.site_id = $2 and ws.deleted_at is null)`;
        }
        const wRows = await tx.query<{ id: string; name: string; category: string; phone_e164: string; balance_paise: string }>(
          `select w.id, w.name, w.category, w.phone_e164, coalesce(wb.balance_paise, 0)::bigint as balance_paise
           from workers w
           left join worker_balance wb on wb.worker_id = w.id
           where w.org_id = $1 and w.deleted_at is null ${workerSiteWhere}
           order by w.name asc`,
          workerListParams
        );

        const attRows = await tx.query(
          `select a.worker_id,
                  count(*) filter (where a.units > 0)::int as days_worked,
                  count(*) filter (where a.units = 0)::int as absent_days,
                  count(*) filter (where a.units = 0.5)::int as half_days,
                  coalesce(sum(a.ot_hours), 0) as ot_hours,
                  coalesce(sum(a.units), 0) as total_units,
                  coalesce(sum(a.earned_paise), 0)::bigint as earned_paise
           from attendance a
           where a.org_id = $1 and a.work_date between $2::date and $3::date and a.deleted_at is null ${attSiteFilter}
           group by a.worker_id`,
          attParams
        );

        const wlRows = await tx.query(
          `select l.worker_id,
                  coalesce(sum(case when l.counts_for_pay then l.amount_paise else 0 end), 0)::bigint as piece_earned_paise
           from work_logs l
           where l.org_id = $1 and l.work_date between $2::date and $3::date and l.deleted_at is null ${wlSiteFilter}
           group by l.worker_id`,
          attParams
        );

        const txnRows = await tx.query(
          `select t.worker_id,
                  coalesce(sum(case when t.type = 'bonus' and t.direction = 'credit' then t.amount_paise else 0 end), 0)::bigint as bonus_paise,
                  coalesce(sum(case when t.type = 'advance' and t.direction = 'debit' then t.amount_paise else 0 end), 0)::bigint as advances_paise,
                  coalesce(sum(case when t.type = 'payment' and t.direction = 'debit' then t.amount_paise else 0 end), 0)::bigint as payments_paise,
                  coalesce(sum(case when t.type = 'deduction' and t.direction = 'debit' then t.amount_paise else 0 end), 0)::bigint as deductions_paise,
                  coalesce(sum(case when t.type = 'reversal' then (case when t.direction = 'credit' then -t.amount_paise else t.amount_paise end) else 0 end), 0)::bigint as reversal_adj_paise,
                  coalesce(sum(case when t.direction = 'credit' then t.amount_paise else -t.amount_paise end), 0)::bigint as txn_net_paise
           from transactions t
           where t.org_id = $1 and t.txn_date between $2::date and $3::date and t.deleted_at is null ${txnSiteFilter}
             and t.type <> 'reversal'
             and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)
           group by t.worker_id`,
          attParams
        );

        const dailyRows = await tx.query(
          `select a.work_date::text as work_date,
                  count(*) filter (where a.units > 0)::int as present_count,
                  count(*) filter (where a.units = 0)::int as absent_count,
                  coalesce(sum(a.units), 0) as total_units,
                  coalesce(sum(a.earned_paise), 0)::bigint as cost_paise
           from attendance a
           where a.org_id = $1 and a.work_date between $2::date and $3::date and a.deleted_at is null ${attSiteFilter}
           group by a.work_date
           order by a.work_date asc`,
          attParams
        );

        const attMap = new Map(attRows.rows.map((r) => [r.worker_id, r]));
        const wlMap = new Map(wlRows.rows.map((r) => [r.worker_id, r]));
        const txnMap = new Map(txnRows.rows.map((r) => [r.worker_id, r]));

        const attListRows = await tx.query(
          `select a.worker_id, a.earned_paise, a.ot_hours, a.day_rate_paise
           from attendance a
           where a.org_id = $1 and a.work_date between $2::date and $3::date and a.deleted_at is null ${attSiteFilter}`,
          attParams
        );
        const wlListRows = await tx.query(
          `select l.worker_id, l.amount_paise
           from work_logs l
           where l.org_id = $1 and l.counts_for_pay and l.work_date between $2::date and $3::date and l.deleted_at is null ${wlSiteFilter}`,
          attParams
        );
        const txnListRows = await tx.query(
          `select t.worker_id, t.type, t.direction, t.amount_paise
           from transactions t
           where t.org_id = $1 and t.txn_date between $2::date and $3::date and t.deleted_at is null ${txnSiteFilter}
             and t.type <> 'reversal'
             and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)`,
          attParams
        );

        const attByW = new Map<string, Array<{ earnedPaise: number; otHours: number; dayRatePaise: number }>>();
        for (const r of attListRows.rows) {
          const list = attByW.get(r.worker_id) ?? [];
          list.push({ earnedPaise: Number(r.earned_paise), otHours: Number(r.ot_hours ?? 0), dayRatePaise: Number(r.day_rate_paise ?? 0) });
          attByW.set(r.worker_id, list);
        }
        const wlByW = new Map<string, number[]>();
        for (const r of wlListRows.rows) {
          const list = wlByW.get(r.worker_id) ?? [];
          list.push(Number(r.amount_paise));
          wlByW.set(r.worker_id, list);
        }
        const txnByW = new Map<string, Array<{ type: any; direction: any; amountPaise: number }>>();
        for (const r of txnListRows.rows) {
          const list = txnByW.get(r.worker_id) ?? [];
          list.push({ type: r.type, direction: r.direction, amountPaise: Number(r.amount_paise) });
          txnByW.set(r.worker_id, list);
        }

        const workers = wRows.rows.map((w) => {
          const a = attMap.get(w.id);
          const s = summarizeWorkerPeriod({
            openingPaise: 0,
            attendanceRows: attByW.get(w.id) ?? [],
            pieceEarningsPaise: wlByW.get(w.id) ?? [],
            transactions: txnByW.get(w.id) ?? [],
          });
          return {
            worker_id: w.id,
            worker_name: w.name,
            category: w.category,
            phone_e164: w.phone_e164,
            days_worked: Number(a?.days_worked ?? 0),
            absent_days: Number(a?.absent_days ?? 0),
            half_days: Number(a?.half_days ?? 0),
            ot_hours: Number(a?.ot_hours ?? 0),
            total_units: Number(Number(a?.total_units ?? 0).toFixed(2)),
            earned_paise: s.earnedPaise,
            attendance_earned_paise: s.attendanceEarnedPaise,
            piece_earned_paise: s.pieceEarnedPaise,
            bonus_paise: s.bonusPaise,
            advances_paise: s.advancesPaise,
            payments_paise: s.paidPaise,
            deductions_paise: s.deductionsPaise,
            opening_adjustments_paise: s.adjustmentsPaise,
            net_paise: s.periodNetPaise,
            current_balance_paise: Number(w.balance_paise ?? 0),
          };
        });

        const totalUnits = Number(workers.reduce((s, w) => s + w.total_units, 0).toFixed(2));
        const attEarnedTotal = workers.reduce((s, w) => s + w.attendance_earned_paise, 0);
        const pieceEarnedTotal = workers.reduce((s, w) => s + w.piece_earned_paise, 0);
        const earnedTotal = attEarnedTotal + pieceEarnedTotal;
        const bonusTotal = workers.reduce((s, w) => s + w.bonus_paise, 0);
        const advancesTotal = workers.reduce((s, w) => s + w.advances_paise, 0);
        const paymentsTotal = workers.reduce((s, w) => s + w.payments_paise, 0);
        const deductionsTotal = workers.reduce((s, w) => s + w.deductions_paise, 0);
        const adjustmentsTotal = workers.reduce((s, w) => s + w.opening_adjustments_paise, 0);
        const totalCostPaise = earnedTotal;
        const netPayablePaise = workers.reduce((s, w) => s + w.net_paise, 0);

        const dailyTotals = dailyRows.rows.map((d) => ({
          work_date: d.work_date,
          present_count: Number(d.present_count),
          absent_count: Number(d.absent_count),
          total_units: Number(Number(d.total_units).toFixed(2)),
          cost_paise: Number(d.cost_paise),
        }));

        const whatsappMessage = [
          `*${orgRes.rows[0]?.name ?? 'HazriBook'}* — ${siteRow.name}`,
          `Period: ${b.period_start} to ${b.period_end}`,
          `Workers: ${workers.length} | Units: ${totalUnits}`,
          `Earned (Hazri + Work): ${formatINRPaise(attEarnedTotal + pieceEarnedTotal)}`,
          bonusTotal > 0 ? `Bonus: +${formatINRPaise(bonusTotal)}` : null,
          `Advances: ${formatINRPaise(advancesTotal)} | Paid: ${formatINRPaise(paymentsTotal)}`,
          deductionsTotal > 0 ? `Deductions: ${formatINRPaise(deductionsTotal)}` : null,
          `*Net Period Balance: ${formatINRPaise(netPayablePaise)}*`,
        ].filter(Boolean).join('\n');

        const exportId = newId();
        const payload = {
          business_name: orgRes.rows[0]?.name ?? 'HazriBook',
          site: siteRow,
          period_start: b.period_start,
          period_end: b.period_end,
          worker_count: workers.length,
          total_units: totalUnits,
          attendance_earned_paise: attEarnedTotal,
          piece_earned_paise: pieceEarnedTotal,
          bonus_paise: bonusTotal,
          advances_paise: advancesTotal,
          payments_paise: paymentsTotal,
          deductions_paise: deductionsTotal,
          total_cost_paise: totalCostPaise,
          opening_adjustments_paise: adjustmentsTotal,
          net_payable_paise: netPayablePaise,
          daily_totals: dailyTotals,
          workers,
        };
        return { export_id: exportId, status: 'ready', whatsapp_message: whatsappMessage, summary: payload };
      });
      res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  }
);

/** POST /api/v1/reports/monthly-overview (Multi-month comparison across last N months) */
router.post(
  '/reports/monthly-overview',
  requirePermission('canViewRatesAndBalances'),
  validateBody(monthlyOverviewSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof monthlyOverviewSchema>;
      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        const today = todayIST();
        const endDate = today;
        const startD = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
        startD.setUTCMonth(startD.getUTCMonth() - (b.months - 1));
        const startDate = startD.toISOString().slice(0, 10);

        const params: unknown[] = [req.auth!.orgId, startDate, endDate];
        let siteFilterAtt = '';
        let siteFilterWl = '';
        let siteFilterTxn = '';
        if (b.site_id) {
          params.push(b.site_id);
          siteFilterAtt = 'and site_id = $4';
          siteFilterWl = 'and site_id = $4';
          siteFilterTxn = 'and site_id = $4';
        }

        const attRes = await tx.query(
          `select to_char(work_date, 'YYYY-MM') as ym,
                  work_date::text as work_date,
                  earned_paise,
                  ot_hours,
                  day_rate_paise,
                  units
           from attendance
           where org_id = $1 and work_date between $2::date and $3::date and deleted_at is null ${siteFilterAtt}`,
          params
        );
        const wlRes = await tx.query(
          `select to_char(work_date, 'YYYY-MM') as ym, amount_paise
           from work_logs
           where org_id = $1 and counts_for_pay and work_date between $2::date and $3::date and deleted_at is null ${siteFilterWl}`,
          params
        );
        const txnRes = await tx.query(
          `select to_char(txn_date, 'YYYY-MM') as ym, type, direction, amount_paise
           from transactions t
           where t.org_id = $1 and t.txn_date between $2::date and $3::date and t.deleted_at is null ${siteFilterTxn}
             and t.type <> 'reversal'
             and not exists (select 1 from transactions rv where rv.reverses_txn_id = t.id and rv.deleted_at is null)`,
          params
        );

        const attByM = new Map<string, any[]>();
        for (const r of attRes.rows) {
          const list = attByM.get(r.ym) ?? [];
          list.push(r);
          attByM.set(r.ym, list);
        }
        const wlByM = new Map<string, number[]>();
        for (const r of wlRes.rows) {
          const list = wlByM.get(r.ym) ?? [];
          list.push(Number(r.amount_paise));
          wlByM.set(r.ym, list);
        }
        const txnByM = new Map<string, Array<{ type: any; direction: any; amountPaise: number }>>();
        for (const r of txnRes.rows) {
          const list = txnByM.get(r.ym) ?? [];
          list.push({ type: r.type, direction: r.direction, amountPaise: Number(r.amount_paise) });
          txnByM.set(r.ym, list);
        }

        const months: Array<{
          month: string;
          label: string;
          days_recorded: number;
          present_entries: number;
          total_units: number;
          attendance_earned_paise: number;
          piece_earned_paise: number;
          bonus_paise: number;
          advances_paise: number;
          payments_paise: number;
          deductions_paise: number;
          opening_adjustments_paise: number;
          total_wages_paise: number;
          total_cost_paise: number;
          total_paid_out_paise: number;
          net_dues_paise: number;
        }> = [];

        const cur = new Date(startD.getTime());
        for (let i = 0; i < b.months; i++) {
          const ym = cur.toISOString().slice(0, 7);
          const aRows = attByM.get(ym) ?? [];
          const wAmounts = wlByM.get(ym) ?? [];
          const tRows = txnByM.get(ym) ?? [];
          const s = summarizeWorkerPeriod({
            openingPaise: 0,
            attendanceRows: aRows.map((x) => ({
              earnedPaise: Number(x.earned_paise),
              otHours: Number(x.ot_hours ?? 0),
              dayRatePaise: Number(x.day_rate_paise ?? 0),
            })),
            pieceEarningsPaise: wAmounts,
            transactions: tRows,
          });
          const distinctDays = new Set(aRows.map((x) => x.work_date)).size;
          const presentEntries = aRows.filter((x) => Number(x.units) > 0).length;
          const totalUnits = Number(aRows.reduce((acc, x) => acc + Number(x.units), 0).toFixed(2));
          months.push({
            month: ym,
            label: formatMonthLabel(`${ym}-01`),
            days_recorded: distinctDays,
            present_entries: presentEntries,
            total_units: totalUnits,
            attendance_earned_paise: s.attendanceEarnedPaise,
            piece_earned_paise: s.pieceEarnedPaise,
            bonus_paise: s.bonusPaise,
            advances_paise: s.advancesPaise,
            payments_paise: s.paidPaise,
            deductions_paise: s.deductionsPaise,
            opening_adjustments_paise: s.adjustmentsPaise,
            total_wages_paise: s.earnedPaise,
            total_cost_paise: s.earnedPaise, // RP-3: wages = attendance + piece (bonus kept separate!)
            total_paid_out_paise: s.advancesPaise + s.paidPaise,
            net_dues_paise: s.periodNetPaise, // EXACT sum: earned + bonus + opening/adjustments - adv - paid - ded
          });
          cur.setUTCMonth(cur.getUTCMonth() + 1);
        }

        return {
          period_start: startDate,
          period_end: endDate,
          months,
          totals: {
            total_units: Number(months.reduce((s, m) => s + m.total_units, 0).toFixed(2)),
            total_wages_paise: months.reduce((s, m) => s + m.total_wages_paise, 0),
            total_cost_paise: months.reduce((s, m) => s + m.total_cost_paise, 0),
            bonus_paise: months.reduce((s, m) => s + m.bonus_paise, 0),
            opening_adjustments_paise: months.reduce((s, m) => s + m.opening_adjustments_paise, 0),
            total_paid_out_paise: months.reduce((s, m) => s + m.total_paid_out_paise, 0),
            advances_paise: months.reduce((s, m) => s + m.advances_paise, 0),
            payments_paise: months.reduce((s, m) => s + m.payments_paise, 0),
            deductions_paise: months.reduce((s, m) => s + m.deductions_paise, 0),
            net_dues_paise: months.reduce((s, m) => s + m.net_dues_paise, 0),
          },
        };
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  }
);

/** POST /api/v1/reports/muster-roll — SEC-04: munshi site-scoping & redact earnings when rates hidden */
router.post(
  '/reports/muster-roll',
  requirePermission('canGenerateReports'),
  validateBody(musterSchema),
  async (req, res, next) => {
    try {
      const b = req.body as z.infer<typeof musterSchema>;
      const canSeeMoney = req.auth!.permissions.canViewRatesAndBalances;
      const data = await withOrgTransaction(req.auth!.orgId, async (tx) => {
        if (req.auth!.role === 'munshi') {
          if (!b.site_id) {
            throw AppError.forbidden('SITE_REQUIRED', 'Munshi can only request muster roll for an assigned site.');
          }
          const assigned = await isUserAssignedToSite(tx, req.auth!.orgId, req.auth!.userId, b.site_id);
          if (!assigned) throw AppError.forbidden('SITE_NOT_ASSIGNED', 'You are not assigned to this site.');
        }
        const orgRes = await tx.query<{ name: string }>(`select name from organizations where id = $1`, [req.auth!.orgId]);
        let siteName = 'All Sites';
        const params: unknown[] = [req.auth!.orgId, b.period_start, b.period_end];
        let siteClause = '';
        if (b.site_id) {
          const sRes = await tx.query<{ name: string }>(`select name from sites where id = $1 and org_id = $2`, [b.site_id, req.auth!.orgId]);
          if (sRes.rows[0]) siteName = sRes.rows[0].name;
          params.push(b.site_id);
          siteClause = `and a.site_id = $${params.length}`;
        }
        const rows = await tx.query(
          `select w.id as worker_id, w.name as worker_name, w.category, a.work_date::text as work_date,
                  a.mark, a.units, a.ot_hours, a.day_rate_paise, a.earned_paise
           from attendance a
           join workers w on w.id = a.worker_id
           where a.org_id = $1 and a.work_date between $2::date and $3::date and a.deleted_at is null ${siteClause}
           order by w.name asc, a.work_date asc`,
          params
        );
        // RP-2: Include piece-work (counts_for_pay = true) so Muster Roll matches Statement, Site Summary & Settlement!
        const pieceClause = b.site_id ? `and l.site_id = $4` : '';
        const pieceRows = await tx.query(
          `select w.id as worker_id, w.name as worker_name, w.category, l.amount_paise
           from work_logs l
           join workers w on w.id = l.worker_id
           where l.org_id = $1 and l.counts_for_pay and l.work_date between $2::date and $3::date and l.deleted_at is null ${pieceClause}`,
          params
        );
        const byWorker = new Map<string, {
          worker_id: string;
          worker_name: string;
          category: string;
          days: Record<string, number>;
          marks: Record<string, string>;
          present_days: number;
          half_days: number;
          absent_days: number;
          ot_days: number;
          ot_hours: number;
          total_units: number;
          attendance_items: Array<{ earnedPaise: number; otHours: number; dayRatePaise: number }>;
          piece_items: number[];
          attendance_earned_paise: number;
          piece_earned_paise: number;
          total_earned_paise: number;
        }>();
        const ensureEntry = (workerId: string, workerName: string, category: string) => {
          let entry = byWorker.get(workerId);
          if (!entry) {
            entry = {
              worker_id: workerId,
              worker_name: workerName,
              category,
              days: {},
              marks: {},
              present_days: 0,
              half_days: 0,
              absent_days: 0,
              ot_days: 0,
              ot_hours: 0,
              total_units: 0,
              attendance_items: [],
              piece_items: [],
              attendance_earned_paise: 0,
              piece_earned_paise: 0,
              total_earned_paise: 0,
            };
            byWorker.set(workerId, entry);
          }
          return entry;
        };
        for (const r of rows.rows) {
          const entry = ensureEntry(r.worker_id, r.worker_name, r.category);
          const u = Number(r.units);
          entry.days[r.work_date] = (entry.days[r.work_date] ?? 0) + u;
          entry.marks[r.work_date] = r.mark;
          if (u === 0) entry.absent_days++;
          else if (u === 0.5) entry.half_days++;
          else {
            entry.present_days++;
            if (u > 1) entry.ot_days++;
          }
          entry.ot_hours = Number((entry.ot_hours + Number(r.ot_hours ?? 0)).toFixed(2));
          entry.total_units = Number((entry.total_units + u).toFixed(2));
          entry.attendance_items.push({
            earnedPaise: Number(r.earned_paise),
            otHours: Number(r.ot_hours ?? 0),
            dayRatePaise: Number(r.day_rate_paise ?? 0),
          });
        }
        for (const p of pieceRows.rows) {
          const entry = ensureEntry(p.worker_id, p.worker_name, p.category);
          entry.piece_items.push(Number(p.amount_paise));
        }
        const finalRows = Array.from(byWorker.values())
          .sort((a, b) => a.worker_name.localeCompare(b.worker_name))
          .map(({ attendance_items, piece_items, ...rest }) => {
            const s = summarizeWorkerPeriod({
              openingPaise: 0,
              attendanceRows: attendance_items,
              pieceEarningsPaise: piece_items,
              transactions: [],
            });
            return {
              ...rest,
              attendance_earned_paise: canSeeMoney ? s.attendanceEarnedPaise : null,
              piece_earned_paise: canSeeMoney ? s.pieceEarnedPaise : null,
              total_earned_paise: canSeeMoney ? s.earnedPaise : null,
            };
          });
        const payload = {
          business_name: orgRes.rows[0]?.name ?? 'HazriBook',
          site_name: siteName,
          period_start: b.period_start,
          period_end: b.period_end,
          totals: {
            attendance_earned_paise: canSeeMoney ? finalRows.reduce((s, r) => s + Number(r.attendance_earned_paise ?? 0), 0) : null,
            piece_earned_paise: canSeeMoney ? finalRows.reduce((s, r) => s + Number(r.piece_earned_paise ?? 0), 0) : null,
            total_earned_paise: canSeeMoney ? finalRows.reduce((s, r) => s + Number(r.total_earned_paise ?? 0), 0) : null,
          },
          rows: finalRows,
        };
        const exportId = newId();
        return { export_id: exportId, status: 'ready', muster_roll: payload };
      });
      res.status(200).json(data);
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
        return { export_id: exportId, status: 'ready', report: payload };
      });
      res.status(200).json(data);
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
        return { export_id: exportId, status: 'ready', receipt: payload };
      });
      res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  }
);

/** GET /api/v1/exports/:id — SEC-05: require financial report permission & valid UUID */
router.get('/exports/:id', validateUuidParam('id'), requirePermission('canViewRatesAndBalances'), async (req, res, next) => {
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
