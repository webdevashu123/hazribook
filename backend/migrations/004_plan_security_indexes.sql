-- Additive migration for HazriBook UI/UX + Security Plan (B1, B7, B15)
-- Safe to run multiple times (IF NOT EXISTS).

create table if not exists recovery_codes (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  code_hash text not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_recovery_codes_user on recovery_codes (user_id) where used_at is null;

create table if not exists password_resets (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  created_by uuid references users(id),
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_password_resets_user on password_resets (user_id) where used_at is null;

-- B15 Performance indexes
create index if not exists idx_txns_org_worker_date on transactions (org_id, worker_id, txn_date) where deleted_at is null;
create index if not exists idx_attendance_site_date on attendance (site_id, work_date) where deleted_at is null;
create index if not exists idx_workers_org_status on workers (org_id, status) where deleted_at is null;
