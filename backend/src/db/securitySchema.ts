import type { DbClient } from './client';

let done = false;

/**
 * Idempotent runtime guard so Vercel cold starts automatically apply the additive
 * columns/tables from 005_security_hardening.sql if the migration wasn't run manually yet.
 */
export async function ensureSecuritySchema(db: DbClient): Promise<void> {
  if (done) return;
  try {
    await db.exec(`
      alter table users add column if not exists failed_pin_count int not null default 0;
      alter table users add column if not exists pin_locked_until timestamptz;
      alter table idempotency_keys add column if not exists request_hash text;

      create table if not exists recovery_codes (
        id uuid primary key,
        user_id uuid not null references users(id) on delete cascade,
        code_hash text not null,
        code_lookup text,
        used_at timestamptz,
        created_at timestamptz not null default now()
      );
      alter table recovery_codes add column if not exists code_lookup text;

      create table if not exists password_resets (
        id uuid primary key,
        user_id uuid not null references users(id) on delete cascade,
        code_hash text not null,
        code_lookup text,
        expires_at timestamptz not null,
        created_by uuid references users(id),
        used_at timestamptz,
        created_at timestamptz not null default now()
      );
      alter table password_resets add column if not exists code_lookup text;

      create table if not exists rate_limit_buckets (
        bucket_key text primary key,
        window_start timestamptz not null,
        count int not null default 0,
        updated_at timestamptz not null default now()
      );

      create unique index if not exists sync_ops_org_op_uq on sync_ops (org_id, op_id);
      create index if not exists idx_recovery_codes_lookup on recovery_codes (user_id, code_lookup) where used_at is null;
      create index if not exists idx_password_resets_lookup on password_resets (user_id, code_lookup) where used_at is null;
      create index if not exists idx_rate_limit_updated on rate_limit_buckets (updated_at);
    `);
    done = true;
  } catch (err) {
    console.warn('[security-schema] Auto-ensure skipped:', err instanceof Error ? err.message : 'unknown');
  }
}
