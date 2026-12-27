# HazriBook UI/UX + Correctness Plan (implementation brief)

Source: HazriBook UI/UX Improvement Plan (27 Dec 2026). Repo: React 19 + TypeScript + Vite + Tailwind v4 PWA; Express 5 + Zod + JWT; Postgres (Supabase) / PGlite local; deployed on Vercel.

## Hard rules
- NO OTP and NO SMS anywhere. Login = phone + password, or 6-character WhatsApp invite code. Recovery = recovery codes / owner reset codes (B1).
- Hindi and English both supported, but ONE language at a time (HI | EN toggle). All strings via i18n keys.
- Money is integer paise. Ledger is append-only (reversals only). Keep Idempotency-Key on writes.
- Colour rule: red/green ONLY for balances (red = dena hai, green = lena hai/settled). Actions use navy (primary) / orange (CTA).
- Min touch target 44px (primary actions 48px). Indian number grouping. Tabular numerals for money.
- Do not break the offline outbox (`localStorage.hz_offline_outbox` -> `POST /api/v1/sync/push`).
- Migrations must be additive. Put new UI behind feature flags where risky (settlement wizard, new Hazri layout).
- Issues marked "verify" were judged from screenshots only: confirm in code before changing.

## Design tokens (keep)
navy #1f3a5f, orange #f28c28, paper #f7f5f2, due red #c62828, credit green #2e7d32. Fonts: Noto Sans + Noto Sans Devanagari.

## Target navigation
Mobile bottom nav: Home | Hazri [Daily | Month | Kaam] | Workers | Paisa [Ledger | Hisaab band | Baaki] | More [Reports, Team, Settings, Safety, Account, Logout].
Desktop sidebar: 6 items, one line each. Content max-width ~1200px, list + side panel layouts.

## Verified data bugs (must be fixed first; add golden tests)
- Statement (Anil, Dec 2026): breakdown 13,153.89 + 1,384.64 + 3,115.41 = 17,653.94 but Total Earned shows 20,983.94. Difference 3,330 = Brickwork piece-work (185 sq ft).
- Muster "Earned" excludes piece-work. Muster vs Site/Settlement: Anil 17,653.94 vs 20,983.94; Deepak 15,000 vs 18,600; Irfan 22,400 vs 25,920; Suresh 16,500 vs 24,500. Totals 1,07,603.94 vs 1,26,053.94 (diff 18,450). Pappu, Ramesh, Sunita already match.
- Month-wise Dec "Net period balance" 1,17,703.94 vs visible columns 1,26,053.94 + 500 - 1,500 - 19,000 - 300 = 1,05,753.94; diff 11,950 = December opening entries not shown in any column.
- Target: ONE function `summarizeWorkerPeriod(workerId, from, to)` -> attendanceEarned, otEarned, pieceEarned, bonus, deductions, advances, paid, opening, payable. Statement, site-summary, muster, month-wise, settlements/preview must ALL use it.
- Golden tests: Anil Dec = 17,653.94 + 3,330 = 20,983.94 everywhere; Suresh muster = 24,500; muster total = site-summary total = 1,26,053.94; month-wise columns sum to Net (with opening column).

## Issue register (68 issues)

| ID | Level | Platform | Screen | Problem | Fix | Effort | Backend |
|---|---|---|---|---|---|---|---|
| GL-1 | High | Both | Poora app | Har title Hindi + English dono me ("मज़दूर सूची  Workers"). Mobile par jagah khati hai, aankh ko shor lagta hai, aur sidebar me labels 2 line ke ho jaate hain. | Single-language mode: sirf chuni hui bhasha dikhe (t() function se). English gloss sirf Settings/Help me. Toggle 44px ka, header me HI|EN. | M | B12 |
| GL-2 | Medium | Both | Dates | Date 'दिसं॰ 2026' jaisi short/mixed likhi hai; eyebrow line wrap ho jaati hai. | Ek hi formatter: Intl.DateTimeFormat('hi-IN'/'en-IN'). Hindi me poora mahina ('26 दिसंबर 2026'). Chhoti jagah par '26 दिस'. | S | - |
| GL-3 | High | Both | Colours | Green '+' aur red '−' action buttons par bhi use hue hain; red/green ka matlab (paisa) aur (khatra) mix ho gaya. | Rule: red/green SIRF balance/amount ke liye. Actions: navy (primary), orange (CTA), grey (secondary). Red sirf destructive (delete/reverse). | S | - |
| GL-4 | High | Both | Navigation | Desktop sidebar me 8 item (2-line). Mobile me 5 tab; Work, Settlement, Reports 'More' me chhupe hain. | Nayi IA: Home · Hazri(Daily/Month/Kaam) · Workers · Paisa(Ledger/Hisaab/Baaki) · More. Desktop sidebar 6 item, 1 line. | M | - |
| GL-5 | High | Mobile | Header | Mobile header me sync status / offline indicator / profile nahi hai. Offline outbox me kitna pending hai user ko pata nahi. | Header: logo · site chip · sync dot (hara/peela/laal + count) · avatar menu. Tap par outbox ka detail sheet. | M | - |
| GL-6 | Medium | Mobile | Touch targets | Language toggle, 'Show' (password), row icons ~32-36px. Dhoop me/ gande haath se mis-tap. | Minimum 44px (primary actions 48px). Spacing 8px. | S | - |
| GL-7 | Medium | Both | Wording | Ek cheez ke kai naam: मज़दूर / Workers / Mazdoor; पैसा / Paisa; देना है / Due / Baaki. | Ek glossary (Section 8) aur sab strings use se. Code me i18n keys, hard-coded text nahi. | S | - |
| GL-8 | Medium | Both | States | Loading / empty / error states ek jaise nahi dikhte (verify: screenshots me sirf happy path). | Shared components: Skeleton, EmptyState(icon+1 line+CTA), ErrorState(retry), OfflineBanner. | M | - |
| GL-9 | Low | Both | Dark mode | Dark mode sirf 2 screen me dekha; contrast (orange on navy, grey text) check nahi. | Token audit WCAG AA (4.5:1). Saari screens dark me screenshot-test. | S | - |
| AU-1 | Critical | Both | Login | 'Forgot password' hai hi nahi. OTP nahi chahiye, to password bhoolte hi owner locked-out ho sakta hai. | OTP-free recovery: owner ko 10 recovery codes (ek baar dikhte), team ke liye owner 'reset code' deta hai. Optional Google/email link. (B1) | M | B1 |
| AU-2 | Medium | Desktop | Login (desktop) | Login card screen par centre me nahi; neeche bahut khali jagah. | Card vertically + horizontally centre, max-width 420px, brand line upar. | S | - |
| AU-3 | Low | Both | Login | Password ka 'Show' bahut chhota text hai. | Eye icon button 44px, aria-label. | S | - |
| AU-4 | Medium | Both | Invite join | Invite code daalne par pata nahi chalta kis company/role ke liye join ho rahe ho. | Code daalte hi preview: 'Sharma Construction · Munshi'. Galat/expired code par saaf message. (B8) | S | B8 |
| HO-1 | High | Mobile | Home (mobile) | Site selector row + 540px ka hero card poori pehli screen kha jaata hai; asli numbers neeche. | Hero ≤ 180px: '6/7 pura · 1 baaki' + progress + 'हाज़री लगाएं'. Site selector header chip me. | M | B2 |
| HO-2 | Medium | Mobile | Home (mobile) | Hero ki eyebrow line wrap hoti hai; mahina 'दिसं॰' short. | Eyebrow me sirf site naam (1 line, ellipsis). Date alag line me poori. | S | - |
| HO-3 | Medium | Mobile | Home (mobile) | '₹3,62,388.78' card ke kinare tak ja raha hai (tight). | Mobile par paise hata do / '₹3.62 L' compact; tabular-nums + auto-shrink. | S | - |
| HO-4 | High | Both | Home | Mobile: quick actions fold ke neeche. Desktop: wahi actions sidebar me bhi hain (duplicate). | Mobile: hero ke neeche 4 icon-row (Hazri, Paisa, Kaam, Report). Desktop: hata ke 'Aaj ke kaam' list (baaki hazri, due advances). | S | - |
| HO-5 | Medium | Both | Home | 'ज़्यादा पेशगी ₹0' card jab 0 ho tab bhi jagah leta hai. | Sirf >0 par dikhao; warna 'is mahine diya ₹X' dikhao. | S | B2 |
| HO-6 | Medium | Desktop | Home | Sirf top-5 baaki dikhte hain, 'sab dekho' nahi. | 'Sab dekho' link → Workers filter 'देना है'. Desktop par top-8. | S | B3 |
| HO-7 | Low | Both | Home | 'Data safety' card home ki jagah leta hai. | More > Safety me shift; Home par sirf tab dikhe jab backup/sync problem ho. | S | - |
| HZ-1 | Critical | Mobile | Hazri (mobile) | Screenshot #23 me ek bhi mazdoor ki row nahi dikhti: navy header + progress + date + search + chips + 2-row save bar sab jagah le lete hain. Hazri ka asli kaam hi nahi ho paata. | Compact sticky top (date strip + chips ≈ 96px), save bar 1 row aur nav ki jagah le. Pehli screen par ≥3 rows. | M | - |
| HZ-2 | High | Mobile | Hazri (mobile) | Save bar 2 row ka hai aur bottom nav ke upar atka hai; scroll area aur chhota. | Dirty hone par save bar nav ko replace kare: '6 हाज़िर · ₹3,475  [सेव]'. Save ke baad nav wapas. | M | - |
| HZ-3 | High | Mobile | Hazri (mobile) | Marks 1 / 1.5 / 2 / absent ke pills chhote aur name ke saath ek hi line me thuns diye gaye. | Row 2 level: upar naam+role+rate, neeche full-width 5 equal pills (✕ · ½ · 1 · 1.5 · 2) 48px. Long-press = custom (2.5, 3). | M | - |
| HZ-4 | Medium | Both | Hazri | 'सब हाज़िर' ek tap me sab badal deta hai, undo/confirm nahi. 'कल जैसा' ka result pehle se pata nahi. | Snackbar 'सब हाज़िर किया · Undo (8s)'. 'कल जैसा' par preview count. | S | - |
| HZ-5 | High | Desktop | Hazri (desktop) | Naam aur pills ke beech bada khali gap; end me bina label ka '⋯'. | Naam ke paas role+rate; pills ek jagah; '⋯' ki jagah labelled 'और' (note, OT ghante, peshgi). | S | - |
| HZ-6 | High | Desktop | Hazri (desktop) | Fixed save bar content ke upar aa jaati hai (overlap). | Right sticky Summary panel (count, ₹, pending list, Save). Save bar hata do. | M | - |
| HZ-7 | Medium | Both | Hazri | Row par note / OT ghante / site-change inline nahi; alag jagah. | Row expand: OT ghante stepper, note, 'dusri site'. Badge dikhe jab data ho. | M | - |
| HZ-8 | Medium | Mobile | Hazri | Navy header me title ('दैनिक हाज़री रजिस्टर') + page ka title dono; ~200px waste. | Ek chhoti title bar; Daily/Month/Kaam segmented control. | S | - |
| HZ-9 | Low | Both | Hazri | Baaki (pending) mazdoor list me beech me bikhre hain. | Default sort: pending upar; toggle 'naam se'. | S | - |
| HZ-10 | Medium | Mobile | Month grid | 31-column grid mobile par sirf horizontal scroll (verify: sticky naam column). | Naam column sticky; cell tap → bottom sheet (value, note, OT). Week view default. | M | B10 |
| WK-1 | Critical | Mobile | Workers (mobile) | List me kisi mazdoor ka balance (kitna dena/lena hai) nahi dikhta. Thekedar ke liye yehi sabse zaroori number. | Row ke right me bada balance ('₹18,200 देना है' laal / 'लेना है' hara). Is mahine ke din chhote text me. | M | B3 |
| WK-2 | High | Both | Workers | Har row me 3 equal icon (edit, call, WhatsApp) — edit ko bhi call jitna weight; row tap ka kaam unclear. | Row tap = profile. Row par sirf call + WhatsApp. Edit/Archive profile ke andar. | S | - |
| WK-3 | Medium | Mobile | Workers (mobile) | '+ नया मज़दूर' button apni alag row me (aadha khali). | Header ke right me '+' ya bottom-right FAB. | S | - |
| WK-4 | Medium | Desktop | Workers (desktop) | Profile panel me activity (hazri, payments) nahi; Archive button Edit ke bagal me (galti se dab sakta); narrow panel me empty jagah. | Panel tabs: Overview · Hazri · Paisa · Hisaab. Archive 'more' menu me confirm ke saath. | M | B3 |
| WK-5 | Medium | Desktop | Workers | Bulk select nahi (sabko reminder, rate badlav). | Checkbox column + bulk bar: WhatsApp reminder, rate badlo, archive. | M | - |
| WK-6 | High | Both | Add worker | Form me category pehle; opening baaki ki direction nahi (dena/lena?); placeholder asli value jaisa dikhta; photo/ID/emergency field nahi. | Quick add: Naam · Phone · Rate (3 field). 'Aur jaankari' accordion: category, opening (dena/lena toggle), photo, ID, emergency no. | M | B9 |
| WK-7 | Medium | Both | Workers | Ek hi phone se do mazdoor ban sakte hain (verify). | Backend 409 'ye number pehle se hai: <naam>' + UI me 'wahi kholo'. | S | B9 |
| WK-8 | Low | Both | Workers | Photo / ID proof / joining date nahi. | Optional fields + photo upload (compressed), ID file private storage. | M | B9 |
| WR-1 | Medium | Desktop | Work (piece-rate) | Ek chhupa hua checkbox paise badal deta hai (kya count hoga) — label saaf nahi. | Label 'Hisaab me jodein' + preview '+₹3,330'. Toggle saaf dikhe. | S | - |
| WR-2 | Medium | Desktop | Work | Demo data mismatch; entry edit nahi; qty sirf pill me; baaki screen khali. | Entry row: worker · kaam · qty × rate = amount; edit/reverse; filters. | M | - |
| WR-3 | High | Mobile | Work (mobile) | Work/Kaam mobile ke primary nav me nahi aur More me shortcut bhi nahi. | Hazri tab ke andar 'Kaam' segment + More me shortcut. | S | - |
| PA-1 | Medium | Desktop | Paisa | Type column plain text (Pay/Adv/Ded/Bonus). | Rang+icon wale chips: Payment, Peshgi, Katauti, Bonus (neutral shades; sirf amount red/green). | S | - |
| PA-2 | Medium | Desktop | Paisa | Opening entries par bhi 'Reverse' button khulta hai. | Opening/system entries par Reverse disabled; backend 422. (B4) | S | B4 |
| PA-3 | High | Mobile | Paisa (mobile) | Ledger table hai; mobile par kaafi tang (verify — mobile screenshot nahi mila). | Card list: type chip · worker · amount · date · note; swipe actions; date-group headers. | M | B4 |
| PA-4 | Medium | Desktop | Paisa | Search/date filter/pagination nahi; list lambi hone par dikkat. | Filter bar: worker, type, date range, search. Infinite scroll / 50 per page. | M | B4 |
| PA-5 | High | Both | Paisa entry | Native select me mazdoor dhoondhna mushkil; 'Pay/Adv/Ded/Bonus' abbreviations; date/mode chips nahi. | Search wala worker picker (bottom sheet). 4 bade type chips poore naam ke saath. Date (aaj/kal/aur) + mode (Cash/UPI/Bank). | M | B4 |
| PA-6 | Medium | Both | Paisa | Entry ke baad receipt/WhatsApp share nahi. | Save ke baad snackbar 'Receipt bhejein' → WhatsApp (PDF ya link). | M | B7 |
| ST-1 | Critical | Both | Settlement | Settlement me payment karne (paisa dene) ka action hi nahi. Hisaab dikh jaata hai, par chukta karne ke liye Paisa tab par jaana padta hai. | Wizard Step 3: har mazdoor par 'अभी दें ₹X' (mode, date) → ledger entry batch me; phir lock. (B6) | L | B6 |
| ST-2 | High | Desktop | Settlement | Primary button laal hai — laal 'khatra/delete' jaisa lagta hai. | Primary navy/orange; laal sirf 'lock/reopen' jaise destructive confirm me. | S | - |
| ST-3 | Medium | Both | Settlement | Advance + Paid ek column me mile hue; 'Opening' kyon hai samajh nahi aata (Anil: ₹33,884.84 — purane mahine unpaid). | Alag columns: Earned · Opening (info icon) · Katauti · Peshgi · Paid · Payable. Opening par tap = breakdown. | M | B5 |
| ST-4 | Medium | Desktop | Settlement | Saved settlements ek line me; status/total nahi. | Cards: period, total payable, paid %, status (Draft/Locked). | S | B6 |
| ST-5 | High | Both | Settlement | Oct ka period close ho gaya jabki wages unpaid (Opening bada hai) — lock par koi warning nahi. | Lock se pehle: 'Unpaid ₹X aage badhega' confirm + carry-forward line. Reopen (owner only, audit). (B6) | M | B6 |
| RP-1 | Critical | Both | Statement | Breakdown ka jod nahi milta: 13,153.89 + 1,384.64 + 3,115.41 = 17,653.94, par 'Total Earned' 20,983.94 (fark ₹3,330 = Brickwork 185 sq ft piece-work). | Ek hi function summarizeWorkerPeriod (B5): attendance + OT + piece + bonus alag line, jod = Total. Golden test. | M | B5 |
| RP-2 | Critical | Both | Muster roll | Muster 'Earned' me piece-work nahi. Suresh: muster 16,500 vs Site/Settlement 24,500 (fark 8,000). 4 mazdoor me mismatch; total 1,07,603.94 vs 1,26,053.94. | Muster ko bhi B5 se chalao; column 'Piece' alag dikhao. | M | B5 |
| RP-3 | High | Both | Month-wise | 'Net' mismatch (₹1,17,703.94 vs dikhe columns ka jod ₹1,05,753.94; fark ₹11,950 = Dec opening entries). 'Total wages' me bonus bhi gina hua. | 'Opening/Adjustments' column add; 'Total wages' = attendance+OT+piece; bonus alag. | M | B5 |
| RP-4 | Medium | Desktop | Month-wise | 12 me se 9 mahine khaali; chart flat (Jan–Sep); zero rows. | Sirf active mahine; zero rows hide (toggle); chart me bar sirf data waale. | S | - |
| RP-5 | Medium | Desktop | Statement | Calendar 11 column; preview narrow; header generic 'HB'; balance formula dense. | Statement A4 redesign: header (company, worker, period), summary box, 7-col calendar, ledger table. | L | B7 |
| RP-6 | High | Both | PDF/Share | WhatsApp par real PDF share ka path clear nahi (wa.me sirf text le jaata hai). | Option A: Web Share API (file). Option B: expiring link /s/<token>. Dono (B7). | L | B7 |
| RP-7 | Medium | Desktop | Baaki receipt | Receipt dropdown me 'Opening' entry; toolbar khali; WhatsApp receipt nahi. | Dropdown me sirf real payments; toolbar: WhatsApp · PDF · Print. | S | B7 |
| RP-8 | High | Both | Reports | Ek hi number paanch jagah alag-alag calculate hota (statement, site-summary, muster, month-wise, settlement preview). | Root cause fix B5: ek function, ek test-suite; reports sirf formatting karein. | L | B5 |
| RP-9 | Medium | Both | Reports | Period presets/filters yaad nahi rehte. | Presets: is mahine, pichhla, FY; last choice localStorage + hz_prefs. | S | B12 |
| RP-10 | Low | Desktop | Muster / Site | Muster me 27–31 ke dots chhote mahine me bhi; dev jaisa subtitle dikhta hai. | Mahine ke din se zyada columns hide; subtitle copy final karo. | S | - |
| MO-1 | High | Mobile | More | 'लॉग आउट' sabse upar; 5 lambe cards; archive do jagah (card + list). | Profile card upar; grouped list; Logout sabse neeche; archive ek jagah. | S | - |
| MO-2 | Medium | Both | More | 'भाषा बदलें' wrap hota; Team card khali. | Language = segmented HI|EN; Team me members + invites + roles. | M | B8 |
| MO-3 | Medium | Desktop | Settings | OT multiplier / backdate limit ka unit nahi (x? din?); PIN browser prompt() se. | Unit suffix ('× rate', 'din'); PIN ke liye proper modal + hashed on server (B14). | S | B14 |
| MO-4 | Low | Both | Account | Profile / password badalna / recovery codes ka screen nahi. | More > Account: naam, phone, password, recovery codes, sessions. | M | B1 |
| MO-5 | Medium | Both | Audit | Audit log backend me hai par UI me dikhta nahi (verify). | More > Activity: kisne kab kya badla; filter by worker/user. | M | B16 |
| DT-1 | Low | Desktop | Desktop | Bade monitor par content poori chaudai me phail jaata hai. | Content max-width ~1200px; 2-column layouts (list + panel). | S | - |

## Backend changes

### B1 - Password recovery (bina OTP)
- Endpoints: `POST /auth/recovery-codes/generate (owner) · POST /auth/reset-with-code {phone, code, newPassword} · POST /org/members/:id/reset-password (owner → one-time code, 24h) · POST /auth/change-password`
- Notes: Tables: recovery_codes(user_id, code_hash, used_at) ; password_resets(user_id, code_hash, expires_at, created_by, used_at). Code hash (argon2/bcrypt), 10 codes, ek baar dikhte. 5 galat try par 15 min lockout (per phone + per IP). Reset ke baad saare refresh tokens revoke. Optional: Google-linked account se email link.

### B2 - Home overview
- Endpoints: `GET /sites/:id/overview → {today:{present,total,pending,cost}, dueTotal, advanceExcess, topDue[5], syncMeta}`
- Notes: Ek call = Home ke saare cards (abhi kai call). Cache 30s; Cache-Control private. Index (site_id, date).

### B3 - Workers list with balance
- Endpoints: `GET /workers?siteId&q&status&sort&cursor&limit=50 → rows + {balancePaise, monthDays, monthEarnedPaise, lastPaymentAt}`
- Notes: Balance ek SQL aggregate (ledger sum) se; nightly/trigger se worker_balance cache table (B15). Search by naam/phone/category.

### B4 - Transactions filters & rules
- Endpoints: `GET /transactions?workerId&type&from&to&q&cursor · PATCH body me txn_date · DELETE→reversal only`
- Notes: Opening entries (kind='opening') par reverse = 422. Cursor pagination. Zod validation: amount>0 integer paise; backdate limit server-side.

### B5 - Unified worker-period summary
- Endpoints: `Internal: summarizeWorkerPeriod(workerId, from, to) → {attendanceEarned, otEarned, pieceEarned, bonus, deductions, advances, paid, opening, payable}`
- Notes: backend/src/calc/engine.ts me ek function. Statement, site-summary, muster, monthly-overview, settlements/preview sab isi se. Golden tests (Anil Dec: 17,653.94 + 3,330 = 20,983.94). CI fail agar kisi report ka total alag aaye.

### B6 - Settlement payments & lock
- Endpoints: `POST /settlements/:id/payments [{workerId, amountPaise, mode, date}] (batch, Idempotency-Key) · POST /settlements/:id/reopen (owner) · GET /settlements/:id/sheet`
- Notes: Payment = normal ledger entry + settlement_payments link. Lock par unpaid carry-forward line. Reopen audit-logged.

### B7 - PDF share & links
- Endpoints: `POST /shares {kind, refId, expiresInDays} → {url:'/s/<token>'} · GET /s/:token (public, read-only PDF) · DELETE /shares/:id`
- Notes: Table shares(id, token_hash, kind, ref_id, org_id, expires_at, created_by, revoked_at). PDF client-side bane → upload (private bucket) → signed link. Token 128-bit random; 7 din default expiry; rate-limited. Web Share API client me.

### B8 - Invites
- Endpoints: `GET /invites/:code/preview → {org, role} (public, rate-limited) · GET /org/invites · DELETE /org/invites/:id`
- Notes: Preview par sirf org naam + role (koi PII nahi). Pending list + revoke.

### B9 - Worker fields & duplicates
- Endpoints: `POST/PATCH /workers: photoUrl, idProofUrl, emergencyPhone, joinedOn · 409 on duplicate phone in same org`
- Notes: Files private bucket, signed URL 10 min. Image compress client-side (≤300KB).

### B10 - Month grid
- Endpoints: `GET /attendance/grid?siteId&month → {workers:[{id,name,days:{1:1,2:1.5,…}}]} + per-entry earnedPaise`
- Notes: Light payload (sirf numbers). ETag.

### B11 - Delta sync
- Endpoints: `GET /sync/pull?since=<cursor> → changed workers/attendance/txns · POST /sync/push (sedha)`
- Notes: updated_at + soft-delete tombstones. Client IndexedDB (Dexie) ko cache karta hai.

### B12 - Preferences
- Endpoints: `PATCH /me/preferences {lang:'hi'|'en', theme, defaultSiteId}`
- Notes: Device change par bhi bhasha yaad. localStorage fallback.

### B13 - Retention safety
- Endpoints: `Job: delete se pehle carry-forward opening entry likhna; export-before-delete link owner ko`
- Notes: 2-saal auto hard-delete se balances galat na ho. Legal check pending: sirf overtime-register ka 1 saal rule verify hua; baaki records ke liye CA/labour-consultant se confirm karein.

### B14 - Security hardening
- Endpoints: `Rate limits (auth, share, invite) · PIN server-side hash · refresh-token reuse detection · CSP / helmet headers`
- Notes: PIN abhi browser prompt() se — server verify + lockout. Reuse detection: purana refresh token dobara aaye to family revoke.

### B15 - Indexes & performance
- Endpoints: `Indexes: txns(org_id, worker_id, txn_date), attendance(site_id, date), workers(org_id, status) · worker_balance cache`
- Notes: Supabase region India (Mumbai) check — latency. Slow query log.

### B16 - Audit viewer
- Endpoints: `GET /audit?userId&entity&from&to&cursor`
- Notes: Read-only, owner/accountant. Mobile 'Activity' screen.

## Phases

### Phase 0 - Correctness + quick wins (3-4 din)
- [ ] RP-1, RP-2, RP-3, RP-8: B5 unified summary + golden tests (sabse pehle — paisa galat dikhna sabse bada risk)
- [ ] HO-2, HO-3, GL-2: date/amount formatting
- [ ] GL-3: colour rule
- [ ] WK-7: duplicate phone 409
- [ ] HZ-6: overlap fix (temporary padding)
- [ ] RP-10, DT-1, AU-3, PA-2
- Done when: Teeno reports me har mazdoor ka Earned same. Golden test CI me green.

### Phase 1 - Mobile core + navigation (8-10 din)
- [ ] GL-1 single-language i18n (t(), Intl)
- [ ] GL-4/GL-5 nayi IA + header (sync dot, avatar)
- [ ] HZ-1/2/3/8/9 Hazri mobile redesign
- [ ] WK-1/2/3 Workers list with balance (B3)
- [ ] HO-1/4/5 Home compact (B2)
- [ ] MO-1/2 More regroup
- [ ] GL-6 touch targets, WR-3
- Done when: Hazri screen par ≥3 rows dikhe; ek haath se 7 mazdoor ki hazri <60 sec; Workers list me balance.

### Phase 2 - Money flows (8-10 din)
- [ ] PA-1/3/4/5 Paisa cards + entry sheet (B4)
- [ ] ST-1/2/3/4/5 Settlement wizard (B6)
- [ ] WK-6 quick-add + B9
- [ ] PA-6 receipt hook
- [ ] B13 retention safety
- Done when: Settlement se hi payment ho kar lock ho; unpaid carry-forward line dikhe.

### Phase 3 - Reports, PDF/WhatsApp, recovery (8-10 din)
- [ ] RP-5/6/7/9 Statement redesign + share (B7)
- [ ] AU-1/4 Recovery + invite preview (B1, B8)
- [ ] MO-4/5 Account + Activity (B16)
- [ ] GL-7/8/9 glossary, states, dark-mode audit
- Done when: WhatsApp par worker ka PDF/link 3 tap me. Password bhoolne par owner recover kar sake.

### Phase 4 - Desktop polish + performance (5-6 din)
- [ ] HZ-5/6 Desktop Hazri summary panel + keyboard
- [ ] WK-4/5 profile tabs + bulk
- [ ] HO-6, DT-1 desktop home
- [ ] Cache: TanStack Query + IndexedDB (B11), B14, B15
- Done when: Desktop par 30 mazdoor ki hazri keyboard se; Lighthouse perf ≥ 90 (mobile).

### Phase 5 - Options (aapke faisle ke baad) (-)
- [ ] Play Store: PWA + Trusted Web Activity
- [ ] Voice entry, photo-attendance (research)
- [ ] Multi-site dashboard for owner
- Done when: -

## Glossary (use these words everywhere)

| Hindi | Roman | English |
|---|---|---|
| हाज़री | Hazri | Attendance |
| मज़दूर | Mazdoor | Worker |
| देना है | Dena hai | Payable (aapko dena hai) |
| लेना है | Lena hai | Receivable (mazdoor se lena) |
| पेशगी | Peshgi | Advance |
| भुगतान | Bhugtan | Payment |
| कटौती | Katauti | Deduction |
| काम (ठेका) | Kaam | Piece-rate work |
| हिसाब बंद | Hisaab band | Settlement / Close & lock |
| बाकी | Baaki | Balance due |
| ओवरटाइम | OT | Overtime |
| मुंशी | Munshi | Munshi (role) |

## Decisions still open (ask the owner before building)
1. Play Store app? Recommended: PWA + Trusted Web Activity (later).
2. WhatsApp share: file (Web Share API) + expiring link fallback (recommended: both).
3. Default language: Hindi (ask at signup).
4. Allow owner to reopen a locked settlement? Recommended: yes, owner only, audited.
5. Retention: currently 2-year auto-delete; recommended 3+ years with export; legal check pending.
