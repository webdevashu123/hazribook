-- HazriBook Security Hardening Migration (005)
-- Addresses SEC-01, SEC-02, SEC-08, SEC-09, SEC-13, SEC-18 from SECURITY_AUDIT.md
-- 100% additive & idempotent (safe on both fresh PGlite and live Supabase PostgreSQL 16).

-- ============================================================================
-- 1. m-PIN DB-backed brute-force lockout (SEC-09)
-- ============================================================================
alter table users add column if not exists failed_pin_count int not null default 0;
alter table users add column if not exists pin_locked_until timestamptz;

-- ============================================================================
-- 2. Indexed recovery-code lookup (avoids 10x scrypt loop DoS — SEC-13)
-- ============================================================================
create table if not exists recovery_codes (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  code_hash text not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table recovery_codes add column if not exists code_lookup text;
create index if not exists idx_recovery_codes_lookup on recovery_codes (user_id, code_lookup) where used_at is null;

create table if not exists password_resets (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  created_by uuid references users(id),
  used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table password_resets add column if not exists code_lookup text;
create index if not exists idx_password_resets_lookup on password_resets (user_id, code_lookup) where used_at is null;

-- ============================================================================
-- 3. PostgreSQL-backed rate limiter buckets for serverless consistency (SEC-08)
-- ============================================================================
create table if not exists rate_limit_buckets (
  bucket_key text primary key,
  window_start timestamptz not null,
  count int not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists idx_rate_limit_updated on rate_limit_buckets (updated_at);

-- ============================================================================
-- 4. Idempotency request-body hash column (SEC-18)
-- ============================================================================
alter table idempotency_keys add column if not exists request_hash text;

-- ============================================================================
-- 5. Per-org unique index on sync_ops (org_id, op_id) (SEC-02)
-- ============================================================================
create unique index if not exists sync_ops_org_op_uq on sync_ops (org_id, op_id);

-- ============================================================================
-- 6. Fail-closed RLS on business tables + RLS on auth/core tables (SEC-01)
--    AND revoke public PostgREST access from Supabase anon/authenticated roles.
--    Note: Express connects as the DB owner / dedicated app role via DATABASE_URL.
--    For production defense-in-depth, also disable PostgREST Data API in Supabase
--    and migrate API DATABASE_URL to a dedicated non-owner role with FORCE RLS.
-- ============================================================================
alter table organizations enable row level security;
alter table users enable row level security;
alter table memberships enable row level security;
alter table devices enable row level security;
alter table refresh_tokens enable row level security;
alter table recovery_codes enable row level security;
alter table password_resets enable row level security;
alter table idempotency_keys enable row level security;
alter table rate_limit_buckets enable row level security;

-- Tighten tenant_isolation policies from FAIL-OPEN (is null or ...) to FAIL-CLOSED
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'sites', 'site_members', 'workers', 'gangs', 'worker_sites', 'rate_history',
    'attendance', 'work_types', 'work_logs', 'transactions', 'settlements',
    'settlement_lines', 'files', 'exports', 'audit_log', 'change_log',
    'sync_ops', 'invitations'
  ] loop
    execute format('drop policy if exists tenant_isolation on %I', tbl);
    execute format(
      'create policy tenant_isolation on %I using (app_current_org_id() is not null and org_id = app_current_org_id()) with check (app_current_org_id() is not null and org_id = app_current_org_id())',
      tbl
    );
  end loop;
end $$;

-- Deny Supabase anon/authenticated PostgREST roles from accessing public tables directly
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon';
    execute 'revoke all on all sequences in schema public from anon';
    execute 'revoke all on all functions in schema public from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on all tables in schema public from authenticated';
    execute 'revoke all on all sequences in schema public from authenticated';
    execute 'revoke all on all functions in schema public from authenticated';
  end if;
end $$;

-- Also prune old rate_limit_buckets & idempotency_keys efficiently
create or replace function public.purge_ephemeral_security_rows()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_rl int := 0;
  v_idem int := 0;
begin
  delete from public.rate_limit_buckets where updated_at < now() - interval '1 hour';
  get diagnostics v_rl = row_count;

  delete from public.idempotency_keys where created_at < now() - interval '72 hours';
  get diagnostics v_idem = row_count;

  return jsonb_build_object('rate_limit_deleted', v_rl, 'idempotency_deleted', v_idem);
end;
$$;
revoke all on function public.purge_ephemeral_security_rows() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.purge_ephemeral_security_rows() from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function public.purge_ephemeral_security_rows() from authenticated';
  end if;
end $$;
