# HazriBook — हाज़री भी, हिसाब भी

Lifetime-free (₹0), **NO SMS OTP** labour attendance (`0 · 0.5 · 1 · 1.5 · 2`), work log, append-only payment/advance ledger, settlement locking, and A4 PDF / WhatsApp statement app for Indian building contractors (*thekedar*).

## Stack (₹0 Free Tier)
- **Frontend:** React 19 + Vite 8 + Tailwind CSS 4 (`frontend/`, synced with Figma Make)
- **Backend:** Express 5 + TypeScript (`backend/`, deployed on Vercel Functions via `api/index.ts`)
- **Database:** PostgreSQL 17 on **Supabase Free** (local dev falls back automatically to embedded PGlite)
- **Auth (NO OTP):** Password (scrypt) + Google Sign-In ready + 6-char WhatsApp Invite Codes + 4-digit device PIN lock

## Local Development
```bash
# 1. Backend (auto-creates local PGlite DB + Sharma Construction dev seed)
cd backend && npm install && npm run dev

# 2. Frontend (proxies /api and /health to http://127.0.0.1:4000)
cd frontend && npm install && npm run dev
```

Demo owner login (local PGlite only): `owner@sharmaconstruction.in` / `9800000001` / `password123`

## Tests
```bash
cd backend && npm test
```

## Vercel + Supabase Environment Variables
Set these in **Vercel → Project Settings → Environment Variables** (never commit values):
- `DATABASE_URL` — Supabase PostgreSQL connection string (`postgresql://...`)
- `JWT_ACCESS_SECRET` — 32+ char random string
- `FIELD_ENCRYPTION_KEY` — 32+ char random string
- `CORS_ORIGIN` — your deployed URL (optional when frontend & API share the same Vercel domain)
- `VITE_API_BASE_URL` — leave empty when frontend & `/api` share the same Vercel domain
