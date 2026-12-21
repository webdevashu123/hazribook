import { useState } from 'react'
import { Action, Bilingual, card, copyAt, Empty, field, Offline, SyncBadge } from './HazriControls'
import { business, money, sampleDate, sites, staff } from './hazri-data'
import type { Copy } from './hazri-data'
import { HomeIcon } from './MobileHome'

const demoInvite = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)]
  return out
}

export default function MobileReportsSettings({
  en,
  initialScreen = 'reports',
  onLanguage,
}: {
  en: boolean
  initialScreen?: 'reports' | 'preview' | 'shareStates' | 'more' | 'settings' | 'team' | 'sync' | 'states'
  onLanguage?: (val: boolean) => void
}) {
  const [screen, setScreen] = useState(initialScreen)
  const [waMsg, setWaMsg] = useState(
    `Ramesh ji, Dec 2026 ka hisaab\nHazri: 25.5 din\nKamayi: ₹15,300\nBonus: +₹500\nPaid / Advance: -₹10,000\nDeduction: -₹200\nBaaki (Dena hai): ₹5,600\nPDF attached.`
  )
  const [shareState, setShareState] = useState<'generating' | 'fallback' | 'success'>('success')
  const [otMult, setOtMult] = useState('2')
  const [divisor, setDivisor] = useState<'26' | '30' | 'actual'>('26')
  const [backdate, setBackdate] = useState('2')
  const [pinOn, setPinOn] = useState(true)
  const [inviteRole, setInviteRole] = useState<'Munshi' | 'Accountant'>('Munshi')
  const [inviteCode, setInviteCode] = useState('GV9K4P')
  const [activeState, setActiveState] = useState<'skeleton' | 'empty' | 'offline' | 'error' | 'perm' | 'expired' | 'update' | 'pin' | 'storage'>('pin')
  const t = (c: Copy) => copyAt(en, c)

  const navItems: { id: typeof screen; label: Copy }[] = [
    { id: 'reports', label: ['16 रिपोर्ट होम', '16 Reports Home'] },
    { id: 'preview', label: ['17 PDF + WhatsApp', '17 Preview & WA'] },
    { id: 'shareStates', label: ['18 शेयर स्टेट्स', '18 Share States'] },
    { id: 'more', label: ['19 और टैब', '19 More Tab'] },
    { id: 'settings', label: ['20 सेटिंग्स', '20 Settings'] },
    { id: 'team', label: ['21 टीम (No OTP)', '21 Team Invite'] },
    { id: 'sync', label: ['22 सिंक/बैकअप', '22 Sync & Backup'] },
    { id: 'states', label: ['23 स्टेट पैक', '23 State Pack'] },
  ]

  const inviteMsg = `Namaste, aapko "${t(business)}" HazriBook team me ${inviteRole} role se joda gaya hai.\nInvite Code: ${inviteCode}\nJoin link: https://hazribook.app/join?code=${inviteCode}\n(OTP ki zarurat nahi.)`

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_248px]">
      <div className="rounded-xl border border-line bg-soft p-2 sm:p-4">
        <div data-theme="light" className="relative mx-auto flex h-[min(800px,85dvh)] min-h-[520px] w-full max-w-[360px] flex-col overflow-hidden rounded-[20px] border border-[#dfdcd5] bg-paper text-ink shadow-card sm:h-[800px]">
          <header className="flex shrink-0 items-center gap-2 border-b border-line bg-surface px-3 py-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-navy text-white"><HomeIcon name="report" size={20} /></span>
            <h2 className="min-w-0 flex-1 truncate text-lg font-bold text-primary">{t(navItems.find(n => n.id === screen)?.label ?? navItems[0].label)}</h2>
          </header>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
            {/* 16 REPORTS HOME */}
            {screen === 'reports' && (
              <div className="space-y-2">
                {([
                  [['मज़दूर स्टेटमेंट', 'Worker statement'], ['हाज़री, काम, पैसा, बाकी', 'A4 1–2 pages']],
                  [['साइट सारांश', 'Site summary'], ['कुल यूनिट और खर्च', 'Labour cost per site']],
                  [['मस्टर रोल', 'Muster roll'], ['महीने का पूरा ग्रिड', 'Landscape A4']],
                  [['बकाया सूची', 'Outstanding report'], ['किसे देना, किससे लेना', 'All workers']],
                  [['भुगतान रसीद', 'Payment receipt'], ['हस्ताक्षर सहित', 'Half-page A4']],
                ] as const).map(([title, sub]) => (
                  <button key={title[1]} type="button" onClick={() => setScreen('preview')} className={`${card} flex w-full items-center gap-3 p-3.5 text-left hover:bg-soft`}>
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#edf2fa] text-navy"><HomeIcon name="report" size={22} /></span>
                    <div className="min-w-0 flex-1"><div className="font-bold text-primary">{t(title)}</div><div className="text-xs text-muted">{t(sub)}</div></div>
                    <span className="text-primary">→</span>
                  </button>
                ))}
              </div>
            )}

            {/* 17 STATEMENT PREVIEW */}
            {screen === 'preview' && (
              <>
                <div className={`${card} space-y-2 bg-white p-3 text-xs`}>
                  <div className="flex justify-between border-b-2 border-navy pb-2">
                    <div><strong className="text-sm text-navy">{t(business)}</strong><div className="text-muted">{t(sites[0])}</div></div>
                    <div className="text-right"><strong>{t(staff[0].name)}</strong><div className="text-muted">Dec 2026</div></div>
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-center font-bold tabular-nums">
                    <div className="rounded bg-[#eaf5e9] p-1.5 text-credit">25.5<div className="font-normal">Units</div></div>
                    <div className="rounded bg-soft p-1.5 text-primary">₹15,300<div className="font-normal">Kamayi</div></div>
                    <div className="rounded bg-[#ffefed] p-1.5 text-due">₹5,600<div className="font-normal">Baaki</div></div>
                  </div>
                  <p className="text-muted">Bonus +₹500 · Paid/Adv −₹10,000 · Deduction −₹200</p>
                </div>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['WhatsApp संदेश (बदल सकते हैं)', 'Editable WhatsApp message'])}
                  <textarea className={`${field} py-2 text-xs`} rows={7} value={waMsg} onChange={e => setWaMsg(e.target.value)} />
                </label>
                <a href={`https://wa.me/919811100001?text=${encodeURIComponent(waMsg)}`} target="_blank" rel="noreferrer" className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-[#1b7e3e] font-bold text-white hover:bg-[#146330]">
                  WhatsApp par bhejein
                </a>
                <div className="grid grid-cols-2 gap-2">
                  <Action kind="secondary" onClick={() => setScreen('shareStates')}>{t(['अन्य ऐप', 'Other apps'])}</Action>
                  <Action kind="secondary" onClick={() => window.print()}>{t(['PDF सेव', 'Save PDF'])}</Action>
                </div>
              </>
            )}

            {/* 18 SHARE STATES */}
            {screen === 'shareStates' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-soft p-1">
                  {(['generating', 'fallback', 'success'] as const).map(st => (
                    <button key={st} type="button" onClick={() => setShareState(st)} className={`min-h-10 rounded-lg text-xs font-bold capitalize ${shareState === st ? 'bg-navy text-white' : 'text-primary'}`}>{st}</button>
                  ))}
                </div>
                {shareState === 'generating' && (
                  <div className={`${card} space-y-3 p-5 text-center`}>
                    <div className="mx-auto size-10 animate-spin rounded-full border-4 border-soft border-t-navy" />
                    <strong>{t(['PDF बन रही है…', 'Generating PDF…'])}</strong>
                    <p className="text-xs text-muted">Under 5 seconds, offline safe</p>
                  </div>
                )}
                {shareState === 'fallback' && (
                  <div className={`${card} space-y-3 p-4`}>
                    <div className="rounded-xl bg-[#fff3df] p-3 text-sm font-semibold text-[#633e0c]">
                      {t(['WhatsApp नहीं मिला — सामान्य शेयर विकल्प खुला है।', 'WhatsApp not installed — using Android share sheet fallback.'])}
                    </div>
                    <Action kind="secondary">Share via Email / Telegram / Drive</Action>
                  </div>
                )}
                {shareState === 'success' && (
                  <div className={`${card} space-y-2 p-5 text-center`}>
                    <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#eaf5e9] text-2xl font-bold text-credit">✓</span>
                    <strong>{t(['WhatsApp पर भेजने के लिए तैयार!', 'Ready in WhatsApp!'])}</strong>
                    <p className="text-xs text-muted">Ramesh_Kumar_Dec-2026_Hazri.pdf (142 KB)</p>
                  </div>
                )}
              </div>
            )}

            {/* 19 MORE TAB */}
            {screen === 'more' && (
              <div className={`${card} divide-y divide-line`}>
                {([
                  ['Sites', ['साइट प्रबंधन', 'Sites'], () => setScreen('settings')],
                  ['Team', ['टीम (बिना OTP)', 'Team & Invites'], () => setScreen('team')],
                  ['Settings', ['सेटिंग्स', 'Business Settings'], () => setScreen('settings')],
                  ['Sync', ['सिंक और बैकअप', 'Sync & Backup'], () => setScreen('sync')],
                  ['States', ['स्टेट पैक', 'UI States Pack'], () => setScreen('states')],
                  ['Lang', [en ? 'भाषा: हिंदी करें' : 'Switch to English', en ? 'Switch to Hindi' : 'Language: EN'], () => onLanguage?.(!en)],
                ] as const).map(([key, lbl, act]) => (
                  <button key={key} type="button" onClick={act} className="flex min-h-14 w-full items-center justify-between px-4 text-left font-semibold text-primary hover:bg-soft">
                    <Bilingual text={lbl} en={en} />
                    <span>→</span>
                  </button>
                ))}
              </div>
            )}

            {/* 20 SETTINGS */}
            {screen === 'settings' && (
              <div className={`${card} space-y-3 p-4`}>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['ओवरटाइम गुणांक (Default 2x)', 'OT Multiplier'])}
                  <input className={field} type="number" step="0.5" value={otMult} onChange={e => setOtMult(e.target.value)} />
                </label>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['मासिक भागफल (Monthly Divisor)', 'Monthly Divisor'])}
                  <select className={field} value={divisor} onChange={e => setDivisor(e.target.value as any)}>
                    <option value="26">26 working days</option>
                    <option value="30">30 days</option>
                    <option value="actual">Actual month days</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['मुंशी पिछली तारीख़ सीमा (दिन)', 'Munshi Backdate Limit (days)'])}
                  <input className={field} type="number" value={backdate} onChange={e => setBackdate(e.target.value)} />
                </label>
                <button type="button" onClick={() => setPinOn(!pinOn)} className="flex min-h-12 w-full items-center justify-between rounded-xl border border-line px-3 font-semibold">
                  <span>{t(['4-अंक ऐप लॉक PIN', '4-digit App Lock PIN'])}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${pinOn ? 'bg-[#eaf5e9] text-credit' : 'bg-soft text-muted'}`}>{pinOn ? 'ON' : 'OFF'}</span>
                </button>
                <Action>{t(['सेटिंग्स सेव करें', 'Save settings'])}</Action>
              </div>
            )}

            {/* 21 TEAM INVITE (NO OTP) */}
            {screen === 'team' && (
              <div className="space-y-3">
                <div className={`${card} space-y-3 p-3.5`}>
                  <div className="text-sm font-bold text-primary">{t(['टीम इनवाइट कोड (बिना OTP)', 'Invite Code (Zero SMS OTP)'])}</div>
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1">
                    {(['Munshi', 'Accountant'] as const).map(r => (
                      <button key={r} type="button" onClick={() => setInviteRole(r)} className={`min-h-10 rounded-lg text-sm font-bold ${inviteRole === r ? 'bg-navy text-white' : 'text-primary'}`}>{r}</button>
                    ))}
                  </div>
                  <div className="rounded-xl bg-[#eaf5e9] p-3 text-center">
                    <div className="text-xs font-semibold text-credit">ACTIVE INVITE CODE</div>
                    <div className="text-3xl font-extrabold tracking-[0.18em] text-navy">{inviteCode}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Action kind="secondary" onClick={() => setInviteCode(demoInvite())}>{t(['नया कोड', 'Regenerate'])}</Action>
                    <a href={`https://wa.me/?text=${encodeURIComponent(inviteMsg)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#1b7e3e] px-3 text-sm font-bold text-white">WhatsApp</a>
                  </div>
                </div>
                <div className={`${card} divide-y divide-line`}>
                  <div className="flex justify-between p-3 text-sm"><div><strong>Rajesh Sharma</strong><div className="text-xs text-muted">+91 98000 00001</div></div><span className="rounded-full bg-soft px-2.5 py-1 text-xs font-bold text-navy">OWNER</span></div>
                  <div className="flex justify-between p-3 text-sm"><div><strong>Vikram Singh</strong><div className="text-xs text-muted">{t(sites[0])}</div></div><span className="rounded-full bg-[#fff3d9] px-2.5 py-1 text-xs font-bold text-[#805100]">MUNSHI</span></div>
                </div>
              </div>
            )}

            {/* 22 SYNC & BACKUP */}
            {screen === 'sync' && (
              <div className="space-y-3">
                <div className={`${card} flex items-center justify-between p-3.5`}>
                  <div>
                    <div className="text-sm font-bold">{t(['अंतिम सिंक', 'Last synced'])}</div>
                    <div className="text-xs text-muted">{sampleDate} · 17:18 IST</div>
                  </div>
                  <SyncBadge state="waiting" count={2} en={en} />
                </div>
                <div className={`${card} space-y-2 p-3.5`}>
                  <div className="text-sm font-bold text-due">{t(['ध्यान देने योग्य (Needs attention)', 'Needs attention (1)'])}</div>
                  <div className="rounded-xl border border-[#f2bebe] bg-[#ffefed] p-3 text-xs">
                    <strong>Attendance Edit — Ramesh Kumar</strong>
                    <p className="mt-1 text-due">PERIOD_LOCKED: Entry is inside a closed settlement.</p>
                  </div>
                  <Action kind="secondary">{t(['दोबारा सिंक करें', 'Retry Sync'])}</Action>
                </div>
              </div>
            )}

            {/* 23 STATE PACK */}
            {screen === 'states' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {(['skeleton', 'empty', 'offline', 'error', 'perm', 'expired', 'update', 'pin', 'storage'] as const).map(s => (
                    <button key={s} type="button" onClick={() => setActiveState(s)} className={`rounded-full border px-2.5 py-1 text-xs font-bold capitalize ${activeState === s ? 'border-navy bg-navy text-white' : 'border-line bg-surface text-primary'}`}>{s}</button>
                  ))}
                </div>
                {activeState === 'skeleton' && <div className={`${card} animate-pulse space-y-3 p-4`}><div className="flex gap-3"><span className="size-10 rounded-full bg-soft" /><div className="flex-1 space-y-2"><div className="h-3 w-2/3 rounded bg-soft" /><div className="h-3 w-1/3 rounded bg-soft" /></div></div></div>}
                {activeState === 'empty' && <div className={card}><Empty en={en} onReset={() => setActiveState('pin')} /></div>}
                {activeState === 'offline' && <Offline en={en} simulated />}
                {activeState === 'error' && <div className={`${card} space-y-2 p-4 text-center`}><p className="font-bold text-due">{t(['कुछ गलत हुआ — आपका डेटा सुरक्षित है।', 'Something went wrong — your data is safe.'])}</p><Action kind="secondary">{t(['फिर प्रयास करें', 'Retry'])}</Action></div>}
                {activeState === 'perm' && <div className={`${card} space-y-2 p-4`}><strong className="text-primary">Contacts Permission Denied</strong><p className="text-xs text-muted">Allow contacts to import workers faster, or add manually.</p></div>}
                {activeState === 'expired' && <div className={`${card} space-y-2 p-4`}><strong className="text-primary">Session Expired</strong><p className="text-xs text-muted">Sign in again with Google or Password (no OTP).</p><Action>Sign In Again</Action></div>}
                {activeState === 'update' && <div className={`${card} space-y-2 p-4`}><strong className="text-primary">App Update Available (v1.2)</strong><p className="text-xs text-muted">Faster PDF export and improved Marathi labels.</p><Action kind="secondary">Update Now</Action></div>}
                {activeState === 'pin' && (
                  <div className="space-y-4 rounded-xl bg-navy p-5 text-center text-white">
                    <div className="font-bold">HazriBook Locked</div>
                    <div className="flex justify-center gap-3">{[0, 1, 2, 3].map(i => <span key={i} className={`size-4 rounded-full border-2 border-white ${i < 2 ? 'bg-safety border-safety' : ''}`} />)}</div>
                    <div className="grid grid-cols-3 gap-2">{['1', '2', '3', '4', '5', '6', '7', '8', '9', 'FP', '0', '⌫'].map(k => <span key={k} className="grid h-12 place-items-center rounded-full bg-white/15 font-bold">{k}</span>)}</div>
                  </div>
                )}
                {activeState === 'storage' && <div className={`${card} space-y-2 p-4`}><strong className="text-due">Phone Storage Full</strong><p className="text-xs text-muted">Clear cached PDF previews to keep saving hazri offline.</p></div>}
              </div>
            )}
          </div>
        </div>
      </div>

      <aside className={`${card} p-3`}>
        <p className="px-2 pb-2 text-sm font-bold text-primary">PARTS 05–06 · 360 × 800</p>
        <nav className="grid grid-cols-2 gap-1 sm:grid-cols-4 xl:grid-cols-1">
          {navItems.map(item => (
            <button key={item.id} type="button" onClick={() => setScreen(item.id)} className={`flex min-h-11 items-center rounded-lg px-2.5 text-left text-sm font-semibold ${screen === item.id ? 'bg-navy text-white' : 'text-primary hover:bg-soft'}`}>
              {t(item.label)}
            </button>
          ))}
        </nav>
      </aside>
    </div>
  )
}
