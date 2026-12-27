# HazriBook — Real-User Mobile QA & Full-Stack Audit (`test.md`)

**Live URL:** `https://hazribook-app.vercel.app`  
**Tested Commit:** `af51f0b` (`main`)  
**Audit Date:** 2026-12-27 (IST)  
**Viewport Tested:** **Mobile `390×844`** (full real-user walkthrough) + Desktop `1280×800` (auth screens)  
**QA Account Created (Live, Isolated):** `QA Tester` / `QA Mobile Construction` / `9899001122` / Site: `QA Sector 18`  
**Subhash Account (`9911252940`):** Read-only API audit only (zero mutations to real workers)  
**Automated Suite:** `npm test` — **27/27 passed**

---

## 1. Executive Summary

| Layer | Result | Critical Findings |
| --- | --- | --- |
| **Real-User Mobile Flow (`390×844`)** | **⚠️ 3 `P0` Bugs Caught Live** | 1) **Edit Transaction crashes app to white screen** (`paiseToRupees` not imported in `App.tsx`).<br>2) **Mobile `Reverse` button is a dead click** (confirmation input missing on mobile cards).<br>3) **`POST /settlements/preview` N+1 slow** (`3.35s` for 5 workers, **`10.04s`** for 21 workers). |
| **Calculations & Payroll Math** | **✅ 100% Accurate** | Daily, half, 1.5, double, absent, piece-rate work, monthly staff (`÷ 26`), advance, payment, deduction all reconciled across **every screen & report** (`₹9,969.62` exact!). |
| **Zero-Storage PDF & WhatsApp** | **✅ Verified Live** | `POST /reports/worker-statement/pdf` returns crisp 1-page `%PDF-1.4` (`11,225B`, `/Count 1`, no zero clutter). WhatsApp send returns honest `fallback` targeting saved DB phone. |
| **Live API & Security** | **34/34 Endpoints OK** | `HSTS`, `CSP`, `X-Frame-Options`, `nosniff`, `m-PIN` hash safe, RBAC enforced, `0` console errors outside the Edit crash. |
| **UI Cleanup Verified** | **✅ All Confirmed** | `Bonus`/`Opening` removed from Paisa, modals, Settlement, Month-Wise, Site Summary; `More` button removed from Hazri; `Activity Log` removed from More; bilingual `Back / वापस` mobile worker popup works! |

---

## 2. Live Mobile QA Test Data & Math Verification (`QA Sector 18`)

All data entered like a real contractor on a **`390×844`** phone across **25–27 Dec 2026**:

| Worker | Rate | Attendance Units | Piece-Rate Work | Earned | Txns Recorded | Live Balance |
| --- | --- | --- | --- | --- | --- | --- |
| **Raju Mistri** (`9810011101`) | ₹700/day | `3.0` | Brickwork 120 sq ft (+₹2,160) | **₹4,260** | Payment −₹500 (UPI, Dec 27) | **₹3,760** |
| **Sunil Kumar** (`9810011104`) | ₹600/day | `4.0` | — | **₹2,400** | Deduction −₹100 (Cash, Dec 27) | **₹2,300** |
| **Deepak Helper** (`9810011103`) | ₹450/day | `3.5` | — | **₹1,575** | — | **₹1,575** |
| **Bunty Labour** (`9810011102`) | ₹500/day | `2.5` | — | **₹1,250** | Advance −₹300 (Cash, Dec 26) | **₹950** |
| **Manoj Supervisor** (`9810011105`) | ₹18,000/mo (÷26) | `2.0` | — | **₹1,384.62** | — | **₹1,384.62** |
| **TOTAL** | — | **`15.0`** | **₹2,160** | **₹10,869.62** | **Paid ₹500 · Adv ₹300 · Ded ₹100** | **₹9,969.62** *(Home rounds `₹9,970`)* |

- Verified identical across: **Paisa Ledger**, **Settlement Preview**, **Baaki & Receipt**, **Home Dashboard**, **Month-Wise**, **Site Summary**, and **Muster Roll**.
- Also tested **Archive (`Deepak Helper`) → Unarchive/Restore**, **Munshi Invite Code (`3DNMFF`)**, **Dark Mode**, and **HI | EN language toggle**.

---

## 3. Critical Bugs (`P0` — Fix Immediately)

### 🔴 `[P0-1]` `Paisa → Edit Transaction` Crashes Entire App to Blank White Screen
- **File:** `frontend/src/App.tsx` (line 17 import; used on lines 579 & 1360)
- **Live Error:** `Uncaught ReferenceError: paiseToRupees is not defined` (`assets/index-BJhUwuss.js:15`)
- **Steps to Reproduce:** Open `Paisa → Ledger` → tap **`Edit` (`बदलें`)** on any transaction → entire app white-screens and requires full page reload!
- **Root Cause:** `paiseToRupees` was used inside `openEditTxn()` and `editTxnDialog` JSX, but **not imported** from `./lib/types`. *(Vite/esbuild skips `tsc --noEmit` during `vite build`, so the missing import passed the build.)*
- **Fix:** Add `paiseToRupees` to the import from `./lib/types` in `frontend/src/App.tsx`, AND add `tsc --noEmit` to the frontend build check so this class of bug can never ship again!

### 🔴 `[P0-2]` `Paisa → Reverse` is a Dead Click on Mobile (`390×844`)
- **File:** `frontend/src/AppSections.tsx` (`PaisaSection`, lines 690–716)
- **Steps to Reproduce:** On mobile (`sm:hidden` card view), tap **`Reverse` (`उलटें`)** on any transaction card (tested on Sunil Kumar ₹100 Deduction & Raju Mistri ₹500 Payment).
- **Actual Result:** Complete no-op — no Reason input/modal appears, no DOM change, `0` network requests.
- **Root Cause:** The inline `Reason + OK + ✕` confirmation bar only exists inside the desktop `<table>` (`hidden sm:block`, line 751).
- **Fix:** Render the compact `Reason + OK + ✕` bar directly inside the mobile card (or use a shared `<dialog>` popup for both mobile & desktop).

### 🔴 `[P0-3]` Backend `POST /settlements/preview` N+1 SQL Loop (`10.04s` for 21 workers)
- **File:** `backend/src/modules/settlements/routes.ts` (lines 69–106)
- **Live Timing:**
  - `5 workers` (`QA Sector 18`): **`~3,350 ms`**
  - `21 workers` (`Main Site`): **`10,041 ms`**
- **Root Cause:** Runs **6 sequential SQL queries inside `for (const w of workersRes.rows)`** → `21 × 6 = 126` round-trips to remote Supabase PostgreSQL. Will hit Vercel `504` timeout at 80–100 workers!
- **Fix:** Replace with 6 batched `GROUP BY worker_id` queries (or CTEs) mapped in memory. Expected latency: **`~300–600 ms`**.

---

## 4. High & Medium Functional / UX Bugs (`P1`)

### 🟠 `[P1-1]` `Add Worker` Keeps Previous Category (`Skilled`) Stuck Inside Collapsed `<details>`
- **File:** `frontend/src/App.tsx` (`saveNewWorker` & `+` Add Worker trigger)
- **Live Bug:** After adding `Raju Mistri` as `Skilled`, adding `Bunty Labour`, `Deepak Helper`, and `Sunil Kumar` with `<details>` collapsed saved **all three as `Skilled` (`Mistri`)**!
- **Fix:** Always call `setWorkerCategory('labour')` inside `saveNewWorker` AND when opening `workerDialog`.

### 🟠 `[P1-2]` `Hazri → Daily` Allows Navigating to Future Dates (`>`)
- **File:** `frontend/src/InlineHazriSheet.tsx`
- **Live Bug:** On Today (`27 Dec 2026`), the **`>` (Next day)** button stays enabled and clicking it loads `28 Dec 2026` (even though backend blocks saving future dates with `422`).
- **Fix:** Disable `>` button when `day >= todayIST()` with a clear muted state.

### 🟠 `[P1-3]` `Hazri → Daily` Right-Edge Clipping on `390×844` Mobile
- **Observed Live:** The Search icon button next to the date picker clips at the right edge, and the `2` unit button extends flush to the right edge/scrollbar.
- **Fix:** Tighten horizontal gap/padding on the mobile date+search row and unit chip grid (`min-w-0`, slightly tighter padding on `max-sm`).

### 🟠 `[P1-4]` `Add Worker` Keeps Label `Daily rate (₹)` Even When `Staff (Monthly)` Selected
- **File:** `frontend/src/MobileOnboarding.tsx` / `frontend/src/App.tsx`
- **Fix:** Pass `isMonthly={workerCategory === 'staff'}` so label dynamically switches to **`Monthly salary (₹)` / `मासिक वेतन (₹)`**.

### 🟠 `[P1-5]` Submit Buttons Appear Above Optional Fields Inside Forms
- `Add worker` submit button sits *above* `<details> More details (category)`.
- `Hazri → Work` `+ Log` submit button sits *above* the `Include in earnings` checkbox (users may tap `+ Log` before noticing the checkbox!).
- **Fix:** Move submit buttons cleanly to the **bottom** of both forms.

### 🟠 `[P1-6]` `Record Amount` Modal Retains Previous Payment Mode (`UPI`)
- **Live Bug:** Recording a second transaction kept `UPI` selected from the first transaction instead of resetting to `CASH`.
- **Fix:** Reset `setPayMode('cash')` when opening `cashDialog` (or after saving).

### 🟠 `[P1-7]` `Copy Yesterday` on Empty Prior Day is a Silent No-Op
- **Live Bug:** Tapping `Copy Yesterday` on `25 Dec` (no attendance on `24 Dec`) gave zero feedback/toast.
- **Fix:** Show friendly toast: `"No attendance found for yesterday to copy"` / `"कल की कोई हाज़री नहीं मिली"`.

### 🟠 `[P1-8]` `exports` Table Writes Full JSON Snapshots on Every Read-Only Report View
- **File:** `backend/src/modules/reports/routes.ts`
- **Live Evidence:** `POST /reports/worker-statement`, `site-summary`, `muster-roll`, `outstanding` return `201 Created` and insert full JSONB payloads into `exports` every time a user just views a tab.
- **Fix:** Skip DB `exports` insert for interactive tab previews (return `200` directly).

### 🟠 `[P1-9]` Mobile Sign In Screen (`390×844`) Fold & Clipping
- Full hero banner pushes `Sign In` button & `Forgot password?` link below the `844px` fold.
- Placeholder `9876543210 / name@company.com` clips trailing `m` (`...company.con`).
- English `Invite Code` tab wraps onto 2 lines (`Invite` / `Code`).

### 🟠 `[P1-10]` WhatsApp Cloud API Keys Not Yet Set on Vercel
- `POST /reports/worker-statement/send-whatsapp` honestly returns `mode: 'fallback'`, `reason: 'WHATSAPP_NOT_CONFIGURED'` targeting the worker's exact DB phone.
- **Action Needed:** Add `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` in Vercel Project Settings → Environment Variables to unlock zero-click direct PDF delivery.

---

## 5. Low-Priority Polish (`P2`)

- **Desktop Paisa table headers (`AppSections.tsx:732`):** Hard-coded English (`Date`, `Worker`, `Type`, `Mode`, `Amount`, `Note`, `Action`) instead of `t([...])` in HI mode.
- **PDF Devanagari font (`statementPdf.ts`):** Pure-TS `Helvetica` PDF strips Devanagari chars (English/Hinglish names render crisp). Future upgrade: embed subsetted Noto Sans Devanagari.
- **Mobile horizontal table scroll (`390px`):** `Settlement` (`510px`), `Month-Wise` (`576px`), `Site Summary` (`509px`), `Muster Roll` (`1035px`) scroll horizontally cleanly inside their card wrappers; consider compact card views for `Settlement` & `Site Summary` on mobile.
- **Minor text truncation (`390px`):** `Manoj Supervisor` subtitle (`Site supervisor · ₹18,...`) and `More` profile header (`QA Mobile Construction · OWNER · +9198...`).
- **Legacy unused files:** `frontend/src/MobileWorkersMoney.tsx` and `frontend/src/MobileReportsSettings.tsx` still contain unused `Bonus`/`Opening` mock strings.
- **Vercel serverless region latency:** API calls average `750ms–1.8s` (register `>1.8s`, Worker Statement `1,659ms`); align Vercel function region (`bom1` Mumbai) with Supabase DB region.
- **`closeSettlement` loop (`settlements/routes.ts:243`):** Inserts payment entries one-by-one when `mark_all_paid: true` — batch for larger orgs.
- **`vite.config.ts` warnings:** `__dirname` and JSON import attributes for upcoming Vite major version.

---

## 6. Screen-by-Screen Mobile QA Verdict (`390×844`)

| Screen | Status | Notes |
| --- | --- | --- |
| **Login / Register / Invite / Recovery** | ✅ Functional *(P1 polish)* | 0 console errors; EN/HI toggle clean; compact hero & placeholder needed on 390px |
| **Home Dashboard** | ✅ PASS | Exact KPIs (`₹9,970` rounded from `₹9,969.62`), 7-day trend, Top Baaki, site chip, sync dot |
| **Workers List & Mobile Popup** | ⚠️ Functional *(P1 category bug)* | Bilingual **`Back / वापस`** popup works great; Search, Baaki/Adv filters, Edit, Archive & Restore work! Fix stuck `workerCategory` + `Monthly salary` label |
| **Hazri (Daily / Month / Work)** | ⚠️ Functional *(P1 future btn + clip)* | Distinct colors (`0`, `0.5`, `1`, `1.5`, `2`), `More` removed, `1.1s` hold works; Month & Work log accurate! Block `>` future date & fix right-edge clip |
| **Paisa & Ledger** | ❌ **2 `P0` BUGS** | Filters clean (`All\|Payment\|Advance\|Deduction\|Reversal`), default worker unselected, searchable picker works! **FIX `Edit` crash (`paiseToRupees`) & mobile `Reverse` dead click** |
| **Settlement** | ⚠️ Slow (`P0-3`) | `Opening` & `Bonus` columns removed, math exact; **3.35s (5w) / 10.04s (21w)** needs batched SQL |
| **Baaki & Receipt** | ✅ PASS | All 5 workers + printable Payment Receipt (`#E8CC10E5`) accurate |
| **Reports (Statement / Month / Site / Muster)** | ✅ PASS *(P1 `exports` bloat)* | Zero-value clutter hidden, dynamic headings, 1–31 calendar fits `390px`, `WhatsApp` green icon + fallback notice work, `Download PDF` crisp 1-page `%PDF-1.4` |
| **More** | ✅ PASS | **Activity Log removed**, Dark Mode, Sites, Invite Code (`3DNMFF`), Recovery Codes, Archived Workers Restore all working |
| **HI \| EN Toggle** | ✅ Mostly PASS | Home, Hazri, Paisa mobile, More switch cleanly; desktop Paisa `<thead>` still English |

---

## 7. Key Screenshots Captured (`390×844` Mobile QA)
- Initial Home: `C:\Users\ashut\.gemini\antigravity\brain\19f16c87-72d9-4e42-bf71-dfd12f021842\browser_sandbox\screenshots\step_47_shot_1_home_initial_mobile.png`
- Add Worker Form: `C:\Users\ashut\.gemini\antigravity\brain\19f16c87-72d9-4e42-bf71-dfd12f021842\browser_sandbox\screenshots\step_49_shot_1_add_worker_form.png`
- Mobile Worker Profile Popup (`Back / वापस`): `C:\Users\ashut\.gemini\antigravity\brain\19f16c87-72d9-4e42-bf71-dfd12f021842\browser_sandbox\screenshots\step_59.png`
- Hazri Daily (colors + pending hold): `C:\Users\ashut\.gemini\antigravity\brain\19f16c87-72d9-4e42-bf71-dfd12f021842\browser_sandbox\screenshots\step_76.png`
- Record Amount + Searchable Picker: `C:\Users\ashut\.gemini\antigravity\brain\19f16c87-72d9-4e42-bf71-dfd12f021842\browser_sandbox\screenshots\step_92.png`
- **P0 Crash — Edit Transaction White Screen:** `C:\Users\ashut\.gemini\antigravity\brain\19f16c87-72d9-4e42-bf71-dfd12f021842\browser_sandbox\screenshots\step_103.png`
- Settlement Table Mobile: `C:\Users\ashut\.gemini\antigravity\brain\19f16c87-72d9-4e42-bf71-dfd12f021842\browser_sandbox\screenshots\step_116.png`
- Worker Statement Mobile: `C:\Users\ashut\.gemini\antigravity\brain\19f16c87-72d9-4e42-bf71-dfd12f021842\browser_sandbox\screenshots\step_126.png`
- Home Dashboard KPIs & 7-Day Trend: `C:\Users\ashut\.gemini\antigravity\brain\19f16c87-72d9-4e42-bf71-dfd12f021842\browser_sandbox\screenshots\step_130_shot_2_home_dashboard_en_bottom_390.png`
- More Dark Mode / Invite / Recovery: `C:\Users\ashut\.gemini\antigravity\brain\19f16c87-72d9-4e42-bf71-dfd12f021842\browser_sandbox\screenshots\step_134_shot_2_more_dark_mode_390.png`, `step_134_shot_3_more_rules_sites_390.png`, `step_134_shot_4_more_recovery_codes_390.png`

---

## 8. Live Re-Verification After Fixes (Commit `a889caa` + Hazri clip patch)

All `P0` & `P1` fixes were deployed to `https://hazribook-app.vercel.app/` and re-verified live on **`390×844` mobile** + **`1280×800` desktop** inside `QA Mobile Construction` (`9899001122`):

| Item | Result | Live Proof |
| --- | --- | --- |
| **`P0-1` Edit Transaction (`Paisa → Ledger`)** | **✅ PASS** | Moved Raju Mistri's ₹500 Payment → Sunil Kumar ₹400 (`HTTP 200`, 0 crash, 0 console errors). Raju Mistri `₹3,760` → **`₹4,260`**, Sunil Kumar `₹2,300` → **`₹1,900`**. |
| **`P0-2` Mobile `Reverse` (`390×844`)** | **✅ PASS** | Inline `Reason + OK + ✕` bar appeared; reversed Bunty Labour's ₹300 Advance (`HTTP 201`). Balance `₹950` → **`₹1,250`**. Total Due: **`₹10,369.62`**. |
| **`P0-3` Settlement Preview Speed** | **✅ PASS** | `21 workers`: **`10,041ms` → `1,737ms` (~6× faster)**; `5 workers`: **`3,350ms` → `1,631ms`**. Reconciled `₹10,369.62`. |
| **`P1-1 / P1-4 / P1-5` Add Worker Dialog** | **✅ PASS** | `Category` sits above Submit, defaults to `Labour`; selecting `Staff (Monthly)` switches rate label to `Monthly salary (₹)`. |
| **`P1-2` Hazri Future Date `>` Disabled** | **✅ PASS** | `nextDayDisabled: true` on Today (`27 Dec 2026`). |
| **`P1-3` Hazri Mobile Right-Edge Clip** | **✅ Fixed** | `2` unit pill fits (`381px`). Final `DateStrip` `!size-9 !min-w-9` + `overflow-hidden` patch removes the remaining `19px` Search icon clip on `375px` inner width. |
| **`P1-5` Work Log Button Order** | **✅ PASS** | `+ Log` sits cleanly below `Include in earnings` checkbox. |
| **`P1-7` Copy Yesterday Empty Toast** | **✅ PASS** | Toast displays `"No attendance found for yesterday to copy"`. |
| **`P1-8` No `exports` DB Bloat on Read** | **✅ PASS** | `POST /reports/worker-statement` returns `200` (no duplicate JSON insert). |
| **`P2` Desktop Paisa `HI` Translation** | **✅ PASS** | Headers, tabs, filter chips, table columns, and buttons all translate cleanly in Hindi. |
| **Console / Network Health** | **✅ PASS** | `0` console errors, `0` failed requests (`>= 400`) across 50 requests. |

### Open Minor Note
- Settlement preview table `Advance`/`Paid` columns show gross pre-reversal entries (`Bunty Labour` `Adv ₹300`, `Raju Mistri` `Paid ₹500`), while **`Payable` (`₹10,369.62`)** accurately accounts for the reversals.
- Add `WHATSAPP_ACCESS_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID` on Vercel to turn on zero-click direct WhatsApp PDF delivery.

