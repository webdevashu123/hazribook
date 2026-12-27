# HazriBook — Complete UI/UX & System Design Specification (`design.md`)

> **Live URL:** `https://hazribook-app.vercel.app`  
> **Repository:** `F:\Client Apps\Hazibook-pop`  
> **Snapshot Commit:** `ee88c6a` (*Rebuild detailed month-wise Reports Hub and upgrade reports API*)  
> **Single-File Upload for Claude:** **[HazriBook-Screens-Canvas.pdf](docs/HazriBook-Screens-Canvas.pdf)** *(7-page lossless A3 Landscape PDF — Page 1 master map + Pages 2–7 high-res zoomed boards with pin-point `FILE` / `ROUTE` / `API` addresses)*  
> **End-to-End Workflows:** **[workflow.md](workflow.md)** *(Mermaid flowcharts, sequence diagrams, RBAC matrix, exact paise math & offline/retention flows)*  
> **Single Poster Board:** **[HazriBook-Master-Canvas.png](docs/HazriBook-Master-Canvas.png)** *(3600 × 5847 px full board)*  
> **Purpose of this document:** A self-contained, screenshot-backed blueprint of **every live screen, modal, component, design token, user flow, state rule, and REST API** in HazriBook so you (or Claude) can review, critique, and redesign any UI/UX surface with full architectural context.

---

## 1. Product Overview

**HazriBook** (*"हाज़री भी, हिसाब भी — एक जगह"*) is a bilingual (**Hindi + English**) mobile-first PWA and desktop web app for Indian construction contractors (*ठेकेदार*), site supervisors (*मुंशी*), and accountants.

### Core Product Principles
- **Zero OTP / Lifetime-Free (`₹0`) Stack:** Password login (mobile/email) + 6-character WhatsApp invite codes for staff — no SMS gateway costs.
- **One-Tap Daily Attendance:** Supports `0` (Absent), `0.5` (Half day), `1` (Full day), `1.5` (1.5 shift), `2` (Double shift), and custom `0–5` in `0.5` steps.
- **Append-Only Financial Ledger:** Money entries (`advance`, `payment`, `deduction`, `bonus`, `opening`) are never hard-deleted; mistakes are undone via `POST /transactions/:id/reverse` with a required reason.
- **Exact Money Math (Paise Integers):** All DB/API amounts are integer `paise`; UI formats in `en-IN` INR (`₹3,62,388.78`).
- **Offline-Resilient PWA:** Installable (`manifest.webmanifest`, `sw.js`), with JWT refresh rotation and a `localStorage` outbox queue flushed to `/api/v1/sync/push` on reconnect.
- **2-Year Retention Policy:** Attendance, work logs, and ledger entries older than 2 years auto-clean via DB retention logic.

### Tech Stack
| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`) |
| Backend | Express 5, TypeScript, Zod validation, Helmet, CORS, scrypt password hashing, JWT (`jsonwebtoken`) |
| Database | PostgreSQL (Supabase pooler in production) / embedded PGlite (zero-setup local dev & tests) |
| Bundling & Hosting | Vercel Static (`frontend/dist`) + Serverless API bundle (`api/index.js` via `esbuild`, 30s timeout) |
| Fonts | Google Fonts `Noto Sans` + `Noto Sans Devanagari` (400, 500, 600, 700, 800) |

---

## 2. Design System & Tokens

All theme tokens live in `frontend/src/index.css`. Dark mode activates via `data-theme="dark"` on the root wrapper (persisted to `localStorage.hz_theme`). Language toggles via `en` boolean (persisted to `localStorage.hz_lang`, updates `document.documentElement.lang`).

### 2.1 Color Palette (Light vs Dark)
| Token / CSS Var | Light Mode | Dark Mode | Usage |
| --- | --- | --- | --- |
| `--paper` | `#f7f5f2` | `#101923` | Page canvas background (warm register paper in light mode) |
| `--surface` | `#ffffff` | `#192635` | Cards, sidebar, header, bottom nav, dialogs |
| `--ink` | `#1a1a1a` | `#f5f4f0` | Primary body copy |
| `--muted` | `#5b6470` | `#b9c6d5` | Secondary labels, helper copy, metadata |
| `--line` | `#e4e0d8` | `#37485c` | Borders, dividers, table rules |
| `--primary` | `#1f3a5f` | `#c0d9fa` | Headings, active nav label, interactive text |
| `--soft` | `#edf2f7` | `#24364d` | Active nav background, pill badges, skeletons, table headers |
| `--due` | `#c62828` | `#ffada9` | *Dena hai* (payable to worker), errors, destructive actions |
| `--credit` | `#2e7d32` | `#9bdfa3` | *Lena hai* (advance excess), bonus, present, synced |
| `--settled` | `#6b7280` | `#b9c6d5` | Zero balance / neutral states |
| `--color-navy` | `#1f3a5f` | `#1f3a5f` | Brand hero cards, primary buttons, brand icon badge |
| `--color-safety` | `#f28c28` | `#f28c28` | Safety-orange primary CTA, brand dot, focus ring, today bar |
| `--color-warning` | `#f9a825` | `#f9a825` | Amber warning accent |
| `--color-info` | `#1565c0` | `#1565c0` | Info blue |
| `--color-teal` | `#00897b` | `#00897b` | Teal accent |

### 2.2 Attendance Unit Color Coding (`HazriControls.tsx` → `statusOptions`)
| Unit Value | Label (HI / EN) | Accent Color | Soft Tint |
| --- | --- | --- | --- |
| `0` | गैरहाज़िर / Absent | `#c62828` | `#ffefed` |
| `0.5` | आधी हाज़री / Half day | `#805100` | `#fff3d9` |
| `1` | पूरी हाज़री / Full day | `#2e7d32` | `#eaf5e9` |
| `1.5` | डेढ़ हाज़री / One and a half | `#00695f` | `#e4f6f2` |
| `2` | डबल हाज़री / Double | `#1f3a5f` | `#eaf0fa` |

### 2.3 Surfaces, Controls & Print Rules
- **Card class:** `rounded-xl border border-line bg-surface shadow-card` (`0 1px 3px #172c4510`).
- **Inputs (`.field`):** `min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink`.
- **Native `<select>`:** Progressive enhancement with CSS `appearance: base-select`, custom rounded picker popup, checkmark in `#f28c28`, and inline SVG chevron fallback for non-Chromium browsers.
- **Focus Ring:** `:focus-visible` uses `2px solid #f28c28` with `2px` offset.
- **Numbers:** Consistent `tabular-nums` on every monetary figure, unit counter, and date grid.
- **Print Styles (`@media print`, `@page`):** A4 with `14mm` margin; automatically hides app chrome using `#root:has([data-print-report])` so only the report `<article data-print-report>` prints cleanly.
- **Motion:** Respects `prefers-reduced-motion: reduce`.

### 2.4 Custom Branded Loaders (`frontend/src/Loaders.tsx`)
All loaders are GPU-friendly CSS keyframes (`60fps`) themed around construction/register metaphors:
1. `TopApiBar` — Glowing `4px` navy/orange runner bar across top during **any** active API call (driven by `hz-api-activity` CustomEvent in `lib/api.ts`).
2. `ActionSpinner` — Compact inline spinner inside Save / Submit buttons.
3. `BootBlueprintLoader` — Full-screen blueprint grid with swinging orange plumb-bob during initial session check.
4. `HomeSkeletonLoader` — Shimmer KPI cards + worker rows + 7 animated rising bars.
5. `HazriStampLoader` — Sequential stamping of `0 · 0.5 · 1 · 1.5 · 2` pills.
6. `WorkersCardLoader` — Staggered shimmer worker row skeletons.
7. `WorkBrickLoader` — Animated stacking navy & safety-orange bricks.
8. `PaisaCoinLoader` — Bouncing/flipping `₹` coin with pulsing ground shadow.
9. `SettlementLockLoader` — Bobbing amber padlock while calculating/locking a settlement period.
10. `ReportPrintLoader` — A4 paper feeding out of a navy printer slot.
11. `ArchiveBoxLoader` — Archive box popping open with floating upward green arrow.

---

## 3. Navigation, Layout Shell & RBAC

### 3.1 App Shell (`frontend/src/App.tsx`)
- **Desktop (`lg` ≥ `1024px`):**
  - Fixed left sidebar (`w-60`) with logo, org name, 8 bilingual navigation tabs (`Home`, `Hazri`, `Workers`, `Work`, `Paisa`, `Settlement`, `Reports`, `More`), safety-orange left indicator bar on active tab, and Light/Dark mode toggle pinned at the bottom.
  - Top header bar (`min-h-20`): breadcrumb (`Org > Current Tab`), Site selector `<select>`, `HI | EN` pill toggle, user initials badge (`RA`).
  - Main container: `max-w-[1440px]`, centered with `sm:px-8`.
- **Mobile (`< 1024px`):**
  - Compact top header: Logo + `HI | EN` toggle + Moon/Sun icon button.
  - Site selector dropdown rendered directly below header (hidden on `more` tab).
  - Fixed **5-tab bottom navigation bar** (`Home`, `Hazri`, `Workers`, `Paisa`, `More`) with `safe-area-inset-bottom` padding. Clicking `Reports`, `Settlement`, or `Work` highlights `More`.
- **Global URL Deep-link:** `?tab=overview|attendance|workers|work|payments|settlement|reports|more` sets initial view. `?code=XXXXXX` opens AuthGate directly in `Invite Code` mode.
- **Toast Notifications:** Fixed centered pill (`bg-navy` for success, `bg-due` for error), auto-dismisses after 4 seconds.

### 3.2 Role Permissions Matrix (`SessionInfo.permissions`)
UI elements conditionally hide/disable based on backend-returned flags:
- `owner`: Full access (rates, balances, add/edit/archive/restore workers, ledger, reverse, settlements, invite codes, rules, add sites).
- `munshi`: Attendance marking (subject to `munshi_backdate_days`), work logs; rate/balance visibility controlled by `munshi_can_view_rates`.
- `accountant`: Read/report/ledger/settlement permissions per org RBAC config.

### 3.3 Core Data Loading Flow
1. On boot: checks `localStorage.hz_access_token` → `GET /api/v1/me` (shows `BootBlueprintLoader`).
2. After auth: `loadWorkspace()` fetches `/sites`, `/work-types`, `/org/settings`, `/org/members`, `/workers?status=archived` in parallel.
3. On site/date change: `loadSiteData(siteId, day)` fetches `/workers?site=...`, `/attendance?site=...&date=...`, `/worklogs?site=...`, `POST /reports/muster-roll` (for monthly grid + 7-day trend), `/transactions` (if permitted), and `/settlements` (if permitted) in parallel.
4. On reconnect (`online` event): flushes `localStorage.hz_offline_outbox` to `POST /api/v1/sync/push`.

---

## 4. Screen-by-Screen Guide (with Screenshots)

### 4.1 Auth Gate — Sign In / Register / Invite Code
**Component:** `frontend/src/AuthGate.tsx`  
**Layout:** Centered 2-column split card (`max-w-5xl`, `rounded-3xl`). Left side is a navy blueprint hero with subtle isometric wireframe overlay, `H` orange logo badge, language toggle pill, value-prop bullets, and trust badges. Right side holds a 3-tab segmented switcher (`Sign In` | `Register` | `Invite Code`) and form.

#### Sign In (Desktop · Light · English)
![Auth Sign In Desktop](docs/screenshots/01-auth-login-desktop.png)
- **Fields:** Mobile number or Email (`identifier`), Password with Show/Hide toggle.
- **API:** `POST /api/v1/auth/login` → stores `access_token` & `refresh_token` → `GET /api/v1/me`.

#### Register New Owner Account (Desktop · Light · English)
![Auth Register Desktop](docs/screenshots/02-auth-register-desktop.png)
- **Fields:** Your Name (required), Business Name (optional), Mobile `+91` / Email, Password (min 6 chars).
- **API:** `POST /api/v1/auth/register`.

#### Join Team via Invite Code (Desktop · Light · English)
![Auth Invite Code Desktop](docs/screenshots/03-auth-invite-desktop.png)
- **Fields:** 6-char WhatsApp Invite Code (auto-uppercased, `tracking-[0.2em]`), Your Name, Mobile/Email, Password.
- **Deep Link:** Opening `/?code=3Q3A27` automatically selects this tab and prefills the code.
- **API:** `POST /api/v1/auth/join-invite`.

#### Sign In (Desktop · Dark Mode · Hindi)
![Auth Sign In Dark Hindi](docs/screenshots/03b-auth-login-hindi-dark.png)
- Demonstrates dark mode token inversion (`--paper: #101923`, `--surface: #192635`) and full Devanagari typography.

> **App Lock PIN Gate** (no screenshot — only shown when `localStorage.hz_app_pin` is set): Rendered in `App.tsx` as a full-screen `bg-navy` centered card with a 4-digit masked numeric input, `Unlock` button, and `Reset device PIN` link.

---

### 4.2 Home Dashboard (`?tab=overview`)
**Component:** `frontend/src/HomeDashboard.tsx`  
**How it works:** Answers the contractor's 3 daily questions in 2 seconds: *"Is today's Hazri done?"*, *"How much do I owe?"*, and *"What can I do right now?"*.

#### Desktop · Light · English
![Home Dashboard Desktop Light](docs/screenshots/04-home-desktop.png)

#### Desktop · Dark Mode · Hindi
![Home Dashboard Desktop Dark Hindi](docs/screenshots/05-home-hindi-dark-desktop.png)

#### Mobile (390×844) · Hindi
![Home Dashboard Mobile Hindi](docs/screenshots/22-mobile-home.png)

**Anatomy & Actions (top to bottom):**
1. **Sync Warning Banner** (conditional): Shown only when `sync === 'problem'` with a `Retry Sync` button.
2. **Hero Action Card (`bg-navy` with isometric blueprint SVG):**
   - Eyebrow: Business Name · Site Name · Selected Date.
   - Heading: `Today's Hazri` (or `Daily Hazri` for other dates).
   - Dynamic state:
     - 0 workers → *"Add your first worker"* CTA → opens Add Worker dialog.
     - Pending > 0 → orange `Mark Hazri Now` CTA → switches to Hazri tab.
     - All done → green `✓ Done` summary pill + translucent `View / Edit Hazri` button.
3. **4 KPI Tiles** (`2×2` on mobile, `4-col` on desktop):
   - **Present today** (`6 / 7`, green pill showing total units e.g. `7 units`)
   - **Today's wages** (`₹3,475`, pill showing pending count)
   - **Total Dena hai** (`₹3,62,388.78`, red pill showing number of due workers)
   - **Advance excess** (`₹0`, amber `Lena hai` pill)
4. **Quick Actions (4 big tap cards):** `Mark Hazri`, `Give Paisa` (opens keypad modal), `Add Worker` (opens add modal), `Reports & PDF` (switches to Reports tab).
5. **Bottom Split (`1.35fr / 1fr` on `xl`):**
   - **Top Baaki Workers:** Top 5 workers sorted descending by positive balance, with avatar, role/rate, red `Dena hai` pill, and `+ Pay` button (desktop).
   - **Last 7 Days Bar Chart:** Real unit totals calculated from `marksByDate`; rightmost bar (selected day) highlighted in safety orange `#f28c28`.
   - **Data Safety Card:** Shows `SyncBadge` (`Synced` / `Waiting` / `Sync problem`).

---

### 4.3 Daily Hazri Register & Monthly Grid (`?tab=attendance`)
**Component:** `frontend/src/InlineHazriSheet.tsx`  
**How it works:** Fast bulk daily marking with a local `draft` layer so contractors can tap multiple workers rapidly and hit **Save Hazri** once.

#### Daily Sheet (Desktop)
![Daily Hazri Register Desktop](docs/screenshots/06-hazri-daily-desktop.png)

#### Monthly Grid (Desktop)
![Monthly Hazri Grid Desktop](docs/screenshots/07-hazri-monthly-grid-desktop.png)

#### Daily Sheet (Mobile · 390×844 · Hindi)
![Daily Hazri Mobile](docs/screenshots/23-mobile-hazri.png)

**Anatomy & Actions:**
1. **Navy Header Card:** Title, site + date, `Daily Sheet` / `Monthly Grid` mode switcher, and **live progress bar strip** (`6 / 7 (86%)`, green `✓ 6`, red `✕ 0`, amber `◔ 1`, live wage pill `₹3,475`).
2. **Saved Confirmation Card** (after Save): Green banner with summary counts + direct `WhatsApp Share` link pre-filled with day totals.
3. **Toolbar Card:**
   - `DateStrip` (`‹` date `›` + hidden native `<input type="date">` calendar trigger).
   - Search input with clear (`✕`) button (filters by Hindi/English name or role).
   - `✓ All Present (1)` button (sets every worker in local `draft` to `1` — still requires Save).
   - `↺ Copy Yesterday` button → calls `POST /api/v1/attendance/copy`.
   - Filter pills with live counts: `All`, `Pending`, `Present`, `Absent`.
4. **Unified Worker Register List:**
   - Dirty (unsaved) rows highlight in soft cream `#fffaf2`.
   - Each row has: Avatar, name, status badge (`Pending`, `+₹600`, or `Absent`), role & rate, **5-segment pill track** (`0 · 0.5 · 1 · 1.5 · 2`) color-coded per unit, and `⋯` detail button (opens single-worker dialog for custom `0–5` values).
5. **Sticky/Fixed Bottom Save Bar:** Displays live summary pills (`Present`, `Absent`, `Units`, Total `₹`) and orange `Save Hazri` / `Save Changes (N)` button → `PUT /api/v1/attendance/day`.
6. **Monthly Grid Mode:** Full `1–N` day matrix with sticky left Worker column and sticky right `Total` column. Clicking any cell switches back to `Daily Sheet` on that exact date!

---

### 4.4 Workers Directory & Profile Panel (`?tab=workers`)
**Component:** `frontend/src/AppSections.tsx` → `WorkersSection`

#### Desktop (List + Sticky Right Profile Panel)
![Workers Directory Desktop](docs/screenshots/08-workers-desktop.png)

#### Mobile (390×844 · Hindi)
![Workers Directory Mobile](docs/screenshots/24-mobile-workers.png)

**Anatomy & Actions:**
- **Header:** Worker count + active site name + `+ Add Worker` orange button (if `canAddWorker`).
- **Filter Toolbar:** Search (name, phone, role), balance pills (`All`, `Baaki`, `Advance`), sort dropdown (`Sort: Name`, `Sort: Highest Baaki`).
- **Left List:** Clicking a row selects that worker into the right profile panel. Inline circular icon actions per row: **Edit pencil** (`openEditWorker`), **Call** (`tel:`), **WhatsApp** (`https://wa.me/...`).
- **Right Sticky Profile Panel (`xl:sticky xl:top-6`):**
  - Avatar, Name, Role, Phone.
  - Big centered balance banner (red *Baaki / Dena hai*, green *Advance / Lena hai*, or neutral *Settled*).
  - Metadata card: Rate, Site, ID Proof (`••••1234`), UPI ID (if set), Notes (if set).
  - Actions: `+ Add Paisa` (opens keypad pre-selected to this worker), `PDF` (switches to Reports pre-selected to this worker), `Edit Details`, `Archive` (`DELETE /api/v1/workers/:id` with confirm dialog — soft delete, recoverable from Settings → Archived List).

---

### 4.5 Work Register / Piece-Rate Log (`?tab=work`)
**Component:** `frontend/src/AppSections.tsx` → `WorkSection`

![Work Register Desktop](docs/screenshots/09-work-register-desktop.png)

**Anatomy & Actions:**
- **Inline Log Form:** Horizontal 5-column grid (`Worker`, `Work Type`, `Qty` with dynamic unit label, `Note`, `+ Log` button).
- **Checkbox:** *"Include in piece-rate earnings"* (`counts_for_pay`, shows default rate e.g. `₹18/sq ft`).
- **Log Feed:** Lists measured work entries with worker name, work type (HI/EN), date, note, calculated rupee amount (if `counts_for_pay`), and rounded quantity pill (`185 sq ft`).
- **API:** `GET /api/v1/worklogs?site=...`, `GET /api/v1/work-types`, `POST /api/v1/worklogs`.

---

### 4.6 Paisa & Append-Only Ledger (`?tab=payments`)
**Component:** `frontend/src/AppSections.tsx` → `PaisaSection`

![Paisa and Ledger Desktop](docs/screenshots/10-paisa-ledger-desktop.png)

**Anatomy & Actions:**
- **Header:** `+ Record Paisa` orange button (opens keypad dialog).
- **3 Summary Cards:** `Total Dena hai` (red), `Advance excess` (green), `Total Paid` (navy, excludes reversed payments).
- **Filter Pills:** `All`, `Advance`, `Payment`, `Deduction`, `Bonus`, `Opening`, `Reversal`.
- **Ledger Table:** Columns `Date`, `Worker`, `Type`, `Mode` (`CASH`/`UPI`/`BANK`), `Amount` (`+₹` green credit / `−₹` red debit), `Note`, `Action`.
- **Inline Reversal Flow:** Clicking `Reverse` turns the cell into `[Reason input] [OK] [✕]`. Submitting calls `POST /api/v1/transactions/:id/reverse`. Reversed rows render dimmed with `line-through` — never deleted!

---

### 4.7 Settlement & Lock (`?tab=settlement`)
**Component:** `frontend/src/AppSections.tsx` → `SettlementSection`

![Settlement and Lock Desktop](docs/screenshots/11-settlement-desktop.png)

**Anatomy & Actions:**
- **Header:** `Export PDF` (`window.print()`) + red `Close & Lock` button.
- **Date Range Bar:** `From` (`periodStart`, defaults to 1st of month), `To` (`periodEnd`, defaults to selected day), `Preview` button → `POST /api/v1/settlements/preview`, and right-aligned `Total Payable`.
- **Inline Confirm Banner** (on `Close & Lock`): Asks confirmation; confirming runs `POST /api/v1/settlements` followed by `POST /api/v1/settlements/:id/close`, locking attendance & transactions in that date range.
- **Preview Table:** `Worker`, `Opening`, `Earned`, `Bonus`, `Adv + Paid`, `Ded`, `Payable` (red if due, green if advance excess).
- **Saved Settlements Card:** Lists historical periods with `CLOSED` / `OPEN` status pills.

---

### 4.8 Reports Hub (`?tab=reports`) — 5 Print-Ready & CSV-Exportable Views
**Component:** `frontend/src/PdfTemplates.tsx`  
**Shared Toolbar (hidden on print):**
- 5 Report Tabs: `Worker Statement` | `Month-Wise` | `Site Summary` | `Muster Roll` | `Baaki & Receipt`.
- Context Controls: Month switcher (`‹ Month YYYY ›`), Worker dropdown (Statement only), Scope toggle (`This Site` / `All Sites` on Month-Wise, Site Summary, Muster Roll).
- Export Buttons: `WhatsApp` (Statement & Site Summary), `CSV / Excel` (UTF-8 BOM CSV download), `Print / PDF` (`window.print()` targeting `[data-print-report]`).

#### Tab 1: Monthly Worker Statement (A4 Print-Ready)
![Report Worker Statement](docs/screenshots/12-report-worker-statement-desktop.png)
- **API:** `POST /api/v1/reports/worker-statement`
- **Sections:** Navy-underlined org header + `HB` badge, Worker info & rate card, real **1–31 color-coded attendance calendar**, side-by-side **Earnings Breakdown** (grouped by `1 / 0.5 / 1.5 / 2` units + piece work + bonus) and **Work Log**, **Payments/Advances/Deductions** table, **Closing Summary Box** (`Opening + Earned + Bonus − Adv − Paid − Ded = Balance Due`), and **Worker / Contractor signature lines**.

#### Tab 2: Month-Wise Overview (12-Month Comparison)
![Report Month-Wise Overview](docs/screenshots/13-report-monthly-overview-desktop.png)
- **API:** `POST /api/v1/reports/monthly-overview` (`months: 12`)
- **Sections:** 4 KPI cards (`Total Wages (12 mo)`, `Total Paid Out`, `Total Advances`, `Total Units`), **12-Month Grouped Bar Chart** (`Cost` navy vs `Paid` safety orange), and interactive **Month-Wise Breakdown Table**. Clicking any bar or month row jumps straight into **Site Summary** for that month!

#### Tab 3: Site Summary (Detailed Monthly Breakdown)
![Report Site Summary](docs/screenshots/14-report-site-summary-desktop.png)
- **API:** `POST /api/v1/reports/site-summary`
- **Sections:** Header banner with worker & unit pill, 4 KPI cards (`Total Cost`, `Advances`, `Payments`, `Net Period Balance`), **Daily Attendance & Cost Bar Chart** (days 1–N), and per-worker breakdown table (clicking any worker name opens their **Worker Statement**!).

#### Tab 4: Muster Roll (1–31 Landscape Matrix)
![Report Muster Roll](docs/screenshots/15-report-muster-roll-desktop.png)
- **API:** `POST /api/v1/reports/muster-roll`
- **Sections:** Color-coded legend (`1 = Full`, `0.5 = Half`, `1.5/2 = OT`, `A = Absent`), sticky left Worker column, day columns `1–31`, summary columns `P`, `½`, `A`, `Units`, `Earned`.

#### Tab 5: Baaki (Outstanding) & Printable Payment Receipt
![Report Baaki and Receipt](docs/screenshots/16-report-baaki-receipt-desktop.png)
- **APIs:** `POST /api/v1/reports/outstanding` + `POST /api/v1/reports/payment-receipt`
- **Sections:** Left side shows `Total Dena hai` / `Total Lena hai` KPIs, sorted **To Pay** list with per-worker pre-filled `WA` reminder buttons, and conditional **To Collect** list. Right side lets the user pick any transaction from a dropdown to preview & print a dashed-header **Payment Receipt** with signature lines.

---

### 4.9 More / Settings & Manage (`?tab=more`)
**Component:** `frontend/src/AppSections.tsx` → `MoreSection`

#### Desktop (with Archived List expanded)
![Settings and Manage Desktop](docs/screenshots/17-more-settings-desktop.png)

#### Mobile (390×844 · Hindi)
![Settings and Manage Mobile](docs/screenshots/25-mobile-more.png)

**Anatomy & Actions:**
1. **Header:** Org name, current role badge (`OWNER`), red-outlined `Sign Out` button (`POST /api/v1/auth/logout`).
2. **5 Quick Shortcut Tiles:** `Reports & PDF`, `Settlement`, `Archived List` (with amber count badge), `Switch Language (HI/EN)`, `Dark/Light Mode`.
3. **Archived Workers List** (collapsible, auto-shown when count > 0 or clicked): Searchable list of soft-deleted workers with green **`Unarchive`** button (`POST /api/v1/workers/:id/restore`).
4. **Team Invite Code Card (NO OTP):**
   - Role toggle: `Munshi` | `Accountant`.
   - Green invite box showing large tracked 6-char code (`3Q3A27`), `WhatsApp` share button, and `New Code` generator (`POST /api/v1/org/members/invite`).
   - Current team member list with role labels.
5. **Business Rules & Sites Card:**
   - Editable rules (`OT Multiplier`, `Monthly Divisor`: `26` / `30` / `actual`, `Backdate Limit`) + `Save Rules` (`PATCH /api/v1/org/settings`).
   - Inline **Add Site** form (`Name`, optional `Address`, `+ Site` → `POST /api/v1/sites`).
   - **4-digit App Lock PIN** toggle (`window.prompt`, saved to `localStorage.hz_app_pin`).
   - **Cloud Backup** `SyncBadge`.
   - **2-Year Data Retention** info row (`2 YRS` pill).
   - **Install Phone App (PWA)** button (triggers `beforeinstallprompt` or guides iOS/Chrome menu).

---

### 4.10 Modals & Dialogs (`<dialog>` in `App.tsx`)
All 4 dialogs render as bottom sheets on mobile (`rounded-b-none`) and centered cards on desktop (`max-w-md`), with translucent dark backdrop (`#0b1a2c/60`).

#### Add New Worker Dialog
![Modal Add Worker](docs/screenshots/18-modal-add-worker.png)
- Fields: `Category` (`labour`, `skilled`, `staff`), `Opening Baaki (₹)`, plus `WorkerForm` (`Name`, `Mobile +91`, `Daily rate`). Note: selecting `staff` automatically sends `rate_type: 'month'`.
- API: `POST /api/v1/workers`.

#### Edit Worker Dialog
![Modal Edit Worker](docs/screenshots/19-modal-edit-worker.png)
- Fields: `Name`, `Mobile number`, `Category` (all 5: `labour`, `skilled`, `staff`, `piece`, `gang_member`), `Rate Type` (`day`, `month`, `hour`), `Rate (₹)` (creates a new `rate_history` row so past attendance stays untouched!), `UPI ID`, `Notes`.
- APIs: `PATCH /api/v1/workers/:id` + (if rate/type changed) `POST /api/v1/workers/:id/rates`.

#### Record Paisa / Keypad Dialog
![Modal Record Paisa Keypad](docs/screenshots/20-modal-record-paisa.png)
- Fields: `Worker` dropdown, 4-tab mode switcher (`Pay`, `Adv`, `Ded`, `Bonus`), `Payment Mode` (`Cash`, `UPI`, `Bank`), optional `Note`, big tactile numeric keypad (`1–9`, `00`, `0`, `⌫`), live **New balance preview** (`₹48,868.78`), and `Save amount`.
- API: `POST /api/v1/transactions` with unique `Idempotency-Key` header (UUID).

#### Single Worker Mark Hazri Detail Dialog
![Modal Hazri Detail](docs/screenshots/21-modal-hazri-detail.png)
- Triggered by clicking `⋯` on any Daily Hazri row. Displays `HazriChips` (`0 · 0.5 · 1 · 1.5 · 2`) plus a `More` button that reveals a custom numeric input (`0–5` in `0.5` steps), then `Save Hazri`.
- API: `PUT /api/v1/attendance/day`.

---

## 5. Source File Map (`frontend/src/`)

### Active Production Files
| File | Responsibility |
| --- | --- |
| `main.tsx` | React root mount & service worker registration |
| `index.css` | Tailwind v4 theme tokens, dark mode vars, custom `<select>`, loader keyframes, print CSS |
| `App.tsx` | Auth boot, PIN lock, sidebar/header/mobile shell, workspace/site loaders, 4 `<dialog>` modals |
| `AuthGate.tsx` | Split blueprint Sign In / Register / Invite Code screen |
| `HomeDashboard.tsx` | Hero card, 4 KPI tiles, 4 Quick Actions, Top Baaki, 7-day chart |
| `InlineHazriSheet.tsx` | Daily Hazri bulk register, progress bar, Monthly Grid, sticky save bar |
| `AppSections.tsx` | `WorkersSection`, `WorkSection`, `PaisaSection`, `SettlementSection`, `MoreSection` |
| `PdfTemplates.tsx` | All 5 Reports Hub views, CSV export, print trigger, WhatsApp share builders |
| `HazriControls.tsx` | Shared UI primitives: `Action`, `Bilingual`, `Avatar`, `Balance`, `HazriChips`, `DateStrip`, `Keypad`, `SyncBadge`, `Empty`, `Offline` |
| `Loaders.tsx` | `TopApiBar`, `ActionSpinner`, and 9 themed loaders |
| `InstallBanner.tsx` | `usePwaInstall()` hook (and legacy floating banner component, currently unused per commit `1960282`) |
| `MobileOnboarding.tsx` | Exports `WorkerForm` (used inside Add Worker dialog); rest of file is legacy prototype |
| `MobileHome.tsx` | Exports `HomeIcon` SVG helper used across live views |
| `hazri-data.ts` | Types (`Copy`, `Hazri`, `Worker`), `roles`, `money()`, `dateCopy()`, `moveDay()`, plus sample data helpers |
| `lib/api.ts` | REST client (`/api/v1`), auto JWT refresh, `Idempotency-Key`, offline outbox, `hz-api-activity` event |
| `lib/types.ts` | API DTO interfaces, `paiseToRupees`, `rupeesToPaise`, `mapApiWorker`, `monthBoundsOf` |

### Legacy / Unused Prototype Files (do NOT confuse with live UI)
`DesktopViews.tsx`, `HazriStudio.tsx`, `MobileHazri.tsx`, `MobileReportsSettings.tsx`, `MobileWorkersMoney.tsx`, and `frontend-backup-v1/` are earlier Figma Make prototype/reference files not mounted by `App.tsx`.

---

## 6. Backend REST API Reference (`backend/src/modules/*/routes.ts`)

| Module | Endpoint | Purpose |
| --- | --- | --- |
| Health | `GET /health` | DB connectivity + table count |
| Auth | `POST /api/v1/auth/register`, `/login`, `/google`, `/join-invite`, `/refresh`, `/logout` | Auth & token lifecycle |
| Auth | `GET /api/v1/me` | Current user, orgs, role, RBAC permissions |
| Org | `GET/PATCH /api/v1/org`, `GET/PATCH /api/v1/org/settings` | Org metadata & wage/backdate rules |
| Team | `GET /api/v1/org/members`, `POST /api/v1/org/members/invite`, `PATCH/DELETE` | Team management & 6-char invite codes |
| Sites | `GET/POST /api/v1/sites`, `GET/PATCH/DELETE /api/v1/sites/:id` | Multi-site CRUD |
| Workers | `GET/POST /api/v1/workers` (`?site=...` or `?status=archived`), `PATCH/DELETE /:id`, `POST /:id/restore`, `POST /:id/rates` | Worker lifecycle & effective-dated rates |
| Attendance | `GET /api/v1/attendance`, `PUT /api/v1/attendance/day`, `GET /attendance/month`, `POST /attendance/copy` | Daily bulk save, monthly grid, copy yesterday |
| Work | `GET/POST /api/v1/work-types`, `GET/POST/PATCH/DELETE /api/v1/worklogs` | Piece-rate / measured work logging |
| Ledger | `GET/POST /api/v1/transactions`, `POST /api/v1/transactions/:id/reverse` | Append-only money entries & reversals |
| Settlements | `POST /api/v1/settlements/preview`, `POST /settlements`, `POST /:id/close`, `GET /settlements` | Period payroll preview & close/lock |
| Reports | `POST /api/v1/reports/worker-statement`, `/monthly-overview`, `/site-summary`, `/muster-roll`, `/outstanding`, `/payment-receipt` | All 5 Reports Hub views |
| Sync | `GET /api/v1/sync/pull`, `POST /api/v1/sync/push`, `GET /api/v1/sync/status` | Offline outbox reconciliation |
| Audit | `GET /api/v1/audit` | Audit log stream |

---

## 7. Concrete UI/UX Improvement Opportunities (Observed from Screenshots)

These real-world issues were spotted directly while inspecting the live screenshots — great starting targets for a UI/UX polish pass:

1. **Daily Hazri Sticky Save Bar Overlap (`06-hazri-daily-desktop.png`, `23-mobile-hazri.png`):** Because the save bar is `position: fixed`, it overlaps worker rows while scrolling (especially on 390px phones where chrome + toolbar + save bar + bottom nav fill almost the entire viewport). *Suggestion:* Collapse mobile Hazri chrome when scrolling, or use a compact floating pill bar with extra bottom padding (`pb-40`).
2. **Mobile `More` Shortcut Cards (`25-mobile-more.png`):** The 5 shortcut cards stack vertically as 5 tall rows pushing `Archived List`, `Team Invite Code`, and `Business Rules` far below the fold. *Suggestion:* Use `grid-cols-2` on mobile (with `Dark Mode` or `Reports` spanning full width).
3. **Desktop `More` Card Balance & Wrapping (`17-more-settings-desktop.png`):** In the 5-col shortcut grid, `Switch Language` wraps awkwardly next to `HI/EN`. Also, `Team Invite Code` has significant empty vertical space below the member row compared to the taller right-hand `Business Rules & Sites` card. *Suggestion:* Add `items-start` or tighten padding / show recent pending invites & role descriptions inside `Team Invite Code`.
4. **Workers Right Panel Sync (`08-workers-desktop.png`):** `Edit Details` is available on both the row (pencil icon) and the right panel; on narrow laptops (`1024px–1279px`), clicking a worker selects them without jumping to the bottom-rendered profile panel. *Suggestion:* Turn the profile panel into a slide-over drawer below `xl`.
5. **Monthly Hazri Grid Fit (`07-hazri-monthly-grid-desktop.png`):** At `1440px` desktop, days `1–27` fit cleanly while `28–31` + `Total` require horizontal scrolling. *Suggestion:* Slightly tighten horizontal cell padding (`size-7` / `px-0.5`) so all 31 days fit on a standard desktop viewport without scrolling (matching how crisp `15-report-muster-roll-desktop.png` already looks!).
6. **Worker Statement Monthly Calendar (`12-report-worker-statement-desktop.png`):** Currently uses `sm:grid-cols-11` (leaves 9 items in row 3). *Suggestion:* Consider a 7-column weekday-aligned calendar (`Mon–Sun`) with day initials so contractors can spot Sundays/week-offs visually.
7. **Paisa Ledger Mobile View (`10-paisa-ledger-desktop.png`):** Uses a horizontal-scrolling HTML `<table>` on all screen sizes. *Suggestion:* Render stacked mobile transaction cards below `sm` for better thumb readability on Android phones.
8. **Global Header Site Dropdown on `More` Tab:** Hidden on mobile `More` tab, visible on desktop — fine functionally, just worth keeping consistent.
9. **Add Worker / Edit Worker Rate Hint:** In `18-modal-add-worker.png`, the label always says `Daily rate (₹)` even when `Category` is switched to `Staff (Monthly)`. *Suggestion:* Dynamically update the label to `Monthly salary (₹)` when `workerCategory === 'staff'`.
10. **Baaki & Receipt Dropdown (`16-report-baaki-receipt-desktop.png`):** `opening` entries appear in the `Pick transaction for receipt` dropdown and render as a "PAYMENT RECEIPT". *Suggestion:* Filter the receipt selector to `payment`, `advance`, `bonus`, and `deduction` by default (or label opening receipts differently).

---

## 8. Commands & Screenshot Index

### Build / Run / Deploy Commands
```powershell
npm run dev:backend     # Local Express + PGlite API on :4000
npm run dev:frontend    # Vite dev server on :8443 (proxies /api & /health to :4000)
npm run build           # Build backend + frontend
npm run bundle:api      # Bundle serverless api/index.js with esbuild
npm test                # Backend test suite
git push origin main    # Triggers Vercel deployment
```

### Complete Screenshot Inventory (`docs/screenshots/`)
| # | File | View | Viewport / Mode |
| --- | --- | --- | --- |
| 01 | `01-auth-login-desktop.png` | Sign In | 1440×900 · Light · EN |
| 02 | `02-auth-register-desktop.png` | Register Owner | 1440×900 · Light · EN |
| 03 | `03-auth-invite-desktop.png` | Join via Invite Code | 1440×900 · Light · EN |
| 03b | `03b-auth-login-hindi-dark.png` | Sign In (Dark + Hindi) | 1440×900 · Dark · HI |
| 04 | `04-home-desktop.png` | Home Dashboard | 1440×900 · Light · EN |
| 05 | `05-home-hindi-dark-desktop.png` | Home Dashboard (Dark + Hindi) | 1440×900 · Dark · HI |
| 06 | `06-hazri-daily-desktop.png` | Daily Hazri Register | 1440×900 · Light · EN |
| 07 | `07-hazri-monthly-grid-desktop.png` | Monthly Hazri Grid | 1440×900 · Light · EN |
| 08 | `08-workers-desktop.png` | Workers Directory + Profile | 1440×900 · Light · EN |
| 09 | `09-work-register-desktop.png` | Work Register | 1440×900 · Light · EN |
| 10 | `10-paisa-ledger-desktop.png` | Paisa & Ledger | 1440×900 · Light · EN |
| 11 | `11-settlement-desktop.png` | Settlement & Lock | 1440×900 · Light · EN |
| 12 | `12-report-worker-statement-desktop.png` | Report: Worker Statement | 1440×900 · Light · EN |
| 13 | `13-report-monthly-overview-desktop.png` | Report: Month-Wise (12 mo) | 1440×900 · Light · EN |
| 14 | `14-report-site-summary-desktop.png` | Report: Site Summary | 1440×900 · Light · EN |
| 15 | `15-report-muster-roll-desktop.png` | Report: Muster Roll | 1440×900 · Light · EN |
| 16 | `16-report-baaki-receipt-desktop.png` | Report: Baaki & Receipt | 1440×900 · Light · EN |
| 17 | `17-more-settings-desktop.png` | More / Settings & Archived | 1440×900 · Light · EN |
| 18 | `18-modal-add-worker.png` | Modal: Add New Worker | 1440×900 · Light · EN |
| 19 | `19-modal-edit-worker.png` | Modal: Edit Worker | 1440×900 · Light · EN |
| 20 | `20-modal-record-paisa.png` | Modal: Record Paisa Keypad | 1440×900 · Light · EN |
| 21 | `21-modal-hazri-detail.png` | Modal: Single Worker Hazri | 1440×900 · Light · EN |
| 22 | `22-mobile-home.png` | Mobile Home | 390×844 · Light · HI |
| 23 | `23-mobile-hazri.png` | Mobile Daily Hazri | 390×844 · Light · HI |
| 24 | `24-mobile-workers.png` | Mobile Workers | 390×844 · Light · HI |
| 25 | `25-mobile-more.png` | Mobile Settings / More | 390×844 · Light · HI |

> **Tip for uploading to Claude:** Upload `design.md` together with the screenshots you want to review (from `docs/screenshots/`), or drag the key PNGs alongside `design.md` into a Claude Project so Claude has both exact code/token specs and real visual context.
