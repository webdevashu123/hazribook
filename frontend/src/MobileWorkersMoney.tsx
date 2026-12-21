import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Action, Avatar, Balance, Bilingual, card, copyAt, field, iconButton, Keypad } from './HazriControls'
import { business, dateCopy, money, roles, sampleDate, sites } from './hazri-data'
import type { Copy, Worker } from './hazri-data'
import { HomeIcon } from './MobileHome'

export type MoneyTxn = {
  id: string
  workerId: number
  date: string
  type: 'advance' | 'payment' | 'deduction' | 'bonus'
  amount: number
  mode: 'Cash' | 'UPI' | 'Bank'
  note: string
}

const initialTxns: MoneyTxn[] = [
  { id: 't1', workerId: 0, date: '2026-12-05', type: 'advance', amount: 3000, mode: 'Cash', note: 'Ghar bheja' },
  { id: 't2', workerId: 0, date: '2026-12-12', type: 'advance', amount: 2000, mode: 'UPI', note: 'Hafta kharcha' },
  { id: 't3', workerId: 0, date: '2026-12-15', type: 'payment', amount: 5000, mode: 'Bank', note: 'Beech hisaab' },
  { id: 't4', workerId: 0, date: '2026-12-18', type: 'deduction', amount: 200, mode: 'Cash', note: 'Tool loss' },
  { id: 't5', workerId: 0, date: '2026-12-20', type: 'bonus', amount: 500, mode: 'Cash', note: 'Slab time par' },
  { id: 't6', workerId: 1, date: '2026-12-14', type: 'advance', amount: 1500, mode: 'Cash', note: 'Kharcha' },
  { id: 't7', workerId: 2, date: '2026-12-16', type: 'advance', amount: 2500, mode: 'UPI', note: 'Medical' },
  { id: 't8', workerId: 4, date: '2026-12-19', type: 'payment', amount: 2000, mode: 'Cash', note: 'Part payment' },
]

const txnLabels: Record<MoneyTxn['type'], Copy> = {
  advance: ['पेशगी', 'Advance'],
  payment: ['भुगतान', 'Payment'],
  deduction: ['कटौती', 'Deduction'],
  bonus: ['बोनस', 'Bonus'],
}

const sampleWork: { date: string; work: Copy; qty: string }[] = [
  { date: '2026-12-21', work: ['प्लास्टर', 'Plaster'], qty: '180 sq ft' },
  { date: '2026-12-19', work: ['ईंट चिनाई', 'Brickwork'], qty: '120 sq ft' },
  { date: '2026-12-17', work: ['शटरिंग', 'Shuttering'], qty: '95 sq ft' },
]

function PhoneGlyph() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.8 19.8 0 0 1 3.1 5.18 2 2 0 0 1 5.11 3h3a2 2 0 0 1 2 1.72c.12.9.33 1.77.62 2.6a2 2 0 0 1-.45 2.11L9 10.7a16 16 0 0 0 4.3 4.3l1.27-1.27a2 2 0 0 1 2.11-.45c.83.29 1.7.5 2.6.62A2 2 0 0 1 22 16.92Z" />
    </svg>
  )
}

function ChatGlyph() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 11.5a8 8 0 0 1-11.7 7.1L4 20l1.3-4.1A8 8 0 1 1 20 11.5Z" />
    </svg>
  )
}

function AddWorkerFull({ en, onSave, onCancel }: { en: boolean; onSave: (w: Worker) => void; onCancel: () => void }) {
  const [name, setName] = useState('')
  const [mobile, setMobile] = useState('')
  const [role, setRole] = useState(0)
  const [rate, setRate] = useState('600')
  const [opening, setOpening] = useState('0')
  const [openingSide, setOpeningSide] = useState<'owed' | 'advance'>('owed')
  const [more, setMore] = useState(false)
  const [error, setError] = useState<Copy | null>(null)
  const t = (c: Copy) => copyAt(en, c)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError(['नाम लिखें।', 'Enter worker name.']); return }
    const digits = mobile.replace(/\D/g, '').slice(-10)
    if (!/^[6-9]\d{9}$/.test(digits)) { setError(['सही 10 अंकों का मोबाइल नंबर लिखें।', 'Enter a valid 10-digit mobile number.']); return }
    const openAmt = Number(opening) || 0
    onSave({
      name: [name.trim(), name.trim()],
      initials: name.trim().split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase(),
      role,
      rate: Number(rate) || 500,
      monthly: role === 5,
      mobile: `+91${digits}`,
      hazri: null,
      balance: openingSide === 'owed' ? openAmt : -openAmt,
    })
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {error && <p role="alert" className="rounded-xl bg-[#ffefed] px-3 py-2 text-sm font-semibold text-due">{t(error)}</p>}
      <label className="grid gap-1 text-sm font-semibold">
        <Bilingual text={['मज़दूर का नाम', 'Worker name']} en={en} inline />
        <input className={field} value={name} onChange={e => setName(e.target.value)} placeholder="Ramesh Kumar" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        <Bilingual text={['मोबाइल नंबर (+91)', 'Mobile number (+91)']} en={en} inline />
        <input className={field} type="tel" value={mobile} onChange={e => setMobile(e.target.value)} placeholder="9876543210" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-sm font-semibold">
          <Bilingual text={['काम / श्रेणी', 'Category']} en={en} inline />
          <select className={field} value={role} onChange={e => { const r = Number(e.target.value); setRole(r); setRate(r === 5 ? '18000' : r === 0 ? '600' : '500') }}>
            {roles.map((r, i) => <option key={r[1]} value={i}>{t(r)}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          <Bilingual text={role === 5 ? ['मासिक वेतन', 'Monthly (₹)'] : ['दैनिक दर', 'Daily rate (₹)']} en={en} inline />
          <input className={field} type="number" min="0" value={rate} onChange={e => setRate(e.target.value)} />
        </label>
      </div>
      <div className="space-y-2 rounded-xl border border-line bg-soft/60 p-3">
        <label className="grid gap-1 text-sm font-semibold">
          <Bilingual text={['पुरानी बाकी', 'Purani baaki (Opening ₹)']} en={en} inline />
          <input className={field} type="number" min="0" value={opening} onChange={e => setOpening(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1">
          <button type="button" onClick={() => setOpeningSide('owed')} className={`min-h-11 rounded-lg px-2 text-sm font-semibold ${openingSide === 'owed' ? 'bg-surface text-due shadow-card' : 'text-muted'}`}>
            {t(['हमें देना है', 'Humein dena hai'])}
          </button>
          <button type="button" onClick={() => setOpeningSide('advance')} className={`min-h-11 rounded-lg px-2 text-sm font-semibold ${openingSide === 'advance' ? 'bg-surface text-credit shadow-card' : 'text-muted'}`}>
            {t(['वर्कर से लेना है', 'Worker se lena hai'])}
          </button>
        </div>
      </div>
      <button type="button" onClick={() => setMore(!more)} className="min-h-11 w-full rounded-xl border border-dashed border-line text-sm font-semibold text-primary hover:bg-soft">
        {more ? t(['− अतिरिक्त जानकारी छिपाएँ', '− Hide more details']) : t(['+ अतिरिक्त जानकारी (ID, UPI, पता)', '+ More details (ID, UPI, bank, address)'])}
      </button>
      {more && (
        <div className="space-y-2 rounded-xl border border-line p-3">
          <input className={field} placeholder={t(['पता / Address', 'Address'])} />
          <div className="grid grid-cols-2 gap-2">
            <select className={field} defaultValue="Aadhaar"><option>Aadhaar</option><option>Voter ID</option><option>DL</option></select>
            <input className={field} placeholder={t(['अंतिम 4 अंक (सुरक्षित)', 'Last 4 digits only'])} maxLength={4} />
          </div>
          <input className={field} placeholder="UPI ID (name@upi)" />
          <input className={field} placeholder={t(['इमरजेंसी संपर्क', 'Emergency contact'])} />
          <textarea className={`${field} py-2`} rows={2} placeholder={t(['नोट्स', 'Notes'])} />
        </div>
      )}
      <div className="flex gap-2">
        <Action kind="secondary" onClick={onCancel}>{t(['रद्द', 'Cancel'])}</Action>
        <div className="flex-1"><Action type="submit"><Bilingual text={['मज़दूर सेव करें', 'Save worker']} en={en} secondary="text-inherit" /></Action></div>
      </div>
    </form>
  )
}

export default function MobileWorkersMoney({
  en,
  workers: initialWorkers,
  initialScreen = 'list',
  onShareStatement,
}: {
  en: boolean
  workers: Worker[]
  initialScreen?: 'list' | 'add' | 'profile' | 'paisa' | 'addPaisa' | 'ledger' | 'settlement'
  onShareStatement?: (workerIndex: number) => void
}) {
  const [screen, setScreen] = useState(initialScreen)
  const [roster, setRoster] = useState(initialWorkers)
  const [txns, setTxns] = useState<MoneyTxn[]>(initialTxns)
  const [selectedId, setSelectedId] = useState(0)
  const [search, setSearch] = useState('')
  const [filterBaaki, setFilterBaaki] = useState<'all' | 'due' | 'adv'>('all')
  const [sortBy, setSortBy] = useState<'name' | 'balance'>('name')
  const [profileTab, setProfileTab] = useState<'hazri' | 'kaam' | 'paisa' | 'docs'>('paisa')

  // Add paisa state
  const [txnType, setTxnType] = useState<MoneyTxn['type']>('advance')
  const [amount, setAmount] = useState('1000')
  const [mode, setMode] = useState<MoneyTxn['mode']>('Cash')
  const [note, setNote] = useState('')
  const [toast, setToast] = useState<{ text: Copy; undo?: () => void } | null>(null)

  // Settlement state
  const [period, setPeriod] = useState<'week' | 'fortnight' | 'month' | 'custom'>('month')
  const [locked, setLocked] = useState(false)
  const [lockConfirm, setLockConfirm] = useState(false)

  const t = (c: Copy) => copyAt(en, c)
  const selected = roster[selectedId] ?? roster[0]

  const list = useMemo(() => {
    let items = roster.map((w, idx) => ({ ...w, idx }))
    const q = search.trim().toLowerCase()
    if (q) items = items.filter(w => w.name.some(n => n.toLowerCase().includes(q)))
    if (filterBaaki === 'due') items = items.filter(w => w.balance > 0)
    if (filterBaaki === 'adv') items = items.filter(w => w.balance < 0)
    items.sort((a, b) => sortBy === 'balance' ? b.balance - a.balance : a.name[en ? 1 : 0].localeCompare(b.name[en ? 1 : 0]))
    return items
  }, [roster, search, filterBaaki, sortBy, en])

  const totalBaaki = roster.reduce((s, w) => s + Math.max(0, w.balance), 0)
  const totalAdvMonth = txns.filter(x => x.type === 'advance').reduce((s, x) => s + x.amount, 0)
  const totalPaidMonth = txns.filter(x => x.type === 'payment').reduce((s, x) => s + x.amount, 0)

  const workerTxns = txns.filter(x => x.workerId === selectedId)
  const addAmountNum = Number(amount) || 0
  const delta = txnType === 'bonus' ? addAmountNum : -addAmountNum
  const newBalancePreview = (selected?.balance ?? 0) + delta

  const savePaisa = () => {
    if (addAmountNum <= 0) return
    const id = `t-${Date.now()}`
    const prevBal = roster[selectedId].balance
    const entry: MoneyTxn = { id, workerId: selectedId, date: sampleDate, type: txnType, amount: addAmountNum, mode, note: note.trim() || t(txnLabels[txnType]) }
    setTxns(old => [entry, ...old])
    setRoster(old => old.map((w, i) => i === selectedId ? { ...w, balance: w.balance + delta } : w))
    setAmount('')
    setNote('')
    setScreen('ledger')
    setToast({
      text: [`${t(txnLabels[txnType])} ${money(addAmountNum)} सेव`, `${t(txnLabels[txnType])} ${money(addAmountNum)} saved`],
      undo: () => {
        setTxns(old => old.filter(x => x.id !== id))
        setRoster(old => old.map((w, i) => i === selectedId ? { ...w, balance: prevBal } : w))
        setToast(null)
      },
    })
  }

  const navItems: { id: typeof screen; label: Copy }[] = [
    { id: 'list', label: ['09 मज़दूर', '09 Workers'] },
    { id: 'add', label: ['10 नया', '10 Add'] },
    { id: 'profile', label: ['11 प्रोफ़ाइल', '11 Profile'] },
    { id: 'paisa', label: ['12 पैसा', '12 Paisa'] },
    { id: 'addPaisa', label: ['13 दर्ज', '13 Keypad'] },
    { id: 'ledger', label: ['14 खाता', '14 Ledger'] },
    { id: 'settlement', label: ['15 बंद', '15 Settle'] },
  ]

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_248px]">
      <div className="rounded-xl border border-line bg-soft p-2 sm:p-4">
        <div data-theme="light" className="relative mx-auto flex h-[min(800px,85dvh)] min-h-[520px] w-full max-w-[360px] flex-col overflow-hidden rounded-[20px] border border-[#dfdcd5] bg-paper text-ink shadow-card sm:h-[800px]">
          <header className="flex shrink-0 items-center gap-2 border-b border-line bg-surface px-3 py-2">
            {screen !== 'list' && screen !== 'paisa' && screen !== 'settlement' && (
              <button type="button" className={iconButton} onClick={() => setScreen('list')} aria-label={t(['वापस', 'Back'])}>←</button>
            )}
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-navy text-white"><HomeIcon name={screen === 'paisa' || screen === 'addPaisa' || screen === 'ledger' ? 'paisa' : 'worker'} size={20} /></span>
            <h2 className="min-w-0 flex-1 truncate text-lg font-bold text-primary">
              {t(navItems.find(n => n.id === screen)?.label ?? navItems[0].label)}
            </h2>
          </header>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 pb-20">
            {/* 09 WORKERS LIST */}
            {screen === 'list' && (
              <>
                <div className="flex min-h-12 items-center gap-2 rounded-xl border-[1.5px] border-line bg-surface px-3 focus-within:border-navy">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                  <input type="search" className="h-11 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-muted focus:outline-none" value={search} onChange={e => setSearch(e.target.value)} placeholder={t(['मज़दूर खोजें…', 'Search workers…'])} aria-label={t(['मज़दूर खोजें', 'Search workers'])} />
                  {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="grid size-7 place-items-center rounded-full bg-soft text-xs font-bold text-primary">✕</button>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {([['all', ['सब', 'All']], ['due', ['देना है', 'Baaki']], ['adv', ['लेना है', 'Advance']]] as const).map(([k, lbl]) => (
                    <button key={k} type="button" onClick={() => setFilterBaaki(k)} className={`min-h-10 rounded-full border px-3 text-sm font-semibold ${filterBaaki === k ? 'border-navy bg-navy text-white' : 'border-line bg-surface text-primary'}`}>{t(lbl)}</button>
                  ))}
                  <button type="button" onClick={() => setSortBy(sortBy === 'name' ? 'balance' : 'name')} className="ml-auto min-h-10 rounded-full border border-line bg-soft px-3 text-sm font-semibold text-primary">
                    {sortBy === 'name' ? t(['क्रम: नाम', 'Sort: Name']) : t(['क्रम: बाकी', 'Sort: Baaki'])}
                  </button>
                </div>
                <ul className="space-y-2">
                  {list.slice(0, 12).map(w => (
                    <li key={w.idx} className={`${card} flex items-center gap-2 p-2.5`}>
                      <button type="button" onClick={() => { setSelectedId(w.idx); setScreen('profile') }} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                        <Avatar initials={w.initials} role={w.role} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-bold text-ink">{t(w.name)}</div>
                          <div className="text-xs text-muted">{t(roles[w.role])} · {money(w.rate)}/{w.monthly ? t(['माह', 'mo']) : t(['दिन', 'day'])}</div>
                          <div className="mt-1"><Balance value={w.balance} en={en} /></div>
                        </div>
                      </button>
                      <div className="flex flex-col gap-1">
                        <a href={`tel:${w.mobile ?? '+919811100001'}`} aria-label={`Call ${t(w.name)}`} className="grid size-10 place-items-center rounded-full bg-[#eaf5e9] text-[#24652a]"><PhoneGlyph /></a>
                        <a href={`https://wa.me/${(w.mobile ?? '919811100001').replace(/\D/g, '')}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${t(w.name)}`} className="grid size-10 place-items-center rounded-full bg-[#e4f6ea] text-[#1b7e3e]"><ChatGlyph /></a>
                      </div>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => setScreen('add')} className="fixed bottom-6 right-6 z-10 hidden min-h-13 rounded-full bg-safety px-4 font-bold text-[#231408] shadow-lg sm:hidden">+ {t(['नया मज़दूर', 'Add worker'])}</button>
                <Action onClick={() => setScreen('add')}>+ <Bilingual text={['नया मज़दूर जोड़ें', 'Naya worker']} en={en} secondary="text-inherit" /></Action>
              </>
            )}

            {/* 10 ADD WORKER */}
            {screen === 'add' && (
              <AddWorkerFull
                en={en}
                onCancel={() => setScreen('list')}
                onSave={w => {
                  setRoster(old => [w, ...old])
                  setSelectedId(0)
                  setScreen('list')
                  setToast({ text: ['नया मज़दूर जुड़ गया', 'New worker added'] })
                }}
              />
            )}

            {/* 11 WORKER PROFILE */}
            {screen === 'profile' && selected && (
              <>
                <section className={`${card} space-y-3 p-3.5`}>
                  <div className="flex items-center gap-3">
                    <Avatar initials={selected.initials} role={selected.role} />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-extrabold text-primary">{t(selected.name)}</h3>
                      <p className="text-sm text-muted">{t(roles[selected.role])} · {money(selected.rate)}/{selected.monthly ? t(['माह', 'mo']) : t(['दिन', 'day'])}</p>
                      <p className="text-xs text-muted">{selected.mobile ?? '+91 98111 00001'}</p>
                    </div>
                  </div>
                  <div className={`rounded-xl p-3 text-center ${selected.balance > 0 ? 'bg-[#ffefed] text-due' : selected.balance < 0 ? 'bg-[#eaf5e9] text-credit' : 'bg-soft text-settled'}`}>
                    <div className="text-xs font-bold uppercase">{selected.balance > 0 ? t(['बाकी / देना है', 'Baaki / Dena hai']) : selected.balance < 0 ? t(['पेशगी / लेना है', 'Advance / Lena hai']) : t(['चुकता', 'Settled'])}</div>
                    <div className="text-[32px] font-extrabold leading-tight tabular-nums">{money(Math.abs(selected.balance))}</div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <a href={`tel:${selected.mobile ?? '+919811100001'}`} className="flex min-h-12 flex-col items-center justify-center rounded-xl bg-[#eaf5e9] text-xs font-bold text-[#24652a]"><PhoneGlyph />Call</a>
                    <a href={`https://wa.me/${(selected.mobile ?? '919811100001').replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="flex min-h-12 flex-col items-center justify-center rounded-xl bg-[#e4f6ea] text-xs font-bold text-[#1b7e3e]"><ChatGlyph />WhatsApp</a>
                    <button type="button" onClick={() => onShareStatement?.(selectedId)} className="flex min-h-12 flex-col items-center justify-center rounded-xl bg-navy text-xs font-bold text-white"><HomeIcon name="report" size={18} />PDF</button>
                  </div>
                </section>
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-soft p-1">
                  {([['hazri', ['हाज़री', 'Hazri']], ['kaam', ['काम', 'Kaam']], ['paisa', ['पैसा', 'Paisa']], ['docs', ['काग़ज़', 'Docs']]] as const).map(([k, lbl]) => (
                    <button key={k} type="button" onClick={() => setProfileTab(k)} className={`min-h-10 rounded-lg text-xs font-bold ${profileTab === k ? 'bg-surface text-primary shadow-card' : 'text-muted'}`}>{t(lbl)}</button>
                  ))}
                </div>
                {profileTab === 'paisa' && (
                  <div className={`${card} divide-y divide-line`}>
                    {workerTxns.length === 0 ? <p className="p-4 text-sm text-muted">{t(['कोई लेन-देन नहीं', 'No transactions yet'])}</p> : workerTxns.map(tx => (
                      <div key={tx.id} className="flex items-center justify-between p-3 text-sm">
                        <div>
                          <div className="font-bold">{t(txnLabels[tx.type])} · {tx.mode}</div>
                          <div className="text-xs text-muted">{tx.date} · {tx.note}</div>
                        </div>
                        <span className={`font-extrabold tabular-nums ${tx.type === 'bonus' ? 'text-credit' : 'text-due'}`}>
                          {tx.type === 'bonus' ? '+' : '−'}{money(tx.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {profileTab === 'hazri' && (
                  <div className={`${card} space-y-2 p-3`}>
                    <div className="flex justify-between text-sm font-bold"><span>Dec 2026</span><span className="text-primary">25.5 {t(['यूनिट', 'units'])}</span></div>
                    <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold tabular-nums">
                      {[1, 1, 1, 1.5, 1, 0.5, 0, 1, 1, 1, 2, 1, 1, 0, 1, 1, 1.5, 1, 1, 1, 1.5].map((u, idx) => (
                        <div key={idx} className={`rounded-md py-1.5 ${u === 0 ? 'bg-[#ffefed] text-due' : u === 0.5 ? 'bg-[#fff3d9] text-[#805100]' : u === 1.5 ? 'bg-[#e4f6f2] text-[#00695f]' : u === 2 ? 'bg-[#eaf0fa] text-navy' : 'bg-[#eaf5e9] text-credit'}`}>{u}</div>
                      ))}
                    </div>
                  </div>
                )}
                {profileTab === 'kaam' && (
                  <div className={`${card} divide-y divide-line`}>
                    {sampleWork.map(w => (
                      <div key={w.date} className="flex items-center justify-between p-3 text-sm">
                        <div><strong>{t(w.work)}</strong><div className="text-xs text-muted">{w.date}</div></div>
                        <span className="font-bold text-primary">{w.qty}</span>
                      </div>
                    ))}
                  </div>
                )}
                {profileTab === 'docs' && (
                  <div className={`${card} space-y-2 p-3 text-sm`}>
                    <div className="flex justify-between"><span className="text-muted">Aadhaar (DPDP safe)</span><strong>XXXX-XXXX-4821</strong></div>
                    <div className="flex justify-between"><span className="text-muted">UPI ID</span><strong>ramesh@okicici</strong></div>
                    <div className="flex justify-between"><span className="text-muted">Site</span><strong>{t(sites[0])}</strong></div>
                  </div>
                )}
                <Action onClick={() => setScreen('addPaisa')}>+ <Bilingual text={['पैसा दर्ज करें', 'Add Paisa']} en={en} secondary="text-inherit" /></Action>
              </>
            )}

            {/* 12 PAISA HOME */}
            {screen === 'paisa' && (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <div className={`${card} p-2.5`}><div className="text-xs text-muted">{t(['कुल बाकी', 'Total baaki'])}</div><div className="text-base font-extrabold tabular-nums text-due">{money(totalBaaki)}</div></div>
                  <div className={`${card} p-2.5`}><div className="text-xs text-muted">{t(['पेशगी', 'Advances'])}</div><div className="text-base font-extrabold tabular-nums text-[#805100]">{money(totalAdvMonth)}</div></div>
                  <div className={`${card} p-2.5`}><div className="text-xs text-muted">{t(['भुगतान', 'Paid'])}</div><div className="text-base font-extrabold tabular-nums text-credit">{money(totalPaidMonth)}</div></div>
                </div>
                <Action onClick={() => setScreen('addPaisa')}>+ <Bilingual text={['पेशगी / भुगतान दर्ज करें', 'Add Paisa']} en={en} secondary="text-inherit" /></Action>
                <div className={`${card} divide-y divide-line`}>
                  <div className="px-3 py-2 text-sm font-bold text-primary">{t(['हाल के लेन-देन', 'Recent transactions'])}</div>
                  {txns.map(tx => (
                    <div key={tx.id} className="flex items-center justify-between px-3 py-2.5 text-sm">
                      <div>
                        <div className="font-bold">{t(roster[tx.workerId]?.name ?? (['—', '—'] as Copy))}</div>
                        <div className="text-xs text-muted">{t(txnLabels[tx.type])} · {tx.mode} · {tx.date}</div>
                      </div>
                      <span className={`font-extrabold tabular-nums ${tx.type === 'bonus' ? 'text-credit' : 'text-due'}`}>
                        {tx.type === 'bonus' ? '+' : '−'}{money(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>
                <Action kind="secondary" onClick={() => setScreen('ledger')}>{t(['पूरा खाता देखें', 'Open full ledger'])} →</Action>
              </>
            )}

            {/* 13 ADD PAISA KEYPAD */}
            {screen === 'addPaisa' && (
              <>
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-soft p-1">
                  {(['advance', 'payment', 'deduction', 'bonus'] as const).map(tp => (
                    <button key={tp} type="button" onClick={() => setTxnType(tp)} className={`min-h-10 rounded-lg px-1 text-xs font-bold ${txnType === tp ? 'bg-navy text-white' : 'text-primary'}`}>{t(txnLabels[tp])}</button>
                  ))}
                </div>
                <label className="grid gap-1 text-sm font-semibold">
                  {t(['मज़दूर', 'Worker'])}
                  <select className={field} value={selectedId} onChange={e => setSelectedId(Number(e.target.value))}>
                    {roster.slice(0, 10).map((w, i) => <option key={w.name[1]} value={i}>{t(w.name)} ({money(w.balance)})</option>)}
                  </select>
                </label>
                <Keypad value={amount} onChange={setAmount} en={en} />
                <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2 text-sm font-bold">
                  <span className="text-muted">{t(['इसके बाद नया बाकी:', 'New balance after this:'])}</span>
                  <span className={`tabular-nums ${newBalancePreview > 0 ? 'text-due' : 'text-credit'}`}>{money(newBalancePreview)}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['Cash', 'UPI', 'Bank'] as const).map(m => (
                    <button key={m} type="button" onClick={() => setMode(m)} className={`min-h-10 rounded-full border text-sm font-bold ${mode === m ? 'border-navy bg-navy text-white' : 'border-line bg-surface text-primary'}`}>{m}</button>
                  ))}
                </div>
                <input className={field} value={note} onChange={e => setNote(e.target.value)} placeholder={t(['नोट लिखें (वैकल्पिक)', 'Note (optional)'])} />
                <Action onClick={savePaisa} disabled={addAmountNum <= 0}><Bilingual text={['सेव करें', 'Save']} en={en} secondary="text-inherit" /></Action>
              </>
            )}

            {/* 14 LEDGER */}
            {screen === 'ledger' && (
              <>
                <div className={`${card} flex items-center justify-between p-3`}>
                  <div>
                    <div className="font-bold text-primary">{t(selected.name)}</div>
                    <div className="text-xs text-muted">{t(business)} · Dec 2026</div>
                  </div>
                  <Balance value={selected.balance} en={en} />
                </div>
                <div className={`${card} overflow-x-auto`}>
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="bg-soft text-primary">
                      <tr><th className="p-2">{t(['विवरण', 'Entry'])}</th><th className="p-2 text-right">Cr</th><th className="p-2 text-right">Dr</th><th className="p-2 text-right">{t(['बाकी', 'Bal'])}</th></tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      <tr><td className="p-2"><strong>Opening</strong><div className="text-muted">01-12</div></td><td className="p-2 text-right">—</td><td className="p-2 text-right">—</td><td className="p-2 text-right font-bold">₹0</td></tr>
                      <tr><td className="p-2"><strong>Hazri (25.5)</strong><div className="text-muted">Dec</div></td><td className="p-2 text-right text-credit">₹15,300</td><td className="p-2 text-right">—</td><td className="p-2 text-right font-bold">₹15,300</td></tr>
                      <tr><td className="p-2"><strong>Bonus</strong><div className="text-muted">20-12</div></td><td className="p-2 text-right text-credit">₹500</td><td className="p-2 text-right">—</td><td className="p-2 text-right font-bold">₹15,800</td></tr>
                      <tr><td className="p-2"><strong>Advance + Pay</strong><div className="text-muted">Dec</div></td><td className="p-2 text-right">—</td><td className="p-2 text-right text-due">₹10,000</td><td className="p-2 text-right font-bold">₹5,800</td></tr>
                      <tr><td className="p-2"><strong>Tool loss</strong><div className="text-muted">18-12</div></td><td className="p-2 text-right">—</td><td className="p-2 text-right text-due">₹200</td><td className="p-2 text-right font-extrabold text-due">₹5,600</td></tr>
                    </tbody>
                  </table>
                </div>
                <Action kind="secondary" onClick={() => onShareStatement?.(selectedId)}><HomeIcon name="report" size={18} />{t(['PDF शेयर करें', 'Share PDF'])}</Action>
              </>
            )}

            {/* 15 SETTLEMENT */}
            {screen === 'settlement' && (
              <>
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-soft p-1">
                  {(['week', 'fortnight', 'month', 'custom'] as const).map(p => (
                    <button key={p} type="button" onClick={() => setPeriod(p)} className={`min-h-10 rounded-lg text-xs font-bold capitalize ${period === p ? 'bg-navy text-white' : 'text-primary'}`}>{p}</button>
                  ))}
                </div>
                <p className="text-xs text-muted">{t(dateCopy(sampleDate))} · {locked ? t(['लॉक हो चुका है', 'CLOSED & LOCKED']) : t(['खुला अवधि', 'Open period'])}</p>
                <div className={`${card} divide-y divide-line`}>
                  {roster.slice(0, 6).map((w, i) => (
                    <div key={w.name[1]} className="flex items-center justify-between p-3 text-sm">
                      <div>
                        <div className="font-bold">{t(w.name)}</div>
                        <div className="text-xs text-muted">{t(['कमाई', 'Earned'])} {money(Math.max(0, w.balance + 2000))} · {t(['पेशगी', 'Adv'])} ₹2,000</div>
                      </div>
                      <button type="button" disabled={locked} onClick={() => setToast({ text: [`${t(w.name)} भुगतान दर्ज`, `${t(w.name)} marked paid`] })} className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums ${w.balance > 0 ? 'bg-[#ffefed] text-due' : 'bg-soft text-settled'}`}>
                        {locked ? '🔒 ' : ''}{money(w.balance)}
                      </button>
                    </div>
                  ))}
                </div>
                {!locked ? (
                  <>
                    <Action kind="secondary" onClick={() => setToast({ text: ['सभी भुगतान Cash में दर्ज', 'All marked paid (Cash)'] })}>{t(['सब भुगतान करें (Cash)', 'Mark all paid'])}</Action>
                    <Action kind="danger" onClick={() => setLockConfirm(true)}>{t(['अवधि बंद और लॉक करें', 'Close & lock period'])}</Action>
                  </>
                ) : (
                  <div className="rounded-xl bg-[#eaf5e9] p-3 text-center text-sm font-bold text-credit">✓ {t(['यह अवधि सुरक्षित लॉक है।', 'Period closed and locked.'])}</div>
                )}
                {lockConfirm && (
                  <div className={`${card} space-y-2 border-due p-3`}>
                    <p className="text-sm font-bold text-due">{t(['पक्का बंद करें? इसके बाद पुरानी एंट्री लॉक हो जाएँगी।', 'Close period? Entries inside this range will be locked.'])}</p>
                    <div className="flex gap-2">
                      <Action kind="secondary" onClick={() => setLockConfirm(false)}>{t(['रद्द', 'Cancel'])}</Action>
                      <Action kind="danger" onClick={() => { setLocked(true); setLockConfirm(false); setToast({ text: ['अवधि लॉक हो गई', 'Period locked'] }) }}>{t(['हाँ, लॉक करें', 'Lock now'])}</Action>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {toast && (
            <div className="absolute inset-x-3 bottom-3 z-20 flex items-center justify-between gap-2 rounded-xl bg-navy px-3 py-2 text-sm text-white shadow-lg">
              <span>{t(toast.text)}</span>
              {toast.undo && <button type="button" onClick={toast.undo} className="rounded-lg px-2 py-1 font-bold text-[#ffbc81]">{t(['वापस लें', 'UNDO'])}</button>}
            </div>
          )}
        </div>
      </div>

      <aside className={`${card} p-3`}>
        <p className="px-2 pb-2 text-sm font-bold text-primary">PARTS 04–05 · 360 × 800</p>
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
