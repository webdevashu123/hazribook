import { useEffect, useMemo, useRef, useState } from 'react'
import { Action, Avatar, Balance, Bilingual, card, copyAt, field, SyncBadge } from './HazriControls'
import { business, dateCopy, money, roles } from './hazri-data'
import type { Copy } from './hazri-data'
import { HomeIcon } from './MobileHome'
import type {
  ApiInvite,
  ApiMember,
  ApiOrgSettings,
  ApiSettlement,
  ApiSettlementLine,
  ApiTxn,
  ApiWorker,
  ApiWorkLog,
  ApiWorkType,
  MappedWorker,
  SiteItem,
} from './lib/types'
import { apiFetch } from './lib/api'
import { categoryToRoleIndex, formatDateDMY, initialsOf, paiseToRupees, rupeesToPaise } from './lib/types'
import {
  ActionSpinner,
  ArchiveBoxLoader,
  PaisaCoinLoader,
  SettlementLockLoader,
  WorkBrickLoader,
  WorkersCardLoader,
} from './Loaders'

function SearchIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

function PhoneIcon() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.8 19.8 0 0 1 3.1 5.18 2 2 0 0 1 5.11 3h3a2 2 0 0 1 2 1.72c.12.9.33 1.77.62 2.6a2 2 0 0 1-.45 2.11L9 10.7a16 16 0 0 0 4.3 4.3l1.27-1.27a2 2 0 0 1 2.11-.45c.83.29 1.7.5 2.6.62A2 2 0 0 1 22 16.92Z" />
    </svg>
  )
}

function ChatIcon() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 11.5a8 8 0 0 1-11.7 7.1L4 20l1.3-4.1A8 8 0 1 1 20 11.5Z" />
    </svg>
  )
}

function EditIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

function BackArrowIcon() {
  return (
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M19 12H5" />
      <path d="m12 19-7-7 7-7" />
    </svg>
  )
}

function ArchiveIcon() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-primary">
      <rect x="3" y="4" width="18" height="4" rx="1" />
      <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4" />
    </svg>
  )
}

/* ============================================================================
   1. WORKERS VIEW (Live Search + Filters + Call/WhatsApp + Profile Panel)
   ============================================================================ */
export function WorkersSection({
  en,
  workers,
  siteName,
  canAdd,
  canViewMoney,
  canPay,
  onAddWorker,
  onEditWorker,
  onPay,
  onOpenReport,
  onArchiveWorker,
  initialBalFilter,
  loading,
}: {
  en: boolean
  workers: MappedWorker[]
  siteName: string
  canAdd: boolean
  canViewMoney: boolean
  canPay: boolean
  initialBalFilter?: 'all' | 'due' | 'adv'
  loading?: boolean
  onAddWorker: () => void
  onEditWorker: (worker: MappedWorker) => void
  onPay: (workerId: number) => void
  onOpenReport: (workerApiId: string) => void
  onArchiveWorker: (workerApiId: string, workerName: string) => Promise<void>
}) {
  const [query, setQuery] = useState('')
  const [balFilter, setBalFilter] = useState<'all' | 'due' | 'adv'>(initialBalFilter ?? 'all')
  const [sortBy, setSortBy] = useState<'name' | 'balance'>('name')
  const [selectedApiId, setSelectedApiId] = useState<string | null>(workers[0]?.apiId ?? null)
  const mobileProfileDialog = useRef<HTMLDialogElement>(null)
  const t = (c: Copy) => copyAt(en, c)

  const closeMobileProfile = () => {
    if (mobileProfileDialog.current?.open) mobileProfileDialog.current.close()
  }

  const openWorkerProfile = (apiId: string) => {
    setSelectedApiId(apiId)
    if (typeof window !== 'undefined' && window.innerWidth < 1280) {
      mobileProfileDialog.current?.showModal()
    }
  }

  useEffect(() => {
    if (initialBalFilter) setBalFilter(initialBalFilter)
  }, [initialBalFilter])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const items = workers.filter(w => {
      const okQ = !q || [...w.name, ...roles[w.role], w.mobile ?? ''].some(s => s.toLowerCase().includes(q))
      if (!okQ) return false
      if (balFilter === 'due') return w.balance > 0
      if (balFilter === 'adv') return w.balance < 0
      return true
    })
    items.sort((a, b) => sortBy === 'balance' ? b.balance - a.balance : a.name[en ? 1 : 0].localeCompare(b.name[en ? 1 : 0]))
    return items
  }, [workers, query, balFilter, sortBy, en])

  const activeWorker = workers.find(w => w.apiId === selectedApiId) ?? filtered[0] ?? null

  return (
    <div className="space-y-3">
      {/* WK-3: Inline header + compact + button on mobile (no wasted row!) */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-extrabold text-primary">
            <Bilingual text={['मज़दूर सूची', 'Workers']} en={en} inline />
          </h1>
          <p className="truncate text-xs text-muted">{workers.length} {t(['सक्रिय', 'active'])} · {siteName}</p>
        </div>
        {canAdd && (
          <button
            type="button"
            onClick={onAddWorker}
            aria-label={t(['नया मज़दूर', 'Add Worker'])}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-safety px-3.5 text-sm font-extrabold text-[#1e1206] shadow-sm hover:bg-[#ffaa52] sm:px-5"
          >
            <span className="text-lg leading-none">+</span>
            <span className="hidden sm:inline">{t(['नया मज़दूर', 'Add Worker'])}</span>
          </button>
        )}
      </div>

      <div className={`${card} flex flex-wrap items-center gap-2 p-3`}>
        <div className="flex min-h-11 min-w-[180px] flex-1 items-center gap-2 rounded-xl border border-line bg-paper px-3 focus-within:border-navy focus-within:bg-surface">
          <SearchIcon />
          <input
            type="search"
            className="h-10 w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t(['नाम, नंबर या काम खोजें…', 'Search name, phone or role…'])}
          />
          {query && <button type="button" onClick={() => setQuery('')} className="grid size-8 place-items-center rounded-full bg-soft text-xs font-bold text-primary">✕</button>}
        </div>
        {canViewMoney && (
          <div className="flex flex-wrap gap-1.5">
            {([['all', ['सभी', 'All']], ['due', ['देना है', 'Baaki']], ['adv', ['लेना है', 'Advance']]] as const).map(([k, lbl]) => (
              <button key={k} type="button" onClick={() => setBalFilter(k)} className={`min-h-10 rounded-full border px-3 text-xs font-bold ${balFilter === k ? 'border-navy bg-navy text-white' : 'border-line bg-surface text-primary hover:bg-soft'}`}>
                {t(lbl)}
              </button>
            ))}
          </div>
        )}
        <select aria-label="Sort workers" value={sortBy} onChange={e => setSortBy(e.target.value as 'name' | 'balance')} className="min-h-10 text-xs">
          <option value="name">{t(['क्रम: नाम', 'Sort: Name'])}</option>
          {canViewMoney && <option value="balance">{t(['ज़्यादा बाकी', 'Highest Baaki'])}</option>}
        </select>
      </div>

      {loading && workers.length === 0 ? (
        <WorkersCardLoader en={en} />
      ) : filtered.length === 0 ? (
        <div className={`${card} p-8 text-center text-muted`}>
          {workers.length === 0
            ? t(['इस साइट पर अभी कोई मज़दूर नहीं है। "+" दबाकर जोड़ें।', 'No workers yet. Tap "+" to add one.'])
            : t(['कोई मज़दूर नहीं मिला।', 'No matching workers found.'])}
        </div>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className={`${card} overflow-hidden`}>
            <ul className="divide-y divide-line">
              {filtered.map(w => {
                const active = activeWorker?.apiId === w.apiId
                return (
                  <li key={w.apiId} className={`flex items-center gap-2.5 px-3.5 py-3 transition sm:px-4 ${active ? 'bg-soft/75' : 'hover:bg-paper/60'}`}>
                    {/* WK-1 & WK-2: Row tap opens profile; Balance ALWAYS visible right-aligned; ONLY Call + WA on row! */}
                    <button
                      type="button"
                      onClick={() => openWorkerProfile(w.apiId)}
                      className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <Avatar initials={w.initials} role={w.role} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-bold text-ink">{t(w.name)}</div>
                        <div className="truncate text-xs text-muted">
                          {t(roles[w.role])}
                          {canViewMoney && <> · <span className="tabular-nums">{money(w.rate)}/{w.monthly ? t(['माह', 'mo']) : t(['दिन', 'day'])}</span></>}
                          {(w.monthDays ?? 0) > 0 && <> · <span className="tabular-nums">{w.monthDays}d</span></>}
                        </div>
                      </div>
                      {canViewMoney && (
                        <div className="shrink-0 text-right tabular-nums">
                          <div className={`text-sm font-extrabold ${w.balance > 0 ? 'text-due' : w.balance < 0 ? 'text-credit' : 'text-settled'}`}>
                            {money(Math.abs(w.balance))}
                          </div>
                          <div className="text-[10px] font-bold text-muted">
                            {w.balance > 0 ? t(['देना है', 'Dena hai']) : w.balance < 0 ? t(['लेना है', 'Lena hai']) : t(['चुकता', 'Settled'])}
                          </div>
                        </div>
                      )}
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      {w.mobile && <a href={`tel:${w.mobile}`} aria-label={`Call ${t(w.name)}`} className="grid size-11 place-items-center rounded-full bg-soft text-primary hover:bg-navy hover:text-white"><PhoneIcon /></a>}
                      {w.mobile && <a href={`https://wa.me/${w.mobile.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${t(w.name)}`} className="grid size-11 place-items-center rounded-full bg-soft text-primary hover:bg-navy hover:text-white"><ChatIcon /></a>}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          {activeWorker && (
            <aside className={`${card} hidden space-y-4 p-5 xl:block xl:sticky xl:top-20`}>
              <div className="flex items-center gap-3">
                <Avatar initials={activeWorker.initials} role={activeWorker.role} />
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-extrabold text-primary">{t(activeWorker.name)}</h2>
                  <p className="text-xs text-muted">{t(roles[activeWorker.role])} · {activeWorker.mobile ?? '—'}</p>
                </div>
              </div>
              {canViewMoney && (
                <div className={`rounded-xl p-4 text-center ${activeWorker.balance > 0 ? 'bg-[#ffefed] text-due' : activeWorker.balance < 0 ? 'bg-[#eaf5e9] text-credit' : 'bg-soft text-settled'}`}>
                  <div className="text-xs font-bold uppercase tracking-wide">
                    {activeWorker.balance > 0 ? t(['बाकी / देना है', 'Dena hai']) : activeWorker.balance < 0 ? t(['पेशगी / लेना है', 'Lena hai']) : t(['चुकता', 'Settled'])}
                  </div>
                  <div className="text-[32px] leading-tight font-extrabold tabular-nums">{money(Math.abs(activeWorker.balance))}</div>
                </div>
              )}
              <div className="space-y-2 rounded-xl bg-paper p-3 text-sm">
                {canViewMoney && <div className="flex justify-between"><span className="text-muted">{t(['दर', 'Rate'])}</span><strong>{money(activeWorker.rate)} / {activeWorker.monthly ? t(['माह', 'mo']) : t(['दिन', 'day'])}</strong></div>}
                {(activeWorker.monthDays ?? 0) > 0 && <div className="flex justify-between"><span className="text-muted">{t(['इस महीने हाज़री', 'This month'])}</span><strong className="tabular-nums">{activeWorker.monthDays} {t(['दिन', 'days'])}</strong></div>}
                <div className="flex justify-between"><span className="text-muted">{t(['साइट', 'Site'])}</span><strong>{siteName}</strong></div>
                {activeWorker.idLast4 && <div className="flex justify-between"><span className="text-muted">ID</span><strong>••••{activeWorker.idLast4}</strong></div>}
                {activeWorker.upiId && <div className="flex justify-between"><span className="text-muted">UPI</span><strong>{activeWorker.upiId}</strong></div>}
                {activeWorker.notes && <div className="flex justify-between gap-3"><span className="text-muted">{t(['भूमिका / नोट', 'Role / Note'])}</span><strong className="text-right">{activeWorker.notes}</strong></div>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {canPay && <button type="button" onClick={() => onPay(activeWorker.id)} className="min-h-12 rounded-xl bg-safety font-extrabold text-[#1e1206] hover:bg-[#ffaa52]">{t(['पैसा दें', 'Add Paisa'])}</button>}
                <Action kind="secondary" onClick={() => onOpenReport(activeWorker.apiId)}><HomeIcon name="report" size={18} />PDF</Action>
              </div>
              {canAdd && (
                <div className="grid grid-cols-2 gap-2 border-t border-line pt-3">
                  <button type="button" onClick={() => onEditWorker(activeWorker)} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-primary hover:bg-soft">
                    <EditIcon /> {t(['बदलें', 'Edit'])}
                  </button>
                  <button type="button" onClick={() => void onArchiveWorker(activeWorker.apiId, t(activeWorker.name))} className="min-h-11 rounded-xl border border-line px-3 text-xs font-bold text-due hover:bg-[#ffefed]">
                    {t(['आर्काइव', 'Archive'])}
                  </button>
                </div>
              )}
            </aside>
          )}
        </div>
      )}

      {/* Mobile Worker Profile Popup (with top-left bilingual Back button) */}
      <dialog
        ref={mobileProfileDialog}
        onClick={e => { if (e.target === mobileProfileDialog.current) closeMobileProfile() }}
        className={`${card} fixed inset-x-0 bottom-0 mx-auto max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-b-none rounded-t-2xl p-0 text-ink backdrop:bg-[#0b1a2c]/65 open:flex sm:inset-y-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-2xl xl:hidden`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-line bg-surface px-3.5 py-3">
          <button
            type="button"
            onClick={closeMobileProfile}
            aria-label="Back / वापस"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-paper px-3 text-primary transition hover:bg-soft active:scale-[0.98]"
          >
            <BackArrowIcon />
            <span className="flex flex-col items-start leading-tight">
              <span className="text-sm font-extrabold">{en ? 'Back' : 'वापस'}</span>
              <span className="text-[10px] font-semibold text-muted">{en ? 'वापस' : 'Back'}</span>
            </span>
          </button>
          <span className="text-xs font-bold text-muted">{en ? 'Profile · प्रोफ़ाइल' : 'प्रोफ़ाइल · Profile'}</span>
          <button
            type="button"
            onClick={closeMobileProfile}
            aria-label={t(['बंद करें', 'Close'])}
            className="grid size-10 place-items-center rounded-xl text-muted hover:bg-soft hover:text-primary"
          >
            ✕
          </button>
        </div>

        {activeWorker && (
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar initials={activeWorker.initials} role={activeWorker.role} />
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-extrabold text-primary">{t(activeWorker.name)}</h2>
                  <p className="text-xs text-muted">{t(roles[activeWorker.role])} · {activeWorker.mobile ?? '—'}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {activeWorker.mobile && <a href={`tel:${activeWorker.mobile}`} aria-label={`Call ${t(activeWorker.name)}`} className="grid size-10 place-items-center rounded-full bg-soft text-primary hover:bg-navy hover:text-white"><PhoneIcon /></a>}
                {activeWorker.mobile && <a href={`https://wa.me/${activeWorker.mobile.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${t(activeWorker.name)}`} className="grid size-10 place-items-center rounded-full bg-soft text-primary hover:bg-navy hover:text-white"><ChatIcon /></a>}
              </div>
            </div>

            {canViewMoney && (
              <div className={`rounded-2xl p-4 text-center ${activeWorker.balance > 0 ? 'bg-[#ffefed] text-due' : activeWorker.balance < 0 ? 'bg-[#eaf5e9] text-credit' : 'bg-soft text-settled'}`}>
                <div className="text-xs font-bold uppercase tracking-wide">
                  {activeWorker.balance > 0 ? (en ? 'Dena hai · देना है' : 'देना है · Dena hai') : activeWorker.balance < 0 ? (en ? 'Lena hai · लेना है' : 'लेना है · Lena hai') : (en ? 'Settled · चुकता' : 'चुकता · Settled')}
                </div>
                <div className="mt-0.5 text-[34px] leading-tight font-extrabold tabular-nums">{money(Math.abs(activeWorker.balance))}</div>
              </div>
            )}

            <div className="space-y-2.5 rounded-xl bg-paper p-3.5 text-sm">
              {canViewMoney && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted">{en ? 'Rate (दर)' : 'दर (Rate)'}</span>
                  <strong className="tabular-nums">{money(activeWorker.rate)} / {activeWorker.monthly ? t(['माह', 'mo']) : t(['दिन', 'day'])}</strong>
                </div>
              )}
              {(activeWorker.monthDays ?? 0) > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted">{en ? 'This month (इस महीने)' : 'इस महीने (This month)'}</span>
                  <strong className="tabular-nums">{activeWorker.monthDays} {t(['दिन', 'days'])}</strong>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-muted">{en ? 'Site (साइट)' : 'साइट (Site)'}</span>
                <strong>{siteName}</strong>
              </div>
              {activeWorker.idLast4 && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted">ID</span>
                  <strong>••••{activeWorker.idLast4}</strong>
                </div>
              )}
              {activeWorker.upiId && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted">UPI</span>
                  <strong>{activeWorker.upiId}</strong>
                </div>
              )}
              {activeWorker.notes && (
                <div className="flex justify-between gap-3">
                  <span className="text-muted">{en ? 'Role / Note (नोट)' : 'भूमिका / नोट (Note)'}</span>
                  <strong className="text-right">{activeWorker.notes}</strong>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {canPay && (
                <button
                  type="button"
                  onClick={() => { closeMobileProfile(); onPay(activeWorker.id) }}
                  className="min-h-12 rounded-xl bg-safety px-3 text-sm font-extrabold text-[#1e1206] hover:bg-[#ffaa52]"
                >
                  {en ? 'Add Paisa · पैसा दें' : 'पैसा दें · Add Paisa'}
                </button>
              )}
              <Action kind="secondary" onClick={() => { closeMobileProfile(); onOpenReport(activeWorker.apiId) }}>
                <HomeIcon name="report" size={18} />PDF
              </Action>
            </div>

            {canAdd && (
              <div className="grid grid-cols-2 gap-2.5 border-t border-line pt-3">
                <button
                  type="button"
                  onClick={() => { closeMobileProfile(); onEditWorker(activeWorker) }}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-primary hover:bg-soft"
                >
                  <EditIcon /> {en ? 'Edit · बदलें' : 'बदलें · Edit'}
                </button>
                <button
                  type="button"
                  onClick={() => { closeMobileProfile(); void onArchiveWorker(activeWorker.apiId, t(activeWorker.name)) }}
                  className="min-h-11 rounded-xl border border-line px-3 text-xs font-bold text-due hover:bg-[#ffefed]"
                >
                  {en ? 'Archive · आर्काइव' : 'आर्काइव · Archive'}
                </button>
              </div>
            )}
          </div>
        )}
      </dialog>
    </div>
  )
}

/* ============================================================================
   2. WORK LOG / PIECE-RATE REGISTER (Live PostgreSQL /api/v1/worklogs)
   ============================================================================ */
export function WorkSection({
  en,
  workers,
  workTypes,
  entries,
  day,
  loading,
  onAdd,
}: {
  en: boolean
  workers: MappedWorker[]
  workTypes: ApiWorkType[]
  entries: ApiWorkLog[]
  day: string
  loading?: boolean
  onAdd: (payload: {
    worker_id: string
    work_type_id: string
    work_date: string
    quantity: number
    unit: string
    counts_for_pay: boolean
    note?: string
  }) => Promise<void>
}) {
  const [workerId, setWorkerId] = useState(workers[0]?.apiId ?? '')
  const [typeId, setTypeId] = useState(workTypes[0]?.id ?? '')
  const [qty, setQty] = useState('120')
  const [countsForPay, setCountsForPay] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const t = (c: Copy) => copyAt(en, c)

  useEffect(() => {
    if (!workerId && workers[0]) setWorkerId(workers[0].apiId)
  }, [workers, workerId])
  useEffect(() => {
    if (!typeId && workTypes[0]) setTypeId(workTypes[0].id)
  }, [workTypes, typeId])

  const selectedType = workTypes.find(x => x.id === typeId)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const quantity = Number(qty)
    if (!workerId || !typeId || !Number.isFinite(quantity) || quantity <= 0) return
    setBusy(true)
    try {
      await onAdd({
        worker_id: workerId,
        work_type_id: typeId,
        work_date: day,
        quantity,
        unit: selectedType?.unit ?? 'sq ft',
        counts_for_pay: countsForPay,
        note: note.trim() || undefined,
      })
      setNote('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[26px] leading-tight font-extrabold text-primary">
          <Bilingual text={['काम का रजिस्टर', 'Work Register']} en={en} inline />
        </h1>
        <p className="text-sm text-muted">{t(['रोज़ का किया गया काम (प्लास्टर, चिनाई, शटरिंग, पेंटिंग)', 'Track daily measured work per worker'])}</p>
      </div>

      <form onSubmit={submit} className={`${card} space-y-3 p-4`}>
        <div className="grid gap-3 sm:grid-cols-[1.2fr_1fr_0.8fr_1.2fr] sm:items-end">
          <label className="grid gap-1 text-sm font-semibold">
            {t(['मज़दूर', 'Worker'])}
            <select value={workerId} onChange={e => setWorkerId(e.target.value)} className="min-h-11">
              {workers.map(w => <option key={w.apiId} value={w.apiId}>{t(w.name)}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {t(['काम का प्रकार', 'Work Type'])}
            <select value={typeId} onChange={e => setTypeId(e.target.value)} className="min-h-11">
              {workTypes.map(wt => <option key={wt.id} value={wt.id}>{en ? wt.name : (wt.name_hi || wt.name)}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {t(['मात्रा', 'Qty'])} ({selectedType?.unit ?? 'sq ft'})
            <input type="number" step="0.01" min="0.01" className={field} value={qty} onChange={e => setQty(e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {t(['नोट', 'Note'])}
            <input className={field} value={note} onChange={e => setNote(e.target.value)} placeholder="2nd floor..." />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-paper px-3 py-2 text-xs font-bold text-primary">
            <input type="checkbox" checked={countsForPay} onChange={e => setCountsForPay(e.target.checked)} className="size-4 accent-navy" />
            <span>{t(['हिसाब में जोड़ें', 'Include in earnings'])}</span>
            {selectedType && Number(qty) > 0 && (
              <span className="ml-1 rounded-full bg-soft px-2 py-0.5 tabular-nums text-navy">
                {countsForPay ? '+' : ''}{money(Math.round(Number(qty) * paiseToRupees(selectedType.default_rate_paise) * 100) / 100)}
              </span>
            )}
          </label>
          <button type="submit" disabled={busy || !workerId || !typeId} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-navy px-6 font-bold text-white hover:bg-[#294c78] disabled:opacity-50 sm:w-auto">{busy ? <ActionSpinner /> : '+'}{' '}{t(['जोड़ें', 'Log'])}</button>
        </div>
      </form>

      {busy && <WorkBrickLoader en={en} />}

      {loading && entries.length === 0 ? (
        <WorkBrickLoader en={en} label={['काम की सूची लोड हो रही है…', 'Loading work logs…']} />
      ) : (
      <div className={`${card} overflow-hidden`}>
        {entries.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">{t(['अभी कोई काम दर्ज नहीं है।', 'No work logs recorded yet.'])}</p>
        ) : (
          <ul className="divide-y divide-line">
            {entries.map(item => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <div>
                    <div className="font-bold text-ink">{item.worker_name} · <span className="text-primary">{en ? item.work_type_name : (item.work_type_name_hi || item.work_type_name)}</span></div>
                    <div className="text-xs text-muted">{formatDateDMY(item.work_date)}{item.note ? ` · ${item.note}` : ''}{item.counts_for_pay ? ` · ${money(paiseToRupees(item.amount_paise))}` : ''}</div>
                  </div>
                </div>
                <span className="rounded-full bg-soft px-3 py-1 text-sm font-bold text-primary">{item.quantity} {item.unit}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      )}
    </div>
  )
}

/* ============================================================================
   3. PAISA & APPEND-ONLY LEDGER (with Reverse — never deletes money!)
   ============================================================================ */
export function PaisaSection({
  en,
  workers,
  txns,
  loading,
  canRecord,
  onOpenKeypad,
  onEditTxn,
  onReverse,
}: {
  en: boolean
  workers: MappedWorker[]
  txns: ApiTxn[]
  loading?: boolean
  canRecord: boolean
  onOpenKeypad: (workerId: number | null) => void
  onEditTxn?: (txn: ApiTxn) => void
  onReverse: (txnId: string, reason: string) => Promise<void>
}) {
  const [filter, setFilter] = useState<'all' | 'payment' | 'advance' | 'deduction' | 'reversal'>('all')
  const [searchQ, setSearchQ] = useState('')
  const [reversingId, setReversingId] = useState<string | null>(null)
  const [reverseBusy, setReverseBusy] = useState(false)
  const [reason, setReason] = useState('')
  const t = (c: Copy) => copyAt(en, c)
  const totalDue = workers.reduce((s, w) => s + Math.max(0, w.balance), 0)
  const totalAdv = workers.reduce((s, w) => s + Math.max(0, -w.balance), 0)
  const totalPaid = txns.filter(x => x.type === 'payment' && !x.is_reversed).reduce((s, x) => s + paiseToRupees(x.amount_paise), 0)
  const visible = txns.filter(x => {
    if (filter !== 'all' && x.type !== filter) return false
    const q = searchQ.trim().toLowerCase()
    return !q || x.worker_name.toLowerCase().includes(q) || (x.note ?? '').toLowerCase().includes(q)
  })
  const groupedByDate = useMemo(() => {
    const map = new Map<string, ApiTxn[]>()
    for (const tx of visible) {
      const list = map.get(tx.txn_date) ?? []
      list.push(tx)
      map.set(tx.txn_date, list)
    }
    return Array.from(map.entries())
  }, [visible])
  const typeLabel = (tp: string) => {
    if (tp === 'payment') return t(['भुगतान', 'Payment'])
    if (tp === 'advance') return t(['पेशगी', 'Advance'])
    if (tp === 'deduction') return t(['कटौती', 'Deduction'])
    return t(['रिवर्सल', 'Reversal'])
  }

  const submitReverse = async (id: string) => {
    if (!reason.trim()) return
    setReverseBusy(true)
    try {
      await onReverse(id, reason.trim())
      setReversingId(null)
      setReason('')
    } finally {
      setReverseBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight font-extrabold text-primary">
            <Bilingual text={['पैसा और खाता', 'Paisa & Ledger']} en={en} inline />
          </h1>
          <p className="text-sm text-muted">{t(['भुगतान, पेशगी और कटौती का पूरा हिसाब सुरक्षित रखें', 'Track payments, advances, and deductions cleanly'])}</p>
        </div>
        {canRecord && (
          <button type="button" onClick={() => onOpenKeypad(null)} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-safety px-5 font-extrabold text-[#1e1206] hover:bg-[#ffaa52]">
            + {t(['पैसा दर्ज करें', 'Record Paisa'])}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className={`${card} p-4`}><div className="text-sm font-semibold text-muted">{t(['कुल देना है', 'Total Dena hai'])}</div><div className="mt-1 text-2xl font-extrabold tabular-nums text-due">{loading && workers.length === 0 ? '—' : money(totalDue)}</div></div>
        <div className={`${card} p-4`}><div className="text-sm font-semibold text-muted">{t(['कुल लेना है (पेशगी)', 'Advance excess'])}</div><div className="mt-1 text-2xl font-extrabold tabular-nums text-credit">{loading && workers.length === 0 ? '—' : money(totalAdv)}</div></div>
        <div className={`${card} p-4`}><div className="text-sm font-semibold text-muted">{t(['कुल भुगतान', 'Total Paid'])}</div><div className="mt-1 text-2xl font-extrabold tabular-nums text-primary">{loading && txns.length === 0 ? '—' : money(totalPaid)}</div></div>
      </div>

      {reverseBusy && <PaisaCoinLoader en={en} label={['एंट्री उलटी जा रही है…', 'Reversing entry…']} />}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-h-11 min-w-[180px] flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3">
          <SearchIcon />
          <input
            type="search"
            value={searchQ}
            onChange={e => setSearchQ(e.target.value)}
            placeholder={t(['नाम या नोट से खोजें…', 'Search worker or note…'])}
            className="h-10 w-full bg-transparent text-sm focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'payment', 'advance', 'deduction', 'reversal'] as const).map(tp => (
            <button key={tp} type="button" onClick={() => setFilter(tp)} className={`min-h-10 rounded-full border px-3 text-xs font-bold capitalize ${filter === tp ? 'border-navy bg-navy text-white' : 'border-line bg-surface text-primary hover:bg-soft'}`}>
              {tp === 'all' ? t(['सभी', 'All']) : typeLabel(tp)}
            </button>
          ))}
        </div>
      </div>

      {/* PA-3: Mobile card list with date groups */}
      <div className="space-y-3 sm:hidden">
        {loading && txns.length === 0 ? (
          <PaisaCoinLoader en={en} label={['हिसाब लोड हो रहा है…', 'Loading ledger…']} />
        ) : visible.length === 0 ? (
          <div className={`${card} p-6 text-center text-sm text-muted`}>{t(['कोई लेनदेन नहीं मिला।', 'No transactions yet.'])}</div>
        ) : groupedByDate.map(([dt, list]) => (
          <div key={dt} className="space-y-1.5">
            <div className="px-1 text-xs font-bold text-muted">{formatDateDMY(dt)}</div>
            <div className={`${card} divide-y divide-line overflow-hidden`}>
              {list.map(tx => {
                const isCredit = tx.direction === 'credit'
                return (
                  <div key={tx.id} className={`p-3.5 ${tx.is_reversed ? 'opacity-55 line-through' : ''}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-soft px-2 py-0.5 text-[11px] font-bold text-primary">{typeLabel(tx.type)}</span>
                          {tx.mode && <span className="text-[10px] font-bold uppercase text-muted">{tx.mode}</span>}
                        </div>
                        <div className="truncate font-bold text-ink">{tx.worker_name}</div>
                        {tx.note && <div className="truncate text-xs text-muted">{tx.note}</div>}
                      </div>
                      <div className="shrink-0 text-right">
                        <div className={`text-base font-extrabold tabular-nums ${isCredit ? 'text-credit' : 'text-due'}`}>
                          {isCredit ? '+' : '−'}{money(paiseToRupees(tx.amount_paise))}
                        </div>
                        {canRecord && tx.type !== 'opening' && tx.type !== 'reversal' && !tx.is_reversed && reversingId !== tx.id && (
                          <div className="mt-2 flex items-center justify-end gap-2">
                            {onEditTxn && (
                              <button type="button" onClick={() => onEditTxn(tx)} className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-line bg-surface px-3.5 text-xs font-extrabold text-primary shadow-sm hover:bg-soft active:scale-95">
                                <EditIcon />{t(['बदलें', 'Edit'])}
                              </button>
                            )}
                            <button type="button" onClick={() => { setReversingId(tx.id); setReason('') }} className="inline-flex min-h-10 items-center rounded-xl border border-due/40 bg-[#ffefed] px-3.5 text-xs font-extrabold text-due shadow-sm hover:bg-[#ffe1de] active:scale-95">
                              {t(['उलटें', 'Reverse'])}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    {canRecord && reversingId === tx.id && (
                      <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-paper p-2">
                        <input
                          autoFocus
                          className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs focus:border-navy focus:outline-none"
                          placeholder={t(['उलटने का कारण लिखें…', 'Reason to reverse…'])}
                          value={reason}
                          onChange={e => setReason(e.target.value)}
                        />
                        <button
                          type="button"
                          disabled={!reason.trim() || reverseBusy}
                          onClick={() => void submitReverse(tx.id)}
                          className="h-9 shrink-0 rounded-lg bg-due px-3 text-xs font-bold text-white disabled:opacity-50"
                        >
                          {t(['हाँ', 'OK'])}
                        </button>
                        <button
                          type="button"
                          onClick={() => setReversingId(null)}
                          className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface text-xs font-bold text-primary"
                          aria-label={t(['रद्द करें', 'Cancel'])}
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Ledger Table (PA-1 neutral chips + amount color rule) */}
      <div className={`${card} hidden overflow-x-auto sm:block`}>
        {loading && txns.length === 0 ? (
          <PaisaCoinLoader en={en} label={['हिसाब लोड हो रहा है…', 'Loading ledger…']} />
        ) : visible.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">{t(['कोई लेनदेन नहीं मिला।', 'No transactions yet.'])}</p>
        ) : (
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="bg-soft text-primary">
              <tr>
                <th className="p-3">{t(['तारीख', 'Date'])}</th>
                <th className="p-3">{t(['मज़दूर', 'Worker'])}</th>
                <th className="p-3">{t(['प्रकार', 'Type'])}</th>
                <th className="p-3">{t(['माध्यम', 'Mode'])}</th>
                <th className="p-3 text-right">{t(['रकम', 'Amount'])}</th>
                <th className="p-3">{t(['नोट', 'Note'])}</th>
                <th className="p-3 text-right">{t(['कार्रवाई', 'Action'])}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map(tx => {
                const isCredit = tx.direction === 'credit'
                return (
                  <tr key={tx.id} className={`hover:bg-paper/60 ${tx.is_reversed ? 'opacity-55 line-through' : ''}`}>
                    <td className="p-3 text-muted whitespace-nowrap">{formatDateDMY(tx.txn_date)}</td>
                    <td className="p-3 font-bold">{tx.worker_name}</td>
                    <td className="p-3">{typeLabel(tx.type)}</td>
                    <td className="p-3 uppercase text-xs text-muted">{tx.mode ?? '—'}</td>
                    <td className={`p-3 text-right font-extrabold ${isCredit ? 'text-credit' : 'text-due'}`}>{isCredit ? '+' : '−'}{money(paiseToRupees(tx.amount_paise))}</td>
                    <td className="p-3 text-muted">{tx.note ?? ''}</td>
                    <td className="p-3 text-right">
                      {tx.type === 'opening' ? (
                        <span className="text-xs text-muted" title={t(['ओपनिंग एंट्री बदली नहीं जा सकती', 'Opening entries cannot be reversed'])}>—</span>
                      ) : canRecord && tx.type !== 'reversal' && !tx.is_reversed && (
                        reversingId === tx.id ? (
                          <div className="inline-flex items-center gap-1">
                            <input className="h-8 w-28 rounded-lg border border-line bg-paper px-2 text-xs" placeholder="Reason" value={reason} onChange={e => setReason(e.target.value)} />
                            <button type="button" onClick={() => void submitReverse(tx.id)} className="h-8 rounded-lg bg-due px-2 text-xs font-bold text-white">OK</button>
                            <button type="button" onClick={() => setReversingId(null)} className="h-8 rounded-lg border border-line px-2 text-xs">✕</button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            {onEditTxn && (
                              <button type="button" onClick={() => onEditTxn(tx)} className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-extrabold text-primary hover:bg-soft active:scale-95">
                                <EditIcon />{t(['बदलें', 'Edit'])}
                              </button>
                            )}
                            <button type="button" onClick={() => { setReversingId(tx.id); setReason('') }} className="inline-flex min-h-9 items-center rounded-xl border border-due/40 bg-[#ffefed] px-3 text-xs font-extrabold text-due hover:bg-[#ffe1de] active:scale-95">
                              {t(['उलटें', 'Reverse'])}
                            </button>
                          </div>
                        )
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

/* ============================================================================
   4. SETTLEMENT (Live preview + Create + Close & Lock period!)
   ============================================================================ */
export function SettlementSection({
  en,
  day,
  siteId,
  settlements,
  canReopen,
  onPreview,
  onClosePeriod,
  onPayAndClose,
  onReopen,
}: {
  en: boolean
  day: string
  siteId: string | null
  settlements: ApiSettlement[]
  canReopen?: boolean
  onPreview: (start: string, end: string, siteId?: string) => Promise<ApiSettlementLine[]>
  onClosePeriod: (start: string, end: string, siteId?: string) => Promise<void>
  onPayAndClose?: (start: string, end: string, mode: 'cash' | 'upi' | 'bank', siteId?: string) => Promise<void>
  onReopen?: (settlementId: string, reason: string) => Promise<void>
}) {
  const [periodStart, setPeriodStart] = useState(`${day.slice(0, 7)}-01`)
  const [periodEnd, setPeriodEnd] = useState(day)
  const [lines, setLines] = useState<ApiSettlementLine[]>([])
  const [loading, setLoading] = useState(true)
  const [closing, setClosing] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [markAllPaid, setMarkAllPaid] = useState(false)
  const [payMode, setPayMode] = useState<'cash' | 'upi' | 'bank'>('cash')
  const t = (c: Copy) => copyAt(en, c)

  const loadPreview = async () => {
    if (!siteId) { setLoading(false); return }
    setLoading(true)
    try {
      const data = await onPreview(periodStart, periodEnd, siteId)
      setLines(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadPreview()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId])

  const totalPayable = lines.reduce((s, l) => s + paiseToRupees(l.payable_paise), 0)
  const totalUnpaidPos = lines.reduce((s, l) => s + Math.max(0, paiseToRupees(l.payable_paise)), 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-extrabold text-primary">
            <Bilingual text={['हिसाब बंद', 'Settlement']} en={en} inline />
          </h1>
          <p className="text-xs text-muted">{t(dateCopy(day))} · {t(['बंद होने पर इस अवधि की एंट्री लॉक हो जाती हैं', 'Closing locks all entries in this period'])}</p>
        </div>
        <div className="flex gap-2">
          <Action kind="secondary" onClick={() => window.print()}>{t(['PDF / प्रिंट', 'Print / PDF'])}</Action>
          {/* ST-2: Primary CTA uses orange/navy (red ONLY inside destructive confirm!) */}
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="min-h-11 rounded-xl bg-safety px-5 text-sm font-extrabold text-[#1e1206] shadow-sm hover:bg-[#ffaa52]"
          >
            {t(['हिसाब बंद करें', 'Close Period'])}
          </button>
        </div>
      </div>

      <div className={`${card} flex flex-wrap items-end gap-3 p-4`}>
        <label className="grid gap-1 text-xs font-bold">{t(['शुरू तारीख', 'From'])}<input type="date" className={field} value={periodStart} onChange={e => setPeriodStart(e.target.value)} /></label>
        <label className="grid gap-1 text-xs font-bold">{t(['अंत तारीख', 'To'])}<input type="date" className={field} value={periodEnd} onChange={e => setPeriodEnd(e.target.value)} /></label>
        <button type="button" onClick={() => void loadPreview()} disabled={loading} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-navy px-5 text-sm font-bold text-white hover:bg-[#294c78] disabled:opacity-50">
          {loading && <ActionSpinner />}
          {loading ? t(['गणना…', 'Calculating…']) : t(['हिसाब देखें', 'Preview'])}
        </button>
        <div className="ml-auto text-right">
          <div className="text-xs font-semibold text-muted">{t(['कुल देय', 'Total Payable'])}</div>
          <div className={`text-xl font-extrabold tabular-nums ${totalPayable >= 0 ? 'text-due' : 'text-credit'}`}>{loading ? '—' : money(Math.abs(totalPayable))}</div>
        </div>
      </div>

      {loading && <SettlementLockLoader en={en} />}

      {/* ST-1 / ST-5: Confirm with Pay-Now option + Carry-Forward Warning! */}
      {confirmOpen && (
        <div className={`${card} space-y-3 border-2 border-navy bg-soft p-4`}>
          <div className="text-sm font-bold text-primary">
            {markAllPaid
              ? t([`सभी बकाया (${money(totalUnpaidPos)}) को भुगतान दर्ज करके लॉक करें:`, `Record payment (${money(totalUnpaidPos)}) for all due workers and lock:`])
              : t([`चेतावनी: बिना भुगतान के लॉक करने पर ${money(totalUnpaidPos)} अगले महीने के बकाया में जुड़ जाएगा।`, `Warning: ${money(totalUnpaidPos)} unpaid will carry forward to next period balance.`])}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-primary">
              <input type="checkbox" checked={markAllPaid} onChange={e => setMarkAllPaid(e.target.checked)} className="size-4 accent-navy" />
              <span>{t(['सभी का भुगतान अभी दर्ज करें', 'Mark all payable paid now'])}</span>
            </label>
            {markAllPaid && (
              <div className="flex gap-1">
                {(['cash', 'upi', 'bank'] as const).map(m => (
                  <button key={m} type="button" onClick={() => setPayMode(m)} className={`min-h-9 rounded-full border px-3 text-xs font-bold uppercase ${payMode === m ? 'border-navy bg-navy text-white' : 'border-line bg-surface text-primary'}`}>{m}</button>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Action kind="secondary" disabled={closing} onClick={() => setConfirmOpen(false)}>{t(['रद्द', 'Cancel'])}</Action>
            <Action kind="danger" disabled={closing} onClick={async () => {
              setClosing(true)
              try {
                if (markAllPaid && onPayAndClose) {
                  await onPayAndClose(periodStart, periodEnd, payMode, siteId ?? undefined)
                } else {
                  await onClosePeriod(periodStart, periodEnd, siteId ?? undefined)
                }
                setConfirmOpen(false)
                setMarkAllPaid(false)
                await loadPreview()
              } finally {
                setClosing(false)
              }
            }}>{closing ? <ActionSpinner /> : null}{t(closing ? ['लॉक हो रहा है…', 'Locking…'] : [markAllPaid ? 'भुगतान व लॉक करें' : 'हाँ, लॉक करें', markAllPaid ? 'Pay & Lock' : 'Confirm Lock'])}</Action>
          </div>
        </div>
      )}

      {/* ST-3: Clean columns (Worker, Earned, Advance, Paid, Deduction, Payable) */}
      {!loading && (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="bg-soft text-primary">
              <tr>
                <th className="p-3">{t(['मज़दूर', 'Worker'])}</th>
                <th className="p-3 text-right">{t(['कमाई', 'Earned'])}</th>
                <th className="p-3 text-right">{t(['पेशगी', 'Advance'])}</th>
                <th className="p-3 text-right">{t(['भुगतान', 'Paid'])}</th>
                <th className="p-3 text-right">{t(['कटौती', 'Deduction'])}</th>
                <th className="p-3 text-right">{t(['देय', 'Payable'])}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lines.map(l => (
                <tr key={l.worker_id}>
                  <td className="p-3 font-bold">{l.worker_name}</td>
                  <td className="p-3 text-right">{money(paiseToRupees(l.earned_paise))}</td>
                  <td className="p-3 text-right">{money(paiseToRupees(l.advances_paise))}</td>
                  <td className="p-3 text-right">{money(paiseToRupees(l.payments_paise))}</td>
                  <td className="p-3 text-right">{money(paiseToRupees(l.deductions_paise))}</td>
                  <td className={`p-3 text-right font-extrabold ${l.payable_paise > 0 ? 'text-due' : 'text-credit'}`}>{money(paiseToRupees(l.payable_paise))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ST-4: Saved Settlements Cards with total payable, status & owner Reopen */}
      {settlements.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-base font-extrabold text-primary">{t(['पिछले सेटलमेंट', 'Saved Settlements'])}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {settlements.map(s => (
              <div key={s.id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
                <div>
                  <div className="font-bold text-primary">{formatDateDMY(s.period_start)} → {formatDateDMY(s.period_end)}</div>
                  <div className="text-xs text-muted tabular-nums">
                    {s.worker_count ?? 0} {t(['मज़दूर', 'workers'])}
                    {s.total_payable_paise != null ? ` · ${money(paiseToRupees(s.total_payable_paise))}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${s.status === 'closed' ? 'bg-soft text-primary' : 'bg-[#fff3d9] text-[#805100]'}`}>
                    {s.status === 'closed' ? t(['लॉक', 'Locked']) : t(['खुला', 'Open'])}
                  </span>
                  {canReopen && onReopen && s.status === 'closed' && (
                    <button
                      type="button"
                      onClick={() => {
                        const r = (window.prompt(en ? 'Reason to reopen settlement:' : 'सेटलमेंट दोबारा खोलने का कारण:') ?? '').trim()
                        if (r.length >= 3) void onReopen(s.id, r)
                      }}
                      className="min-h-9 rounded-lg border border-due/40 px-2.5 text-xs font-bold text-due hover:bg-[#ffefed]"
                    >
                      {t(['खोलें', 'Reopen'])}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

/* ============================================================================
   5. MORE / SETTINGS / TEAM (NO OTP) / SITES / SYNC / LOGOUT
   ============================================================================ */
export function MoreSection({
  en,
  dark,
  userName,
  userPhone,
  orgName,
  role,
  sites,
  settings,
  members,
  invites,
  archivedWorkers,
  canManage,
  canRestore,
  canViewMoney,
  onToggleDark,
  onToggleLang,
  onOpenReports,
  onOpenSettlement,
  onOpenWork,
  onCreateInvite,
  onSaveSettings,
  onCreateSite,
  onRestoreWorker,
  onRefreshArchived,
  hasAppPin,
  onSetAppPin,
  onClearAppPin,
  appInstalled,
  canInstallApp,
  onInstallApp,
  onLogout,
}: {
  en: boolean
  dark: boolean
  userName?: string
  userPhone?: string
  orgName: string
  role: 'owner' | 'munshi' | 'accountant'
  sites: SiteItem[]
  settings: ApiOrgSettings | null
  members: ApiMember[]
  invites: ApiInvite[]
  archivedWorkers: ApiWorker[]
  canManage: boolean
  canRestore: boolean
  canViewMoney: boolean
  onToggleDark: () => void
  onToggleLang: () => void
  onOpenReports: () => void
  onOpenSettlement: () => void
  onOpenWork?: () => void
  onCreateInvite: (role: 'munshi' | 'accountant', siteIds: string[]) => Promise<{ code: string; whatsapp_message: string }>
  onSaveSettings: (patch: Partial<ApiOrgSettings>) => Promise<void>
  onCreateSite: (name: string, address?: string) => Promise<void>
  onRestoreWorker: (workerApiId: string, workerName: string) => Promise<void>
  onRefreshArchived: () => Promise<void>
  hasAppPin: boolean
  onSetAppPin: (pin: string, auth?: { current_password?: string; current_pin?: string }) => Promise<void>
  onClearAppPin: (auth?: { current_password?: string; current_pin?: string }) => Promise<void>
  appInstalled?: boolean
  canInstallApp?: boolean
  onInstallApp?: () => void
  onLogout: () => void
}) {
  const [inviteRole, setInviteRole] = useState<'munshi' | 'accountant'>('munshi')
  const [latestInvite, setLatestInvite] = useState<{ code: string; msg: string } | null>(null)
  const [otMult, setOtMult] = useState(String(settings?.ot_multiplier ?? 2))
  const [divisor, setDivisor] = useState<'26' | '30' | 'actual'>(settings?.monthly_divisor ?? '26')
  const [backdate, setBackdate] = useState(String(settings?.munshi_backdate_days ?? 2))
  const [newSiteName, setNewSiteName] = useState('')
  const [newSiteAddr, setNewSiteAddr] = useState('')
  const [pinBusy, setPinBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [archiveLoading, setArchiveLoading] = useState(false)
  const [archiveQuery, setArchiveQuery] = useState('')
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [rcBusy, setRcBusy] = useState(false)
  const [curPwd, setCurPwd] = useState('')
  const [newPwd, setNewPwd] = useState('')
  const [pwdMsg, setPwdMsg] = useState('')
  const archiveRef = useRef<HTMLElement>(null)
  const t = (c: Copy) => copyAt(en, c)

  const openArchiveList = async () => {
    setShowArchived(true)
    setArchiveLoading(true)
    try {
      await onRefreshArchived()
    } finally {
      setArchiveLoading(false)
    }
    window.setTimeout(() => archiveRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }

  const filteredArchived = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase()
    if (!q) return archivedWorkers
    return archivedWorkers.filter(w => w.name.toLowerCase().includes(q) || (w.phone_e164 ?? '').includes(q))
  }, [archivedWorkers, archiveQuery])

  useEffect(() => {
    if (!settings) return
    setOtMult(String(settings.ot_multiplier))
    setDivisor(settings.monthly_divisor)
    setBackdate(String(settings.munshi_backdate_days))
  }, [settings])

  const generateCode = async () => {
    const res = await onCreateInvite(inviteRole, sites.map(s => s.id))
    setLatestInvite({ code: res.code, msg: res.whatsapp_message })
  }

  const saveRules = async () => {
    setSaving(true)
    try {
      await onSaveSettings({
        ot_multiplier: Math.min(4, Math.max(1, Number(otMult) || 2)),
        monthly_divisor: divisor,
        munshi_backdate_days: Math.min(30, Math.max(0, Number(backdate) || 2)),
      })
    } finally {
      setSaving(false)
    }
  }

  const addSite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newSiteName.trim()) return
    await onCreateSite(newSiteName.trim(), newSiteAddr.trim() || undefined)
    setNewSiteName('')
    setNewSiteAddr('')
  }

  const activeCode = latestInvite?.code ?? invites[0]?.code ?? null
  const activeMsg = latestInvite?.msg ?? (activeCode
    ? `Namaste, aapko "${orgName || t(business)}" HazriBook team me joda gaya hai.\nInvite Code: ${activeCode}\nApp khol kar "Invite Code" chunein aur apna password set karein.`
    : '')

  return (
    <div className="space-y-4">
      {/* MO-1: Profile Card at Top (Logout moved to bottom!) */}
      <section className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-navy text-base font-extrabold text-white">
            {(userName ?? orgName).slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold text-primary">{userName ?? orgName}</h1>
            <p className="truncate text-xs text-muted">{orgName} · <span className="font-bold uppercase text-primary">{role}</span>{userPhone ? ` · ${userPhone}` : ''}</p>
          </div>
        </div>
        {/* MO-2: Clean HI | EN Segmented Control */}
        <div className="flex rounded-xl border border-line bg-paper p-1 text-xs font-extrabold">
          <button type="button" onClick={() => en && onToggleLang()} className={`min-h-9 rounded-lg px-3 ${!en ? 'bg-navy text-white' : 'text-muted'}`}>हिंदी</button>
          <button type="button" onClick={() => !en && onToggleLang()} className={`min-h-9 rounded-lg px-3 ${en ? 'bg-navy text-white' : 'text-muted'}`}>English</button>
        </div>
      </section>

      {/* MO-1 / WR-3: Compact 2-col Mobile Shortcut Grid (zero tall stack!) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <button type="button" onClick={onOpenReports} className={`${card} flex min-h-16 items-center gap-2.5 p-3 text-left hover:bg-soft`}><HomeIcon name="report" size={20} /><strong className="text-sm text-primary">{t(['रिपोर्ट', 'Reports'])}</strong></button>
        <button type="button" onClick={onOpenSettlement} className={`${card} flex min-h-16 items-center gap-2.5 p-3 text-left hover:bg-soft`}><HomeIcon name="paisa" size={20} /><strong className="text-sm text-primary">{t(['हिसाब बंद', 'Settlement'])}</strong></button>
        {onOpenWork && (
          <button type="button" onClick={onOpenWork} className={`${card} flex min-h-16 items-center gap-2.5 p-3 text-left hover:bg-soft`}><HomeIcon name="worker" size={20} /><strong className="text-sm text-primary">{t(['काम (ठेका)', 'Work Log'])}</strong></button>
        )}
        <button type="button" onClick={onToggleDark} className={`${card} flex min-h-16 items-center gap-2.5 p-3 text-left hover:bg-soft`}><span className="text-lg font-extrabold text-primary">{dark ? '☀' : '☾'}</span><strong className="text-sm text-primary">{dark ? t(['लाइट मोड', 'Light']) : t(['डार्क मोड', 'Dark'])}</strong></button>
      </div>

      {/* Archived Workers List + Unarchive */}
      {(showArchived || archivedWorkers.length > 0) && (
        <section ref={archiveRef} className={`${card} space-y-3 p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ArchiveIcon />
              <h2 className="text-lg font-bold text-primary">{t(['आर्काइव मज़दूर सूची', 'Archived Workers List'])}</h2>
              <span className="rounded-full bg-soft px-2.5 py-0.5 text-xs font-bold text-primary">{archivedWorkers.length}</span>
            </div>
            <button type="button" onClick={() => setShowArchived(v => !v)} className="min-h-9 rounded-lg border border-line px-3 text-xs font-bold text-primary hover:bg-soft">
              {showArchived ? t(['छिपाएँ', 'Hide']) : t(['देखें', 'Show'])}
            </button>
          </div>
          {showArchived && (
            <>
              {archivedWorkers.length > 3 && (
                <div className="flex min-h-10 items-center gap-2 rounded-xl border-[1.5px] border-line bg-paper px-3 focus-within:border-navy focus-within:bg-surface">
                  <SearchIcon />
                  <input
                    type="search"
                    className="h-9 w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
                    value={archiveQuery}
                    onChange={e => setArchiveQuery(e.target.value)}
                    placeholder={t(['नाम या मोबाइल से खोजें…', 'Search archived workers…'])}
                  />
                </div>
              )}
              {archiveLoading ? (
                <ArchiveBoxLoader en={en} />
              ) : filteredArchived.length === 0 ? (
                <p className="rounded-xl bg-paper p-5 text-center text-sm text-muted">
                  {t(['अभी कोई आर्काइव मज़दूर नहीं है।', 'No archived workers right now.'])}
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {filteredArchived.map(w => (
                    <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar initials={initialsOf(w.name)} role={categoryToRoleIndex(w.category)} />
                        <div className="min-w-0">
                          <div className="truncate font-bold text-ink">{w.name}</div>
                          <div className="text-xs text-muted">
                            {t(roles[categoryToRoleIndex(w.category)])} · {w.phone_e164}
                            {canViewMoney && w.balance_paise !== null && <> · {money(paiseToRupees(w.balance_paise))}</>}
                          </div>
                        </div>
                      </div>
                      {canRestore && (
                        <button
                          type="button"
                          disabled={restoringId === w.id}
                          onClick={async () => {
                            setRestoringId(w.id)
                            try { await onRestoreWorker(w.id, w.name) } finally { setRestoringId(null) }
                          }}
                          className="min-h-10 rounded-xl bg-[#2e7d32] px-4 text-xs font-bold text-white hover:bg-[#24652a] disabled:opacity-50"
                        >
                          {restoringId === w.id ? '…' : t(['वापस जोड़ें (Unarchive)', 'Unarchive'])}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        {/* Team Invite (ZERO SMS OTP) */}
        <section className={`${card} space-y-3 p-5`}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-primary">{t(['टीम इनवाइट कोड', 'Team Invite Code'])}</h2>
            <span className="rounded-full bg-[#eaf5e9] px-2.5 py-0.5 text-xs font-bold text-credit">{t(['आसान जॉइनिंग', 'Quick Join'])}</span>
          </div>
          {canManage && (
            <>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1">
                {(['munshi', 'accountant'] as const).map(r => (
                  <button key={r} type="button" onClick={() => setInviteRole(r)} className={`min-h-10 rounded-lg text-sm font-bold capitalize ${inviteRole === r ? 'bg-navy text-white' : 'text-primary'}`}>{r}</button>
                ))}
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#eaf5e9] p-4">
                <div>
                  <div className="text-xs font-semibold text-credit">{activeCode ? 'SHARE ON WHATSAPP' : 'GENERATE INVITE'}</div>
                  <strong className="text-3xl tracking-[0.18em] text-navy">{activeCode ?? '------'}</strong>
                </div>
                <div className="flex flex-col gap-2">
                  {activeCode && <a href={`https://wa.me/?text=${encodeURIComponent(activeMsg)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#1b7e3e] px-4 text-sm font-bold text-white">WhatsApp</a>}
                  <button type="button" onClick={() => void generateCode()} className="min-h-9 rounded-lg border border-line bg-surface px-3 text-xs font-bold text-primary">{activeCode ? 'New Code' : 'Generate'}</button>
                </div>
              </div>
            </>
          )}
          <div className="divide-y divide-line text-sm">
            {members.map(m => (
              <div key={m.id} className="flex justify-between py-2">
                <span><strong>{m.name}</strong> · {m.phone_e164 ?? m.email ?? '—'}</span>
                <span className="font-bold uppercase text-navy">{m.role}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Business Rules + Add Site + Sync */}
        <section className={`${card} space-y-3 p-5`}>
          <h2 className="text-lg font-bold text-primary">{t(['बिज़नेस नियम और साइट्स', 'Business Rules & Sites'])}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-sm font-semibold">{t(['OT गुणांक (× दर)', 'OT Multiplier (× rate)'])}<input className={field} type="number" step="0.5" min="1" max="4" value={otMult} onChange={e => setOtMult(e.target.value)} disabled={!canManage} /></label>
            <label className="grid gap-1 text-sm font-semibold">{t(['मासिक भाग', 'Monthly Divisor'])}
              <select value={divisor} onChange={e => setDivisor(e.target.value as '26' | '30' | 'actual')} className="min-h-12" disabled={!canManage}>
                <option value="26">26 days</option>
                <option value="30">30 days</option>
                <option value="actual">Actual month</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">{t(['पुरानी तारीख सीमा (दिन)', 'Backdate Limit (days)'])}<input className={field} type="number" min="0" max="30" value={backdate} onChange={e => setBackdate(e.target.value)} disabled={!canManage} /></label>
          </div>
          {canManage && (
            <button type="button" onClick={() => void saveRules()} disabled={saving} className="min-h-10 rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-[#294c78] disabled:opacity-50">
              {saving ? '…' : t(['नियम सेव करें', 'Save Rules'])}
            </button>
          )}
          {canManage && (
            <form onSubmit={addSite} className="grid gap-2 border-t border-line pt-3 sm:grid-cols-[1fr_1fr_auto]">
              <input className={field} placeholder={t(['नई साइट का नाम', 'New site name'])} value={newSiteName} onChange={e => setNewSiteName(e.target.value)} />
              <input className={field} placeholder={t(['पता (वैकल्पिक)', 'Address (optional)'])} value={newSiteAddr} onChange={e => setNewSiteAddr(e.target.value)} />
              <button type="submit" className="min-h-12 rounded-xl bg-safety px-4 text-sm font-extrabold text-[#1e1206]">+ Site</button>
            </form>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
            <div>
              <strong className="text-sm text-primary">{t(['4-अंक m-PIN (क्लाउड सिंक)', '4-digit m-PIN (Cloud Synced)'])}</strong>
              <div className="text-xs text-muted">{t(['आपके सभी फ़ोन / कंप्यूटर पर एक ही PIN काम करेगा', 'Same m-PIN syncs across all your devices'])}</div>
            </div>
            <div className="flex items-center gap-2">
              {hasAppPin && (
                <button
                  type="button"
                  disabled={pinBusy}
                  onClick={async () => {
                    const curPin = (window.prompt(en ? 'Confirm current 4-digit m-PIN:' : 'मौजूदा 4 अंकों का m-PIN डालें:') ?? '').trim()
                    if (!curPin) return
                    const p = (window.prompt(en ? 'Enter new 4-digit m-PIN:' : 'नया 4 अंकों का m-PIN डालें:') ?? '').trim()
                    if (!p) return
                    if (!/^\d{4}$/.test(p)) { window.alert(en ? 'Please enter exactly 4 digits.' : 'कृपया ठीक 4 अंक डालें।'); return }
                    setPinBusy(true)
                    try { await onSetAppPin(p, { current_pin: curPin }) } catch (e: any) { window.alert(e?.message ?? 'Failed') } finally { setPinBusy(false) }
                  }}
                  className="min-h-10 rounded-full border border-line px-3 text-xs font-bold text-primary hover:bg-soft disabled:opacity-50"
                >
                  {t(['बदलें', 'Change'])}
                </button>
              )}
              <button
                type="button"
                disabled={pinBusy}
                onClick={async () => {
                  setPinBusy(true)
                  try {
                    if (hasAppPin) {
                      const curPin = (window.prompt(en ? 'Confirm current 4-digit m-PIN to turn OFF:' : 'm-PIN बंद करने के लिए मौजूदा 4 अंकों का PIN डालें:') ?? '').trim()
                      if (!curPin) return
                      await onClearAppPin({ current_pin: curPin })
                    } else {
                      const pw = (window.prompt(en ? 'Confirm your account password to enable m-PIN:' : 'm-PIN चालू करने के लिए अपना पासवर्ड डालें:') ?? '')
                      const p = (window.prompt(en ? 'Enter new 4-digit m-PIN:' : 'नया 4 अंकों का m-PIN डालें:') ?? '').trim()
                      if (!p) return
                      if (!/^\d{4}$/.test(p)) { window.alert(en ? 'Please enter exactly 4 digits.' : 'कृपया ठीक 4 अंक डालें।'); return }
                      await onSetAppPin(p, pw ? { current_password: pw } : undefined)
                    }
                  } catch (e: any) {
                    window.alert(e?.message ?? 'Failed')
                  } finally {
                    setPinBusy(false)
                  }
                }}
                className={`min-h-10 rounded-full px-4 text-xs font-bold disabled:opacity-50 ${hasAppPin ? 'bg-[#eaf5e9] text-credit' : 'bg-soft text-muted'}`}
              >
                {pinBusy ? '…' : hasAppPin ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-line p-3">
            <div><strong className="text-sm text-primary">{t(['डेटा बैकअप', 'Cloud Backup'])}</strong><div className="text-xs text-muted">{t(['आपका सारा डेटा सुरक्षित रूप से सेव है', 'Your records are safely backed up'])}</div></div>
            <SyncBadge state="synced" en={en} />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-line bg-paper p-3">
            <div>
              <strong className="text-sm text-primary">{t(['2 साल डेटा नियम', '2-Year Data Retention'])}</strong>
              <div className="text-xs text-muted">{t(['2 साल से पुरानी हाज़री, काम और पैसे की एंट्री अपने आप साफ़ हो जाती हैं।', 'Attendance, work & payment records older than 2 years auto-delete daily.'])}</div>
            </div>
            <span className="shrink-0 rounded-full bg-soft px-2.5 py-1 text-[11px] font-bold text-primary">{t(['2 साल', '2 YRS'])}</span>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
            <div className="flex items-center gap-3">
              <img src="/icon.svg" alt="" className="size-10 shrink-0 rounded-xl" />
              <div>
                <strong className="text-sm text-primary">{t(['फ़ोन ऐप (होम स्क्रीन)', 'Install Phone App'])}</strong>
                <div className="text-xs text-muted">
                  {appInstalled
                    ? t(['फ़ोन में इंस्टॉल हो चुका है ✓', 'Installed on this device ✓'])
                    : t(['बिना ब्राउज़र बार के पूरा ऐप जैसा चलाएँ।', 'Runs full-screen like a native app.'])}
                </div>
              </div>
            </div>
            {!appInstalled && (
              <button
                type="button"
                onClick={() => {
                  if (canInstallApp && onInstallApp) onInstallApp()
                  else window.alert(en ? 'Open Chrome menu (⋮) → "Add to Home screen" / "Install app".' : 'Chrome में ऊपर 3-dot (⋮) → "Install app / Add to Home screen" दबाएँ।')
                }}
                className="min-h-10 shrink-0 rounded-xl bg-safety px-3.5 text-xs font-extrabold text-[#1e1206] hover:bg-[#ffaa52]"
              >
                {t(['इंस्टॉल करें', 'Install'])}
              </button>
            )}
          </div>
        </section>
      </div>

      {/* MO-4: Account Security (Recovery Codes & Change Password — NO OTP!) */}
      <section className={`${card} space-y-3 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-primary">{t(['खाता सुरक्षा (रिकवरी कोड)', 'Account Security & Recovery Codes'])}</h2>
            <p className="text-xs text-muted">{t(['पासवर्ड भूलने पर काम आने वाले 10 एक-बारगी कोड — बिना OTP।', '10 one-time recovery codes if you forget your password (no OTP).'])}</p>
          </div>
          <button
            type="button"
            disabled={rcBusy}
            onClick={async () => {
              const pw = window.prompt(en ? 'Confirm your current password to generate new recovery codes:' : 'नए रिकवरी कोड बनाने के लिए अपना मौजूदा पासवर्ड डालें:')
              if (!pw) return
              setRcBusy(true)
              try {
                const res = await apiFetch<{ codes: string[] }>('/auth/recovery-codes/generate', {
                  method: 'POST',
                  body: { current_password: pw },
                })
                setRecoveryCodes(res.codes)
              } catch (e: any) {
                window.alert(e?.message ?? 'Could not generate recovery codes')
              } finally {
                setRcBusy(false)
              }
            }}
            className="min-h-10 rounded-xl bg-navy px-4 text-xs font-bold text-white hover:bg-[#294c78] disabled:opacity-50"
          >
            {rcBusy ? '…' : t(['नए 10 कोड बनाएं', 'Generate 10 Codes'])}
          </button>
        </div>

        {recoveryCodes && (
          <div className="space-y-2 rounded-xl border border-line bg-paper p-3.5">
            <div className="text-xs font-bold text-due">{t(['इन कोड्स को अभी कहीं सुरक्षित लिख लें — यह दोबारा नहीं दिखेंगे।', 'Save these codes now — they are only shown once.'])}</div>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs font-extrabold sm:grid-cols-5">
              {recoveryCodes.map(c => (
                <code key={c} className="rounded-lg border border-line bg-surface px-2 py-1.5 text-center text-primary">{c}</code>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void navigator.clipboard?.writeText(recoveryCodes.join('\n'))}
              className="min-h-9 rounded-lg border border-line bg-surface px-3 text-xs font-bold text-primary hover:bg-soft"
            >
              {t(['सभी कॉपी करें', 'Copy all'])}
            </button>
          </div>
        )}

        <form
          onSubmit={async e => {
            e.preventDefault()
            setPwdMsg('')
            try {
              await apiFetch('/auth/change-password', { method: 'POST', body: { current_password: curPwd, new_password: newPwd } })
              setCurPwd('')
              setNewPwd('')
              setPwdMsg(en ? 'Password updated ✓' : 'पासवर्ड बदल गया ✓')
            } catch (err: any) {
              setPwdMsg(err?.message ?? (en ? 'Failed to change password' : 'पासवर्ड नहीं बदला जा सका'))
            }
          }}
          className="grid gap-2 border-t border-line pt-3 sm:grid-cols-[1fr_1fr_auto]"
        >
          <input type="password" className={field} placeholder={t(['वर्तमान पासवर्ड', 'Current password'])} value={curPwd} onChange={e => setCurPwd(e.target.value)} required />
          <input type="password" minLength={6} className={field} placeholder={t(['नया पासवर्ड (6+)', 'New password (6+)'])} value={newPwd} onChange={e => setNewPwd(e.target.value)} required />
          <button type="submit" className="min-h-12 rounded-xl border border-navy px-4 text-xs font-bold text-primary hover:bg-soft">{t(['पासवर्ड बदलें', 'Change'])}</button>
        </form>
        {pwdMsg && <p className="text-xs font-bold text-primary">{pwdMsg}</p>}
      </section>

      {/* Hindi Step-by-Step Visual Guide */}
      <a
        href="/guide/"
        className={`${card} flex min-h-14 items-center justify-between gap-3 border-2 border-navy/15 bg-soft/60 px-4 py-3 text-primary transition hover:border-navy hover:bg-soft`}
      >
        <div className="min-w-0">
          <div className="text-sm font-extrabold text-primary">
            {t(['ऐप गाइड (हिंदी में, फोटो सहित)', 'App Guide (Hindi, Step-by-Step)'])}
          </div>
          <div className="text-xs text-muted">
            {t(['अध्याय 1–5: हर बटन कैसे काम करता है देखें', 'Chapters 1–5 with screenshots & animations'])}
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-navy px-3 py-1 text-xs font-bold text-white">
          {t(['खोलें →', 'Open →'])}
        </span>
      </a>

      {/* MO-1: Sign Out cleanly at the bottom */}
      <div className="pt-2">
        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-12 w-full items-center justify-center rounded-xl border border-due/40 bg-surface text-sm font-bold text-due hover:bg-[#ffefed]"
        >
          {t(['लॉग आउट', 'Sign Out'])}
        </button>
      </div>
    </div>
  )
}
