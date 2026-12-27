# HazriBook — Full-Stack Defensive Security Audit Report

**Audit Date:** 2026-12-27  
**Target Codebase:** `F:\Client Apps\Hazibook-pop` (Commit `61a0af5`)  
**Scope:** Backend Express API (`backend/src/**`), PostgreSQL Schema & RLS (`backend/migrations/**`), Frontend React PWA (`frontend/src/**`, `frontend/public/**`), Vercel Serverless Deployment (`vercel.json`, `backend/vercel-entry.ts`), and Stdio MCP Server (`mcp-server/index.ts`).  
**Mode:** Strictly defensive source-code review & architecture audit. No exploit scripts, offensive payloads, or live-account mutations were performed.

---

## 1. Executive Summary

HazriBook already follows several solid engineering practices — parameterized SQL everywhere, `scrypt` password hashing with `timingSafeEqual`, AES-256-GCM encryption for ID/bank columns, append-only ledger design, live membership checks in `requireAuth`, `helmet()` on the API, `security definer` retention with `search_path` locked down, and a secret-scrubbing zero-dependency MCP server.

However, this deep review found **26 concrete security issues / attack surfaces**, including **4 Critical** and **7 High** findings that an attacker or malicious insider (e.g., a rogue Munshi or unverified pre-signup) could realistically abuse:

| Severity | Count | Key Risk Themes |
| --- | :---: | --- |
| **Critical** | 4 | Fail-open RLS + unprotected auth tables; `sync/pull` & `sync/push` RBAC/validation bypass; Google pre-account takeover + optional `aud` check; Munshi financial data & WhatsApp API abuse in reports |
| **High** | 7 | Missing Munshi site-scoping across 10+ routes; Munshi reading pending accountant invite codes; single-column cross-org FKs; ineffective serverless rate limiting; weak 4-digit m-PIN without DB lockout or re-auth; CORS `*` reflection + missing frontend security headers; disabled Postgres TLS verification + silent random secret fallback in `vercel-entry.ts` |
| **Medium** | 9 | `localStorage` tokens & outbox leak on shared phones; sync `scryptSync` event-loop DoS; CSV formula injection; password policy / timing / lockout quirks; invite/recovery entropy; un-audited member edits; `idempotency_keys` gaps; JWT `algorithms` / key derivation; period-lock race conditions |
| **Low / Info** | 6 | MCP IPv6/redirect edge cases; `/health` metadata exposure; future `txn_date` & raw UUID checks; guide `innerHTML` hygiene; stale `.env.example` TTL; DPDP Act readiness |

> [!CAUTION]
> **Top 3 Immediate Actions before scaling real contractor accounts:**
> 1. **Lock down `sync/pull`, `sync/push`, `org/members`, and `reports/*`** so a `munshi` cannot escalate to `accountant`, read salaries/payments, touch unassigned sites, or bypass ledger validation.
> 2. **Verify Supabase PostgREST Data API is disabled (or enable strict fail-closed RLS on EVERY table including `users`, `refresh_tokens`, `recovery_codes`, `password_resets`, `organizations`, `memberships`)**.
> 3. **Fix Google Sign-In pre-hijacking & enforce `GOOGLE_CLIENT_ID`**, fix CORS allowlist, add Vercel frontend security headers, and move auth/m-PIN rate limits & lockouts to PostgreSQL.

---

## 2. Architecture & Trust Boundary Map

```mermaid
flowchart LR
    subgraph Client["Untrusted Client Zone"]
        Browser["Mobile / Desktop Browser & PWA<br/>(localStorage tokens + outbox + sw.js)"]
        Guide["Static Hindi Guide<br/>(/guide/index.html)"]
        MCP["Local MCP Server<br/>(mcp-server/index.ts, stdio)"]
    end

    subgraph Edge["Vercel Edge & Static Hosting"]
        Static["frontend/dist<br/>(NO CSP/HSTS headers in vercel.json)"]
        Rewrites["vercel.json rewrites<br/>/api/* & /health"]
    end

    subgraph API["Vercel Serverless Function (api/index.js)"]
        Express["Express 5 + Helmet + CORS<br/>(In-memory rate limiter)"]
        Auth["Auth & m-PIN<br/>(JWT HS256, scrypt, Google tokeninfo)"]
        Modules["Core Modules<br/>(org, sites, workers, attendance,<br/>worklogs, ledger, settlements, reports, sync)"]
    end

    subgraph Data["External & Data Zone"]
        PG["Supabase PostgreSQL 16<br/>(RLS fail-open / owner bypass;<br/>TLS rejectUnauthorized: false)"]
        Google["Google OAuth2<br/>tokeninfo endpoint"]
        Meta["Meta WhatsApp Cloud API<br/>(graph.facebook.com)"]
    end

    Browser --> Static
    Browser --> Guide
    Browser --> Rewrites
    MCP -->|"HTTPS Bearer JWT"| Rewrites
    Rewrites --> Express
    Express --> Auth
    Express --> Modules
    Auth --> PG
    Auth --> Google
    Modules --> PG
    Modules --> Meta
```

---

## 3. Detailed Findings (Critical → Low)

### Critical Findings

#### SEC-01 — Fail-Open RLS Policy & Missing RLS on Core Auth Tables
- **Severity:** Critical  
- **CWE / OWASP:** CWE-284 (Improper Access Control), CWE-636 (Not Failing Securely) / A01:2021 Broken Access Control  
- **Locations:**
  - [001_initial_schema.sql](file:///f:/Client%20Apps/Hazibook-pop/backend/migrations/001_initial_schema.sql#L520-L557)
  - [004_plan_security_indexes.sql](file:///f:/Client%20Apps/Hazibook-pop/backend/migrations/004_plan_security_indexes.sql#L1-L29)
- **What's wrong:**
  1. The tenant isolation policy on all 18 business tables uses `app_current_org_id() is null or org_id = app_current_org_id()`. Whenever `app.org_id` is **not** set (e.g., any code using `getDb()` directly instead of `withOrgTransaction`), PostgreSQL RLS **allows access to every organization's rows**.
  2. `FORCE ROW LEVEL SECURITY` is never enabled, and the default Supabase `postgres` connection role owns the tables and bypasses RLS completely.
  3. Core sensitive tables have **no RLS enabled at all**: `organizations`, `users` (`email`, `phone_e164`, `password_hash`, `app_pin_hash`), `memberships`, `devices`, `refresh_tokens`, `recovery_codes`, `password_resets`, `idempotency_keys`.
- **Impact:** Any single query missing `where org_id = $1` leaks cross-tenant data without RLS catching it. Worse, if the Supabase Data API (PostgREST) is left enabled on this database with a project `anon` key, unauthenticated clients could query tables without RLS directly over HTTPS.
- **Remediation:**
  1. In Supabase Dashboard → **API Settings**, disable the public PostgREST Data API (or revoke `ALL` from `anon` and `authenticated` on schema `public` since HazriBook talks exclusively through Express).
  2. Enable RLS on **every** public table (`users`, `organizations`, `memberships`, `devices`, `refresh_tokens`, `recovery_codes`, `password_resets`, `idempotency_keys`) with explicit deny-by-default for non-app roles.
  3. Create a dedicated non-owner, non-superuser PostgreSQL role for the Express API, remove the `app_current_org_id() is null` branch (fail closed: `org_id = app_current_org_id()`), and add `ALTER TABLE ... FORCE ROW LEVEL SECURITY`.

---

#### SEC-02 — `sync/pull` & `sync/push` Bypass RBAC, Site Scoping, Validation & Cross-Org Isolation
- **Severity:** Critical  
- **CWE / OWASP:** CWE-863 (Incorrect Authorization), CWE-20 (Improper Input Validation), CWE-200 / A01:2021 & A04:2021  
- **Locations:**
  - [sync/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/sync/routes.ts#L39-L77) (`GET /sync/pull`)
  - [sync/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/sync/routes.ts#L86-L380) (`POST /sync/push`)
  - [001_initial_schema.sql](file:///f:/Client%20Apps/Hazibook-pop/backend/migrations/001_initial_schema.sql#L463-L475) (`sync_ops` global PK)
- **What's wrong:**
  1. **`GET /api/v1/sync/pull`** returns the entire organization's `change_log` — including all sites, worker rates, attendance `earned_paise`, and all `transactions` (payments, advances, notes) — with **zero** Munshi role/rate redaction and **zero** `site_members` filtering.
  2. **`POST /api/v1/sync/push`** validates only the outer envelope (`op_id`, `entity`, `action`, `data: z.record(z.any())`) and skips field validation for every entity:
     - **Transactions:** Caller can pass a caller-chosen `direction` (e.g., flipping a `payment` to `credit`, which *adds* money owed instead of subtracting it!), negative/non-integer/NaN `amount_paise`, or type `reversal` directly without `reverses_txn_id`. It also skips `worker_id`/`site_id` org ownership checks.
     - **Attendance:** Skips `isUserAssignedToSite()` for Munshi, skips `munshi_backdate_days`, skips future-date block, skips cross-site 3-unit daily cap, and skips Zod bounds on `units`/`ot_hours`.
     - **Cross-org `sync_ops` lookup:** `select status, code, message, response from sync_ops where op_id = $1` (line 103) omits `org_id = $2`, and `op_id` is a global primary key across all orgs — Org B can detect whether Org A used an `op_id`, read its cached metadata (`code`/`message`/`rev`), or block Org A's op.
- **Impact:** A restricted Munshi can dump complete company payroll/money history in one call or alter attendance on unauthorized sites/past dates. A rogue Accountant/Owner can corrupt ledger math with flipped `direction` entries.
- **Remediation:**
  1. Filter `sync/pull` by `site_members` for `munshi`, exclude `transaction` and `rate_history` rows when `!canViewRatesAndBalances`, and strip `day_rate_paise` / `earned_paise` from `attendance` change payloads.
  2. Share the exact same Zod schemas and domain guards (`enforceAttendanceDateRules`, `isUserAssignedToSite`, `getDefaultTxnDirection`, disallow direct `reversal`, verify `worker_id`/`site_id` belong to `org_id`) between REST routes and `sync/push`.
  3. Change `sync_ops` primary key to `(org_id, op_id)` and filter lookups with `where org_id = $1 and op_id = $2`.

---

#### SEC-03 — Google Sign-In Account Pre-Hijacking & Optional Audience (`aud`) Check
- **Severity:** Critical  
- **CWE / OWASP:** CWE-287 / CWE-347 (Improper Verification of Cryptographic Signature/Claims) / A07:2021 Identification & Authentication Failures  
- **Locations:**
  - [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L404-L466) (`POST /auth/google`)
  - [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L204-L280) (`POST /auth/register`)
- **What's wrong:**
  1. **Pre-account takeover:** `POST /auth/register` never verifies email ownership. Yet `POST /auth/google` matches existing users with `where (google_sub = $1 or lower(email) = $2)` and silently attaches the victim's verified `google_sub` to the existing account without clearing/checking `password_hash`. If someone pre-registered the victim's email with a known password, the victim logs in via Google into the attacker-controlled account and saves real business/worker data while the attacker retains password login access (and could already own the org membership).
  2. **Optional `aud` check:** Line 424 checks `if (env.googleClientId && claims.aud !== env.googleClientId)`. If `GOOGLE_CLIENT_ID` is empty or misconfigured in production, **any** valid Google ID token issued for *any* unrelated third-party app is accepted.
  3. The handler also does not explicitly assert `claims.iss` (`accounts.google.com` / `https://accounts.google.com`) or `claims.exp`.
- **Impact:** Full account takeover / silent persistent backdoor on Google-authenticated accounts, or cross-application token confusion if `GOOGLE_CLIENT_ID` is unset.
- **Remediation:**
  1. **Fail closed when `GOOGLE_CLIENT_ID` is empty** (return `503 GOOGLE_AUTH_DISABLED` instead of skipping `aud` validation).
  2. Verify Google ID tokens locally using Google's JWKS (`google-auth-library`) checking `aud`, `iss`, `exp`, and `email_verified === true`.
  3. Never silently merge an unverified password account with a Google `sub` on email alone: require the user to sign in with the existing password first to link Google, **or** disable auto-merging and show an explicit "Email already registered with password" prompt (preventing silent dual-credential access).

---

#### SEC-04 — Munshi Financial Data Leak & Unthrottled WhatsApp Cloud API Sending in Reports
- **Severity:** Critical  
- **CWE / OWASP:** CWE-862 (Missing Authorization), CWE-770 (Allocation of Resources Without Limits) / A01:2021  
- **Locations:**
  - [reports/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/reports/routes.ts#L363) (`POST /reports/worker-statement`)
  - [reports/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/reports/routes.ts#L520) (`POST /reports/worker-statement/pdf`)
  - [reports/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/reports/routes.ts#L547) (`POST /reports/worker-statement/send-whatsapp`)
  - [reports/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/reports/routes.ts#L1058) (`POST /reports/muster-roll`)
- **What's wrong:**
  1. All four endpoints check only `requirePermission('canGenerateReports')`, which is `true` for `munshi` even when `munshi_can_view_rates = false`.
  2. None of these endpoints check `site_members` to verify the worker or requested `site_id` belongs to a site assigned to the Munshi.
  3. `POST /reports/worker-statement/send-whatsapp` has **no dedicated rate limit** — a malicious Munshi (or stolen token) can trigger unlimited Meta WhatsApp Business API uploads and document messages to any worker in the org, incurring messaging charges, hitting Meta spam bans, and leaking salary/payment statements.
- **Impact:** Complete bypass of the Owner's rate-hiding setting, cross-site worker PII/payroll disclosure, and financial/reputation abuse of the WhatsApp Business number.
- **Remediation:**
  1. Gate `worker-statement`, `worker-statement/pdf`, and `worker-statement/send-whatsapp` with `requirePermission('canViewRatesAndBalances')` (or restrict `send-whatsapp` to `canRecordMoney` / Owner & Accountant only).
  2. In `muster-roll`, enforce `isUserAssignedToSite()` for Munshi and strip `earned_paise` fields when `!canViewRatesAndBalances`.
  3. Add strict per-org & per-worker cooldown/rate limiting (e.g., max 5 WhatsApp sends/worker/hour, DB-backed) on `send-whatsapp`.

---

### High Findings

#### SEC-05 — Missing Munshi Site-Scoping Across 10+ Endpoints (Read & Write)
- **Severity:** High  
- **CWE / OWASP:** CWE-639 (IDOR / Authorization Bypass Through User-Controlled Key) / A01:2021  
- **Locations:**
  - [sites/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/sites/routes.ts#L107) — `GET /sites/:id` exposes members and workers (with phone numbers) of unassigned sites.
  - [reports/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/reports/routes.ts#L183) — `GET /sites/:id/overview` exposes headcount/units of unassigned sites.
  - [reports/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/reports/routes.ts#L276) — `GET /dashboard/summary` aggregates across **all** org sites.
  - [workers/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/workers/routes.ts#L304) — `GET /workers/:id` exposes workers from unassigned sites (including `upi_id`, `ifsc`, `id_last4`, `address`, `emergency_phone`).
  - [attendance/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/attendance/routes.ts#L361) — `PUT /attendance/:id` (**write bypass** + skips cross-site 3-unit check!).
  - [attendance/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/attendance/routes.ts#L448) — `GET /attendance/month` (no site check).
  - [attendance/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/attendance/routes.ts#L508) — `POST /attendance/copy` (**write bypass** — no site check).
  - [attendance/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/attendance/routes.ts#L588) — `POST /attendance/day/submit` (**write bypass** — no site check).
  - [worklogs/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/worklogs/routes.ts#L81-L254) — `GET/POST/PATCH /worklogs`: no site scoping, no `rate_paise`/`amount_paise` redaction for Munshi, no `munshi_backdate_days`/future-date check, and **`PATCH /worklogs/:id` completely skips `findClosedSettlementForDate()`** (allowing edits inside closed payroll periods!).
  - [reports/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/reports/routes.ts#L1308) — `GET /exports/:id` has no `canGenerateReports` / `canViewRatesAndBalances` guard.
- **Remediation:** Extract a single reusable helper `assertSiteAccess(tx, auth, siteId)` and `assertWorkerAccess(tx, auth, workerId)` and enforce it on every site/worker/attendance/worklog/report route; redact `rate_paise`/`amount_paise` in `worklogs` when `!canViewRatesAndBalances`; add locked-period check to `PATCH /worklogs/:id`.

---

#### SEC-06 — `GET /api/v1/org/members` Leaks Pending Accountant Invite Codes & Staff PII to Munshi
- **Severity:** High  
- **CWE / OWASP:** CWE-269 (Improper Privilege Management), CWE-200 / A01:2021  
- **Location:** [org/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/org/routes.ts#L188-L212)
- **What's wrong:** `GET /api/v1/org/members` has no permission check beyond `requireAuth`. Any `munshi` can read the full team roster (names, emails, phones) **and** every active `pending_invites` row including the plaintext 6-character invite `code` generated by the Owner for a new **accountant**.
- **Impact:** Vertical privilege escalation — a Munshi can take an unused `accountant` invite code, register a new account via `POST /auth/join-invite`, and gain full money/ledger/settlement/report/audit privileges across the entire organization.
- **Remediation:** Gate `pending_invites` (and ideally the full member directory emails/phones) behind `requirePermission('canManageUsersAndSites')` (Owner only). Return only hashed/masked invite previews (e.g., last 2 chars) in the UI after initial creation.

---

#### SEC-07 — Single-Column Foreign Keys Permit Cross-Tenant Reference Linking
- **Severity:** High  
- **CWE / OWASP:** CWE-639, CWE-20 / A01:2021  
- **Locations:**
  - [001_initial_schema.sql](file:///f:/Client%20Apps/Hazibook-pop/backend/migrations/001_initial_schema.sql#L170-L435)
  - [ledger/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/ledger/routes.ts#L122) (`site_id` unverified)
  - [worklogs/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/worklogs/routes.ts#L130) (`worker_id`, `site_id` unverified)
  - [sites/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/sites/routes.ts#L254-L320) (`user_ids`, `worker_ids` unverified)
  - [settlements/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/settlements/routes.ts#L348) (`worker_id` unverified)
- **What's wrong:** Child tables reference `workers(id)` / `sites(id)` / `settlements(id)` as single UUIDs rather than composite `(org_id, id)` keys. Several endpoints insert caller-supplied `site_id`, `worker_id`, or `user_id` without checking `org_id = req.auth.orgId`.
- **Impact:** If an attacker in Org A obtains a UUID from Org B (e.g., from a screenshot, share link, or log), they can link records across org boundaries — corrupting tenant boundaries and potentially exposing Org B's site/worker metadata in joined views (`GET /sites/:id`, `worker_sites`).
- **Remediation:** Add `UNIQUE (org_id, id)` constraints on parent tables and migrate FKs to composite `(org_id, worker_id)` / `(org_id, site_id)` / `(org_id, settlement_id)`. Also explicitly verify `org_id` membership in `POST /worklogs`, `POST /transactions` (`site_id`), `PUT /sites/:id/workers`, `PUT /sites/:id/members`, `POST /gangs` (`leader_worker_id`), and `POST /settlements/:id/payments`.

---

#### SEC-08 — Ineffective In-Memory Rate Limiting on Serverless + Missing Route Limits
- **Severity:** High  
- **CWE / OWASP:** CWE-307 (Improper Restriction of Excessive Authentication Attempts), CWE-770 / A07:2021  
- **Locations:**
  - [rateLimit.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/lib/rateLimit.ts#L12-L76)
  - [app.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/app.ts#L34-L35)
  - [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L617) (`POST /auth/refresh`)
  - [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L978) (`POST /auth/change-password`)
- **What's wrong:**
  1. On Vercel Serverless, each warm container has its own empty `Map`, and cold starts wipe counters. A distributed or rapid burst bypasses `10/min` auth and `120/min` API limits effortlessly.
  2. `app.use('/api/v1', rateLimitMiddleware(..., req => req.auth?.userId ?? req.ip))` runs **before** `requireAuth`, so `req.auth?.userId` is always `undefined` (keyed by IP only — mobile carrier NAT groups hundreds of legitimate users on one IP while attackers rotate IPs).
  3. `POST /auth/refresh`, `POST /auth/change-password`, `POST /auth/recovery-codes/generate`, and `POST /reports/worker-statement/send-whatsapp` have **no** `authRateLimit` middleware at all.
- **Impact:** Automated credential stuffing, PIN guessing, invite-code probing, refresh-token hammering, and API cost/availability exhaustion.
- **Remediation:** Add a lightweight PostgreSQL-backed counter table (or free-tier Upstash Redis) for auth, m-PIN, invite preview, recovery, and WhatsApp endpoints. Move user-keyed API rate limiting after `requireAuth` (or apply IP-level limit globally + DB-backed per-account limit on sensitive routes).

---

#### SEC-09 — 4-Digit m-PIN Lacks DB Lockout & Re-Auth + Legacy Client Bypass
- **Severity:** High  
- **CWE / OWASP:** CWE-307, CWE-306 (Missing Authentication for Critical Function), CWE-521 / A07:2021  
- **Locations:**
  - [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L787-L835) (`PUT/POST/DELETE /me/pin`)
  - [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L878-L896) (`POST /auth/recovery-codes/generate`)
  - [App.tsx](file:///f:/Client%20Apps/Hazibook-pop/frontend/src/App.tsx#L244), [App.tsx](file:///f:/Client%20Apps/Hazibook-pop/frontend/src/App.tsx#L289), [App.tsx](file:///f:/Client%20Apps/Hazibook-pop/frontend/src/App.tsx#L753), [App.tsx](file:///f:/Client%20Apps/Hazibook-pop/frontend/src/App.tsx#L901)
- **What's wrong:**
  1. A 4-digit PIN has only **10,000** combinations. `POST /me/pin/verify` relies solely on the in-memory rate limiter (SEC-08) with **no** DB-persisted `failed_pin_count` / `pin_locked_until`.
  2. `PUT /me/pin` and `DELETE /me/pin` require **no** current password or current PIN — anyone holding an unlocked browser/JWT can silently overwrite or delete the m-PIN.
  3. `POST /auth/recovery-codes/generate` similarly requires **no** password re-authentication (stolen JWT replaces all 10 recovery codes).
  4. The frontend still checks plaintext `localStorage.getItem('hz_app_pin')` when `!session.hasAppPin`, and clicking *"Reset device PIN"* (line 901) clears it without signing out.
  5. Note on UX vs security boundary: on the client, `pinLocked` is only a UI overlay; the valid JWT remains inside `localStorage` (`hz_access_token`) while locked, so anyone with physical access to DevTools or a shared browser profile can bypass the lock screen directly.
- **Impact:** Fast brute-force of synced 4-digit PINs, silent PIN disabling / recovery-code takeover from a briefly hijacked session, and local PIN bypass on shared phones.
- **Remediation:**
  1. Add DB columns `failed_pin_count` and `pin_locked_until` (lock 15 min after 5 failed tries; force full password logout after 10 failures).
  2. Require `current_password` (or recent re-auth claim) on `PUT /me/pin`, `DELETE /me/pin`, and `POST /auth/recovery-codes/generate`.
  3. Remove the legacy `localStorage['hz_app_pin']` fallback completely and force logout when resetting a device PIN.
  4. Optionally expand m-PIN to 4–6 digits (and disallow trivial sequences like `0000`, `1234`).

---

#### SEC-10 — Arbitrary CORS Origin Reflection (`credentials: true`) & Missing Frontend Security Headers
- **Severity:** High  
- **CWE / OWASP:** CWE-942 (Permissive Cross-domain Policy), CWE-693 (Protection Mechanism Failure) / A05:2021 Security Misconfiguration  
- **Locations:**
  - [app.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/app.ts#L25-L30)
  - [env.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/config/env.ts#L10)
  - [vercel.json](file:///f:/Client%20Apps/Hazibook-pop/vercel.json#L10-L26)
- **What's wrong:**
  1. When `CORS_ORIGIN` defaults to `'*'`, `origin: true` tells Express `cors` to echo **any** requesting `Origin` header alongside `Access-Control-Allow-Credentials: true`.
  2. `helmet()` only sets headers on `/api/*` responses. Static HTML served by Vercel (`/` and `/guide/index.html`) lacks **all** standard security headers: `Content-Security-Policy`, `X-Frame-Options` / `frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`.
- **Impact:** Malicious sites can make cross-origin credentialed requests if cookies are ever added (and read API responses freely if tokens are leaked); static pages can be embedded inside hidden `<iframe>` overlays for clickjacking attacks against logged-in contractors.
- **Remediation:**
  1. Lock `CORS_ORIGIN` in production to an explicit allowlist (`https://hazribook-app.vercel.app`) and throw on boot if `CORS_ORIGIN === '*'` when `env.isProd`.
  2. Add global security headers under `headers` (`source: "/(.*)"`) in `vercel.json`: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, and a strict `Content-Security-Policy` (including `frame-ancestors 'none'`).

---

#### SEC-11 — Disabled Postgres TLS Verification & Silent Ephemeral Key Fallback in Vercel Entry
- **Severity:** High  
- **CWE / OWASP:** CWE-295 (Improper Certificate Validation), CWE-321 / A02:2021 Cryptographic Failures  
- **Locations:**
  - [client.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/db/client.ts#L25-L44)
  - [vercel-entry.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/vercel-entry.ts#L48-L54)
- **What's wrong:**
  1. `createPgClient()` strips `sslmode` from the connection URL and sets `ssl: { rejectUnauthorized: false }`. This disables TLS server certificate verification for every production PostgreSQL connection.
  2. `vercel-entry.ts` generates random `JWT_ACCESS_SECRET` and `FIELD_ENCRYPTION_KEY` in-memory if those env vars are absent or shorter than 16 chars — silently bypassing the fail-fast production checks in [env.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/config/env.ts#L41-L52).
- **Impact:**
  - Disabled TLS verification exposes DB credentials and all contractor/worker data to active MITM interception on compromised network hops.
  - Ephemeral `FIELD_ENCRYPTION_KEY` causes any newly encrypted Aadhaar/bank field to become **permanently undecryptable** on the very next serverless cold start, and ephemeral `JWT_ACCESS_SECRET` randomly invalidates user sessions across instances.
- **Remediation:**
  1. Download and pin the Supabase root CA certificate (bundle as a non-secret `.pem` or env var `PG_CA_CERT`) and set `ssl: { rejectUnauthorized: true, ca }`.
  2. Remove the random fallback generation from `vercel-entry.ts` and fail loudly with `503 CONFIG_ERROR` if `JWT_ACCESS_SECRET` or `FIELD_ENCRYPTION_KEY` is missing/short.

---

### Medium Findings

#### SEC-12 — JWT & Refresh Tokens in `localStorage` + Outbox Not Cleared on Logout
- **Severity:** Medium  
- **CWE / OWASP:** CWE-522 / CWE-922 / CWE-613  
- **Locations:** [api.ts](file:///f:/Client%20Apps/Hazibook-pop/frontend/src/lib/api.ts#L8-L90), [App.tsx](file:///f:/Client%20Apps/Hazibook-pop/frontend/src/App.tsx#L718-L728)
- **Issue:** Storing `hz_access_token` and `hz_refresh_token` in `localStorage` means any future XSS or malicious browser extension immediately steals long-lived session credentials. Separately, `handleLogout()` never calls `clearOutbox()` — on a shared site phone, User A's unsynced offline entries stay in `hz_offline_outbox` and get pushed under User B's account after User B signs in.
- **Remediation:** Move the refresh token into an `HttpOnly; Secure; SameSite=Strict` cookie (keeping short-lived access token in memory only). Always clear `hz_offline_outbox` (or warn before logging out with unsynced items, and namespace outbox keys by `userId` + `orgId`).

#### SEC-13 — Synchronous `scryptSync` Event-Loop Blocking & Recovery-Code Loop DoS
- **Severity:** Medium  
- **CWE / OWASP:** CWE-400 (Uncontrolled Resource Consumption)  
- **Locations:** [crypto.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/lib/crypto.ts#L8-L22), [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L925-L945)
- **Issue:** `crypto.scryptSync` blocks the single Node.js event loop thread (~50–100 ms per hash). Worse, `POST /auth/reset-with-code` loops sequentially over up to 10 `recovery_codes` + active `password_resets`, multiplying CPU cost 10x+ per request.
- **Remediation:** Switch to async `crypto.scrypt` (via `util.promisify`) running on libuv's worker pool, and store a non-secret SHA-256 lookup index (or 4-char prefix + `scrypt` verification) so `reset-with-code` executes at most **1** `scrypt` call per request.

#### SEC-14 — CSV Formula Injection in Report Exports
- **Severity:** Medium  
- **CWE / OWASP:** CWE-1236 (Improper Neutralization of Formula Elements in a CSV File)  
- **Location:** [PdfTemplates.tsx](file:///f:/Client%20Apps/Hazibook-pop/frontend/src/PdfTemplates.tsx#L36-L49)
- **Issue:** `downloadCsv()` quotes commas/quotes/newlines but does not prefix cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r`. A worker name, site name, or transaction note starting with a formula character can execute formulas when opened in Microsoft Excel / LibreOffice Calc.
- **Remediation:** Prefix any string cell matching `/^[=+\-@\t\r]/` with a single quote (`'`) before CSV escaping.

#### SEC-15 — Weak Password Policy, User Enumeration Timing & Lockout Counter Reset Bug
- **Severity:** Medium  
- **CWE / OWASP:** CWE-521, CWE-204, CWE-208  
- **Locations:** [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L29), [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L319-L350), [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L899-L957)
- **Issue:**
  1. Passwords accept as few as 6 characters with no common-password check.
  2. `POST /auth/login` skips `verifyPassword` when a user is not found (fast ~5 ms vs ~80 ms scrypt response reveals account existence).
  3. `POST /auth/reset-with-code` returns `ACCOUNT_LOCKED` only for real locked accounts vs `INVALID_RECOVERY_CODE` otherwise (enumeration).
  4. On lock trigger, `failed_login_count` resets to `0` (`fails >= 5 ? 0 : fails`), so there is no exponential backoff across repeated lock windows.
- **Remediation:** Raise minimum password length to 8+, run a dummy `scrypt` check for missing users, keep generic error messages on auth/recovery, and escalate lockouts (15 min → 1 hr → 24 hr) rather than resetting the counter to 0.

#### SEC-16 — Recovery-Code Modulo Bias & Unauthenticated Invite Code Enumeration
- **Severity:** Medium  
- **CWE / OWASP:** CWE-330 (Insufficient Randomness), CWE-200  
- **Locations:** [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L126-L134), [auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L849), [crypto.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/lib/crypto.ts#L43-L50)
- **Issue:**
  1. `generateRecoveryCode()` calls `generateOpaqueToken(12)` (base64url ASCII string) and uses `charCodeAt(...) % 30` — introducing modulo bias instead of uniform selection.
  2. `generateInviteCode(6)` similarly uses `bytes[i] % 30` modulo bias (`256 % 30 = 16`).
  3. `GET /api/v1/invites/:code/preview` is public and reveals `org_name` + `role` for valid codes; paired with weak serverless rate limiting (SEC-08), attackers can probe invite codes.
- **Remediation:** Replace modulo indexing with `crypto.randomInt(0, alphabet.length)`, consider 8-char invite codes (`30^8 ≈ 6.5 × 10^11`), and enforce DB-backed rate limits on `/invites/:code/preview` and `/auth/join-invite`.

#### SEC-17 — `PATCH /org/members/:id` Missing Audit Log, Sole-Owner Guard & Token Revocation
- **Severity:** Medium  
- **CWE / OWASP:** CWE-778 (Insufficient Logging), CWE-269  
- **Location:** [org/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/org/routes.ts#L276-L314)
- **Issue:** Changing a member's `role`, `can_view_rates`, or `status` writes **no** `audit_log` entry, permits demoting or disabling the last active `owner` (locking everyone out of org settings), and leaves existing `refresh_tokens` unrevoked when setting `status: 'disabled'` (note: `requireAuth` *does* block active requests live, which limits the blast radius, so revoking refresh tokens closes cleanup cleanly).
- **Remediation:** Record `audit_log` before/after snapshots, prevent disabling/demoting the last active owner, and revoke `refresh_tokens` for that `(user_id, org_id)` on `status: 'disabled'` or role downgrade.

#### SEC-18 — `idempotency_keys` Lacks Body Hash, Key-Length Cap & Short TTL
- **Severity:** Medium  
- **CWE / OWASP:** CWE-294, CWE-400  
- **Locations:** [idempotency.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/lib/idempotency.ts#L11-L53), [001_initial_schema.sql](file:///f:/Client%20Apps/Hazibook-pop/backend/migrations/001_initial_schema.sql#L479-L489)
- **Issue:** Reusing an `Idempotency-Key` with a different HTTP method, path, or JSON body silently returns the cached old response (confusing/masking mutations). There is no max length on `idem_key` (DB bloat vector) and retention waits 2 years before pruning.
- **Remediation:** Enforce `idem_key.length <= 128`, store `sha256(method + path + canonicalBody)` and return `409 IDEMPOTENCY_CONFLICT` if mismatched, and prune `idempotency_keys` after **24–72 hours** instead of 2 years.

#### SEC-19 — JWT Verification Missing Explicit Algorithm Allowlist & Bare SHA-256 Field Key Derivation
- **Severity:** Medium  
- **CWE / OWASP:** CWE-327, CWE-757  
- **Locations:** [jwt.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/lib/jwt.ts#L20-L23), [crypto.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/lib/crypto.ts#L53-L86)
- **Issue:** `jwt.verify()` does not pass explicit `algorithms: ['HS256']`. `getEncKey()` uses unsalted `sha256(fieldEncryptionKey)` instead of HKDF/scrypt. `decryptField()` does not catch malformed/tampered GCM tag exceptions into a clean `AppError` or support key-version prefixes for future rotation.
- **Remediation:** Pin `algorithms: ['HS256']` in `jwt.sign` & `jwt.verify`, add a key version prefix (`v1:iv.tag.data`) with HKDF-SHA256 derived key for AES-256-GCM, and handle decrypt failures gracefully.

#### SEC-20 — Concurrency Race Conditions on Closed Settlements & Cross-Site 3-Unit Cap
- **Severity:** Medium  
- **CWE / OWASP:** CWE-362 (TOCTOU Race Condition)  
- **Locations:** [settlements/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/settlements/routes.ts#L242-L310), [attendance/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/attendance/routes.ts#L165-L225), [ledger/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/ledger/routes.ts#L116-L140)
- **Issue:** Checking `findClosedSettlementForDate()` or `sum(units)` at default `READ COMMITTED` isolation without locking allows concurrent requests to race — e.g., an attendance/transaction write sneaking into a period simultaneously being closed, or two sites simultaneously logging `2` units for the same worker on the same day (`sum = 4 > 3`).
- **Remediation:** Take a transaction-scoped PostgreSQL advisory lock (`pg_advisory_xact_lock(hashtext(org_id || ':' || work_date))`) around attendance day saves, settlement close/reopen, and transaction inserts inside target date windows.

---

### Low & Informational Findings

#### SEC-21 — MCP Server Edge-Case SSRF, Redirect Following & Credential Exposure
- **Severity:** Low  
- **Location:** [mcp-server/index.ts](file:///f:/Client%20Apps/Hazibook-pop/mcp-server/index.ts#L68-L97), [mcp-server/index.ts](file:///f:/Client%20Apps/Hazibook-pop/mcp-server/index.ts#L224-L240)
- **Issue:** `validateBaseUrl()` blocks IPv4 RFC1918/metadata/0.0.0.0 and `.internal`, but misses IPv6 literals (`[::1]`, `[::ffff:169.254.169.254]`, `[fe80::1]`, `[fc00::1]`), `*.local`, DNS rebinding at `fetch()` time, and `fetch()`'s default `redirect: 'follow'` (a 30x response could forward `Authorization: Bearer ...` to another origin). Also using `HAZRIBOOK_IDENTIFIER` + `HAZRIBOOK_PASSWORD` in env gives full Owner-account access if the MCP client process environment is readable.
- **Remediation:** Block IPv6 private/mapped literals and `*.local`, pass `redirect: 'manual'` (reject 3xx responses), and prefer a scoped read-only Accountant/Viewer service account or short-lived token instead of the Owner password.

#### SEC-22 — `/health` Metadata Exposure & Route Echo
- **Severity:** Low  
- **Locations:** [app.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/app.ts#L38-L60), [errorHandler.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/middleware/errorHandler.ts#L5-L13)
- **Issue:** Unauthenticated `/health` exposes `table_count`, `db_configured`, `db_error_code`, and `auth_mode`. `notFoundHandler` echoes `req.method` and `req.path`.
- **Remediation:** Return minimal `{ ok: true }` publicly and keep detailed DB diagnostics behind an internal header or server logs.

#### SEC-23 — Unvalidated Future Transaction Dates & Raw `:id` Params
- **Severity:** Low  
- **Locations:** [ledger/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/ledger/routes.ts#L18-L30), multiple `:id` routes
- **Issue:** `POST /transactions` accepts far-future dates (unlike attendance which blocks future dates), potentially distorting reports/balances. Route `:id` / query `site` UUIDs aren't Zod-checked before hitting Postgres (though `errorHandler.ts` safely maps `22P02` to `400`).
- **Remediation:** Reject future `txn_date` beyond `todayIST()` (or warn if intentional), and add a reusable `validateUuidParam('id')` middleware.

#### SEC-24 — `innerHTML` Usage in Interactive Hindi Guide
- **Severity:** Info  
- **Location:** [guide/index.html](file:///f:/Client%20Apps/Hazibook-pop/frontend/public/guide/index.html#L747-L855)
- **Issue:** Uses `innerHTML` to render chapter pills, spotlight tooltips, and frames. **Currently safe** because every interpolated value comes from hardcoded static JS arrays — never from URL parameters, `localStorage`, or API responses.
- **Remediation:** Keep it strictly static (or switch to DOM `textContent` / escaping helper if dynamic content is ever added).

#### SEC-25 — Stale `REFRESH_TOKEN_TTL_DAYS` in `.env.example`
- **Severity:** Info  
- **Location:** [backend/.env.example](file:///f:/Client%20Apps/Hazibook-pop/backend/.env.example#L18)
- **Issue:** Example lists `REFRESH_TOKEN_TTL_DAYS=30`, whereas [env.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/config/env.ts#L28) defaults to `1` day. Verify Vercel env vars explicitly set `1` (not `30`). Note: `git ls-files` confirms **no** `.env`, `.pem`, `.key`, or credential files are committed — only `backend/.env.example`.

#### SEC-26 — DPDP Act 2023 Readiness for Worker PII
- **Severity:** Info  
- **Locations:** [workers/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/workers/routes.ts#L14-L35), [001_initial_schema.sql](file:///f:/Client%20Apps/Hazibook-pop/backend/migrations/001_initial_schema.sql#L198-L206)
- **Issue:** Schema supports storing encrypted Aadhaar/ID numbers (`id_number_enc`), bank accounts (`bank_account_enc`), emergency contacts, addresses, and geolocation (`lat`/`lng`). Under India's DPDP Act 2023, collecting sensitive IDs/bank numbers requires clear notice, purpose limitation, access auditing on decrypt, and a permanent erasure workflow.
- **Remediation:** Keep ID/bank collection optional, audit any future decryption endpoint, and document a worker deletion/anonymization procedure (note: ledger amounts can stay anonymized for accounting while PII is wiped).

---

## 4. Positive Security Controls Already Working Well

To keep this audit honest and balanced, these defenses are **already verified in place**:

- **Zero SQL Injection found:** All database queries across backend modules use parameterized placeholders (`$1`, `$2`, ...); zero unsafe string concatenation of user inputs into SQL values.
- **Strong password hashing & constant-time comparison:** Node `crypto.scrypt` with 16-byte random salt + `crypto.timingSafeEqual` ([crypto.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/lib/crypto.ts)).
- **Opaque hashed refresh tokens + rotation + reuse detection:** SHA-256 hashes stored (never raw tokens), rotated on every refresh, non-rolling 1-day deadline preserved, and presenting a revoked token revokes the entire user token family ([auth/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/auth/routes.ts#L636-L645)).
- **Live membership validation on every request:** `requireAuth` re-checks `memberships.status` and `organizations.deleted_at` from the DB on every API call ([auth.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/middleware/auth.ts#L45-L62)).
- **Append-only financial ledger:** Reversals & edits insert atomic compensating entries instead of mutating/deleting historical money rows ([ledger/routes.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/modules/ledger/routes.ts)).
- **In-memory PDF generation with zero disk/DB persistence:** Worker PDFs escape WinAnsi/PDF delimiters cleanly and sanitize filenames ([statementPdf.ts](file:///f:/Client%20Apps/Hazibook-pop/backend/src/lib/statementPdf.ts)).
- **Safe retention function:** `public.purge_old_records` locks `search_path = public, pg_temp` and revokes execute from `public, anon, authenticated` ([003_auto_retention_2yr.sql](file:///f:/Client%20Apps/Hazibook-pop/backend/migrations/003_auto_retention_2yr.sql#L10-L107)).
- **No frontend React XSS sinks:** Zero `dangerouslySetInnerHTML`, `eval()`, `new Function`, or `document.write` in `frontend/src/`. External `window.open` uses `noopener,noreferrer` ([PdfTemplates.tsx](file:///f:/Client%20Apps/Hazibook-pop/frontend/src/PdfTemplates.tsx#L361)).
- **Service Worker excludes API responses:** `sw.js` explicitly skips `/api/` and `/health` so private payroll data is never cached in CacheStorage ([sw.js](file:///f:/Client%20Apps/Hazibook-pop/frontend/public/sw.js#L35-L37)).
- **Tight MCP Server design:** Zero dependencies, read-only by default (`HAZRIBOOK_MCP_ALLOW_WRITES=false`), recursive secret scrubbing, HTTPS enforcement, timeout, and rate cap ([mcp-server/index.ts](file:///f:/Client%20Apps/Hazibook-pop/mcp-server/index.ts)).
- **Clean git hygiene:** Only `backend/.env.example` is tracked; `.env` and `mcp-server/.env` are properly gitignored.

---

## 5. Prioritized Hardening Roadmap

### Phase 1 — Immediate Fixes (1–2 hours, Zero Infrastructure Cost)
1. Restrict `GET /org/members` pending invites to Owners (`SEC-06`).
2. Gate `reports/worker-statement*` & `muster-roll` financial fields with `canViewRatesAndBalances` + add `site_members` checks across `sites`, `workers`, `attendance`, `worklogs`, `reports`, `exports` (`SEC-04`, `SEC-05`).
3. Fix `sync/pull` redaction/site scoping, add Zod validation & domain checks to `sync/push`, scope `sync_ops` by `org_id` (`SEC-02`).
4. Fix `POST /auth/google` (fail closed without `GOOGLE_CLIENT_ID`, stop silent merging with unverified password accounts, verify `iss`/`exp`) (`SEC-03`).
5. Lock `CORS_ORIGIN` in production, add security headers to `vercel.json`, remove random key fallbacks in `vercel-entry.ts` (`SEC-10`, `SEC-11`).
6. Remove legacy `localStorage['hz_app_pin']` fallback & clear `hz_offline_outbox` on logout (`SEC-09`, `SEC-12`).
7. Neutralize CSV formula prefixes in `downloadCsv()` (`SEC-14`).
8. Add `algorithms: ['HS256']` in `jwt.ts` and `crypto.randomInt` in invite/recovery generators (`SEC-16`, `SEC-19`).

### Phase 2 — Short-Term Security Hardening (1 day)
1. Add DB-backed lockout for `POST /me/pin/verify`, require password re-auth for `PUT/DELETE /me/pin` and `recovery-codes/generate`, add rate limits to `/auth/refresh`, `/auth/change-password`, and `/reports/worker-statement/send-whatsapp` (`SEC-08`, `SEC-09`).
2. Add PostgreSQL-backed sliding-window rate limiter (or Upstash Redis free tier) for serverless consistency (`SEC-08`).
3. Switch `scryptSync` → async `scrypt` + indexed recovery code lookup (`SEC-13`).
4. Add `audit_log`, sole-owner guard, and refresh-token revocation in `PATCH /org/members/:id` (`SEC-17`).
5. Tighten `idempotency_keys` (body hash, length cap, 48-hour TTL) & add advisory locks for settlement/attendance races (`SEC-18`, `SEC-20`).
6. Fix MCP `redirect: 'manual'` & IPv6 SSRF checks (`SEC-21`).

### Phase 3 — Production-Scale Defense in Depth
1. Disable Supabase Data API / enforce **fail-closed `FORCE ROW LEVEL SECURITY`** on **all** tables with a dedicated non-owner app DB role (`SEC-01`).
2. Migrate to composite `(org_id, id)` foreign keys across all business tables (`SEC-07`).
3. Pin Supabase root CA and re-enable `rejectUnauthorized: true` (`SEC-11`).
4. Move refresh token to `HttpOnly; Secure; SameSite=Strict` cookie (`SEC-12`).
5. Formalize DPDP Act 2023 consent, audit-on-decrypt, and worker data-erasure workflow (`SEC-26`).
