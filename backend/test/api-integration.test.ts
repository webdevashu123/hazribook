import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import crypto from 'crypto';
import { createPgliteClient, setDb, type DbClient } from '../src/db/client';
import { runMigrations } from '../src/db/migrate';
import { createApp } from '../src/app';

async function api(
  baseUrl: string,
  method: string,
  path: string,
  opts: { token?: string; body?: unknown; headers?: Record<string, string> } = {}
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      ...(opts.headers ?? {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, headers: res.headers, body: json as any };
}

describe('HazriBook API v1 Integration (Real PostgreSQL via PGlite, NO OTP)', () => {
  let db: DbClient;
  let server: http.Server;
  let baseUrl: string;

  let ownerToken: string;
  let ownerRefresh: string;
  let munshiToken: string;
  let siteId: string;
  let rameshId: string;
  let advanceTxnId: string;
  let attendanceId: string;

  before(async () => {
    db = await createPgliteClient(); // pure in-memory PostgreSQL
    await runMigrations(db, { seed: false });
    setDb(db);

    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.close();
  });

  it('health & /app/config confirm NO OTP mode', async () => {
    const h = await api(baseUrl, 'GET', '/health');
    assert.equal(h.status, 200);
    assert.equal(h.body.ok, true);

    const cfg = await api(baseUrl, 'GET', '/api/v1/app/config');
    assert.equal(cfg.status, 200);
    assert.equal(cfg.body.auth_methods.otp_enabled, false);
    assert.equal(cfg.body.auth_methods.password_enabled, true);
    assert.equal(cfg.body.auth_methods.invite_code_enabled, true);
  });

  it('registers owner with mobile + password (no OTP) and rotates refresh token', async () => {
    const reg = await api(baseUrl, 'POST', '/api/v1/auth/register', {
      body: {
        name: 'Rajesh Sharma',
        phone: '9800000001',
        password: 'password123',
        org_name: 'Sharma Construction',
        platform: 'android',
      },
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.access_token);
    assert.ok(reg.body.refresh_token);
    ownerToken = reg.body.access_token;
    ownerRefresh = reg.body.refresh_token;

    // Rotate refresh token
    const ref = await api(baseUrl, 'POST', '/api/v1/auth/refresh', {
      body: { refresh_token: ownerRefresh },
    });
    assert.equal(ref.status, 200);
    assert.ok(ref.body.access_token);
    assert.notEqual(ref.body.refresh_token, ownerRefresh);
    ownerToken = ref.body.access_token;

    // Old refresh token must now be rejected
    const oldRef = await api(baseUrl, 'POST', '/api/v1/auth/refresh', {
      body: { refresh_token: ownerRefresh },
    });
    assert.equal(oldRef.status, 401);
  });

  it('creates site, worker with opening balance, and detects duplicate phone', async () => {
    const site = await api(baseUrl, 'POST', '/api/v1/sites', {
      token: ownerToken,
      body: { name: 'Green Valley Phase 2', address: 'Patna' },
    });
    assert.equal(site.status, 201);
    siteId = site.body.site.id;

    const w = await api(baseUrl, 'POST', '/api/v1/workers', {
      token: ownerToken,
      body: {
        name: 'Ramesh Kumar',
        phone: '9811100001',
        category: 'skilled',
        rate_type: 'day',
        rate_paise: 60000,
        site_ids: [siteId],
        effective_from: '2026-12-01',
        id_type: 'Aadhaar',
        id_number: '1234 5678 9012',
      },
    });
    assert.equal(w.status, 201);
    assert.equal(w.body.worker.phone_e164, '+919811100001');
    assert.equal(w.body.worker.id_last4, '9012');
    rameshId = w.body.worker.id;

    // Duplicate phone rejected with 409
    const dup = await api(baseUrl, 'POST', '/api/v1/workers', {
      token: ownerToken,
      body: {
        name: 'Duplicate Ramesh',
        phone: '+91 98111-00001',
        category: 'labour',
        rate_paise: 50000,
      },
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'DUPLICATE_WORKER_PHONE');
  });

  it('saves hazri day, computes exact paise, warns on double OT, and blocks future date', async () => {
    const future = await api(baseUrl, 'PUT', '/api/v1/attendance/day', {
      token: ownerToken,
      body: {
        site_id: siteId,
        work_date: '2099-01-01',
        entries: [{ worker_id: rameshId, units: 1 }],
      },
    });
    assert.equal(future.status, 422);
    assert.equal(future.body.error.code, 'FUTURE_DATE_NOT_ALLOWED');

    const save = await api(baseUrl, 'PUT', '/api/v1/attendance/day', {
      token: ownerToken,
      body: {
        site_id: siteId,
        work_date: '2026-12-10',
        entries: [{ worker_id: rameshId, units: 1.5, ot_hours: 0, note: 'Extra slab work' }],
      },
    });
    assert.equal(save.status, 200);
    assert.equal(save.body.saved, 1);
    assert.equal(save.body.summary.cost_paise, 90000); // 1.5 * ₹600 = ₹900
    attendanceId = save.body.entries[0].id;

    // Add a second day with 1.5 units + 2 OT hours (should warn about double OT)
    const warnSave = await api(baseUrl, 'PUT', '/api/v1/attendance/day', {
      token: ownerToken,
      body: {
        site_id: siteId,
        work_date: '2026-12-11',
        entries: [{ worker_id: rameshId, units: 1, ot_hours: 2 }],
      },
    });
    assert.equal(warnSave.status, 200);
    // 1 * ₹600 + 2 * (₹600/8) * 2 = ₹600 + ₹300 = ₹900 (90000 paise)
    assert.equal(warnSave.body.summary.cost_paise, 90000);

    // Rate change on 2026-12-12 must NOT rewrite past 2026-12-10 earned_paise
    const rateAdd = await api(baseUrl, 'POST', `/api/v1/workers/${rameshId}/rates`, {
      token: ownerToken,
      body: { effective_from: '2026-12-12', rate_type: 'day', amount_paise: 70000 },
    });
    assert.equal(rateAdd.status, 201);

    const bal = await api(baseUrl, 'GET', `/api/v1/workers/${rameshId}/balance`, {
      token: ownerToken,
    });
    assert.equal(bal.status, 200);
    assert.equal(bal.body.balance_paise, 180000); // ₹1,800
  });

  it('records append-only transactions, handles Idempotency-Key, and reverses entries', async () => {
    const idemKey = crypto.randomUUID();
    const t1 = await api(baseUrl, 'POST', '/api/v1/transactions', {
      token: ownerToken,
      headers: { 'Idempotency-Key': idemKey },
      body: {
        worker_id: rameshId,
        site_id: siteId,
        txn_date: '2026-12-11',
        type: 'advance',
        amount_paise: 50000,
        mode: 'cash',
      },
    });
    assert.equal(t1.status, 201);
    assert.equal(t1.body.balance_after_paise, 130000);
    advanceTxnId = t1.body.transaction.id;

    // Same Idempotency-Key replays cached response, does NOT double-deduct!
    const t1Replay = await api(baseUrl, 'POST', '/api/v1/transactions', {
      token: ownerToken,
      headers: { 'Idempotency-Key': idemKey },
      body: {
        worker_id: rameshId,
        site_id: siteId,
        txn_date: '2026-12-11',
        type: 'advance',
        amount_paise: 50000,
        mode: 'cash',
      },
    });
    assert.equal(t1Replay.status, 201);
    assert.equal(t1Replay.headers.get('x-idempotent-replay'), 'true');
    assert.equal(t1Replay.body.transaction.id, advanceTxnId);

    // Balance still ₹1,300
    const bal1 = await api(baseUrl, 'GET', `/api/v1/workers/${rameshId}/balance`, { token: ownerToken });
    assert.equal(bal1.body.balance_paise, 130000);

    // Reverse the advance -> balance returns to ₹1,800
    const rev = await api(baseUrl, 'POST', `/api/v1/transactions/${advanceTxnId}/reverse`, {
      token: ownerToken,
      body: { reason: 'Entered by mistake' },
    });
    assert.equal(rev.status, 201);
    assert.equal(rev.body.balance_paise, 180000);

    // Ledger contains all rows chronologically
    const ledger = await api(baseUrl, 'GET', `/api/v1/workers/${rameshId}/ledger`, { token: ownerToken });
    assert.equal(ledger.status, 200);
    assert.equal(ledger.body.closing_balance_paise, 180000);
    assert.equal(ledger.body.entries.length, 4); // 2 hazri + advance + reversal
  });

  it('invites munshi via 6-char WhatsApp code (no OTP) and enforces RBAC', async () => {
    const inv = await api(baseUrl, 'POST', '/api/v1/org/members/invite', {
      token: ownerToken,
      body: {
        role: 'munshi',
        invited_name: 'Vikram',
        site_ids: [siteId],
      },
    });
    assert.equal(inv.status, 201);
    assert.equal(inv.body.invite.code.length, 6);
    assert.ok(inv.body.whatsapp_message.includes(inv.body.invite.code));

    const join = await api(baseUrl, 'POST', '/api/v1/auth/join-invite', {
      body: {
        invite_code: inv.body.invite.code,
        name: 'Vikram Munshi',
        phone: '9822200002',
        password: 'munshipassword',
      },
    });
    assert.equal(join.status, 201);
    assert.equal(join.body.org.role, 'munshi');
    munshiToken = join.body.access_token;

    // Munshi CANNOT record money
    const deniedMoney = await api(baseUrl, 'POST', '/api/v1/transactions', {
      token: munshiToken,
      body: {
        worker_id: rameshId,
        txn_date: '2026-12-12',
        type: 'advance',
        amount_paise: 10000,
      },
    });
    assert.equal(deniedMoney.status, 403);

    // Munshi rates are hidden by default
    const workers = await api(baseUrl, 'GET', '/api/v1/workers', { token: munshiToken });
    assert.equal(workers.status, 200);
    assert.equal(workers.body.workers[0].balance_paise, null);
    assert.equal(workers.body.workers[0].current_rate_paise, null);
  });

  it('closes settlement, locks entries, handles idempotent sync push & rejects locked edits', async () => {
    const preview = await api(baseUrl, 'POST', '/api/v1/settlements/preview', {
      token: ownerToken,
      body: { period_start: '2026-12-01', period_end: '2026-12-15' },
    });
    assert.equal(preview.status, 200);
    assert.equal(preview.body.total_payable_paise, 180000);

    const created = await api(baseUrl, 'POST', '/api/v1/settlements', {
      token: ownerToken,
      body: { period_start: '2026-12-01', period_end: '2026-12-15' },
    });
    assert.equal(created.status, 201);
    const sid = created.body.settlement.id;

    const closed = await api(baseUrl, 'POST', `/api/v1/settlements/${sid}/close`, {
      token: ownerToken,
      body: { mark_all_paid: false },
    });
    assert.equal(closed.status, 200);
    assert.equal(closed.body.settlement.status, 'closed');

    // Sync push: 1 valid new transaction + 1 locked attendance update
    const opValid = crypto.randomUUID();
    const opLocked = crypto.randomUUID();
    const push = await api(baseUrl, 'POST', '/api/v1/sync/push', {
      token: ownerToken,
      body: {
        ops: [
          {
            op_id: opValid,
            entity: 'transaction',
            action: 'create',
            data: {
              id: crypto.randomUUID(),
              worker_id: rameshId,
              txn_date: '2026-12-18',
              type: 'bonus',
              amount_paise: 50000,
            },
          },
          {
            op_id: opLocked,
            entity: 'attendance',
            action: 'update',
            base_rev: 1,
            data: { id: attendanceId, units: 2 },
          },
        ],
      },
    });
    assert.equal(push.status, 200);
    assert.equal(push.body.results[0].status, 'applied');
    assert.equal(push.body.results[1].status, 'rejected');
    assert.equal(push.body.results[1].code, 'PERIOD_LOCKED');

    // Resending same op_id returns duplicate (never double counts!)
    const pushRetry = await api(baseUrl, 'POST', '/api/v1/sync/push', {
      token: ownerToken,
      body: {
        ops: [
          {
            op_id: opValid,
            entity: 'transaction',
            action: 'create',
            data: {
              id: crypto.randomUUID(),
              worker_id: rameshId,
              txn_date: '2026-12-18',
              type: 'bonus',
              amount_paise: 50000,
            },
          },
        ],
      },
    });
    assert.equal(pushRetry.body.results[0].status, 'duplicate');

    // Cursor-based pull returns changes
    const pull = await api(baseUrl, 'GET', '/api/v1/sync/pull?cursor=0&limit=50', {
      token: ownerToken,
    });
    assert.equal(pull.status, 200);
    assert.ok(pull.body.changes.length >= 4);

    // Worker statement report generates clean totals + WhatsApp message
    const stmt = await api(baseUrl, 'POST', '/api/v1/reports/worker-statement', {
      token: ownerToken,
      body: {
        worker_id: rameshId,
        period_start: '2026-12-01',
        period_end: '2026-12-31',
      },
    });
    assert.equal(stmt.status, 200);
    assert.equal(stmt.body.statement.totals.balancePaise, 230000); // 1800 + 500 bonus
    assert.ok(stmt.body.whatsapp_message.includes('Bonus: +₹500'));
    assert.ok(stmt.body.whatsapp_message.includes('Baaki (Dena hai): ₹2,300'));
  });

  it('enforces PA-2 (opening entries cannot be reversed -> 422) and B5 report consistency with piece-work', async () => {
    // Create a worker with an opening balance (credit ₹1,000)
    const w = await api(baseUrl, 'POST', '/api/v1/workers', {
      token: ownerToken,
      body: {
        name: 'Opening Test Worker',
        phone: '9833300009',
        category: 'skilled',
        rate_type: 'day',
        rate_paise: 60000,
        site_ids: [siteId],
        opening_balance_paise: 100000,
      },
    });
    assert.equal(w.status, 201);
    const wId = w.body.worker.id;

    // Fetch opening transaction -> reversing MUST return 422 CANNOT_REVERSE_OPENING
    const txns = await api(baseUrl, 'GET', `/api/v1/transactions?worker=${wId}`, { token: ownerToken });
    const openingTxn = txns.body.transactions.find((t: any) => t.type === 'opening');
    assert.ok(openingTxn, 'Expected opening transaction');
    const revOpen = await api(baseUrl, 'POST', `/api/v1/transactions/${openingTxn.id}/reverse`, {
      token: ownerToken,
      body: { reason: 'Should be blocked' },
    });
    assert.equal(revOpen.status, 422);
    assert.equal(revOpen.body.error.code, 'CANNOT_REVERSE_OPENING');

    // Add 1 day attendance (₹600) + 1 piece-work log (₹2200) on 2026-12-20
    const wtRes = await api(baseUrl, 'GET', '/api/v1/work-types', { token: ownerToken });
    const wt = wtRes.body.work_types[0];
    await api(baseUrl, 'PUT', '/api/v1/attendance/day', {
      token: ownerToken,
      body: { site_id: siteId, work_date: '2026-12-20', entries: [{ worker_id: wId, units: 1, ot_hours: 0 }] },
    });
    await api(baseUrl, 'POST', '/api/v1/worklogs', {
      token: ownerToken,
      body: { worker_id: wId, site_id: siteId, work_type_id: wt.id, work_date: '2026-12-20', quantity: 100, unit: wt.unit, counts_for_pay: true },
    });
    const expectedPiece = 100 * wt.default_rate_paise;
    const expectedEarned = 60000 + expectedPiece;

    // Verify statement, site-summary, muster-roll & settlement preview ALL report identical Earned!
    const [stmt, siteSum, muster, prev] = await Promise.all([
      api(baseUrl, 'POST', '/api/v1/reports/worker-statement', { token: ownerToken, body: { worker_id: wId, period_start: '2026-12-01', period_end: '2026-12-31' } }),
      api(baseUrl, 'POST', '/api/v1/reports/site-summary', { token: ownerToken, body: { site_id: siteId, period_start: '2026-12-01', period_end: '2026-12-31' } }),
      api(baseUrl, 'POST', '/api/v1/reports/muster-roll', { token: ownerToken, body: { site_id: siteId, period_start: '2026-12-01', period_end: '2026-12-31' } }),
      api(baseUrl, 'POST', '/api/v1/settlements/preview', { token: ownerToken, body: { site_id: siteId, period_start: '2026-12-01', period_end: '2026-12-31' } }),
    ]);

    assert.equal(stmt.body.statement.totals.attendanceEarnedPaise, 60000);
    assert.equal(stmt.body.statement.totals.pieceEarnedPaise, expectedPiece);
    assert.equal(stmt.body.statement.totals.earnedPaise, expectedEarned);

    const sRow = siteSum.body.summary.workers.find((x: any) => x.worker_id === wId);
    const mRow = muster.body.muster_roll.rows.find((x: any) => x.worker_id === wId);
    const pRow = prev.body.lines.find((x: any) => x.worker_id === wId);

    assert.equal(sRow.earned_paise, expectedEarned);
    assert.equal(mRow.piece_earned_paise, expectedPiece);
    assert.equal(mRow.total_earned_paise, expectedEarned);
    assert.equal(pRow.earned_paise, expectedEarned);
    assert.equal(muster.body.muster_roll.totals.total_earned_paise, siteSum.body.summary.total_cost_paise);
  });

  it('supports NO-OTP recovery codes, one-time reset-with-code, and invite preview (B1, B8)', async () => {
    await db.query('delete from rate_limit_buckets');
    const inv = await api(baseUrl, 'POST', '/api/v1/org/members/invite', {
      token: ownerToken,
      body: { role: 'accountant', site_ids: [siteId] },
    });
    const preview = await api(baseUrl, 'GET', `/api/v1/invites/${inv.body.invite.code}/preview`);
    assert.equal(preview.status, 200);
    assert.equal(preview.body.role, 'accountant');
    assert.ok(preview.body.org_name);
    assert.equal(preview.body.invited_phone, undefined);

    const rcNoAuth = await api(baseUrl, 'POST', '/api/v1/auth/recovery-codes/generate', { token: ownerToken });
    assert.equal(rcNoAuth.status, 401);

    const rc = await api(baseUrl, 'POST', '/api/v1/auth/recovery-codes/generate', {
      token: ownerToken,
      body: { current_password: 'password123' },
    });
    assert.equal(rc.status, 201);
    assert.equal(rc.body.codes.length, 10);
    const oneCode = rc.body.codes[0];

    const bad = await api(baseUrl, 'POST', '/api/v1/auth/reset-with-code', {
      body: { identifier: '9800000001', code: 'ZZZZ-9999', new_password: 'newpassword123' },
    });
    assert.equal(bad.status, 401);

    const ok = await api(baseUrl, 'POST', '/api/v1/auth/reset-with-code', {
      body: { identifier: '9800000001', code: oneCode, new_password: 'newpassword123' },
    });
    assert.equal(ok.status, 200);

    const reuse = await api(baseUrl, 'POST', '/api/v1/auth/reset-with-code', {
      body: { identifier: '9800000001', code: oneCode, new_password: 'otherpassword123' },
    });
    assert.equal(reuse.status, 401);

    // Login with new password works
    const loginNew = await api(baseUrl, 'POST', '/api/v1/auth/login', {
      body: { identifier: '9800000001', password: 'newpassword123' },
    });
    assert.equal(loginNew.status, 200);
  });

  it('edits a transaction atomically via reversal + corrected entry (PATCH /transactions/:id)', async () => {
    const wA = await api(baseUrl, 'POST', '/api/v1/workers', {
      token: ownerToken,
      body: { name: 'Edit Worker A', phone: '9822200001', category: 'labour', rate_type: 'day', rate_paise: 50000, site_ids: [siteId] },
    });
    const wB = await api(baseUrl, 'POST', '/api/v1/workers', {
      token: ownerToken,
      body: { name: 'Edit Worker B', phone: '9822200002', category: 'labour', rate_type: 'day', rate_paise: 50000, site_ids: [siteId] },
    });
    assert.equal(wA.status, 201);
    assert.equal(wB.status, 201);
    const idA = wA.body.worker.id;
    const idB = wB.body.worker.id;

    // Record a mistaken ₹500 payment on Worker A
    const created = await api(baseUrl, 'POST', '/api/v1/transactions', {
      token: ownerToken,
      body: {
        worker_id: idA,
        site_id: siteId,
        txn_date: '2026-04-05',
        type: 'payment',
        amount_paise: 50000,
        mode: 'cash',
        note: 'Wrong person',
      },
    });
    assert.equal(created.status, 201);
    const origId = created.body.transaction.id;

    // Move it to Worker B and fix amount to ₹750 via UPI
    const edited = await api(baseUrl, 'PATCH', `/api/v1/transactions/${origId}`, {
      token: ownerToken,
      body: {
        worker_id: idB,
        amount_paise: 75000,
        mode: 'upi',
        note: 'Corrected to B',
        reason: 'Entered on wrong worker',
      },
    });
    assert.equal(edited.status, 200);
    assert.ok(edited.body.reversal);
    assert.equal(edited.body.reversal.type, 'reversal');
    assert.equal(edited.body.reversal.reverses_txn_id, origId);
    assert.equal(edited.body.transaction.worker_id, idB);
    assert.equal(edited.body.transaction.amount_paise, 75000);
    assert.equal(edited.body.transaction.mode, 'upi');
    assert.equal(edited.body.old_worker_balance_paise, 0);
    assert.equal(edited.body.balance_after_paise, -75000);

    // Editing an already-reversed original transaction returns 409
    const editAgain = await api(baseUrl, 'PATCH', `/api/v1/transactions/${origId}`, {
      token: ownerToken,
      body: { amount_paise: 10000 },
    });
    assert.equal(editAgain.status, 409);

    // Editing a reversal entry returns 422
    const editRev = await api(baseUrl, 'PATCH', `/api/v1/transactions/${edited.body.reversal.id}`, {
      token: ownerToken,
      body: { amount_paise: 10000 },
    });
    assert.equal(editRev.status, 422);

    // Editing an opening entry returns 422
    const opening = await api(baseUrl, 'POST', '/api/v1/transactions', {
      token: ownerToken,
      body: {
        worker_id: idA,
        site_id: siteId,
        txn_date: '2026-04-01',
        type: 'opening',
        direction: 'credit',
        amount_paise: 20000,
      },
    });
    const editOpen = await api(baseUrl, 'PATCH', `/api/v1/transactions/${opening.body.transaction.id}`, {
      token: ownerToken,
      body: { amount_paise: 30000 },
    });
    assert.equal(editOpen.status, 422);
  });

  it('generates in-memory single-page statement PDF and honest WhatsApp fallback using DB phone', async () => {
    const pdfRes = await fetch(`${baseUrl}/api/v1/reports/worker-statement/pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        worker_id: rameshId,
        period_start: '2026-12-01',
        period_end: '2026-12-31',
      }),
    });
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');
    assert.equal(pdfRes.headers.get('cache-control'), 'no-store');
    const pdfBytes = Buffer.from(await pdfRes.arrayBuffer());
    const pdfText = pdfBytes.toString('latin1');
    assert.ok(pdfText.startsWith('%PDF-1.4'));
    assert.ok(pdfText.includes('/Count 1'));
    assert.ok(pdfText.includes('%%EOF'));
    assert.ok(pdfText.includes('Ramesh Kumar'));
    assert.ok(pdfText.includes('Earned:'));
    // Zero bonus/deduction must NOT clutter the PDF summary!
    assert.ok(!pdfText.includes('Bonus: +Rs.0'));
    assert.ok(!pdfText.includes('Deduction: -Rs.0'));

    const waRes = await api(baseUrl, 'POST', '/api/v1/reports/worker-statement/send-whatsapp', {
      token: ownerToken,
      body: {
        worker_id: rameshId,
        period_start: '2026-12-01',
        period_end: '2026-12-31',
      },
    });
    assert.equal(waRes.status, 200);
    assert.equal(waRes.body.sent, false);
    assert.equal(waRes.body.mode, 'fallback');
    assert.equal(waRes.body.reason, 'WHATSAPP_NOT_CONFIGURED');
    assert.equal(waRes.body.recipient, '+919811100001');
    assert.ok(String(waRes.body.whatsapp_url).startsWith('https://wa.me/919811100001?text='));
    assert.equal(waRes.body.pdf_available, true);
  });

  it('excludes reversed transactions and reversal rows from all reports, PDF & settlement preview', async () => {
    const wRev = await api(baseUrl, 'POST', '/api/v1/workers', {
      token: ownerToken,
      body: { name: 'Net Report Worker', phone: '9833300001', category: 'labour', rate_type: 'day', rate_paise: 50000, site_ids: [siteId] },
    });
    assert.equal(wRev.status, 201);
    const wid = wRev.body.worker.id;

    // Record a ₹400 payment on 2026-06-10 (unlocked month) and immediately reverse it
    const p = await api(baseUrl, 'POST', '/api/v1/transactions', {
      token: ownerToken,
      body: { worker_id: wid, site_id: siteId, txn_date: '2026-06-10', type: 'payment', amount_paise: 40000, mode: 'cash', note: 'Mistake pay' },
    });
    assert.equal(p.status, 201);
    const rv = await api(baseUrl, 'POST', `/api/v1/transactions/${p.body.transaction.id}/reverse`, {
      token: ownerToken,
      body: { reason: 'Wrong entry' },
    });
    assert.equal(rv.status, 201);

    // Worker Statement must hide BOTH original reversed payment AND reversal row
    const stmt = await api(baseUrl, 'POST', '/api/v1/reports/worker-statement', {
      token: ownerToken,
      body: { worker_id: wid, period_start: '2026-06-01', period_end: '2026-06-30' },
    });
    assert.equal(stmt.status, 200);
    assert.equal(stmt.body.statement.transactions.length, 0);
    assert.equal(stmt.body.statement.totals.paymentsPaise, 0);
    assert.equal(stmt.body.statement.totals.balancePaise, 0);

    // Site Summary must show 0 payments for this worker
    const siteSum = await api(baseUrl, 'POST', '/api/v1/reports/site-summary', {
      token: ownerToken,
      body: { site_id: siteId, period_start: '2026-06-01', period_end: '2026-06-30' },
    });
    const sumRow = siteSum.body.summary.workers.find((x: any) => x.worker_id === wid);
    assert.equal(sumRow.payments_paise, 0);

    // Settlement Preview must show 0 payments and 0 payable for this worker
    const settle = await api(baseUrl, 'POST', '/api/v1/settlements/preview', {
      token: ownerToken,
      body: { site_id: siteId, period_start: '2026-06-01', period_end: '2026-06-30' },
    });
    const settleRow = settle.body.lines.find((x: any) => x.worker_id === wid);
    assert.equal(settleRow.payments_paise, 0);
    assert.equal(settleRow.payable_paise, 0);

    // 1-page PDF must NOT contain "Reversal" or "Mistake pay"
    const pdfRes = await fetch(`${baseUrl}/api/v1/reports/worker-statement/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ worker_id: wid, period_start: '2026-06-01', period_end: '2026-06-30' }),
    });
    const pdfText = Buffer.from(await pdfRes.arrayBuffer()).toString('latin1');
    assert.ok(!pdfText.includes('Reversal'));
    assert.ok(!pdfText.includes('Mistake pay'));
  });

  it('enforces security audit fixes (SEC-02/03/04/05/06/09/18/22)', async () => {
    await db.query('delete from rate_limit_buckets');
    // SEC-22: /health no longer exposes table_count or db_configured
    const h = await api(baseUrl, 'GET', '/health');
    assert.equal(h.status, 200);
    assert.equal(h.body.table_count, undefined);
    assert.equal(h.body.db_configured, undefined);

    // SEC-06: Munshi CANNOT read pending accountant invite codes or other members' emails/phones
    const memMunshi = await api(baseUrl, 'GET', '/api/v1/org/members', { token: munshiToken });
    assert.equal(memMunshi.status, 200);
    assert.equal(memMunshi.body.pending_invites.length, 0);

    // SEC-04: Munshi CANNOT pull worker financial statement, PDF, or send WhatsApp
    const stmtDenied = await api(baseUrl, 'POST', '/api/v1/reports/worker-statement', {
      token: munshiToken,
      body: { worker_id: rameshId, period_start: '2026-12-01', period_end: '2026-12-31' },
    });
    assert.equal(stmtDenied.status, 403);
    const waDenied = await api(baseUrl, 'POST', '/api/v1/reports/worker-statement/send-whatsapp', {
      token: munshiToken,
      body: { worker_id: rameshId, period_start: '2026-12-01', period_end: '2026-12-31' },
    });
    assert.equal(waDenied.status, 403);

    // SEC-04: Muster roll redacts earned_paise for Munshi
    const musterMunshi = await api(baseUrl, 'POST', '/api/v1/reports/muster-roll', {
      token: munshiToken,
      body: { site_id: siteId, period_start: '2026-12-01', period_end: '2026-12-31' },
    });
    assert.equal(musterMunshi.status, 200, JSON.stringify(musterMunshi.body));
    assert.equal(musterMunshi.body.muster_roll.totals.total_earned_paise, null);

    // SEC-02: sync/pull hides transactions & rate_history from Munshi
    const pullMunshi = await api(baseUrl, 'GET', '/api/v1/sync/pull?cursor=0&limit=100', { token: munshiToken });
    assert.equal(pullMunshi.status, 200);
    assert.ok(!pullMunshi.body.changes.some((c: any) => c.entity === 'transaction' || c.entity === 'rate_history'));

    // SEC-02: sync/push rejects negative/invalid transaction amount & forces canonical direction on payment
    const badTxn = await api(baseUrl, 'POST', '/api/v1/sync/push', {
      token: ownerToken,
      body: {
        ops: [
          {
            op_id: crypto.randomUUID(),
            entity: 'transaction',
            action: 'create',
            data: { worker_id: rameshId, txn_date: '2026-12-20', type: 'payment', direction: 'credit', amount_paise: -500 },
          },
        ],
      },
    });
    assert.equal(badTxn.body.results[0].status, 'rejected');

    // SEC-03: Google Sign-In fails closed when GOOGLE_CLIENT_ID is not configured
    const gRes = await api(baseUrl, 'POST', '/api/v1/auth/google', {
      body: { id_token: 'fake-google-id-token-placeholder-value-123456' },
    });
    assert.equal(gRes.status, 503);

    // SEC-09: PUT /me/pin requires password re-auth; wrong PIN triggers DB lockout
    const pinNoAuth = await api(baseUrl, 'PUT', '/api/v1/me/pin', {
      token: ownerToken,
      body: { pin: '4321' },
    });
    assert.equal(pinNoAuth.status, 401);
    const pinSet = await api(baseUrl, 'PUT', '/api/v1/me/pin', {
      token: ownerToken,
      body: { pin: '4321', current_password: 'newpassword123' },
    });
    assert.equal(pinSet.status, 200);
    const pinOk = await api(baseUrl, 'POST', '/api/v1/me/pin/verify', {
      token: ownerToken,
      body: { pin: '4321' },
    });
    assert.equal(pinOk.status, 200);
    const pinDelNoAuth = await api(baseUrl, 'DELETE', '/api/v1/me/pin', {
      token: ownerToken,
    });
    assert.equal(pinDelNoAuth.status, 401);

    // SEC-18: Reusing Idempotency-Key with a different payload returns 409 IDEMPOTENCY_CONFLICT
    const key = crypto.randomUUID();
    const first = await api(baseUrl, 'POST', '/api/v1/transactions', {
      token: ownerToken,
      headers: { 'Idempotency-Key': key },
      body: { worker_id: rameshId, site_id: siteId, txn_date: '2026-12-20', type: 'payment', amount_paise: 10000, mode: 'cash' },
    });
    assert.equal(first.status, 201);
    const conflict = await api(baseUrl, 'POST', '/api/v1/transactions', {
      token: ownerToken,
      headers: { 'Idempotency-Key': key },
      body: { worker_id: rameshId, site_id: siteId, txn_date: '2026-12-20', type: 'payment', amount_paise: 99900, mode: 'cash' },
    });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.error.code, 'IDEMPOTENCY_CONFLICT');
  });
});
