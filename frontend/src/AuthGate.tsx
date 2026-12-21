import { useState } from 'react'
import type { FormEvent } from 'react'
import { Action, Bilingual, card, copyAt, field } from './HazriControls'
import type { Copy } from './hazri-data'
import { apiFetch, setTokens } from './lib/api'

export interface RolePermissions {
  canMarkAttendance: boolean
  canViewRatesAndBalances: boolean
  canAddWorker: boolean
  canRecordMoney: boolean
  canEditLockedEntries: boolean
  canManageSettlements: boolean
  canGenerateReports: boolean
  canSoftDelete: boolean
  canManageUsersAndSites: boolean
  canViewAudit: boolean
  canLockAttendanceDay: boolean
}

export interface SessionInfo {
  user: { id: string; name: string; email?: string | null; phone_e164?: string | null }
  orgId: string
  orgName: string
  role: 'owner' | 'munshi' | 'accountant'
  permissions: RolePermissions
}

type Mode = 'login' | 'register' | 'invite'

export default function AuthGate({
  en,
  onToggleLang,
  onAuthenticated,
}: {
  en: boolean
  onToggleLang: () => void
  onAuthenticated: (session: SessionInfo) => void
}) {
  const [mode, setMode] = useState<Mode>(() => {
    const code = new URLSearchParams(window.location.search).get('code')
    return code ? 'invite' : 'login'
  })
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [orgName, setOrgName] = useState('')
  const [inviteCode, setInviteCode] = useState(() => new URLSearchParams(window.location.search).get('code') ?? '')
  const [showPwd, setShowPwd] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const t = (c: Copy) => copyAt(en, c)

  const finishAuth = async (access: string, refresh: string) => {
    setTokens(access, refresh)
    const me = await apiFetch<any>('/me')
    const currentOrg = me.organizations?.find((o: any) => o.id === me.current_org_id)
    onAuthenticated({
      user: me.user,
      orgId: me.current_org_id,
      orgName: currentOrg?.name ?? 'HazriBook',
      role: me.role,
      permissions: me.permissions,
    })
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'login') {
        const res = await apiFetch<any>('/auth/login', {
          method: 'POST',
          skipAuth: true,
          body: { identifier: identifier.trim(), password, platform: 'web', device_name: 'HazriBook Web' },
        })
        await finishAuth(res.access_token, res.refresh_token)
      } else if (mode === 'register') {
        const res = await apiFetch<any>('/auth/register', {
          method: 'POST',
          skipAuth: true,
          body: {
            name: name.trim(),
            phone: phone.trim() || undefined,
            email: email.trim() || undefined,
            password,
            org_name: orgName.trim() || undefined,
            language: en ? 'en' : 'hi',
            platform: 'web',
            device_name: 'HazriBook Web',
          },
        })
        await finishAuth(res.access_token, res.refresh_token)
      } else {
        const res = await apiFetch<any>('/auth/join-invite', {
          method: 'POST',
          skipAuth: true,
          body: {
            invite_code: inviteCode.trim().toUpperCase(),
            name: name.trim(),
            phone: phone.trim() || undefined,
            email: email.trim() || undefined,
            password,
            platform: 'web',
            device_name: 'HazriBook Web',
          },
        })
        await finishAuth(res.access_token, res.refresh_token)
      }
    } catch (err: any) {
      setError(err?.message ?? (en ? 'Could not sign in. Please try again.' : 'लॉगिन नहीं हो पाया। कृपया दोबारा कोशिश करें।'))
    } finally {
      setBusy(false)
    }
  }

  const fillDemo = () => {
    setMode('login')
    setIdentifier('owner@sharmaconstruction.in')
    setPassword('password123')
    setError('')
  }

  return (
    <div className="min-h-screen bg-paper px-4 py-8 text-ink sm:py-12">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-card lg:grid-cols-[1.05fr_1fr]">
        {/* Left Blueprint Brand Panel */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-navy p-7 text-white sm:p-10">
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-20" viewBox="0 0 400 500" fill="none">
            <defs>
              <pattern id="auth-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M24 0H0v24" stroke="#b0c6e2" strokeOpacity=".45" />
              </pattern>
            </defs>
            <path fill="url(#auth-grid)" d="M0 0h400v500H0z" />
            <g stroke="#f28c28" strokeWidth="1.5">
              <path d="M80 390l120 30 130-45-120-25zM110 380V260l90-24 90 18v116" />
              <circle cx="200" cy="236" r="4" fill="#f28c28" />
            </g>
          </svg>
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-2xl bg-safety text-xl font-black text-[#1e1206]">H</span>
              <div>
                <div className="text-2xl leading-none font-extrabold tracking-tight">HazriBook<span className="text-safety">.</span></div>
                <div className="mt-1 text-xs font-semibold text-[#cde0f7]">₹0 LIFETIME FREE · NO OTP</div>
              </div>
            </div>
            <button type="button" onClick={onToggleLang} className="min-h-10 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20">
              {en ? 'EN / हिंदी' : 'हिंदी / EN'}
            </button>
          </div>

          <div className="relative z-10 my-8 space-y-3">
            <h1 className="text-3xl leading-tight font-extrabold sm:text-[38px]">
              {t(['हाज़री भी, हिसाब भी — एक जगह', 'Hazri & Hisaab, together'])}
            </h1>
            <p className="max-w-md text-base text-[#dce9fa]">
              {t([
                'SMS OTP के बिना पूरा ठेकेदार खाता। पासवर्ड या 6-अंक WhatsApp इनवाइट कोड से अपनी साइट टीम को जोड़ें।',
                'Full contractor payroll with zero SMS OTP cost. Sign in with password or join your site team via a 6-character WhatsApp invite code.',
              ])}
            </p>
            <ul className="grid gap-2 pt-3 text-sm font-semibold text-[#e7f1fd]">
              <li>✓ {t(['1-टैप हाज़री (0 · 0.5 · 1 · 1.5 · 2)', '1-tap Hazri (0 · 0.5 · 1 · 1.5 · 2)'])}</li>
              <li>✓ {t(['सही पैसे का हिसाब (Integer paise ledger)', 'Append-only money ledger (paise exact)'])}</li>
              <li>✓ {t(['PDF स्टेटमेंट और WhatsApp शेयर', 'Print-ready PDF & WhatsApp statements'])}</li>
              <li>✓ {t(['ऑफ़लाइन सपोर्ट + मुंशी इनवाइट कोड', 'Offline-first sync + Munshi invite codes'])}</li>
            </ul>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2 text-xs text-[#bdd2eb]">
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1">PostgreSQL / Supabase</span>
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1">JWT + Refresh Rotation</span>
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1">Zero Paid APIs</span>
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="flex flex-col justify-center p-6 sm:p-10">
          <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-soft p-1" role="tablist">
            {([
              ['login', ['लॉगिन', 'Sign In']],
              ['register', ['नया खाता', 'Register']],
              ['invite', ['इनवाइट कोड', 'Invite Code']],
            ] as const).map(([m, label]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => { setMode(m); setError('') }}
                className={`min-h-11 rounded-lg px-2 text-sm font-bold transition ${
                  mode === m ? 'bg-surface text-primary shadow-card' : 'text-muted hover:text-primary'
                }`}
              >
                {t(label)}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'login' && (
              <>
                <h2 className="text-2xl font-extrabold text-primary">
                  <Bilingual text={['अपने खाते में लॉगिन करें', 'Welcome back']} en={en} />
                </h2>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['मोबाइल नंबर या ईमेल', 'Mobile number or Email'])}
                  <input
                    className={field}
                    value={identifier}
                    onChange={e => setIdentifier(e.target.value)}
                    placeholder="9800000001 / owner@sharmaconstruction.in"
                    autoComplete="username"
                    required
                  />
                </label>
              </>
            )}

            {mode === 'register' && (
              <>
                <h2 className="text-2xl font-extrabold text-primary">
                  <Bilingual text={['नया ठेकेदार खाता बनाएँ', 'Create Owner Account']} en={en} />
                </h2>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['आपका नाम', 'Your Name'])}
                  <input className={field} value={name} onChange={e => setName(e.target.value)} placeholder="Rajesh Sharma" required />
                </label>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['बिज़नेस / कंपनी नाम', 'Business Name'])}
                  <input className={field} value={orgName} onChange={e => setOrgName(e.target.value)} placeholder="Sharma Construction" />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm font-semibold">
                    {t(['मोबाइल (+91)', 'Mobile (+91)'])}
                    <input className={field} value={phone} onChange={e => setPhone(e.target.value)} placeholder="9876543210" />
                  </label>
                  <label className="grid gap-1 text-sm font-semibold">
                    {t(['ईमेल (वैकल्पिक)', 'Email (optional)'])}
                    <input className={field} type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.in" />
                  </label>
                </div>
              </>
            )}

            {mode === 'invite' && (
              <>
                <h2 className="text-2xl font-extrabold text-primary">
                  <Bilingual text={['टीम कोड से जुड़ें (बिना OTP)', 'Join Team with Code']} en={en} />
                </h2>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['6-अंक WhatsApp इनवाइट कोड', '6-char WhatsApp Invite Code'])}
                  <input
                    className={`${field} uppercase tracking-[0.2em] font-extrabold`}
                    value={inviteCode}
                    onChange={e => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="GV9K4P"
                    maxLength={8}
                    required
                  />
                </label>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['आपका नाम', 'Your Name'])}
                  <input className={field} value={name} onChange={e => setName(e.target.value)} placeholder="Vikram Singh" required />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm font-semibold">
                    {t(['मोबाइल (+91)', 'Mobile (+91)'])}
                    <input className={field} value={phone} onChange={e => setPhone(e.target.value)} placeholder="9876543210" />
                  </label>
                  <label className="grid gap-1 text-sm font-semibold">
                    {t(['ईमेल (वैकल्पिक)', 'Email (optional)'])}
                    <input className={field} type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="munshi@site.in" />
                  </label>
                </div>
              </>
            )}

            <label className="grid gap-1 text-sm font-semibold">
              {t(['पासवर्ड', 'Password'])}
              <div className="relative">
                <input
                  className={`${field} pr-16`}
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={mode === 'login' ? 1 : 6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute inset-y-0 right-2 my-auto h-8 rounded-lg px-2 text-xs font-bold text-primary hover:bg-soft"
                >
                  {showPwd ? (en ? 'Hide' : 'छिपाएँ') : (en ? 'Show' : 'देखें')}
                </button>
              </div>
            </label>

            {error && (
              <div role="alert" className="rounded-xl border border-due/30 bg-[#ffefed] px-3.5 py-2.5 text-sm font-semibold text-due">
                {error}
              </div>
            )}

            <Action type="submit" disabled={busy}>
              {busy
                ? t(['कृपया प्रतीक्षा करें…', 'Please wait…'])
                : mode === 'login'
                ? t(['लॉगिन करें', 'Sign In'])
                : mode === 'register'
                ? t(['खाता बनाएँ', 'Create Account'])
                : t(['टीम में जुड़ें', 'Join Team'])}
            </Action>
          </form>

          {/* One-click Dev Demo Hint */}
          {mode === 'login' && (
            <div className={`${card} mt-5 flex flex-wrap items-center justify-between gap-2 bg-paper p-3.5 text-xs`}>
              <div>
                <div className="font-bold text-primary">{t(['डेमो अकाउंट (लोकल टेस्टिंग)', 'Local Demo Owner'])}</div>
                <div className="text-muted">9800000001 / owner@sharmaconstruction.in · <code>password123</code></div>
              </div>
              <button
                type="button"
                onClick={fillDemo}
                className="min-h-9 rounded-lg border border-navy bg-surface px-3 font-bold text-primary hover:bg-soft"
              >
                {t(['डेमो भरें', 'Fill Demo'])}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
