/**
 * HazriBook Secure MCP Server (stdio, JSON-RPC 2.0, MCP protocol 2024-11-05)
 *
 * Security-tight design ("zero-leak"):
 * - Credentials read EXCLUSIVELY from environment variables (never hardcoded, never stored on disk).
 * - Strict HTTPS enforcement + SSRF guard (blocks private/metadata IPs except exact localhost/127.0.0.1).
 * - Recursive secret scrubbing on ALL outgoing responses & errors (strips tokens, hashes, passwords, PINs).
 * - Read-only by default (write tools disabled unless HAZRIBOOK_MCP_ALLOW_WRITES=true).
 * - Strict input validation via zod + in-memory rate limiter (30 calls/min default) + 15s fetch timeout.
 * - Zero disk cache, zero extra network telemetry, pure stdout JSON-RPC (no secrets logged anywhere).
 */

import readline from 'node:readline';
import crypto from 'node:crypto';

const MCP_PROTOCOL_VERSION = '2024-11-05';
const SERVER_INFO = { name: 'hazribook-mcp', version: '1.0.0' };
const FETCH_TIMEOUT_MS = 15_000;
const ALLOW_WRITES = (process.env.HAZRIBOOK_MCP_ALLOW_WRITES ?? 'false').toLowerCase() === 'true';
const MAX_CALLS_PER_MIN = Math.min(60, Math.max(5, Number(process.env.HAZRIBOOK_MCP_RATE_LIMIT ?? 30)));

const SENSITIVE_KEY_RE =
  /(access_token|refresh_token|id_token|password|password_hash|app_pin_hash|pin_hash|code_hash|secret|authorization|cookie|api[_-]?key|token_hash|recovery_code|private_key)/i;
const REDACTED_VALUE_RE = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function assertUuid(v: unknown, field = 'id'): string {
  if (typeof v !== 'string' || !UUID_RE.test(v)) throw new Error(`Invalid UUID for ${field}`);
  return v;
}

function assertDate(v: unknown, field = 'date'): string {
  if (typeof v !== 'string' || !DATE_RE.test(v)) throw new Error(`${field} must be YYYY-MM-DD`);
  return v;
}

function assertEnum<T extends string>(v: unknown, allowed: readonly T[], field: string, fallback?: T): T {
  if (v === undefined && fallback !== undefined) return fallback;
  if (typeof v !== 'string' || !allowed.includes(v as T)) {
    throw new Error(`Invalid ${field}; expected one of: ${allowed.join(', ')}`);
  }
  return v as T;
}

function assertBoundedInt(v: unknown, min: number, max: number, field: string): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${field} must be an integer between ${min} and ${max}`);
  return n;
}

function assertBoundedNum(v: unknown, min: number, max: number, field: string): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${field} must be between ${min} and ${max}`);
  return n;
}

const uuidSchema = { parse: (v: unknown) => assertUuid(v) };
const dateSchema = { parse: (v: unknown) => assertDate(v) };

/* ============================================================================
   1. Security Helpers (URL Validation, SSRF Guard, Secret Scrubber, Rate Limit)
   ============================================================================ */

function validateBaseUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('Invalid HAZRIBOOK_API_URL');
  }
  const host = parsed.hostname.toLowerCase();
  const isLocal = host === 'localhost' || host === '127.0.0.1';

  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
    throw new Error('HAZRIBOOK_API_URL must use HTTPS (HTTP allowed only for localhost/127.0.0.1)');
  }
  if (!isLocal) {
    // Block SSRF targeting cloud metadata, IPv6 private/mapped ranges, RFC1918 networks & .local
    if (
      host === '0.0.0.0' ||
      host.startsWith('[') ||
      host.includes(':') ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^127\./.test(host) ||
      /^\d+$/.test(host) ||
      host.endsWith('.internal') ||
      host.endsWith('.local')
    ) {
      throw new Error('Blocked unsafe host in HAZRIBOOK_API_URL');
    }
  }
  return parsed.origin + parsed.pathname.replace(/\/$/, '');
}

const API_BASE = validateBaseUrl(process.env.HAZRIBOOK_API_URL ?? 'https://hazribook-app.vercel.app');

function scrubSecrets(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.replace(REDACTED_VALUE_RE, 'Bearer [REDACTED]');
  }
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => scrubSecrets(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_RE.test(k)) continue;
    out[k] = scrubSecrets(v, depth + 1);
  }
  return out;
}

function safeErrorText(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Request failed';
  return raw.replace(REDACTED_VALUE_RE, 'Bearer [REDACTED]').slice(0, 240);
}

function formatDateDMY(iso?: string | null): string {
  if (!iso) return '-';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso).trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}` : String(iso);
}

function formatINR(paise: number | null | undefined): string {
  const n = Math.round(Number(paise ?? 0)) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: n % 1 === 0 ? 0 : 2,
  }).format(n);
}

function todayIST(): string {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function monthBoundsIST(dateStr: string) {
  const ym = dateStr.slice(0, 7);
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start: `${ym}-01`, end: `${ym}-${String(days).padStart(2, '0')}` };
}

const callTimestamps: number[] = [];
function enforceRateLimit() {
  const now = Date.now();
  while (callTimestamps.length > 0 && now - callTimestamps[0] > 60_000) {
    callTimestamps.shift();
  }
  if (callTimestamps.length >= MAX_CALLS_PER_MIN) {
    throw new Error(`MCP rate limit reached (${MAX_CALLS_PER_MIN}/min). Wait a moment and retry.`);
  }
  callTimestamps.push(now);
}

/* ============================================================================
   2. In-Memory Auth Manager (Zero Disk Storage, Auto-Refresh Once)
   ============================================================================ */

let memoryAccessToken: string | null = process.env.HAZRIBOOK_ACCESS_TOKEN?.trim() || null;
let memoryRefreshToken: string | null = null;
let tokenExpiresAtMs = 0;

async function ensureAuthToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh && memoryAccessToken && (tokenExpiresAtMs === 0 || Date.now() < tokenExpiresAtMs - 30_000)) {
    return memoryAccessToken;
  }

  // Try refresh token if held in memory
  if (memoryRefreshToken) {
    const rRes = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: memoryRefreshToken }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (rRes.ok) {
      const data = (await rRes.json()) as { access_token: string; refresh_token: string; expires_in?: number };
      memoryAccessToken = data.access_token;
      memoryRefreshToken = data.refresh_token;
      tokenExpiresAtMs = Date.now() + Number(data.expires_in ?? 900) * 1000;
      return memoryAccessToken;
    }
    memoryRefreshToken = null;
  }

  const identifier = process.env.HAZRIBOOK_IDENTIFIER?.trim();
  const password = process.env.HAZRIBOOK_PASSWORD;
  if (!identifier || !password) {
    if (memoryAccessToken && !forceRefresh) return memoryAccessToken;
    throw new Error(
      'Missing auth env vars. Set HAZRIBOOK_ACCESS_TOKEN OR (HAZRIBOOK_IDENTIFIER + HAZRIBOOK_PASSWORD).'
    );
  }

  const loginRes = await fetch(`${API_BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier,
      password,
      platform: 'web',
      device_name: 'HazriBook MCP',
    }),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!loginRes.ok) {
    throw new Error(`HazriBook authentication failed (HTTP ${loginRes.status}). Check env credentials.`);
  }
  const data = (await loginRes.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in?: number;
  };
  memoryAccessToken = data.access_token;
  memoryRefreshToken = data.refresh_token;
  tokenExpiresAtMs = Date.now() + Number(data.expires_in ?? 900) * 1000;
  return memoryAccessToken;
}

async function hbFetch<T = any>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH',
  apiPath: string,
  body?: unknown,
  opts: { idempotencyKey?: string; retryAuth?: boolean } = {}
): Promise<T> {
  if (!apiPath.startsWith('/api/v1/')) {
    throw new Error('Blocked invalid API path');
  }
  const token = await ensureAuthToken(false);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;

  const res = await fetch(`${API_BASE}${apiPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: 'manual',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (res.status >= 300 && res.status < 400) {
    throw new Error('Blocked unexpected redirect response from API');
  }

  if (res.status === 401 && opts.retryAuth !== false) {
    await ensureAuthToken(true);
    return hbFetch<T>(method, apiPath, body, { ...opts, retryAuth: false });
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = json?.error?.code ?? `HTTP_${res.status}`;
    const msg = json?.error?.message ?? `API request failed (${res.status})`;
    throw new Error(`${code}: ${msg}`);
  }
  return scrubSecrets(json) as T;
}

async function resolveDefaultSiteId(siteId?: string): Promise<string> {
  if (siteId) return uuidSchema.parse(siteId);
  const res = await hbFetch<{ sites: Array<{ id: string; status: string }> }>('GET', '/api/v1/sites');
  const active = res.sites.find((s) => s.status === 'active') ?? res.sites[0];
  if (!active) throw new Error('No construction site found in this HazriBook account.');
  return active.id;
}

/* ============================================================================
   3. Tool Registry (Strict Validation, Read-Only by Default)
   ============================================================================ */

interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  write?: boolean;
  handler: (args: Record<string, unknown>) => Promise<unknown>;
}

const TOOLS: ToolDef[] = [
  {
    name: 'hazribook_list_sites',
    description: 'List all construction sites in the HazriBook account with their IDs and worker counts.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    handler: async () => {
      const res = await hbFetch<{ sites: any[] }>('GET', '/api/v1/sites');
      return { sites: res.sites };
    },
  },
  {
    name: 'hazribook_overview',
    description: 'Get today’s live dashboard overview for a site: attendance marked/pending, wages, total Dena hai, advance excess, month paid, and top due workers.',
    inputSchema: {
      type: 'object',
      properties: {
        site_id: { type: 'string', description: 'Optional site UUID (defaults to primary active site).' },
        date: { type: 'string', description: 'Optional date in YYYY-MM-DD (defaults to today IST).' },
      },
      additionalProperties: false,
    },
    handler: async (args) => {
      const siteId = await resolveDefaultSiteId(args.site_id as string | undefined);
      const date = args.date ? dateSchema.parse(args.date) : todayIST();
      const d = await hbFetch<any>('GET', `/api/v1/sites/${siteId}/overview?date=${encodeURIComponent(date)}`);
      return {
        site: d.site,
        date_dmy: formatDateDMY(d.date),
        today: {
          present: d.today?.present,
          absent: d.today?.absent,
          pending: d.today?.pending,
          total: d.today?.total,
          units: d.today?.units,
          cost: formatINR(d.today?.cost_paise),
        },
        due_total: formatINR(d.due_total_paise),
        due_worker_count: d.due_count,
        advance_excess: formatINR(d.advance_excess_paise),
        month_paid: formatINR(d.month_paid_paise),
        top_due: (d.top_due ?? []).map((w: any) => ({
          id: w.id,
          name: w.name,
          phone: w.phone_e164,
          balance: formatINR(w.balance_paise),
        })),
      };
    },
  },
  {
    name: 'hazribook_list_workers',
    description: 'List workers with rates, month attendance days, and current balance (supports search and due/advance filter).',
    inputSchema: {
      type: 'object',
      properties: {
        site_id: { type: 'string', description: 'Optional site UUID.' },
        search: { type: 'string', description: 'Optional name/phone search term.' },
        filter: { type: 'string', enum: ['all', 'due', 'adv'], description: 'Filter by balance status.' },
        status: { type: 'string', enum: ['active', 'archived'], description: 'Worker status (default active).' },
      },
      additionalProperties: false,
    },
    handler: async (args) => {
      const params = new URLSearchParams();
      if (args.site_id) params.set('site', uuidSchema.parse(args.site_id));
      if (args.status) params.set('status', assertEnum(args.status, ['active', 'archived'] as const, 'status'));
      const res = await hbFetch<{ workers: any[] }>('GET', `/api/v1/workers?${params.toString()}`);
      const q = typeof args.search === 'string' ? args.search.trim().toLowerCase() : '';
      const filter = assertEnum(args.filter, ['all', 'due', 'adv'] as const, 'filter', 'all');
      const list = (res.workers ?? [])
        .filter((w) => {
          if (q && !`${w.name} ${w.phone_e164 ?? ''}`.toLowerCase().includes(q)) return false;
          const bal = Number(w.balance_paise ?? 0);
          if (filter === 'due') return bal > 0;
          if (filter === 'adv') return bal < 0;
          return true;
        })
        .map((w) => ({
          id: w.id,
          name: w.name,
          phone: w.phone_e164,
          rate: formatINR(w.current_rate_paise),
          rate_type: w.current_rate_type,
          month_days: w.month_days ?? 0,
          balance: formatINR(w.balance_paise),
          balance_status: Number(w.balance_paise ?? 0) > 0 ? 'Dena hai' : Number(w.balance_paise ?? 0) < 0 ? 'Lena hai' : 'Settled',
        }));
      return { count: list.length, workers: list };
    },
  },
  {
    name: 'hazribook_get_attendance',
    description: 'Get daily attendance register for a site and date (returns who is present, half, 1.5, double, absent, or pending).',
    inputSchema: {
      type: 'object',
      properties: {
        site_id: { type: 'string', description: 'Optional site UUID (defaults to primary active site).' },
        date: { type: 'string', description: 'Date YYYY-MM-DD (defaults to today IST).' },
      },
      additionalProperties: false,
    },
    handler: async (args) => {
      const siteId = await resolveDefaultSiteId(args.site_id as string | undefined);
      const date = args.date ? dateSchema.parse(args.date) : todayIST();
      const res = await hbFetch<any>('GET', `/api/v1/attendance?site=${siteId}&date=${encodeURIComponent(date)}`);
      return {
        date_dmy: formatDateDMY(res.work_date),
        is_locked: Boolean(res.is_locked),
        summary: res.summary,
        entries: (res.entries ?? []).map((e: any) => ({
          worker_id: e.worker_id,
          worker_name: e.worker_name,
          units: Number(e.units),
          mark: e.mark,
          earned: formatINR(e.earned_paise),
        })),
      };
    },
  },
  {
    name: 'hazribook_get_transactions',
    description: 'List ledger transactions (payments, advances, deductions) filtered by worker, type, or date range.',
    inputSchema: {
      type: 'object',
      properties: {
        worker_id: { type: 'string' },
        type: { type: 'string', enum: ['payment', 'advance', 'deduction', 'reversal'] },
        from: { type: 'string', description: 'YYYY-MM-DD' },
        to: { type: 'string', description: 'YYYY-MM-DD' },
        include_reversed: { type: 'boolean', description: 'Default false (hides reversed entries & reversal rows).' },
      },
      additionalProperties: false,
    },
    handler: async (args) => {
      const params = new URLSearchParams();
      if (args.worker_id) params.set('worker', uuidSchema.parse(args.worker_id));
      if (args.type) params.set('type', assertEnum(args.type, ['payment', 'advance', 'deduction', 'reversal'] as const, 'type'));
      if (args.from) params.set('from', dateSchema.parse(args.from));
      if (args.to) params.set('to', dateSchema.parse(args.to));
      const res = await hbFetch<{ transactions: any[] }>('GET', `/api/v1/transactions?${params.toString()}`);
      const includeReversed = Boolean(args.include_reversed);
      const list = (res.transactions ?? [])
        .filter((t) => includeReversed || (!t.is_reversed && t.type !== 'reversal'))
        .slice(0, 100)
        .map((t) => ({
          id: t.id,
          date_dmy: formatDateDMY(t.txn_date),
          worker_name: t.worker_name,
          type: t.type,
          mode: t.mode,
          amount: formatINR(t.amount_paise),
          note: t.note ?? '',
          is_reversed: Boolean(t.is_reversed),
        }));
      return { count: list.length, transactions: list };
    },
  },
  {
    name: 'hazribook_worker_statement',
    description: 'Get complete monthly statement for one worker (days worked, units, earned, active payments/advances/deductions, net balance — excludes reversed entries).',
    inputSchema: {
      type: 'object',
      properties: {
        worker_id: { type: 'string', description: 'Worker UUID.' },
        period_start: { type: 'string', description: 'Optional YYYY-MM-DD (defaults to 1st of current month).' },
        period_end: { type: 'string', description: 'Optional YYYY-MM-DD (defaults to end of current month).' },
      },
      required: ['worker_id'],
      additionalProperties: false,
    },
    handler: async (args) => {
      const workerId = uuidSchema.parse(args.worker_id);
      const bounds = monthBoundsIST(todayIST());
      const start = args.period_start ? dateSchema.parse(args.period_start) : bounds.start;
      const end = args.period_end ? dateSchema.parse(args.period_end) : bounds.end;
      const res = await hbFetch<any>('POST', '/api/v1/reports/worker-statement', {
        worker_id: workerId,
        period_start: start,
        period_end: end,
      });
      const st = res.statement;
      const t = st.totals ?? {};
      return {
        worker_name: st.worker?.name,
        phone: st.worker?.phone_e164,
        period: `${formatDateDMY(start)} -> ${formatDateDMY(end)}`,
        days_worked: t.days_worked ?? 0,
        total_units: t.total_units ?? 0,
        earned: formatINR(t.earnedPaise),
        ...(Number(t.advancesPaise ?? 0) > 0 ? { advances: formatINR(t.advancesPaise) } : {}),
        ...(Number(t.paymentsPaise ?? 0) > 0 ? { payments: formatINR(t.paymentsPaise) } : {}),
        ...(Number(t.deductionsPaise ?? 0) > 0 ? { deductions: formatINR(t.deductionsPaise) } : {}),
        balance: formatINR(Math.abs(Number(t.balancePaise ?? 0))),
        balance_status: Number(t.balancePaise ?? 0) >= 0 ? 'Dena hai' : 'Lena hai',
        transactions: (st.transactions ?? []).map((x: any) => ({
          date_dmy: formatDateDMY(x.txn_date),
          type: x.type,
          mode: x.mode,
          amount: formatINR(x.amount_paise),
          note: x.note ?? '',
        })),
      };
    },
  },
  {
    name: 'hazribook_site_summary',
    description: 'Get monthly payroll summary for a site (every worker’s days, units, earned, active advances/payments/deductions, and live balance).',
    inputSchema: {
      type: 'object',
      properties: {
        site_id: { type: 'string', description: 'Optional site UUID.' },
        period_start: { type: 'string', description: 'Optional YYYY-MM-DD.' },
        period_end: { type: 'string', description: 'Optional YYYY-MM-DD.' },
      },
      additionalProperties: false,
    },
    handler: async (args) => {
      const siteId = await resolveDefaultSiteId(args.site_id as string | undefined);
      const bounds = monthBoundsIST(todayIST());
      const start = args.period_start ? dateSchema.parse(args.period_start) : bounds.start;
      const end = args.period_end ? dateSchema.parse(args.period_end) : bounds.end;
      const res = await hbFetch<any>('POST', '/api/v1/reports/site-summary', {
        site_id: siteId,
        period_start: start,
        period_end: end,
      });
      const s = res.summary ?? res;
      return {
        period: `${formatDateDMY(start)} -> ${formatDateDMY(end)}`,
        worker_count: s.worker_count,
        total_units: s.total_units,
        total_cost: formatINR(s.total_cost_paise),
        advances: formatINR(s.advances_paise),
        payments: formatINR(s.payments_paise),
        net_payable: formatINR(s.net_payable_paise),
        workers: (s.workers ?? []).map((w: any) => ({
          name: w.worker_name,
          days: w.days_worked,
          units: w.total_units,
          earned: formatINR(Number(w.attendance_earned_paise ?? 0) + Number(w.piece_earned_paise ?? 0)),
          advances: formatINR(w.advances_paise),
          payments: formatINR(w.payments_paise),
          deductions: formatINR(w.deductions_paise),
          live_balance: formatINR(w.current_balance_paise),
        })),
      };
    },
  },
  {
    name: 'hazribook_monthly_overview',
    description: 'Get 12-month wages vs paid-out comparison trend.',
    inputSchema: {
      type: 'object',
      properties: {
        site_id: { type: 'string' },
        months: { type: 'number', minimum: 3, maximum: 24 },
      },
      additionalProperties: false,
    },
    handler: async (args) => {
      const siteId = args.site_id ? uuidSchema.parse(args.site_id) : undefined;
      const months = args.months !== undefined ? assertBoundedInt(args.months, 3, 24, 'months') : 12;
      const res = await hbFetch<any>('POST', '/api/v1/reports/monthly-overview', {
        site_id: siteId,
        months,
      });
      return {
        totals: {
          wages: formatINR(res.totals?.total_wages_paise ?? res.totals?.total_cost_paise),
          paid_out: formatINR(res.totals?.total_paid_out_paise),
          total_units: res.totals?.total_units ?? 0,
        },
        months: (res.months ?? [])
          .filter((m: any) => m.days_recorded > 0 || m.total_paid_out_paise > 0)
          .map((m: any) => ({
            month: m.label,
            days: m.days_recorded,
            units: m.total_units,
            wages: formatINR(m.total_wages_paise ?? m.total_cost_paise),
            paid: formatINR(m.payments_paise),
            advances: formatINR(m.advances_paise),
            deductions: formatINR(m.deductions_paise),
            net: formatINR(m.net_dues_paise),
          })),
      };
    },
  },
  {
    name: 'hazribook_outstanding',
    description: 'Get complete list of Dena hai (to pay workers) and Lena hai (advance excess to collect).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    handler: async () => {
      const res = await hbFetch<any>('POST', '/api/v1/reports/outstanding');
      const r = res.report ?? res;
      return {
        total_dena_hai: formatINR(r.total_to_pay_paise),
        total_lena_hai: formatINR(r.total_advance_excess_paise),
        to_pay: (r.to_pay ?? []).map((w: any) => ({ name: w.worker_name, phone: w.phone_e164, amount: formatINR(w.balance_paise) })),
        to_collect: (r.to_collect ?? []).map((w: any) => ({ name: w.worker_name, phone: w.phone_e164, amount: formatINR(Math.abs(w.balance_paise)) })),
      };
    },
  },
  {
    name: 'hazribook_settlement_preview',
    description: 'Preview net settlement payable for all workers over a period (excludes reversed transactions).',
    inputSchema: {
      type: 'object',
      properties: {
        site_id: { type: 'string' },
        period_start: { type: 'string' },
        period_end: { type: 'string' },
      },
      additionalProperties: false,
    },
    handler: async (args) => {
      const siteId = await resolveDefaultSiteId(args.site_id as string | undefined);
      const bounds = monthBoundsIST(todayIST());
      const start = args.period_start ? dateSchema.parse(args.period_start) : bounds.start;
      const end = args.period_end ? dateSchema.parse(args.period_end) : bounds.end;
      const res = await hbFetch<any>('POST', '/api/v1/settlements/preview', {
        site_id: siteId,
        period_start: start,
        period_end: end,
      });
      return {
        period: `${formatDateDMY(start)} -> ${formatDateDMY(end)}`,
        total_payable: formatINR(res.total_payable_paise),
        lines: (res.lines ?? []).map((l: any) => ({
          name: l.worker_name,
          earned: formatINR(l.earned_paise),
          advances: formatINR(l.advances_paise),
          paid: formatINR(l.payments_paise),
          deductions: formatINR(l.deductions_paise),
          payable: formatINR(l.payable_paise),
        })),
      };
    },
  },
  // Opt-in write tools (disabled by default!)
  {
    name: 'hazribook_mark_attendance',
    write: true,
    description: 'Mark attendance for one or more workers on a date (requires HAZRIBOOK_MCP_ALLOW_WRITES=true).',
    inputSchema: {
      type: 'object',
      properties: {
        site_id: { type: 'string' },
        work_date: { type: 'string', description: 'YYYY-MM-DD (cannot be future)' },
        entries: {
          type: 'array',
          minItems: 1,
          maxItems: 200,
          items: {
            type: 'object',
            properties: {
              worker_id: { type: 'string' },
              units: { type: 'number', enum: [0, 0.5, 1, 1.5, 2] },
            },
            required: ['worker_id', 'units'],
            additionalProperties: false,
          },
        },
      },
      required: ['work_date', 'entries'],
      additionalProperties: false,
    },
    handler: async (args) => {
      const siteId = await resolveDefaultSiteId(args.site_id as string | undefined);
      const workDate = dateSchema.parse(args.work_date);
      if (!Array.isArray(args.entries) || args.entries.length < 1 || args.entries.length > 200) {
        throw new Error('entries must be an array of 1 to 200 items');
      }
      const entries = args.entries.map((raw) => {
        const e = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const units = Number(e.units);
        if (![0, 0.5, 1, 1.5, 2].includes(units)) throw new Error('units must be one of 0, 0.5, 1, 1.5, 2');
        return { worker_id: assertUuid(e.worker_id, 'worker_id'), units, ot_hours: 0 };
      });
      return hbFetch('PUT', '/api/v1/attendance/day', {
        site_id: siteId,
        work_date: workDate,
        entries,
      });
    },
  },
  {
    name: 'hazribook_record_transaction',
    write: true,
    description: 'Record a payment, advance, or deduction for an explicit worker (requires HAZRIBOOK_MCP_ALLOW_WRITES=true).',
    inputSchema: {
      type: 'object',
      properties: {
        worker_id: { type: 'string' },
        site_id: { type: 'string' },
        txn_date: { type: 'string', description: 'YYYY-MM-DD' },
        type: { type: 'string', enum: ['payment', 'advance', 'deduction'] },
        amount_rupees: { type: 'number', minimum: 1, maximum: 1000000 },
        mode: { type: 'string', enum: ['cash', 'upi', 'bank'] },
        note: { type: 'string', maxLength: 300 },
      },
      required: ['worker_id', 'txn_date', 'type', 'amount_rupees'],
      additionalProperties: false,
    },
    handler: async (args) => {
      const workerId = uuidSchema.parse(args.worker_id);
      const siteId = await resolveDefaultSiteId(args.site_id as string | undefined);
      const txnDate = dateSchema.parse(args.txn_date);
      const type = assertEnum(args.type, ['payment', 'advance', 'deduction'] as const, 'type');
      const rupees = assertBoundedNum(args.amount_rupees, 1, 1_000_000, 'amount_rupees');
      const mode = assertEnum(args.mode, ['cash', 'upi', 'bank'] as const, 'mode', 'cash');
      const note = args.note !== undefined ? String(args.note).slice(0, 300) : undefined;
      return hbFetch(
        'POST',
        '/api/v1/transactions',
        {
          worker_id: workerId,
          site_id: siteId,
          txn_date: txnDate,
          type,
          amount_paise: Math.round(rupees * 100),
          mode,
          note,
        },
        { idempotencyKey: crypto.randomUUID() }
      );
    },
  },
];

const ACTIVE_TOOLS = TOOLS.filter((t) => !t.write || ALLOW_WRITES);

/* ============================================================================
   4. Pure Stdio JSON-RPC 2.0 Transport (Strict MCP Protocol)
   ============================================================================ */

function send(msg: Record<string, unknown>) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

async function handleRequest(req: { id?: unknown; method?: string; params?: Record<string, unknown> }) {
  const { id, method, params } = req;
  if (!method) return;

  // Notifications have no id and expect no reply
  if (id === undefined || id === null) return;

  try {
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        },
      });
      return;
    }

    if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (method === 'tools/list') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          tools: ACTIVE_TOOLS.map(({ name, description, inputSchema }) => ({
            name,
            description,
            inputSchema,
          })),
        },
      });
      return;
    }

    if (method === 'tools/call') {
      enforceRateLimit();
      const toolName = String(params?.name ?? '');
      const tool = ACTIVE_TOOLS.find((t) => t.name === toolName);
      if (!tool) {
        send({
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown or disabled tool: ${toolName}` },
        });
        return;
      }
      const rawArgs = (params?.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<string, unknown>;
      const result = await tool.handler(rawArgs);
      send({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(scrubSecrets(result), null, 2) }],
        },
      });
      return;
    }

    send({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        isError: true,
        content: [{ type: 'text', text: `Error: ${safeErrorText(err)}` }],
      },
    });
  }
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const parsed = JSON.parse(trimmed);
    void handleRequest(parsed);
  } catch {
    send({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error' },
    });
  }
});
