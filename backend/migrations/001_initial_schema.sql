-- HazriBook Initial Schema (PostgreSQL 16 / Supabase Free compatible)
-- 100% Lifetime-Free, NO SMS OTP (Google Sign-In + Email/Mobile Password + 6-char WhatsApp Invite Code)
-- All money columns are whole paise (bigint). All IDs are client- or server-generated UUIDs.
-- Every business table carries org_id, rev, created_at, updated_at, deleted_at.

-- ============================================================================
-- ENUMS
-- ============================================================================
do $$ begin
  create type user_role as enum ('owner', 'munshi', 'accountant');
exception when duplicate_object then null; end $$;

do $$ begin
  create type worker_category as enum ('labour', 'skilled', 'staff', 'piece', 'gang_member');
exception when duplicate_object then null; end $$;

do $$ begin
  create type txn_type as enum ('advance', 'payment', 'deduction', 'bonus', 'opening', 'reversal');
exception when duplicate_object then null; end $$;

-- ============================================================================
-- ORGANIZATIONS & SETTINGS
-- ============================================================================
create table if not exists organizations (
  id uuid primary key,
  name text not null,
  owner_name text,
  phone_e164 text,
  address text,
  logo_file_id uuid,
  -- Business settings (PRD Section 5 & 16)
  pay_cycle text not null default 'monthly' check (pay_cycle in ('weekly', 'fortnightly', 'monthly', 'custom')),
  ot_multiplier numeric(3,2) not null default 2.00 check (ot_multiplier >= 1 and ot_multiplier <= 4),
  monthly_divisor text not null default '26' check (monthly_divisor in ('26', '30', 'actual')),
  leave_paid_for_staff boolean not null default true,
  wo_paid_for_staff boolean not null default true,
  leave_paid_for_labour boolean not null default false,
  wo_paid_for_labour boolean not null default false,
  munshi_backdate_days int not null default 2 check (munshi_backdate_days >= 0 and munshi_backdate_days <= 30),
  munshi_can_view_rates boolean not null default false,
  default_language text not null default 'hi' check (default_language in ('hi', 'en', 'hinglish')),
  rounding_mode text not null default 'half_up' check (rounding_mode in ('half_up')),
  change_seq bigint not null default 0,
  rev int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ============================================================================
-- USERS, AUTH (NO OTP), SESSIONS, INVITATIONS, DEVICES
-- ============================================================================
create table if not exists users (
  id uuid primary key,
  name text not null,
  email text,
  phone_e164 text,                           -- optional or +91XXXXXXXXXX
  password_hash text,                        -- scrypt hash (salt:hash); null for Google-only users
  google_sub text,                           -- Google OAuth subject ID
  app_pin_hash text,                         -- optional synced hash not required; usually device-only
  preferred_language text not null default 'hi' check (preferred_language in ('hi', 'en', 'hinglish')),
  failed_login_count int not null default 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists users_email_uq on users(lower(email)) where email is not null and deleted_at is null;
create unique index if not exists users_phone_uq on users(phone_e164) where phone_e164 is not null and deleted_at is null;
create unique index if not exists users_google_sub_uq on users(google_sub) where google_sub is not null and deleted_at is null;

create table if not exists memberships (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  user_id uuid not null references users(id),
  role user_role not null,
  can_view_rates boolean,                    -- null = follow org setting for munshi
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists memberships_org_user_uq on memberships(org_id, user_id) where deleted_at is null;

create table if not exists invitations (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  code text not null,                        -- 6-char uppercase invite code (shared via WhatsApp, NO OTP)
  role user_role not null check (role in ('munshi', 'accountant')),
  invited_name text,
  invited_phone_e164 text,
  site_ids jsonb not null default '[]'::jsonb,
  created_by uuid not null references users(id),
  accepted_by uuid references users(id),
  accepted_at timestamptz,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists invitations_code_uq on invitations(upper(code)) where accepted_at is null and revoked_at is null;

create table if not exists devices (
  id uuid primary key,
  org_id uuid references organizations(id),
  user_id uuid not null references users(id),
  device_name text,
  platform text not null default 'android' check (platform in ('android', 'ios', 'web')),
  app_version text,
  push_token text,
  last_sync_cursor bigint not null default 0,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists refresh_tokens (
  id uuid primary key,
  user_id uuid not null references users(id),
  org_id uuid not null references organizations(id),
  device_id uuid references devices(id),
  token_hash text not null unique,           -- SHA-256 of raw opaque token
  expires_at timestamptz not null,
  revoked_at timestamptz,
  replaced_by_id uuid references refresh_tokens(id),
  created_at timestamptz not null default now()
);
create index if not exists refresh_tokens_user_idx on refresh_tokens(user_id) where revoked_at is null;

-- ============================================================================
-- FILES & EXPORTS
-- ============================================================================
create table if not exists files (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  kind text not null check (kind in ('worker_photo', 'id_proof', 'attendance_photo', 'work_photo', 'receipt', 'pdf', 'org_logo')),
  storage_key text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  uploaded_by uuid references users(id),
  status text not null default 'pending' check (status in ('pending', 'ready')),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists exports (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  report_type text not null check (report_type in ('worker_statement', 'site_summary', 'muster_roll', 'outstanding', 'payment_receipt', 'settlement_sheet')),
  params jsonb not null default '{}'::jsonb,
  payload jsonb not null default '{}'::jsonb,
  whatsapp_message text,
  file_id uuid references files(id),
  status text not null default 'ready' check (status in ('queued', 'ready', 'failed')),
  created_by uuid not null references users(id),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- SITES
-- ============================================================================
create table if not exists sites (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  name text not null,
  client_name text,
  address text,
  lat numeric(9,6),
  lng numeric(9,6),
  status text not null default 'active' check (status in ('active', 'archived')),
  rev int not null default 1,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists sites_org_idx on sites(org_id) where deleted_at is null;

create table if not exists site_members (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  site_id uuid not null references sites(id),
  user_id uuid not null references users(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists site_members_uq on site_members(org_id, site_id, user_id) where deleted_at is null;

-- ============================================================================
-- WORKERS, GANGS, RATE HISTORY
-- ============================================================================
create table if not exists workers (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  name text not null,
  phone_e164 text not null,                  -- +91XXXXXXXXXX unique per org
  category worker_category not null,
  gang_id uuid,
  joined_on date,
  left_on date,
  photo_file_id uuid references files(id),
  address text,
  id_type text,
  id_last4 text,                             -- DPDP safe: only last 4 digits in plain
  id_number_enc text,                        -- AES-256-GCM encrypted (optional)
  upi_id text,
  bank_account_enc text,                     -- AES-256-GCM encrypted (optional)
  ifsc text,
  emergency_name text,
  emergency_phone text,
  notes text,
  status text not null default 'active' check (status in ('active', 'archived')),
  rev int not null default 1,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists workers_phone_uq on workers(org_id, phone_e164) where deleted_at is null;
create index if not exists workers_org_status_idx on workers(org_id, status) where deleted_at is null;

create table if not exists gangs (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  name text not null,
  leader_worker_id uuid references workers(id),
  pay_through_leader boolean not null default false,
  rev int not null default 1,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

do $$ begin
  alter table workers add constraint workers_gang_fk foreign key (gang_id) references gangs(id);
exception when duplicate_object then null; end $$;

create table if not exists worker_sites (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  worker_id uuid not null references workers(id),
  site_id uuid not null references sites(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists worker_sites_uq on worker_sites(org_id, worker_id, site_id) where deleted_at is null;

create table if not exists rate_history (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  worker_id uuid not null references workers(id),
  effective_from date not null,
  rate_type text not null check (rate_type in ('day', 'month', 'hour')),
  amount_paise bigint not null check (amount_paise >= 0),
  ot_rate_paise bigint,
  rev int not null default 1,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists rate_hist_idx on rate_history(worker_id, effective_from desc) where deleted_at is null;

-- ============================================================================
-- SETTLEMENTS (defined before attendance/transactions FKs)
-- ============================================================================
create table if not exists settlements (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  period_start date not null,
  period_end date not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  notes text,
  closed_by uuid references users(id),
  closed_at timestamptz,
  rev int not null default 1,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (period_end >= period_start)
);
create index if not exists settlements_org_period_idx on settlements(org_id, period_start, period_end) where deleted_at is null;

create table if not exists settlement_lines (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  settlement_id uuid not null references settlements(id),
  worker_id uuid not null references workers(id),
  opening_paise bigint not null,
  earned_paise bigint not null,
  bonus_paise bigint not null,
  advances_paise bigint not null,
  payments_paise bigint not null,
  deductions_paise bigint not null,
  payable_paise bigint not null,
  paid_paise bigint not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists settlement_lines_uq on settlement_lines(settlement_id, worker_id);

-- ============================================================================
-- ATTENDANCE (HAZRI)
-- ============================================================================
create table if not exists attendance (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  worker_id uuid not null references workers(id),
  site_id uuid not null references sites(id),
  work_date date not null,
  mark text not null check (mark in ('P', 'H', 'A', 'L', 'WO', 'X')),
  units numeric(3,2) not null check (units >= 0 and units <= 3),
  ot_hours numeric(4,2) not null default 0 check (ot_hours >= 0 and ot_hours <= 16),
  in_time text,
  out_time text,
  day_rate_paise bigint not null check (day_rate_paise >= 0),
  ot_multiplier numeric(3,2) not null default 2.00,
  earned_paise bigint not null check (earned_paise >= 0),
  note text,
  photo_file_id uuid references files(id),
  lat numeric(9,6),
  lng numeric(9,6),
  state text not null default 'open' check (state in ('open', 'submitted', 'locked')),
  settlement_id uuid references settlements(id),
  marked_by uuid not null,
  rev int not null default 1,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists attendance_uq on attendance(org_id, worker_id, site_id, work_date) where deleted_at is null;
create index if not exists attendance_site_day on attendance(org_id, site_id, work_date) where deleted_at is null;
create index if not exists attendance_worker_day on attendance(org_id, worker_id, work_date) where deleted_at is null;

-- ============================================================================
-- WORK TYPES & WORK LOGS
-- ============================================================================
create table if not exists work_types (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  name text not null,
  name_hi text,
  unit text not null default 'sq ft',
  default_rate_paise bigint not null default 0 check (default_rate_paise >= 0),
  rev int not null default 1,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists work_types_name_uq on work_types(org_id, lower(name)) where deleted_at is null;

create table if not exists work_logs (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  worker_id uuid not null references workers(id),
  site_id uuid references sites(id),
  work_date date not null,
  work_type_id uuid not null references work_types(id),
  quantity numeric(12,3) not null check (quantity >= 0),
  unit text not null,
  rate_paise bigint not null default 0 check (rate_paise >= 0),
  amount_paise bigint not null default 0 check (amount_paise >= 0),
  counts_for_pay boolean not null default false,
  note text,
  photo_file_id uuid references files(id),
  settlement_id uuid references settlements(id),
  rev int not null default 1,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists work_logs_worker_day on work_logs(org_id, worker_id, work_date) where deleted_at is null;

-- ============================================================================
-- TRANSACTIONS (APPEND-ONLY MONEY LEDGER)
-- ============================================================================
create table if not exists transactions (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  worker_id uuid not null references workers(id),
  site_id uuid references sites(id),
  txn_date date not null,
  type txn_type not null,
  direction text not null check (direction in ('credit', 'debit')),
  amount_paise bigint not null check (amount_paise > 0),
  mode text check (mode in ('cash', 'upi', 'bank', 'cheque', 'other')),
  note text,
  receipt_file_id uuid references files(id),
  reverses_txn_id uuid references transactions(id),
  settlement_id uuid references settlements(id),
  created_by uuid not null,
  updated_by uuid,
  rev int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists txn_worker on transactions(org_id, worker_id, txn_date) where deleted_at is null;
create unique index if not exists txn_reversal_uq on transactions(reverses_txn_id) where reverses_txn_id is not null and deleted_at is null;

-- ============================================================================
-- AUDIT LOG, CHANGE LOG (SYNC CURSOR), SYNC OPS & IDEMPOTENCY
-- ============================================================================
create table if not exists audit_log (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  actor_user_id uuid not null,
  entity text not null,
  entity_id uuid not null,
  action text not null check (action in ('create', 'update', 'delete', 'restore', 'reverse', 'submit', 'lock', 'close')),
  reason text,
  old_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_entity_idx on audit_log(org_id, entity, entity_id, created_at desc);

create table if not exists change_log (
  org_id uuid not null references organizations(id),
  seq bigint not null,
  entity text not null,
  entity_id uuid not null,
  action text not null check (action in ('upsert', 'delete')),
  rev int not null,
  data jsonb,
  created_at timestamptz not null default now(),
  primary key (org_id, seq)
);

create table if not exists sync_ops (
  op_id uuid primary key,
  org_id uuid not null references organizations(id),
  device_id uuid,
  user_id uuid not null,
  entity text not null,
  action text not null,
  status text not null check (status in ('applied', 'conflict', 'rejected')),
  code text,
  message text,
  response jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists sync_ops_device_idx on sync_ops(org_id, device_id, created_at desc);

create table if not exists idempotency_keys (
  org_id uuid not null,
  user_id uuid not null,
  idem_key text not null,
  method text not null,
  path text not null,
  status_code int not null,
  response_body jsonb not null,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id, idem_key)
);

-- ============================================================================
-- COMPUTED WORKER BALANCE VIEW (PRD Section 11)
-- Positive = contractor owes worker ("Dena hai")
-- Negative = worker took extra advance ("Lena hai")
-- ============================================================================
create or replace view worker_balance as
select
  w.id as worker_id,
  w.org_id,
  coalesce((
    select sum(a.earned_paise)
    from attendance a
    where a.worker_id = w.id and a.org_id = w.org_id and a.deleted_at is null
  ), 0)::bigint as attendance_earned_paise,
  coalesce((
    select sum(l.amount_paise)
    from work_logs l
    where l.worker_id = w.id and l.org_id = w.org_id and l.counts_for_pay and l.deleted_at is null
  ), 0)::bigint as piece_earned_paise,
  coalesce((
    select sum(case when t.direction = 'credit' then t.amount_paise else -t.amount_paise end)
    from transactions t
    where t.worker_id = w.id and t.org_id = w.org_id and t.deleted_at is null
  ), 0)::bigint as txn_net_paise,
  (
    coalesce((
      select sum(a.earned_paise)
      from attendance a
      where a.worker_id = w.id and a.org_id = w.org_id and a.deleted_at is null
    ), 0)
    + coalesce((
      select sum(l.amount_paise)
      from work_logs l
      where l.worker_id = w.id and l.org_id = w.org_id and l.counts_for_pay and l.deleted_at is null
    ), 0)
    + coalesce((
      select sum(case when t.direction = 'credit' then t.amount_paise else -t.amount_paise end)
      from transactions t
      where t.worker_id = w.id and t.org_id = w.org_id and t.deleted_at is null
    ), 0)
  )::bigint as balance_paise
from workers w
where w.deleted_at is null;

-- ============================================================================
-- ROW-LEVEL SECURITY (TENANT ISOLATION BACKSTOP)
-- Activated whenever session sets: SELECT set_config('app.org_id', '<uuid>', true);
-- Safe with Supabase Free & standalone PostgreSQL 16 (non-owner roles enforce RLS;
-- owner roles ignore unless FORCE ROW LEVEL SECURITY is set).
-- ============================================================================
create or replace function app_current_org_id() returns uuid as $$
  select nullif(current_setting('app.org_id', true), '')::uuid;
$$ language sql stable;

alter table sites enable row level security;
alter table site_members enable row level security;
alter table workers enable row level security;
alter table gangs enable row level security;
alter table worker_sites enable row level security;
alter table rate_history enable row level security;
alter table attendance enable row level security;
alter table work_types enable row level security;
alter table work_logs enable row level security;
alter table transactions enable row level security;
alter table settlements enable row level security;
alter table settlement_lines enable row level security;
alter table files enable row level security;
alter table exports enable row level security;
alter table audit_log enable row level security;
alter table change_log enable row level security;
alter table sync_ops enable row level security;
alter table invitations enable row level security;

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
      'create policy tenant_isolation on %I using (app_current_org_id() is null or org_id = app_current_org_id()) with check (app_current_org_id() is null or org_id = app_current_org_id())',
      tbl
    );
  end loop;
end $$;
