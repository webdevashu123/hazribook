# HazriBook Backend API (Lifetime-Free, NO OTP)

Node.js + TypeScript + Express + PostgreSQL 16 REST API (`/api/v1`) built from the HazriBook PRD — with **zero SMS OTP cost**, **zero paid Redis**, and **Supabase Free / Neon Free / Oracle Always Free** compatibility.

## Local Quick Start (Zero Docker / Zero Postgres Setup Needed!)

When `DATABASE_URL` is empty, the server automatically runs embedded **PGlite** (real WebAssembly PostgreSQL) with full schema migrations and dev seed data:

```bash
cd backend
npm install
npm run dev
```

Default dev seed login (after `npm run seed`):
- Mobile: `9800000001` (or Email: `owner@sharmaconstruction.in`)
- Password: `password123`

## Production Free Setup (₹0 Forever)

1. Create a free PostgreSQL database on **Supabase Free** (500 MB + RLS + Auth) or **Neon Free**.
2. Run `migrations/001_initial_schema.sql` in SQL Editor (or run `npm run migrate` with `DATABASE_URL` set).
3. Copy `.env.example` → `.env` and set:
   - `NODE_ENV=production`
   - `DATABASE_URL=postgresql://...`
   - `JWT_ACCESS_SECRET=<random 48+ char string>`
   - `FIELD_ENCRYPTION_KEY=<random 32+ char string>`
   - `GOOGLE_CLIENT_ID=<free Google OAuth Client ID>` (optional)
4. Deploy to **Render Free**, **Koyeb Free**, or **Oracle Cloud Always Free VPS**.

## Commands

- `npm run dev` — start dev server with hot reload (`http://localhost:4000`)
- `npm run build` — compile TypeScript to `dist/`
- `npm test` — run unit + shared calculation + full PostgreSQL API integration tests
- `npm run migrate` — apply `001_initial_schema.sql`
- `npm run seed` — apply schema + Sharma Construction sample data

## Auth Model (NO OTP)

| Endpoint | Purpose |
| --- | --- |
| `POST /api/v1/auth/register` | Owner signup with email/mobile + password |
| `POST /api/v1/auth/login` | Login (5 wrong attempts lock for 15 min) |
| `POST /api/v1/auth/google` | Free Google Sign-In via ID token |
| `POST /api/v1/org/members/invite` | Owner generates 6-char code + WhatsApp share text |
| `POST /api/v1/auth/join-invite` | Munshi / Accountant joins with invite code |
| `POST /api/v1/auth/refresh` | Rotating refresh token (30 days) |
| `POST /api/v1/auth/logout` | Revoke current device (`?all=true` for all devices) |

## Core REST Modules

- **Org & Team:** `/org`, `/org/settings`, `/org/members`, `/org/members/invite`
- **Sites:** `/sites`, `/sites/:id`, `/sites/:id/members`, `/sites/:id/workers`
- **Workers & Gangs:** `/workers`, `/workers/:id`, `/workers/:id/restore`, `/workers/:id/balance`, `/workers/:id/rates`, `/gangs`
- **Attendance (Hazri):** `/attendance`, `/attendance/day`, `/attendance/:id`, `/attendance/month`, `/attendance/copy`, `/attendance/day/submit`, `/attendance/day/lock`
- **Work Logs:** `/work-types`, `/worklogs`
- **Append-Only Ledger:** `/transactions`, `/transactions/:id/reverse`, `/workers/:id/ledger`
- **Settlements:** `/settlements/preview`, `/settlements`, `/settlements/:id/close`
- **Reports & Dashboard:** `/dashboard/summary`, `/reports/worker-statement`, `/reports/site-summary`, `/reports/muster-roll`, `/reports/outstanding`, `/reports/payment-receipt`, `/exports/:id`
- **Offline Sync:** `/sync/pull`, `/sync/push`, `/sync/status`
- **Audit:** `/audit`
