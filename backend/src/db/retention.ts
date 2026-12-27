import type { DbClient } from './client';

const RETENTION_YEARS = 2;
const DAY_MS = 24 * 60 * 60 * 1000;
let lastPurgeAt = 0;

/** Returns YYYY-MM-DD for (today IST - 2 years). */
export function twoYearsAgoISO(): string {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  ist.setUTCFullYear(ist.getUTCFullYear() - RETENTION_YEARS);
  return ist.toISOString().slice(0, 10);
}

/**
 * Hard-deletes attendance, work logs, transactions, settlements, logs, exports,
 * and expired auth records older than 2 years.
 * Safe to run on both Supabase PostgreSQL and embedded PGlite.
 */
export async function purgeRecordsOlderThan2Years(db: DbClient): Promise<{
  cutoffDate: string;
  deleted: Record<string, number>;
}> {
  const cutoffDate = twoYearsAgoISO();
  const cutoffIso = new Date(Date.now() - RETENTION_YEARS * 365 * DAY_MS).toISOString();

  return db.transaction(async (tx) => {
    const att = await tx.query(`delete from attendance where work_date < $1::date`, [cutoffDate]);
    const wl = await tx.query(`delete from work_logs where work_date < $1::date`, [cutoffDate]);

    await tx.query(
      `update transactions t
       set reverses_txn_id = null
       where t.reverses_txn_id is not null
         and exists (
           select 1 from transactions old_t
           where old_t.id = t.reverses_txn_id and old_t.txn_date < $1::date
         )`,
      [cutoffDate]
    );
    const txn = await tx.query(`delete from transactions where txn_date < $1::date`, [cutoffDate]);

    const slines = await tx.query(
      `delete from settlement_lines
       where settlement_id in (select id from settlements where period_end < $1::date)`,
      [cutoffDate]
    );
    const settle = await tx.query(
      `delete from settlements s
       where s.period_end < $1::date
         and not exists (select 1 from attendance a where a.settlement_id = s.id)
         and not exists (select 1 from work_logs w where w.settlement_id = s.id)
         and not exists (select 1 from transactions t where t.settlement_id = s.id)`,
      [cutoffDate]
    );

    const exp = await tx.query(`delete from exports where created_at < $1::timestamptz`, [cutoffIso]);
    const aud = await tx.query(`delete from audit_log where created_at < $1::timestamptz`, [cutoffIso]);
    const chg = await tx.query(`delete from change_log where created_at < $1::timestamptz`, [cutoffIso]);
    const syn = await tx.query(`delete from sync_ops where created_at < $1::timestamptz`, [cutoffIso]);
    const idem = await tx.query(`delete from idempotency_keys where created_at < now() - interval '72 hours'`);
    const rl = await tx.query(`delete from rate_limit_buckets where updated_at < now() - interval '1 hour'`).catch(() => ({ rowCount: 0 }));
    const tok = await tx.query(
      `delete from refresh_tokens
       where expires_at < now() - interval '7 days'
          or (revoked_at is not null and revoked_at < now() - interval '30 days')`
    );
    const inv = await tx.query(
      `delete from invitations
       where expires_at < $1::timestamptz
          or (accepted_at is not null and accepted_at < $1::timestamptz)
          or (revoked_at is not null and revoked_at < $1::timestamptz)`,
      [cutoffIso]
    );

    return {
      cutoffDate,
      deleted: {
        attendance: att.rowCount,
        work_logs: wl.rowCount,
        transactions: txn.rowCount,
        settlement_lines: slines.rowCount,
        settlements: settle.rowCount,
        exports: exp.rowCount,
        audit_log: aud.rowCount,
        change_log: chg.rowCount,
        sync_ops: syn.rowCount,
        idempotency_keys: idem.rowCount,
        rate_limit_buckets: rl.rowCount,
        refresh_tokens: tok.rowCount,
        invitations: inv.rowCount,
      },
    };
  });
}

/**
 * Throttled once-per-24h retention check (safe for serverless cold starts & Node servers).
 */
export async function maybeRunDailyRetention(db: DbClient): Promise<void> {
  const now = Date.now();
  if (now - lastPurgeAt < DAY_MS) return;
  lastPurgeAt = now;
  try {
    await purgeRecordsOlderThan2Years(db);
  } catch (err) {
    lastPurgeAt = 0;
    console.error('[retention] 2-year cleanup failed:', err instanceof Error ? err.message : 'unknown');
  }
}
