# HazriBook — Complete Functional & System Workflow (`workflow.md`)

> **Companion files:**  
> - **[design.md](design.md)** — Design tokens, screen anatomy, file map & UI/UX notes  
> - **[HazriBook-Screens-Canvas.pdf](docs/HazriBook-Screens-Canvas.pdf)** — Single-file 7-page A3 canvas of all 26 screenshots (`#01`–`#25`)  
> - **Live App:** `https://hazribook-app.vercel.app` · **Commit:** `ee88c6a`  
> **Purpose:** Har feature **kaun, kab, kahan aur kaise** kaam karta hai — end-to-end flowcharts, sequence diagrams, calculations, RBAC rules, aur API hops ke saath.

---

## 1. Overall System Architecture (Kaise Sab Connected Hai)

HazriBook ek single repo mein frontend (React 19 PWA), backend (Express 5 REST API), aur database (PostgreSQL / embedded PGlite) ko jodta hai. Production mein Vercel static frontend serve karta hai aur `/api/*` + `/health` ko serverless bundle `api/index.js` par forward karta hai.

```mermaid
flowchart LR
    U["User (Contractor / Munshi / Accountant)"] --> UI["React 19 PWA (frontend/src/)"]
    UI --> LS["localStorage: tokens, hz_lang, hz_theme, hz_app_pin, hz_offline_outbox"]
    UI --> API["lib/api.ts (/api/v1/* + Auto JWT Refresh + Idempotency-Key)"]
    API --> V["Vercel Rewrite (/api/* -> api/index.js)"]
    V --> EX["Express 5 App (backend/src/app.ts)"]
    EX --> MW["Helmet + CORS + RateLimit (120/min) + Auth + RBAC + Zod"]
    MW --> MOD["11 Modules: auth, org, sites, workers, attendance, worklogs, ledger, settlements, reports, sync, audit"]
    MOD --> CALC["Shared Calc Engine (backend/src/calc/engine.ts)"]
    MOD --> DB["PostgreSQL (Supabase) / Local PGlite (24 tables)"]
    DB --> RET["2-Year Auto-Retention (maybeRunDailyRetention)"]
```

### Key Cross-Cutting Mechanisms
- **Top Loading Bar (`TopApiBar`):** `lib/api.ts` har API call par `activeApiCount` badhata/ghatata hai aur `hz-api-activity` event fire karta hai.
- **Auto Token Refresh:** Agar koi API call `401` deti hai aur `hz_refresh_token` maujood hai, to `apiFetch()` automatically `POST /api/v1/auth/refresh` call karke token rotate karta hai aur original request retry karta hai. Multiple parallel `401`s ek hi shared `refreshingPromise` reuse karte hain.
- **Strict Loading Gates:** Har tab pe apna themed construction loader (`BootBlueprintLoader`, `HomeSkeletonLoader`, `HazriStampLoader`, `WorkersCardLoader`, `WorkBrickLoader`, `PaisaCoinLoader`, `SettlementLockLoader`, `ReportPrintLoader`, `ArchiveBoxLoader`) dikhta hai jab tak live data na aa jaye.
- **Idempotency:** Paisa/ledger entries aur offline sync operations unique `Idempotency-Key` (UUID) ke saath jaate hain taaki double-tap ya flaky network se duplicate entry kabhi na bane.

---

## 2. End-to-End Daily Contractor Journey

Ek thekedar ka rozana aur mahine bhar ka poora cycle:

```mermaid
flowchart TD
    S1["Subah: App kholein (Auto Login / PIN Unlock)"] --> S2["Home (#04): Check '1 / 7 pending'"]
    S2 --> S3["'Mark Hazri Now' dabakar Hazri Sheet (#06) kholein"]
    S3 --> S4["'All Present (1)' ya 'Copy Yesterday' + exceptions tap (0 / 0.5 / 1.5 / 2)"]
    S4 --> S5["'Save Hazri' -> PUT /attendance/day + WhatsApp Summary Share"]
    S5 --> S6["Din bhar: Measured Work log karein (#09) agar piece-rate kaam ho"]
    S6 --> S7["Shaam: Paisa / Peshgi dena ho to Keypad (#20) se Pay/Adv/Ded/Bonus record"]
    S7 --> S8["Naya mazdoor aaye to '#18 Add Worker' (ya purana wapas -> '#17 Unarchive')"]
    S8 --> S9["Hafte / Mahine ke ant me: Reports Hub (#12-#16) -> Statement / Muster Roll / PDF / WhatsApp"]
    S9 --> S10["Hisaab final hone par: Settlement (#11) -> Preview -> Close & Lock"]
```

---

## 3. App Boot, Auth & App Lock PIN Flow (`#01`–`#03b`)

```mermaid
sequenceDiagram
    actor User
    participant App as App.tsx
    participant Auth as AuthGate.tsx
    participant LS as localStorage
    participant API as Express /api/v1

    User->>App: Open app (or /?code=3Q3A27)
    App->>LS: Check hz_access_token
    alt Token exists
        App->>App: Show BootBlueprintLoader
        App->>API: GET /me
        alt Valid session
            API-->>App: user, orgs, role, permissions
            App->>LS: Check hz_app_pin
            opt PIN set
                App->>User: Show 4-digit PIN Lock screen
                User->>App: Enter PIN -> Unlock
            end
            App->>App: Start loadWorkspace()
        else Expired & refresh fails
            App->>LS: clearTokens()
            App->>Auth: Render AuthGate
        end
    else No token
        App->>Auth: Render AuthGate (?code -> opens Invite tab)
        alt Sign In
            User->>Auth: Mobile/Email + Password
            Auth->>API: POST /auth/login
        else Register Owner
            User->>Auth: Name + Org + Mobile/Email + Password
            Auth->>API: POST /auth/register
        else Join via Invite Code (NO OTP)
            User->>Auth: 6-char Code + Name + Mobile/Email + Password
            Auth->>API: POST /auth/join-invite
        end
        API-->>Auth: access_token + refresh_token
        Auth->>LS: Save tokens
        Auth->>API: GET /me
        API-->>App: SessionInfo -> Enter Workspace
    end
```

### Important Details
- **Zero OTP:** Koi SMS gateway nahi hai; Munshi/Accountant ko Owner ka banaya 6-char WhatsApp invite code (`3Q3A27`) milta hai.
- **Device PIN (`hz_app_pin`):** Local device-only lock hai (server par store nahi hota). Agar bhool jao to `"Reset device PIN"` click karke localStorage se hataya ja sakta hai.
- **Logout (`Sign Out`):** `POST /api/v1/auth/logout` call karke tokens clear karta hai aur saari React state reset karta hai.

---

## 4. Workspace & Site-Scoped Data Loading Flow

Login ke baad app **2-stage parallel loading** karti hai taaki UI fast aur consistent rahe:

```mermaid
flowchart TD
    L["Session Ready"] --> W["Stage 1: loadWorkspace() (Promise.all)"]
    W --> W1["GET /sites"]
    W --> W2["GET /work-types"]
    W --> W3["GET /org/settings"]
    W --> W4["GET /org/members (members + pending_invites)"]
    W --> W5["GET /workers?status=archived"]
    W --> WR["workspaceReady = true -> Select activeSiteId"]

    WR --> C{"Sites exist?"}
    C -- No --> ES["Show 'Create your first site' card -> Settings (#17)"]
    C -- Yes --> SD["Stage 2: loadSiteData(activeSiteId, day)"]

    SD --> D1["GET /workers?site={id}"]
    SD --> D2["GET /attendance?site={id}&date={day}"]
    SD --> D3["GET /worklogs?site={id}"]
    SD --> D4["POST /reports/muster-roll (month bounds -> marksByDate + 7-day trend)"]
    SD --> D5{"canViewRatesAndBalances?"}
    D5 -- Yes --> T1["GET /transactions"]
    SD --> D6{"canManageSettlements?"}
    D6 -- Yes --> T2["GET /settlements"]
    SD --> SR["siteDataReady = true -> Render active tab"]
```

- **Site Switcher ya Date Change:** Jaise hi user header se doosri site chunta hai ya Hazri date badalta hai, `loadSiteData()` dubara chal kar saare tabs ka data sync karta hai.

---

## 5. Daily Hazri & Monthly Grid Workflow (`#06`, `#07`, `#21`, `#23`)

Daily Hazri ek **local `draft` layer** use karti hai — jab tak **Save Hazri** nahi dabate, API call nahi hoti, isliye tapping instant lagti hai.

```mermaid
flowchart TD
    Open["Open Hazri Tab (?tab=attendance)"] --> Mode{"View Mode"}
    Mode -- Daily Sheet --> Sheet["Show DateStrip + Search + Filters + Worker Rows"]
    Mode -- Monthly Grid --> Grid["Show 1..31 Matrix (sticky Worker & Total cols)"]
    Grid --> ClickCell["Click any date cell"] --> SetDay["onDay(date) -> Switch back to Daily Sheet"]

    Sheet --> Mark["Tap unit pill: 0 | 0.5 | 1 | 1.5 | 2"]
    Sheet --> AllP["Tap 'All Present (1)' -> sets draft[all] = 1"]
    Sheet --> MoreBtn["Tap '...' -> Single Worker Dialog (#21) -> Custom 0..5 (step 0.5)"]
    Sheet --> CopyY["Tap 'Copy Yesterday' -> POST /attendance/copy"]

    Mark --> Draft["Update draft state (row turns #fffaf2, progress bar & ₹ live update)"]
    AllP --> Draft
    Draft --> Save["Tap sticky 'Save Hazri' button"]
    Save --> Put["PUT /attendance/day { site_id, work_date, entries[] }"]
    Put --> Refresh["loadSiteData() refreshes balances, trend & grid"]
    Refresh --> Confirm["Show green Saved Card + pre-filled WhatsApp Share link"]
    CopyY --> Refresh
```

### Hazri Color & Symbol Rules
| Units | Symbol (DB/Report) | Meaning | Color |
| --- | --- | --- | --- |
| `0` | `A` | Absent / गैरहाज़िर | Red `#c62828` |
| `0.5` | `H` | Half Day / आधी हाज़री | Amber `#805100` |
| `1` | `P` | Full Day / पूरी हाज़री | Green `#2e7d32` |
| `1.5` | `X` | One & a Half / डेढ़ | Teal `#00695f` |
| `2` | `X` | Double Shift / डबल | Navy `#1f3a5f` |

> **Note:** Monthly-salaried (`staff`) workers ke liye daily hero cost mein `0` add hota hai (unki kamayi `MonthlySalary / Divisor × PayableDays` se server calc engine nikalta hai).

---

## 6. Worker Lifecycle Workflow (`#08`, `#17`, `#18`, `#19`, `#24`)

Workers ko **kabhi hard-delete nahi kiya jaata** taaki purani attendance aur paisa history safe rahe.

```mermaid
stateDiagram-v2
    [*] --> Active: Add Worker (#18) -> POST /workers
    note right of Active
      Creates:
      - worker row
      - worker_sites link
      - rate_history row (effective_from)
      - optional opening balance txn
    end note

    Active --> Active: Edit Details (#19) -> PATCH /workers/:id
    Active --> Active: Rate Changed -> POST /workers/:id/rates (new effective_from row; past wages untouched!)
    Active --> Archived: Archive -> Confirm -> DELETE /workers/:id (soft delete)
    Archived --> Active: Settings -> Archived List (#17) -> Unarchive -> POST /workers/:id/restore
```

### Important Rules
- **Rate History Protection:** Jab Edit Worker modal (`#19`) mein nayi rate (`₹600` → `₹650`) daalte ho, frontend `PATCH /workers/:id` ke saath ek naya `POST /workers/:id/rates` (`effective_from = todayIST()`) bhejta hai. Isse pichhle mahine ki haज़री purani rate pe hi calculate hoti hai!
- **Opening Baaki (`#18`):** Agar `Opening Baaki (₹)` non-zero hai, to add worker ke waqt hi automatic `opening` transaction create ho jata hai.
- **Quick Contact:** Har worker row par direct **Call (`tel:`)** aur **WhatsApp (`wa.me`)** buttons hain.

---

## 7. Work Register (Measured / Piece-Rate Work) Workflow (`#09`)

```mermaid
flowchart LR
    F["Select Worker + Work Type + Qty + Optional Note"] --> CB{"'Include in piece-rate earnings' checked?"}
    CB -- No --> LogOnly["Record work progress only (counts_for_pay = false, ₹0 added to balance)"]
    CB -- Yes --> LogPay["Calculate amount = roundHalfUp(qty × default_rate_paise)"]
    LogOnly --> API["POST /api/v1/worklogs"]
    LogPay --> API
    API --> Ref["Refresh site data -> Updates Work List & Worker Statement (#12)"]
```

Default seeded work types: `Plaster (₹22/sq ft)`, `Brickwork (₹18/sq ft)`, `Shuttering (₹25/sq ft)`, `Painting (₹15/sq ft)`, `Tile Work (₹30/sq ft)`.

---

## 8. Paisa & Append-Only Ledger Workflow (`#10`, `#20`)

Money entries **append-only** hoti hain — koi bhi galti edit ya delete nahi hoti, balki opposite **reversal** entry banti hai.

```mermaid
flowchart TD
    Open["Open Keypad (#20) via Home / Workers / Paisa"] --> Pick["Select Worker + Type + Mode (Cash/UPI/Bank) + Optional Note"]
    Pick --> Type{"Transaction Type"}
    Type -- payment --> Deb["direction = 'debit' (balance ghatega)"]
    Type -- advance --> Deb
    Type -- deduction --> Deb
    Type -- bonus --> Cred["direction = 'credit' (balance badhega)"]

    Deb --> Key["Tactile Keypad (1-9, 00, 0, backspace) -> Shows live 'New balance' preview"]
    Cred --> Key
    Key --> Save["Save -> POST /transactions with UUID Idempotency-Key"]
    Save --> Done["Ledger row added + Worker balance updated + Toast"]

    Done --> Mistake{"Galti ho gayi?"}
    Mistake -- Yes --> Rev["Tap 'Reverse' in table (#10) -> Enter required reason -> OK"]
    Rev --> RevAPI["POST /transactions/:id/reverse"]
    RevAPI --> Audit["Creates opposite 'reversal' entry; original stays dimmed with strikethrough"]
```

### Exact Ledger Sign Convention (`backend/src/calc/engine.ts`)
- **Positive balance (`> 0`):** *Dena hai* — contractor owes the worker (Red).
- **Negative balance (`< 0`):** *Lena hai* — worker took advance excess (Green).
- **Zero (`=== 0`):** *Settled / चुकता* (Neutral grey).

---

## 9. Settlement & Period Lock Workflow (`#11`)

```mermaid
sequenceDiagram
    actor Owner
    participant UI as SettlementSection (#11)
    participant API as Backend /settlements
    participant DB as PostgreSQL

    Owner->>UI: Select From (period_start) & To (period_end)
    UI->>API: POST /settlements/preview { period_start, period_end, site_id }
    API-->>UI: Per-worker lines (Opening, Earned, Bonus, Adv+Paid, Ded, Payable)
    Owner->>UI: Review totals -> Click "Close & Lock"
    UI->>Owner: Inline red confirmation banner
    Owner->>UI: Click "Confirm Lock"
    UI->>API: POST /settlements (create open settlement)
    API->>DB: Insert settlement + settlement_lines
    UI->>API: POST /settlements/:id/close
    API->>DB: Mark status = 'closed', link & lock attendance/worklogs/txns in range
    API-->>UI: Settlement locked
    UI->>UI: Refresh Saved Settlements list + toast
```

- Period close hone ke baad us range ki entries lock ho jaati hain (sirf `owner` with `canEditLockedEntries` override rule follow kar sakta hai).

---

## 10. Reports Hub & Export Workflow (`#12`–`#16`)

Reports Hub mein 5 interconnected tabs hain jo **drill-down navigation** support karte hain:

```mermaid
flowchart LR
    M["Tab 2: Month-Wise Overview (#13) - 12 months"] -- "Click any month bar or row" --> S["Tab 3: Site Summary (#14) - Selected month"]
    S -- "Click any worker name" --> W["Tab 1: Worker Statement (#12) - A4 printable"]
    MS["Tab 4: Muster Roll (#15) - 1..31 matrix"]
    BR["Tab 5: Baaki & Receipt (#16) - Dena/Lena + Txn Receipt"]

    W --> E["Exports: WhatsApp | CSV/Excel (UTF-8 BOM) | Print/PDF (@media print)"]
    M --> E
    S --> E
    MS --> E
    BR --> E
```

### How Each Export Works
- **Print / PDF:** `window.print()` trigger hota hai. `index.css` mein `#root:has([data-print-report])` CSS baaki poora sidebar/header/toolbar hide karke sirf `<article data-print-report>` ko clean A4 page par print karta hai!
- **CSV / Excel:** Frontend `downloadCsv()` function UTF-8 BOM (`\uFEFF`) prepend karta hai taaki Excel mein Hindi/Devanagari characters sahi khulein.
- **WhatsApp Share:** Pre-formatted text message `https://wa.me/?text=...` (ya worker ke phone number par) naye tab mein khulta hai.

---

## 11. Team Invite Code & RBAC Workflow (`#17`, `#03`)

```mermaid
sequenceDiagram
    actor Owner
    actor Munshi
    participant UI as MoreSection (#17)
    participant API as /org/members/invite
    participant Auth as AuthGate (#03)

    Owner->>UI: Select role (munshi / accountant) -> Generate Code
    UI->>API: POST /org/members/invite { role, site_ids }
    API-->>UI: 6-char code (e.g. 3Q3A27) + ready WhatsApp message
    Owner->>Munshi: Share code via WhatsApp button
    Munshi->>Auth: Open app -> Invite Code tab (or /?code=3Q3A27)
    Munshi->>Auth: Enter code + Name + Mobile/Email + Password
    Auth->>API: POST /auth/join-invite
    API-->>Munshi: JWT tokens scoped strictly to that role & sites
```

### Server-Enforced Permission Matrix (`backend/src/lib/rbac.ts`)
| Permission | `owner` | `munshi` | `accountant` |
| --- | :---: | :---: | :---: |
| `canMarkAttendance` | Yes | Yes (within `munshi_backdate_days`) | No (View only) |
| `canViewRatesAndBalances` | Yes | Setting (`munshi_can_view_rates`) | Yes |
| `canAddWorker` | Yes | No | Yes |
| `canRecordMoney` | Yes | No | Yes |
| `canEditLockedEntries` | Yes | No | No |
| `canManageSettlements` | Yes | No | Yes |
| `canGenerateReports` | Yes | Yes (own sites) | Yes |
| `canSoftDelete` (Archive/Restore) | Yes | No | No |
| `canManageUsersAndSites` | Yes | No | No |
| `canViewAudit` | Yes | No | Yes |
| `canLockAttendanceDay` | Yes | No | No |

---

## 12. Exact Wage Calculation Engine (`backend/src/calc/engine.ts`)

Single source of truth — saari calculation integer **paise** (`₹1 = 100 paise`) mein hoti hai aur har row **ek baar** half-up round hoti hai (`roundHalfUp`), totals hamesha rounded rows ka sum hote hain.

1. **Daily Worker Earnings:**
   `Earned = roundHalfUp(Units × DayRate + OTHours × (DayRate / 8) × OTMultiplier)`
   *(Limits: `units` 0–3 in calc, `otHours` 0–16, `otMultiplier` 1–4. Warning raised if both `units > 1` and `otHours > 0`.)*
2. **Monthly Staff Earnings:**
   `DailyRate = MonthlySalary / Divisor` *(Divisor = `26`, `30`, or actual days in month)*  
   `Earned = roundHalfUp(PayableDays × DailyRate)`
3. **Piece / Measured Work Earnings:**
   `Earned = roundHalfUp(Quantity × RatePerUnit)`
4. **Ledger Balance Formula:**
   `Balance = Opening + Σ(AttendanceEarned) + Σ(PieceEarned) + Σ(Credits) − Σ(Debits)`  
   - `credit`: `bonus` (and positive `opening`)  
   - `debit`: `advance`, `payment`, `deduction` (and negative `opening`)  
   - `reversal`: opposite direction of target txn

---

## 13. Offline Outbox & 2-Year Auto-Retention Workflow

### Offline Sync (`frontend/src/lib/api.ts`)
```mermaid
flowchart LR
    Off["Internet Lost (offline event)"] --> Q["Show Offline Banner + Queue ops in localStorage.hz_offline_outbox"]
    Q --> On["Internet Back (online event)"]
    On --> Flush["flushOutbox() -> POST /api/v1/sync/push"]
    Flush --> Res["applied / duplicate -> clearOutbox() + Show Toast 'Synced N changes'"]
```

### 2-Year Data Retention (`backend/src/db/retention.ts`)
- Throttled automatically **once every 24 hours** (`maybeRunDailyRetention`).
- Cutoff = `today IST − 2 years`.
- Transaction-safely hard-deletes records older than 2 years from:
  - `attendance`, `work_logs`, `transactions` (clears `reverses_txn_id` pointers first), `settlement_lines`, unreferenced `settlements`, `exports`, `audit_log`, `change_log`, `sync_ops`, `idempotency_keys`, expired `refresh_tokens`, and expired/accepted/revoked `invitations`.
- **Active workers** aur unki rate history retain hoti hai taaki roster safe rahe.

---

## 14. Quick Upload Guide for Claude
Claude ko **ye 3 files** ek saath upload/add kar do (Project knowledge mein ya chat mein):
1. **[workflow.md](workflow.md)** *(ye file — kaise har cheez end-to-end kaam karti hai)*
2. **[design.md](design.md)** *(tokens, components, APIs, aur 10 UI/UX improvement notes)*
3. **[HazriBook-Screens-Canvas.pdf](docs/HazriBook-Screens-Canvas.pdf)** *(saare 26 screenshots + pin-point `FILE`/`ROUTE`/`API` addresses ek single PDF mein)*
