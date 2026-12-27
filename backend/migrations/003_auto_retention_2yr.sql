-- HazriBook 2-Year Automatic Data Retention
-- Permanently purges attendance, work_logs, transactions, settlements, exports,
-- audit_log, change_log, sync_ops, idempotency_keys, and expired auth records older than 2 years.
-- Workers, sites, organizations, users, memberships, and rate_history remain intact.

create or replace function public.purge_old_records(p_retention_interval interval default interval '2 years')
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cutoff_date date := (current_date - p_retention_interval)::date;
  v_cutoff_ts timestamptz := now() - p_retention_interval;
  v_att int := 0;
  v_work int := 0;
  v_txn int := 0;
  v_slines int := 0;
  v_settle int := 0;
  v_exports int := 0;
  v_audit int := 0;
  v_changelog int := 0;
  v_syncops int := 0;
  v_idem int := 0;
  v_tokens int := 0;
  v_invites int := 0;
begin
  -- 1. Attendance & work logs older than 2 years
  delete from public.attendance where work_date < v_cutoff_date;
  get diagnostics v_att = row_count;

  delete from public.work_logs where work_date < v_cutoff_date;
  get diagnostics v_work = row_count;

  -- 2. Detach self-referencing reversal FKs pointing to old transactions, then purge
  update public.transactions t
  set reverses_txn_id = null
  where t.reverses_txn_id is not null
    and exists (
      select 1 from public.transactions old_t
      where old_t.id = t.reverses_txn_id
        and old_t.txn_date < v_cutoff_date
    );

  delete from public.transactions where txn_date < v_cutoff_date;
  get diagnostics v_txn = row_count;

  -- 3. Closed/old settlements older than 2 years (only after child rows cleared)
  delete from public.settlement_lines sl
  using public.settlements s
  where sl.settlement_id = s.id and s.period_end < v_cutoff_date;
  get diagnostics v_slines = row_count;

  delete from public.settlements s
  where s.period_end < v_cutoff_date
    and not exists (select 1 from public.attendance a where a.settlement_id = s.id)
    and not exists (select 1 from public.work_logs wl where wl.settlement_id = s.id)
    and not exists (select 1 from public.transactions t where t.settlement_id = s.id);
  get diagnostics v_settle = row_count;

  -- 4. Operational logs, exports & idempotency older than 2 years
  delete from public.exports where created_at < v_cutoff_ts;
  get diagnostics v_exports = row_count;

  delete from public.audit_log where created_at < v_cutoff_ts;
  get diagnostics v_audit = row_count;

  delete from public.change_log where created_at < v_cutoff_ts;
  get diagnostics v_changelog = row_count;

  delete from public.sync_ops where created_at < v_cutoff_ts;
  get diagnostics v_syncops = row_count;

  delete from public.idempotency_keys where created_at < v_cutoff_ts;
  get diagnostics v_idem = row_count;

  -- 5. Expired/revoked refresh tokens and old invitations
  delete from public.refresh_tokens
  where expires_at < now() - interval '7 days'
     or (revoked_at is not null and revoked_at < now() - interval '30 days');
  get diagnostics v_tokens = row_count;

  delete from public.invitations
  where expires_at < v_cutoff_ts
     or (accepted_at is not null and accepted_at < v_cutoff_ts)
     or (revoked_at is not null and revoked_at < v_cutoff_ts);
  get diagnostics v_invites = row_count;

  return jsonb_build_object(
    'cutoff_date', v_cutoff_date,
    'attendance_deleted', v_att,
    'work_logs_deleted', v_work,
    'transactions_deleted', v_txn,
    'settlement_lines_deleted', v_slines,
    'settlements_deleted', v_settle,
    'exports_deleted', v_exports,
    'audit_log_deleted', v_audit,
    'change_log_deleted', v_changelog,
    'sync_ops_deleted', v_syncops,
    'idempotency_deleted', v_idem,
    'refresh_tokens_deleted', v_tokens,
    'invitations_deleted', v_invites
  );
end;
$$;

revoke all on function public.purge_old_records(interval) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.purge_old_records(interval) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function public.purge_old_records(interval) from authenticated';
  end if;
end $$;
