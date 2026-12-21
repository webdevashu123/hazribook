import { useMemo, useState } from 'react'
import { Action, Avatar, Balance, card, copyAt, field, SyncBadge } from './HazriControls'
import { business, money, roles, sampleDate, sites, staff } from './hazri-data'
import type { Copy } from './hazri-data'
import PdfTemplates from './PdfTemplates'

type DeskTab = 'login' | 'dashboard' | 'grid' | 'workers' | 'settlement' | 'reports' | 'settings'

const chart30 = [
  32, 35, 38, 34, 39, 41, 14, 36, 38, 40, 42, 37, 39, 12,
  38, 41, 43, 40, 39, 41.5, 16, 37, 39, 40, 42, 38, 40.5, 15, 39, 41.5,
]

export default function DesktopViews({ en }: { en: boolean }) {
  const [tab, setTab] = useState<DeskTab>('dashboard')
  const [selectedWorkerIdx, setSelectedWorkerIdx] = useState<number | null>(0)
  const [grid, setGrid] = useState<number[][]>(() =>
    staff.slice(0, 8).map((_, r) => Array.from({ length: 14 }, (__, d) => ((r + d) % 9 === 0 ? 0 : (r + d) % 7 === 0 ? 1.5 : 1)))
  )
  const [inviteCode, setInviteCode] = useState('GV9K4P')
  const [settledLocked, setSettledLocked] = useState(false)
  const t = (c: Copy) => copyAt(en, c)

  const cycleCell = (r: number, d: number) => {
    const seq = [1, 1.5, 2, 0.5, 0]
    setGrid(old => old.map((row, ri) => ri === r ? row.map((v, di) => di === d ? seq[(seq.indexOf(v) + 1) % seq.length] : v) : row))
  }
  const fillRow = (r: number) => setGrid(old => old.map((row, ri) => ri === r ? row.map(() => 1) : row))
  const fillCol = (d: number) => setGrid(old => old.map(row => row.map((v, di) => di === d ? 1 : v)))

  const totalDue = useMemo(() => staff.reduce((s, w) => s + Math.max(0, w.balance), 0), [])
  const maxBar = Math.max(...chart30)

  const sidebar: { id: DeskTab; label: Copy }[] = [
    { id: 'dashboard', label: ['25 डैशबोर्ड', '25 Dashboard'] },
    { id: 'grid', label: ['26 बल्क हाज़री', '26 Bulk Grid'] },
    { id: 'workers', label: ['27–28 मज़दूर', '27 Workers'] },
    { id: 'settlement', label: ['29 हिसाब बंद', '29 Settlement'] },
    { id: 'reports', label: ['30 रिपोर्ट', '30 Reports'] },
    { id: 'settings', label: ['31 सेटिंग/टीम', '31 Settings'] },
    { id: 'login', label: ['24 लॉगिन', '24 Login'] },
  ]

  const activeWorker = selectedWorkerIdx != null ? staff[selectedWorkerIdx] : null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Desktop web screens">
        {sidebar.map(item => (
          <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${tab === item.id ? 'bg-navy text-white' : 'bg-soft text-primary hover:bg-surface'}`}>
            {t(item.label)}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-paper shadow-card">
        {tab === 'login' ? (
          /* 24. DESKTOP LOGIN (NO OTP) */
          <div className="grid min-h-[520px] md:grid-cols-2">
            <div className="flex flex-col justify-center gap-4 bg-navy p-8 text-white">
              <div className="text-4xl font-extrabold">HazriBook<span className="text-safety">.</span></div>
              <p className="text-xl font-semibold">{t(['हाज़री भी, हिसाब भी', 'Hazri and hisaab, together.'])}</p>
              <p className="text-sm text-[#d4e2f4]">{t(['बड़े स्क्रीन पर पूरा महीना, बल्क हाज़री ग्रिड, सेटलमेंट और PDF रिपोर्ट। बिना OTP।', 'Desktop admin for bulk hazri grid, settlements, and printable statements. Zero SMS OTP.'])}</p>
            </div>
            <div className="flex flex-col justify-center gap-3 bg-surface p-8">
              <h2 className="text-2xl font-bold text-primary">{t(['साइन इन करें', 'Sign in to HazriBook'])}</h2>
              <Action kind="secondary"><span className="font-bold text-info">G</span> {t(['Google से जारी रखें', 'Continue with Google'])}</Action>
              <div className="text-center text-xs font-semibold text-muted">— OR —</div>
              <input className={field} placeholder={t(['ईमेल या मोबाइल (+91)', 'Email or mobile (+91)'])} />
              <input className={field} type="password" placeholder="Password" />
              <Action onClick={() => setTab('dashboard')}>{t(['लॉगिन करें', 'Login to Dashboard'])}</Action>
              <div className="flex justify-between text-xs font-semibold text-primary">
                <span>Forgot password?</span>
                <span>Have an invite code?</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid min-h-[560px] lg:grid-cols-[200px_minmax(0,1fr)]">
            <aside className="hidden flex-col gap-1 bg-navy p-3 text-white lg:flex">
              <div className="mb-3 border-b border-white/15 px-2 pb-3 font-extrabold text-lg">HazriBook<span className="text-safety">.</span></div>
              {sidebar.filter(s => s.id !== 'login').map(s => (
                <button key={s.id} type="button" onClick={() => setTab(s.id)} className={`min-h-10 rounded-lg px-3 text-left text-sm font-semibold ${tab === s.id ? 'bg-safety text-[#231408]' : 'text-white/85 hover:bg-white/10'}`}>
                  {t(s.label)}
                </button>
              ))}
            </aside>

            <div className="min-w-0">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3">
                <div><strong className="text-primary">{t(business)}</strong> <span className="text-sm text-muted">· {t(sites[0])} · {sampleDate}</span></div>
                <SyncBadge state="synced" en={en} />
              </header>

              <div className="space-y-4 p-4">
                {/* 25. DASHBOARD */}
                {tab === 'dashboard' && (
                  <>
                    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                      {[
                        ['Present today', '38 / 40', 'text-credit'],
                        ["Today's cost", '₹24,600', 'text-primary'],
                        ['Total baaki', money(totalDue), 'text-due'],
                        ['Advances (Dec)', '₹18,500', 'text-[#805100]'],
                      ].map(([lbl, val, cls]) => (
                        <div key={lbl} className={`${card} p-3.5`}>
                          <div className="text-xs font-semibold text-muted">{lbl}</div>
                          <div className={`mt-1 text-2xl font-extrabold tabular-nums ${cls}`}>{val}</div>
                        </div>
                      ))}
                    </div>

                    <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
                      <div className={`${card} p-4`}>
                        <div className="mb-3 flex justify-between"><strong className="text-primary">30-Day Hazri Units</strong><span className="text-xs text-muted">Dec 2026</span></div>
                        <div className="flex h-36 items-end gap-1" role="img" aria-label="30-day hazri units bar chart">
                          {chart30.map((v, i) => (
                            <div key={i} title={`Day ${i + 1}: ${v} units`} className="flex-1 rounded-t bg-navy/85 hover:bg-safety" style={{ height: `${(v / maxBar) * 100}%` }} />
                          ))}
                        </div>
                      </div>
                      <div className={`${card} space-y-3 p-4`}>
                        <strong className="text-primary">Labour Cost by Site</strong>
                        {[
                          { name: t(sites[0]), amt: 246500, pct: 74, color: 'bg-navy' },
                          { name: t(sites[1]), amt: 86400, pct: 26, color: 'bg-safety' },
                        ].map(s => (
                          <div key={s.name}>
                            <div className="mb-1 flex justify-between text-sm"><span>{s.name}</span><strong className="tabular-nums">{money(s.amt)}</strong></div>
                            <div className="h-3 overflow-hidden rounded-full bg-soft"><div className={`h-full ${s.color}`} style={{ width: `${s.pct}%` }} /></div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className={`${card} overflow-x-auto`}>
                      <table className="w-full text-left text-sm">
                        <thead className="bg-soft text-primary"><tr><th className="p-2.5">Top Baaki Workers</th><th className="p-2.5">Role</th><th className="p-2.5 text-right">Balance</th></tr></thead>
                        <tbody className="divide-y divide-line">
                          {staff.filter(w => w.balance > 0).sort((a, b) => b.balance - a.balance).slice(0, 5).map(w => (
                            <tr key={w.name[1]}><td className="p-2.5 font-semibold">{t(w.name)}</td><td className="p-2.5 text-muted">{t(roles[w.role])}</td><td className="p-2.5 text-right"><Balance value={w.balance} en={en} /></td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                {/* 26. BULK HAZRI GRID */}
                {tab === 'grid' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-primary">Bulk Hazri Grid — Dec 2026 (click any cell to cycle 1 → 1.5 → 2 → 0.5 → 0)</strong>
                      <Action kind="secondary" onClick={() => setGrid(old => old.map(row => row.map(() => 1)))}>Fill All Present (1)</Action>
                    </div>
                    <div className={`${card} overflow-x-auto`}>
                      <table className="min-w-max border-collapse text-xs tabular-nums">
                        <thead className="bg-soft text-primary">
                          <tr>
                            <th className="sticky left-0 z-10 border-r border-b border-line bg-soft p-2 text-left">Worker</th>
                            {Array.from({ length: 14 }, (_, d) => (
                              <th key={d} className="border-b border-line p-1 text-center">
                                <button type="button" onClick={() => fillCol(d)} title={`Fill col ${d + 1}`} className="w-8 rounded py-0.5 hover:bg-navy hover:text-white">{d + 1}</button>
                              </th>
                            ))}
                            <th className="border-b border-l border-line p-2 text-right">Units</th>
                            <th className="border-b border-line p-2">Quick</th>
                          </tr>
                        </thead>
                        <tbody>
                          {grid.map((row, r) => {
                            const total = row.reduce((s, v) => s + v, 0)
                            return (
                              <tr key={r}>
                                <th className="sticky left-0 z-10 border-r border-b border-line bg-surface p-2 text-left font-bold text-primary">{t(staff[r].name)}</th>
                                {row.map((v, d) => (
                                  <td key={d} className="border-b border-line p-1 text-center">
                                    <button type="button" onClick={() => cycleCell(r, d)} className={`h-8 w-8 rounded font-bold ${v === 0 ? 'bg-[#ffefed] text-due' : v === 0.5 ? 'bg-[#fff3d9] text-[#805100]' : v === 1.5 ? 'bg-[#e4f6f2] text-[#00695f]' : v === 2 ? 'bg-[#eaf0fa] text-navy' : 'bg-[#eaf5e9] text-credit'}`}>
                                      {v}
                                    </button>
                                  </td>
                                ))}
                                <td className="border-b border-l border-line p-2 text-right font-extrabold">{total}</td>
                                <td className="border-b border-line p-1"><button type="button" onClick={() => fillRow(r)} className="rounded bg-soft px-2 py-1 text-[11px] font-bold text-primary hover:bg-navy hover:text-white">Fill row</button></td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 27–28. WORKERS TABLE + RIGHT DETAIL DRAWER */}
                {tab === 'workers' && (
                  <div className="grid gap-4 xl:grid-cols-[1.4fr_320px]">
                    <div className={`${card} overflow-x-auto`}>
                      <table className="w-full text-left text-sm">
                        <thead className="bg-soft text-primary"><tr><th className="p-2.5">Worker</th><th className="p-2.5">Role</th><th className="p-2.5 text-right">Rate</th><th className="p-2.5 text-right">Balance</th></tr></thead>
                        <tbody className="divide-y divide-line">
                          {staff.slice(0, 10).map((w, idx) => (
                            <tr key={w.name[1]} onClick={() => setSelectedWorkerIdx(idx)} className={`cursor-pointer hover:bg-soft/70 ${selectedWorkerIdx === idx ? 'bg-soft' : ''}`}>
                              <td className="p-2.5 font-semibold"><div className="flex items-center gap-2"><Avatar initials={w.initials} role={w.role} />{t(w.name)}</div></td>
                              <td className="p-2.5 text-muted">{t(roles[w.role])}</td>
                              <td className="p-2.5 text-right tabular-nums">{money(w.rate)}</td>
                              <td className="p-2.5 text-right"><Balance value={w.balance} en={en} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {activeWorker && (
                      <aside className={`${card} space-y-3 p-4`}>
                        <div className="flex items-center gap-3"><Avatar initials={activeWorker.initials} role={activeWorker.role} /><div><strong className="text-lg text-primary">{t(activeWorker.name)}</strong><div className="text-xs text-muted">{t(roles[activeWorker.role])}</div></div></div>
                        <div className="rounded-xl bg-soft p-3 text-center"><div className="text-xs text-muted">Current Balance</div><div className="text-2xl font-extrabold tabular-nums text-due">{money(activeWorker.balance)}</div></div>
                        <div className="space-y-1.5 text-xs">
                          <div className="flex justify-between"><span className="text-muted">Rate</span><strong>{money(activeWorker.rate)}/{activeWorker.monthly ? 'mo' : 'day'}</strong></div>
                          <div className="flex justify-between"><span className="text-muted">Site</span><strong>{t(sites[activeWorker.site ?? 0])}</strong></div>
                          <div className="flex justify-between"><span className="text-muted">ID</span><strong>Aadhaar (XXXX-4821)</strong></div>
                        </div>
                        <Action onClick={() => setTab('reports')}>Open PDF Statement</Action>
                      </aside>
                    )}
                  </div>
                )}

                {/* 29. SETTLEMENT TABLE */}
                {tab === 'settlement' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-primary">Settlement — Dec 2026 {settledLocked ? '(LOCKED)' : '(Open)'}</strong>
                      <div className="flex gap-2">
                        <Action kind="secondary" onClick={() => window.print()}>Export PDF</Action>
                        {!settledLocked && <Action kind="danger" onClick={() => setSettledLocked(true)}>Close & Lock Period</Action>}
                      </div>
                    </div>
                    <div className={`${card} overflow-x-auto`}>
                      <table className="w-full text-left text-sm tabular-nums">
                        <thead className="bg-soft text-primary"><tr><th className="p-2.5">Worker</th><th className="p-2.5 text-right">Earned</th><th className="p-2.5 text-right">Advance</th><th className="p-2.5 text-right">Payable</th><th className="p-2.5">Status</th></tr></thead>
                        <tbody className="divide-y divide-line">
                          {staff.slice(0, 6).map(w => (
                            <tr key={w.name[1]}>
                              <td className="p-2.5 font-semibold">{t(w.name)}</td>
                              <td className="p-2.5 text-right">{money(Math.max(0, w.balance + 2000))}</td>
                              <td className="p-2.5 text-right">₹2,000</td>
                              <td className="p-2.5 text-right font-bold">{money(w.balance)}</td>
                              <td className="p-2.5"><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${settledLocked ? 'bg-[#eaf5e9] text-credit' : 'bg-[#fff3d9] text-[#805100]'}`}>{settledLocked ? 'LOCKED' : 'OPEN'}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 30. REPORTS PAGE */}
                {tab === 'reports' && <PdfTemplates en={en} />}

                {/* 31. SETTINGS & TEAM */}
                {tab === 'settings' && (
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className={`${card} space-y-3 p-4`}>
                      <strong className="text-primary">Business Rules</strong>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div className="rounded-lg bg-soft p-2.5"><span className="text-muted">OT Multiplier</span><div className="font-bold">2.0×</div></div>
                        <div className="rounded-lg bg-soft p-2.5"><span className="text-muted">Monthly Divisor</span><div className="font-bold">26 days</div></div>
                        <div className="rounded-lg bg-soft p-2.5"><span className="text-muted">Munshi Backdate</span><div className="font-bold">2 days</div></div>
                        <div className="rounded-lg bg-soft p-2.5"><span className="text-muted">Auth Mode</span><div className="font-bold text-credit">No OTP</div></div>
                      </div>
                    </div>
                    <div className={`${card} space-y-3 p-4`}>
                      <strong className="text-primary">Team & WhatsApp Invite (Zero SMS OTP)</strong>
                      <div className="flex items-center justify-between rounded-xl bg-[#eaf5e9] p-3">
                        <strong className="text-2xl tracking-[0.15em] text-navy">{inviteCode}</strong>
                        <Action kind="secondary" onClick={() => setInviteCode(Math.random().toString(36).slice(2, 8).toUpperCase())}>New Code</Action>
                      </div>
                      <p className="text-xs text-muted">Share this code on WhatsApp for Munshi or Accountant to join immediately.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
