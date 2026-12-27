import type { DbExecutor } from './client';
import { getDb } from './client';
import { newId } from '../lib/crypto';
import type { MonthlyDivisorSetting } from '../calc/engine';

/** Run a callback inside a DB transaction with PostgreSQL RLS tenant org_id set. */
export async function withOrgTransaction<T>(
  orgId: string,
  fn: (tx: DbExecutor) => Promise<T>
): Promise<T> {
  return getDb().transaction(async (tx) => {
    await tx.query(`select set_config('app.org_id', $1, true)`, [orgId]);
    return fn(tx);
  });
}

/**
 * Append a monotonically increasing sequence number per organization to change_log.
 * Phones pull changes with GET /api/v1/sync/pull?cursor=<seq>.
 */
export async function recordChangeLog(
  tx: DbExecutor,
  params: {
    orgId: string;
    entity: string;
    entityId: string;
    action: 'upsert' | 'delete';
    rev: number;
    data: Record<string, unknown> | null;
  }
): Promise<string> {
  const seqRes = await tx.query<{ change_seq: string }>(
    `update organizations
     set change_seq = change_seq + 1
     where id = $1
     returning change_seq`,
    [params.orgId]
  );
  const seq = seqRes.rows[0]?.change_seq ?? '1';
  await tx.query(
    `insert into change_log (org_id, seq, entity, entity_id, action, rev, data)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
    [
      params.orgId,
      seq,
      params.entity,
      params.entityId,
      params.action,
      params.rev,
      params.data ? JSON.stringify(params.data) : null,
    ]
  );
  return String(seq);
}

/** Write an immutable audit trail entry (PRD Section 3 & 13). */
export async function recordAuditLog(
  tx: DbExecutor,
  params: {
    orgId: string;
    actorUserId: string;
    entity: string;
    entityId: string;
    action: 'create' | 'update' | 'delete' | 'restore' | 'reverse' | 'submit' | 'lock' | 'close';
    reason?: string | null;
    oldValue?: Record<string, unknown> | null;
    newValue?: Record<string, unknown> | null;
  }
): Promise<void> {
  await tx.query(
    `insert into audit_log (id, org_id, actor_user_id, entity, entity_id, action, reason, old_value, new_value)
     values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb)`,
    [
      newId(),
      params.orgId,
      params.actorUserId,
      params.entity,
      params.entityId,
      params.action,
      params.reason ?? null,
      params.oldValue ? JSON.stringify(params.oldValue) : null,
      params.newValue ? JSON.stringify(params.newValue) : null,
    ]
  );
}

/**
 * Look up a worker's effective day rate (in paise) on a given work_date.
 * Handles both 'day' rates and 'month' salaries converted via org's monthly_divisor.
 */
export async function getWorkerDayRateOnDate(
  tx: DbExecutor,
  orgId: string,
  workerId: string,
  workDate: string,
  monthlyDivisorSetting: MonthlyDivisorSetting
): Promise<{ ratePaise: number; rateType: string }> {
  const res = await tx.query<{ rate_type: string; amount_paise: string }>(
    `select rate_type, amount_paise
     from rate_history
     where org_id = $1 and worker_id = $2 and effective_from <= $3::date and deleted_at is null
     order by effective_from desc, created_at desc
     limit 1`,
    [orgId, workerId, workDate]
  );

  // Fallback to earliest rate if work_date is before joining date
  const fallbackRes =
    res.rows.length > 0
      ? res
      : await tx.query<{ rate_type: string; amount_paise: string }>(
          `select rate_type, amount_paise
           from rate_history
           where org_id = $1 and worker_id = $2 and deleted_at is null
           order by effective_from asc, created_at asc
           limit 1`,
          [orgId, workerId]
        );

  if (fallbackRes.rows.length === 0) {
    return { ratePaise: 0, rateType: 'day' };
  }

  const row = fallbackRes.rows[0];
  const rawPaise = Number(row.amount_paise);

  if (row.rate_type === 'month') {
    const [year, month] = workDate.split('-').map(Number);
    const divisor =
      monthlyDivisorSetting === '26'
        ? 26
        : monthlyDivisorSetting === '30'
        ? 30
        : new Date(Date.UTC(year, month, 0)).getUTCDate();
    return { ratePaise: Math.floor(rawPaise / divisor + 0.5 + 1e-9), rateType: 'month' };
  }

  return { ratePaise: rawPaise, rateType: row.rate_type };
}

/** Check whether a date falls inside any closed settlement for the organization. */
export async function findClosedSettlementForDate(
  tx: DbExecutor,
  orgId: string,
  dateStr: string
): Promise<{ id: string; period_start: string; period_end: string } | null> {
  const res = await tx.query<{ id: string; period_start: string; period_end: string }>(
    `select id, period_start::text as period_start, period_end::text as period_end
     from settlements
     where org_id = $1
       and status = 'closed'
       and deleted_at is null
       and $2::date between period_start and period_end
     limit 1`,
    [orgId, dateStr]
  );
  return res.rows[0] ?? null;
}

/** Check if a munshi is assigned to a given site. */
export async function isUserAssignedToSite(
  tx: DbExecutor,
  orgId: string,
  userId: string,
  siteId: string
): Promise<boolean> {
  const res = await tx.query(
    `select 1 from site_members
     where org_id = $1 and site_id = $2 and user_id = $3 and deleted_at is null
     limit 1`,
    [orgId, siteId, userId]
  );
  return res.rows.length > 0;
}

/** Check if a munshi has access to a worker (assigned to at least one common active site). */
export async function isUserAssignedToWorker(
  tx: DbExecutor,
  orgId: string,
  userId: string,
  workerId: string
): Promise<boolean> {
  const res = await tx.query(
    `select 1 from worker_sites ws
     join site_members sm on sm.site_id = ws.site_id and sm.org_id = ws.org_id
     where ws.org_id = $1 and ws.worker_id = $2 and sm.user_id = $3
       and ws.deleted_at is null and sm.deleted_at is null
     limit 1`,
    [orgId, workerId, userId]
  );
  return res.rows.length > 0;
}

/** Acquire a transaction-scoped advisory lock to prevent race conditions (SEC-20). */
export async function acquireTxLock(tx: DbExecutor, key: string): Promise<void> {
  await tx.query(`select pg_advisory_xact_lock(hashtext($1))`, [key]);
}

export async function getOrgSettings(tx: DbExecutor, orgId: string) {
  const res = await tx.query<{
    id: string;
    name: string;
    ot_multiplier: string;
    monthly_divisor: MonthlyDivisorSetting;
    munshi_backdate_days: number;
    munshi_can_view_rates: boolean;
    pay_cycle: string;
    leave_paid_for_staff: boolean;
    wo_paid_for_staff: boolean;
    leave_paid_for_labour: boolean;
    wo_paid_for_labour: boolean;
    default_language: string;
  }>(
    `select id, name, ot_multiplier, monthly_divisor, munshi_backdate_days,
            munshi_can_view_rates, pay_cycle, leave_paid_for_staff,
            wo_paid_for_staff, leave_paid_for_labour, wo_paid_for_labour,
            default_language
     from organizations
     where id = $1 and deleted_at is null`,
    [orgId]
  );
  return res.rows[0] ?? null;
}
