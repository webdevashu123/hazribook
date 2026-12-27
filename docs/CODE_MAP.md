# HazriBook Code Map & Verification Audit (`docs/CODE_MAP.md`)

Generated from live repo inspection against `docs/Requirements- improvements/HAZRIBOOK_PLAN.md`.

## Confirmed "Verify" Items
| Issue ID | Status | Evidence in Code |
| --- | --- | --- |
| `GL-8` (States) | **CONFIRMED** | `Loaders.tsx` has custom loading states, but `Empty`/`Error` states are ad-hoc across `AppSections.tsx` and `PdfTemplates.tsx`. |
| `HZ-10` (Month grid mobile) | **CONFIRMED** | `InlineHazriSheet.tsx` has sticky left name column, but no bottom sheet on cell tap and defaults to 31-col view instead of week view. |
| `WK-7` (Duplicate phone) | **PARTIAL / ALREADY-BACKEND** | `POST /workers` in `backend/src/modules/workers/routes.ts:171` **already** returns `409 DUPLICATE_WORKER_PHONE` with `{ existing_worker_id }`. Needs frontend `"Open existing"` link and `PATCH` duplicate check. |
| `PA-3` (Paisa mobile) | **CONFIRMED** | `PaisaSection` renders an HTML `<table>` with `overflow-x-auto` at all viewports — no mobile card list. |
| `MO-5` (Audit log UI) | **CONFIRMED** | `GET /api/v1/audit` exists (`backend/src/modules/audit/routes.ts`), **no** frontend viewer screen yet. |
| `RP-1` (Statement total mismatch) | **CONFIRMED** | `worker-statement` merges `attendance` + `piece` inside `calculateLedgerBalance().earnedPaise`, while UI (`PdfTemplates.tsx`) expects `statement.totals.pieceEarnedPaise` which wasn't returned separately. |
| `RP-2` (Muster excludes piece-work) | **CONFIRMED** | `POST /reports/muster-roll` only queries `attendance` — omits `work_logs` (`counts_for_pay = true`). |
| `RP-3` (Month-wise opening & bonus) | **CONFIRMED** | `POST /reports/monthly-overview` folds `opening` & `reversal` into `net_dues_paise` without an `opening_adjustments_paise` column, and includes `bonus` inside `total_cost_paise`. |
| `RP-8` (5 separate report calcs) | **CONFIRMED** | `worker-statement`, `site-summary`, `monthly-overview`, `muster-roll`, and `settlements/preview` each run separate SQL + JS math. |
| `PA-2` (Opening entries reversible) | **CONFIRMED** | `POST /transactions/:id/reverse` (`ledger/routes.ts:200`) only rejects `orig.type === 'reversal'`, NOT `opening`. |
| `B14` (Server-synced m-PIN) | **PARTIALLY DONE** | Commit `93db99a` implemented scrypt-hashed `PUT/DELETE /me/pin` and rate-limited `POST /me/pin/verify`. Still to add: refresh-token reuse detection & recovery codes (`B1`). |

## Issue → File Mapping (Summary)
- **Phase 0 (`B5`, `RP-1/2/3/8`, `PA-2`, `WK-7`, `GL-2/3`, `HO-2/3`, `HZ-6`, `RP-10`, `DT-1`, `AU-3`):**
  - `backend/src/calc/engine.ts` — add `summarizeWorkerPeriod()` + `WorkerPeriodSummary`
  - `backend/src/modules/reports/routes.ts` — use `summarizeWorkerPeriod` across `worker-statement`, `site-summary`, `monthly-overview`, `muster-roll`
  - `backend/src/modules/settlements/routes.ts` — use `summarizeWorkerPeriod` inside `computeSettlementPreview`
  - `backend/src/modules/ledger/routes.ts` — block reversing `opening` entries (`422 CANNOT_REVERSE_OPENING`)
  - `backend/src/modules/workers/routes.ts` — check duplicate phone on `PATCH` as well
  - `backend/test/calc-engine.test.ts` & `backend/test/api-integration.test.ts` — golden tests verifying Anil/Deepak/Irfan/Suresh & Month-wise totals match everywhere
  - `frontend/src/hazri-data.ts`, `frontend/src/HomeDashboard.tsx`, `frontend/src/InlineHazriSheet.tsx`, `frontend/src/PdfTemplates.tsx`, `frontend/src/App.tsx`, `frontend/src/AppSections.tsx`, `frontend/src/AuthGate.tsx`
- **Phase 1 (`GL-1/4/5/6/7`, `HZ-1/2/3/4/8/9`, `WK-1/2/3`, `HO-1/4/5/6/7`, `MO-1/2`, `WR-3`, `B2`, `B3`, `B12`):**
  - `frontend/src/lib/i18n.ts` (new single-language dictionary + glossary)
  - `backend/src/modules/auth/routes.ts` (`PATCH /me/preferences`)
  - `backend/src/modules/reports/routes.ts` (`GET /sites/:id/overview`)
  - `backend/src/modules/workers/routes.ts` (enriched balance + month days + pagination)
  - `frontend/src/App.tsx`, `HomeDashboard.tsx`, `InlineHazriSheet.tsx`, `AppSections.tsx`
- **Phase 2 (`PA-1/3/4/5/6`, `ST-1..5`, `WK-6`, `B4`, `B6`, `B9`):**
  - `backend/src/modules/ledger/routes.ts`, `settlements/routes.ts`, `workers/routes.ts`
  - `frontend/src/AppSections.tsx`, `App.tsx`, `MobileOnboarding.tsx`
- **Phase 3 (`AU-1/4`, `MO-3/4/5`, `RP-4/5/6/7/9`, `B1`, `B7`, `B8`, `B14`, `B16`):**
  - `backend/migrations/004_plan_tables.sql` (additive: `recovery_codes`, `password_resets`, `shares`, `worker_balance` perf indexes)
  - `backend/src/modules/auth/routes.ts`, `org/routes.ts`, `reports/routes.ts`, `audit/routes.ts`
  - `frontend/src/AuthGate.tsx`, `PdfTemplates.tsx`, `AppSections.tsx`, `App.tsx`
- **Phase 4 (`HZ-5/6`, `WK-4/5`, `GL-8/9`, `B10`, `B15`):**
  - `frontend/src/InlineHazriSheet.tsx`, `AppSections.tsx`, `HazriControls.tsx`, `index.css`
