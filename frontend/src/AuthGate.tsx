import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Action, Bilingual, copyAt, field } from './HazriControls'
import { ActionSpinner } from './Loaders'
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
  hasAppPin?: boolean
}

type Mode = 'login' | 'register' | 'invite' | 'recover'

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
  const [invitePreview, setInvitePreview] = useState<{ org_name: string; role: string } | null>(null)
  const [invitePreviewErr, setInvitePreviewErr] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [resetDone, setResetDone] = useState(false)
  const [showPwd, setShowPwd] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const t = (c: Copy) => copyAt(en, c)

  // AU-4: Live invite code preview (no PII — org name + role only)
  useEffect(() => {
    if (mode !== 'invite') return
    const clean = inviteCode.trim().toUpperCase()
    if (clean.length < 6) {
      setInvitePreview(null)
      setInvitePreviewErr('')
      return
    }
    let cancelled = false
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiFetch<{ org_name: string; role: string }>(`/invites/${encodeURIComponent(clean)}/preview`, { skipAuth: true })
        if (!cancelled) { setInvitePreview(res); setInvitePreviewErr('') }
      } catch (err: any) {
        if (!cancelled) { setInvitePreview(null); setInvitePreviewErr(err?.message ?? (en ? 'Invalid or expired code' : 'कोड गलत या समाप्त हो चुका है')) }
      }
    }, 300)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [inviteCode, mode, en])

  const finishAuth = async (access: string, refresh: string) => {
    setTokens(access, refresh, true)
    const me = await apiFetch<any>('/me')
    const currentOrg = me.organizations?.find((o: any) => o.id === me.current_org_id)
    onAuthenticated({
      user: me.user,
      orgId: me.current_org_id,
      orgName: currentOrg?.name ?? 'HazriBook',
      role: me.role,
      permissions: me.permissions,
      hasAppPin: Boolean(me.has_app_pin),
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
      } else if (mode === 'recover') {
        await apiFetch('/auth/reset-with-code', {
          method: 'POST',
          skipAuth: true,
          body: { identifier: identifier.trim(), code: recoveryCode.trim(), new_password: password },
        })
        setResetDone(true)
        setRecoveryCode('')
        setPassword('')
        setMode('login')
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

  return (
    <div className="grid min-h-screen place-items-center bg-paper px-4 py-6 text-ink">
      <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-card lg:grid-cols-[1.05fr_1fr]">
        {/* Left Blueprint Brand Panel (compact on mobile so Sign In fits above fold!) */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-navy px-5 py-4 text-white lg:p-10">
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
                <div className="mt-1 text-xs font-semibold text-[#cde0f7]">{t(['डिजिटल साइट रजिस्टर', 'DIGITAL SITE REGISTER'])}</div>
              </div>
            </div>
            <button type="button" onClick={onToggleLang} className="min-h-10 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20">
              {en ? 'EN / हिंदी' : 'हिंदी / EN'}
            </button>
          </div>

          <div className="relative z-10 my-8 hidden space-y-3 lg:block">
            <h1 className="text-3xl leading-tight font-extrabold sm:text-[38px]">
              {t(['हाज़री भी, हिसाब भी — एक जगह', 'Hazri & Hisaab, together'])}
            </h1>
            <p className="max-w-md text-base text-[#dce9fa]">
              {t([
                'रोज़ की हाज़री, मज़दूरों का हिसाब, पेशगी और भुगतान — सब कुछ अपने फ़ोन और कंप्यूटर पर आसानी से सँभालें।',
                'Manage daily attendance, worker wages, advances, and settlements across all your sites — simple, accurate, and always backed up.',
              ])}
            </p>
            <ul className="grid gap-2 pt-3 text-sm font-semibold text-[#e7f1fd]">
              <li>✓ {t(['1-टैप में रोज़ की हाज़री (0 · 0.5 · 1 · 1.5 · 2)', '1-tap daily attendance (0 · 0.5 · 1 · 1.5 · 2)'])}</li>
              <li>✓ {t(['पेशगी, भुगतान और बाकी का सटीक हिसाब', 'Accurate wage, advance & balance tracking'])}</li>
              <li>✓ {t(['प्रिंट PDF स्टेटमेंट और WhatsApp शेयर', 'Print-ready PDF & WhatsApp statements'])}</li>
              <li>✓ {t(['मुंशी और अकाउंटेंट को एक कोड से जोड़ें', 'Invite your munshi & accountant in seconds'])}</li>
            </ul>
          </div>

          <div className="relative z-10 hidden flex-wrap items-center gap-2 text-xs text-[#bdd2eb] lg:flex">
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1">{t(['सुरक्षित क्लाउड बैकअप', 'Secure Cloud Backup'])}</span>
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1">{t(['मोबाइल और कंप्यूटर', 'Mobile & Desktop'])}</span>
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1">हिंदी + English</span>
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
                className={`min-h-11 rounded-lg px-2 text-xs font-bold whitespace-nowrap transition sm:text-sm ${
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
                    placeholder="9876543210 or email"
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
                  <Bilingual text={['इनवाइट कोड से जुड़ें', 'Join Your Team']} en={en} />
                </h2>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['6-अंक WhatsApp इनवाइट कोड', '6-char WhatsApp Invite Code'])}
                  <input
                    className={`${field} uppercase tracking-[0.2em] font-extrabold`}
                    value={inviteCode}
                    onChange={e => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="GV9K4P"
                    autoComplete="one-time-code"
                    maxLength={8}
                    required
                  />
                </label>
                {invitePreview && (
                  <div className="rounded-xl border border-[#b9d9bd] bg-[#eaf5e9] px-3.5 py-2 text-xs font-bold text-[#1e5624]">
                    ✓ {t(['जुड़ रहे हैं:', 'Joining:'])} {invitePreview.org_name} · <span className="uppercase">{invitePreview.role}</span>
                  </div>
                )}
                {invitePreviewErr && (
                  <div className="rounded-xl border border-due/30 bg-[#ffefed] px-3.5 py-2 text-xs font-bold text-due">
                    {invitePreviewErr}
                  </div>
                )}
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

            {mode === 'recover' && (
              <>
                <h2 className="text-2xl font-extrabold text-primary">
                  {t(['रिकवरी कोड से पासवर्ड बदलें', 'Reset with Recovery Code'])}
                </h2>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['मोबाइल नंबर या ईमेल', 'Mobile number or Email'])}
                  <input className={field} value={identifier} onChange={e => setIdentifier(e.target.value)} placeholder="9876543210" required />
                </label>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['रिकवरी कोड (XXXX-XXXX)', 'Recovery Code (XXXX-XXXX)'])}
                  <input className={`${field} uppercase tracking-[0.14em] font-extrabold`} value={recoveryCode} onChange={e => setRecoveryCode(e.target.value.toUpperCase())} placeholder="AB23-CD45" autoComplete="one-time-code" required />
                </label>
              </>
            )}

            <label className="grid gap-1 text-sm font-semibold">
              {mode === 'recover' ? t(['नया पासवर्ड', 'New Password']) : t(['पासवर्ड', 'Password'])}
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
                  aria-label={showPwd ? (en ? 'Hide password' : 'पासवर्ड छिपाएँ') : (en ? 'Show password' : 'पासवर्ड दिखाएँ')}
                  className="absolute inset-y-0 right-1 my-auto grid size-11 place-items-center rounded-lg text-primary hover:bg-soft"
                >
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="2.5" />
                    {showPwd && <path d="m4 3 16 18" />}
                  </svg>
                </button>
              </div>
            </label>

            {resetDone && (
              <div role="status" className="rounded-xl border border-[#b9d9bd] bg-[#eaf5e9] px-3.5 py-2.5 text-sm font-semibold text-[#1e5624]">
                {t(['पासवर्ड बदल गया! नए पासवर्ड से लॉगिन करें।', 'Password updated! Sign in with your new password.'])}
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-xl border border-due/30 bg-[#ffefed] px-3.5 py-2.5 text-sm font-semibold text-due">
                {error}
              </div>
            )}

            <Action type="submit" disabled={busy}>
              {busy ? (
                <span className="inline-flex items-center gap-2">
                  <ActionSpinner />
                  {t(['कृपया प्रतीक्षा करें…', 'Please wait…'])}
                </span>
              ) : mode === 'login'
                ? t(['लॉगिन करें', 'Sign In'])
                : mode === 'register'
                ? t(['खाता बनाएँ', 'Create Account'])
                : mode === 'recover'
                ? t(['पासवर्ड रीसेट करें', 'Reset Password'])
                : t(['टीम में जुड़ें', 'Join Team'])}
            </Action>

            {mode === 'login' && (
              <button
                type="button"
                onClick={() => { setMode('recover'); setError(''); setResetDone(false) }}
                className="min-h-11 w-full text-center text-xs font-bold text-primary underline hover:text-navy"
              >
                {t(['पासवर्ड भूल गए? रिकवरी कोड से रीसेट करें', 'Forgot password? Reset with recovery code'])}
              </button>
            )}
            {mode === 'recover' && (
              <button
                type="button"
                onClick={() => { setMode('login'); setError('') }}
                className="min-h-11 w-full text-center text-xs font-bold text-muted underline"
              >
                {t(['लॉगिन पर वापस जाएं', 'Back to Sign In'])}
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  )
}
