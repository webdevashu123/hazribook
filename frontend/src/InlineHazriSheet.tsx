import { useEffect, useMemo, useRef, useState } from 'react'
import { Avatar, card, copyAt, DateStrip, Empty, statusOptions } from './HazriControls'
import { dateCopy, money, moveDay, roles } from './hazri-data'
import type { Copy, Hazri, Worker } from './hazri-data'
import { ActionSpinner, HazriStampLoader } from './Loaders'
import { todayIST } from './lib/api'

export type HazriCrewWorker = Worker & { id: number }

const unitChipLabels: Record<number, string> = {
  0: '✕',
  0.5: '½',
  1: '1',
  1.5: '1.5',
  2: '2',
}

function SearchGlyph() {
  return (
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

export default function InlineHazriSheet({
  en,
  siteName,
  day,
  onDay,
  workers,
  getMark,
  onSaveDay,
  onCopyYesterday,
  saving,
  isLocked,
  onOpenDetail,
  onDirtyChange,
  initialMode = 'daily',
}: {
  en: boolean
  siteName: string
  day: string
  onDay: (next: string) => void
  workers: HazriCrewWorker[]
  getMark: (dateKey: string, workerId: number) => Hazri | null
  onSaveDay: (marks: Record<number, Hazri | null>) => void | Promise<void>
  onCopyYesterday?: () => void | Promise<void>
  saving?: boolean
  isLocked?: boolean
  onOpenDetail: (workerId: number) => void
  onDirtyChange?: (dirtyCount: number) => void
  initialMode?: 'daily' | 'month'
}) {
  const [mode, setMode] = useState<'daily' | 'month'>(initialMode)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [filter, setFilter] = useState<'all' | 'pending' | 'present' | 'absent'>('all')
  const [sortPendingFirst, setSortPendingFirst] = useState(true)
  const [draft, setDraft] = useState<Record<number, Hazri | null>>({})
  const [undoSnapshot, setUndoSnapshot] = useState<Record<number, Hazri | null> | null>(null)
  const [undoTimerMsg, setUndoTimerMsg] = useState<string | null>(null)
  const [savedCard, setSavedCard] = useState<{ present: number; absent: number; units: number; cost: number } | null>(null)
  const [focusedIdx, setFocusedIdx] = useState<number>(0)
  const [justMarked, setJustMarked] = useState<{ id: number; value: number; at: number } | null>(null)
  const [holdingIds, setHoldingIds] = useState<Record<number, boolean>>({})
  const longPressTimer = useRef<number | null>(null)
  const undoTimeout = useRef<number | null>(null)
  const holdTimers = useRef<Record<number, number>>({})
  const t = (c: Copy) => copyAt(en, c)

  useEffect(() => {
    setMode(initialMode)
  }, [initialMode])

  const dirtyCount = Object.keys(draft).length
  useEffect(() => {
    onDirtyChange?.(dirtyCount)
    return () => onDirtyChange?.(0)
  }, [dirtyCount, onDirtyChange])

  const currentMark = (id: number): Hazri | null => (Object.hasOwn(draft, id) ? draft[id] : getMark(day, id))

  const totals = useMemo(() => {
    let present = 0
    let absent = 0
    let pending = 0
    let units = 0
    let cost = 0
    for (const w of workers) {
      const m = currentMark(w.id)
      if (m == null) pending++
      else if (m === 0) absent++
      else present++
      units += m ?? 0
      cost += w.monthly ? 0 : w.rate * (m ?? 0)
    }
    const marked = present + absent
    const pct = workers.length > 0 ? Math.round((marked / workers.length) * 100) : 0
    return { present, absent, pending, marked, pct, units: Number(units.toFixed(2)), cost }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workers, draft, day, getMark])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const items = workers.filter(w => {
      const match = !q || [...w.name, ...roles[w.role]].some(s => s.toLowerCase().includes(q))
      if (!match) return false
      // Keep just-marked row briefly visible on the Pending filter so user sees the selected color!
      if (filter === 'pending' && holdingIds[w.id]) return true
      const m = currentMark(w.id)
      if (filter === 'pending') return m === null
      if (filter === 'present') return m !== null && m > 0
      if (filter === 'absent') return m === 0
      return true
    })
    // HZ-9: Pending workers first based on SAVED state so rows NEVER jump instantly on tap!
    items.sort((a, b) => {
      if (sortPendingFirst) {
        const aP = getMark(day, a.id) === null ? 0 : 1
        const bP = getMark(day, b.id) === null ? 0 : 1
        if (aP !== bP) return aP - bP
      }
      return a.name[en ? 1 : 0].localeCompare(b.name[en ? 1 : 0])
    })
    return items
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workers, query, filter, sortPendingFirst, day, en, getMark, holdingIds, filter === 'all' ? 0 : draft])

  const showUndo = (prev: Record<number, Hazri | null>, message: string) => {
    if (undoTimeout.current) window.clearTimeout(undoTimeout.current)
    setUndoSnapshot(prev)
    setUndoTimerMsg(message)
    undoTimeout.current = window.setTimeout(() => {
      setUndoSnapshot(null)
      setUndoTimerMsg(null)
    }, 8000)
  }

  const markOne = (workerId: number, value: number) => {
    if (isLocked) return
    setDraft(old => ({ ...old, [workerId]: value }))
    setJustMarked({ id: workerId, value, at: Date.now() })
    setSavedCard(null)
    // Hold row visible for 1.1s on filtered views so user clearly sees the selected color!
    setHoldingIds(old => ({ ...old, [workerId]: true }))
    if (holdTimers.current[workerId]) window.clearTimeout(holdTimers.current[workerId])
    holdTimers.current[workerId] = window.setTimeout(() => {
      setHoldingIds(old => {
        if (!old[workerId]) return old
        const next = { ...old }
        delete next[workerId]
        return next
      })
      setJustMarked(cur => (cur?.id === workerId ? null : cur))
    }, 1100)
  }

  const markAllPresent = () => {
    if (isLocked) return
    const prev = { ...draft }
    const next: Record<number, Hazri> = {}
    for (const w of workers) next[w.id] = 1.5
    setDraft(next)
    setSavedCard(null)
    showUndo(prev, t([`सब हाज़िर 1.5 (${workers.length}) किया`, `Set all ${workers.length} to 1.5`]))
  }

  const copyYesterday = async () => {
    if (isLocked) return
    if (onCopyYesterday) {
      await onCopyYesterday()
      setDraft({})
      setSavedCard(null)
      return
    }
    const yday = moveDay(day, -1)
    const prev = { ...draft }
    const next: Record<number, Hazri | null> = {}
    let found = 0
    for (const w of workers) {
      const m = getMark(yday, w.id)
      if (m != null) { next[w.id] = m; found++ }
    }
    if (found) {
      setDraft(next)
      showUndo(prev, t([`कल से ${found} कॉपी हुए`, `Copied ${found} from yesterday`]))
    }
  }

  const saveAll = async () => {
    if (isLocked || saving) return
    const out: Record<number, Hazri | null> = {}
    for (const w of workers) out[w.id] = currentMark(w.id)
    await onSaveDay(out)
    setDraft({})
    setUndoSnapshot(null)
    setUndoTimerMsg(null)
    setSavedCard({ present: totals.present, absent: totals.absent, units: totals.units, cost: totals.cost })
  }

  // Keyboard shortcuts on desktop (ArrowUp/Down, Enter = mark present & next pending, Ctrl+S, Ctrl+Z)
  useEffect(() => {
    if (mode !== 'daily') return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (dirtyCount > 0) void saveAll()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && undoSnapshot) {
        e.preventDefault()
        setDraft(undoSnapshot)
        setUndoSnapshot(null)
        setUndoTimerMsg(null)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setFocusedIdx(i => Math.min(visible.length - 1, i + 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setFocusedIdx(i => Math.max(0, i - 1))
      } else if (e.key === 'Enter' && visible[focusedIdx]) {
        e.preventDefault()
        markOne(visible[focusedIdx].id, 1)
        const nextIdx = visible.findIndex((w, idx) => idx > focusedIdx && currentMark(w.id) === null)
        if (nextIdx >= 0) setFocusedIdx(nextIdx)
        else setFocusedIdx(i => Math.min(visible.length - 1, i + 1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, visible, focusedIdx, dirtyCount, undoSnapshot])

  const startLongPress = (workerId: number) => {
    if (longPressTimer.current) window.clearTimeout(longPressTimer.current)
    longPressTimer.current = window.setTimeout(() => {
      onOpenDetail(workerId)
      longPressTimer.current = null
    }, 500)
  }
  const clearLongPress = () => {
    if (longPressTimer.current) {
      window.clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }

  const monthPrefix = day.slice(0, 7)
  const daysInMonth = new Date(Date.UTC(Number(monthPrefix.slice(0, 4)), Number(monthPrefix.slice(5, 7)), 0)).getUTCDate()
  const monthDates = Array.from({ length: daysInMonth }, (_, i) => `${monthPrefix}-${String(i + 1).padStart(2, '0')}`)
  const waSummary = `${siteName} · ${t(dateCopy(day))}\nPresent: ${savedCard?.present ?? totals.present} · Absent: ${savedCard?.absent ?? totals.absent}\nUnits: ${savedCard?.units ?? totals.units} · Cost: ${money(savedCard?.cost ?? totals.cost)}`

  return (
    <div className={dirtyCount > 0 ? 'pb-20 lg:pb-6' : 'pb-4'}>
      {isLocked && (
        <div role="status" className="mb-3 rounded-xl border border-[#ead3aa] bg-[#fff3df] px-3.5 py-2.5 text-sm font-bold text-[#623c0b]">
          {t(['यह तारीख बंद सेटलमेंट में लॉक है।', 'This date is locked inside a closed settlement.'])}
        </div>
      )}

      {/* Undo Snackbar (HZ-4) */}
      {undoTimerMsg && undoSnapshot && (
        <div role="status" className="fixed inset-x-4 bottom-20 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-navy px-4 py-3 text-sm font-bold text-white shadow-lg lg:bottom-8">
          <span>{undoTimerMsg}</span>
          <button
            type="button"
            onClick={() => {
              setDraft(undoSnapshot)
              setUndoSnapshot(null)
              setUndoTimerMsg(null)
            }}
            className="min-h-9 rounded-lg bg-safety px-3 text-xs font-extrabold text-[#1e1206]"
          >
            {t(['वापस करें', 'Undo'])}
          </button>
        </div>
      )}

      {/* Saved Confirmation Card */}
      {savedCard && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#b9d9bd] bg-soft px-3.5 py-2.5 text-primary">
          <div className="text-sm font-bold tabular-nums">
            ✓ {savedCard.present} {t(['हाज़िर', 'present'])} · {savedCard.absent} {t(['गैरहाज़िर', 'absent'])} · {money(savedCard.cost)}
          </div>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(waSummary)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-10 items-center rounded-xl bg-navy px-3.5 text-xs font-bold text-white hover:bg-[#294c78]"
          >
            WhatsApp
          </a>
        </div>
      )}

      {saving && <div className="mb-3"><HazriStampLoader en={en} /></div>}

      {mode === 'daily' ? (
        /* HZ-6: Desktop 2-col (list + sticky right summary panel, NO overlapping fixed bar!) */
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-2.5">
            {/* HZ-1 / HZ-8: COMPACT STICKY TOP (~96px on mobile so >= 3 worker rows visible above the fold!) */}
            <div className="sticky top-0 z-10 -mx-3 overflow-hidden border-b border-line bg-paper/95 px-3 py-2 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:bg-surface sm:px-3 sm:py-2.5 sm:shadow-card">
              <div className="flex w-full min-w-0 items-center gap-1.5 sm:gap-2">
                <div className="min-w-0 flex-1 overflow-hidden">
                  <DateStrip day={day} maxDate={todayIST()} onChange={d => { setDraft({}); setSavedCard(null); onDay(d) }} en={en} />
                </div>
                <button
                  type="button"
                  aria-label={t(['खोजें', 'Search'])}
                  aria-expanded={searchOpen}
                  onClick={() => setSearchOpen(v => !v)}
                  className={`grid size-10 shrink-0 place-items-center rounded-xl border sm:size-11 ${searchOpen || query ? 'border-navy bg-navy text-white' : 'border-line bg-surface text-primary hover:bg-soft'}`}
                >
                  <SearchGlyph />
                </button>
              </div>

              {searchOpen && (
                <div className="mt-2 flex min-h-11 items-center gap-2 rounded-xl border border-line bg-paper px-3">
                  <input
                    type="search"
                    autoFocus
                    className="h-10 w-full bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder={t(['नाम या काम खोजें…', 'Search name or role…'])}
                  />
                  {query && <button type="button" onClick={() => setQuery('')} className="grid size-8 place-items-center rounded-full bg-soft text-xs font-bold text-primary">✕</button>}
                </div>
              )}

              {/* Single compact scrollable chip row */}
              <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
                {([
                  ['all', ['सभी', 'All'], workers.length],
                  ['pending', ['बाकी', 'Pending'], totals.pending],
                  ['present', ['हाज़िर', 'Present'], totals.present],
                  ['absent', ['गैरहाज़िर', 'Absent'], totals.absent],
                ] as const).map(([key, lbl, count]) => {
                  const active = filter === key
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border px-2.5 text-xs font-bold transition ${
                        active ? 'border-navy bg-navy text-white' : 'border-line bg-surface text-primary hover:bg-soft'
                      }`}
                    >
                      <span>{t(lbl)}</span>
                      <span className={`tabular-nums ${active ? 'text-[#ffba78]' : 'text-muted'}`}>{count}</span>
                    </button>
                  )
                })}
                <button
                  type="button"
                  onClick={() => setSortPendingFirst(v => !v)}
                  className="ml-auto inline-flex min-h-9 shrink-0 items-center rounded-full border border-line bg-surface px-2.5 text-xs font-semibold text-muted hover:text-primary"
                >
                  {sortPendingFirst ? t(['बाकी पहले', 'Pending 1st']) : t(['नाम से', 'A–Z'])}
                </button>
              </div>

              {/* Mobile quick bulk buttons (tiny single line!) */}
              <div className="mt-2 flex gap-2 lg:hidden">
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={markAllPresent}
                  className="min-h-10 flex-1 rounded-xl bg-navy px-3 text-xs font-bold text-white active:scale-[0.98] disabled:opacity-50"
                >
                  {t(['सब हाज़िर (1.5)', 'All Present (1.5)'])}
                </button>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => void copyYesterday()}
                  className="min-h-10 flex-1 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-primary active:scale-[0.98] disabled:opacity-50"
                >
                  {t(['कल जैसा', 'Copy Yesterday'])}
                </button>
              </div>
            </div>

            {/* WORKER REGISTER ROWS (HZ-3: 2-level on mobile with 5 equal 48px pills; compact single-line on desktop!) */}
            {visible.length === 0 ? (
              <div className={card}><Empty en={en} onReset={() => { setQuery(''); setFilter('all') }} /></div>
            ) : (
              <div className={`${card} overflow-hidden`}>
                <ul className="divide-y divide-line">
                  {visible.map((w, idx) => {
                    const m = currentMark(w.id)
                    const activeOpt = statusOptions.find(o => o.value === m)
                    const wageToday = w.monthly ? 0 : w.rate * (m ?? 0)
                    const isDirty = Object.hasOwn(draft, w.id)
                    const isFocused = idx === focusedIdx
                    const isJustMarked = justMarked?.id === w.id
                    return (
                      <li
                        key={w.id}
                        className={`px-3 py-2.5 transition-all duration-500 ease-out sm:px-4 ${
                          isJustMarked ? 'hb-row-confirm' : isFocused && !isDirty ? 'bg-soft/45' : 'hover:bg-paper/60'
                        }`}
                        style={
                          isJustMarked && activeOpt
                            ? { backgroundColor: activeOpt.tint }
                            : isDirty && activeOpt
                            ? { backgroundColor: `color-mix(in srgb, ${activeOpt.tint} 55%, var(--surface))` }
                            : undefined
                        }
                      >
                        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                          {/* Row Top: Avatar + Name + Role + Rate + Color-coded Status Badge */}
                          <div className="flex min-w-0 items-center gap-2.5 md:flex-1">
                            <Avatar initials={w.initials} role={w.role} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-[15px] font-bold text-ink">{t(w.name)}</span>
                                {m === null ? (
                                  <span className="shrink-0 rounded-full bg-[#fff3d9] px-1.5 py-0.5 text-[10px] font-bold text-[#805100]">
                                    {t(['बाकी', 'Pending'])}
                                  </span>
                                ) : m > 0 && !w.monthly ? (
                                  <span
                                    className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums"
                                    style={activeOpt ? { backgroundColor: activeOpt.tint, color: activeOpt.color } : undefined}
                                  >
                                    +{money(wageToday)}
                                  </span>
                                ) : m === 0 ? (
                                  <span className="shrink-0 rounded-full bg-[#ffefed] px-2 py-0.5 text-[10px] font-bold text-[#c62828]">
                                    {t(['गैरहाज़िर', 'Absent'])}
                                  </span>
                                ) : activeOpt ? (
                                  <span
                                    className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                                    style={{ backgroundColor: activeOpt.tint, color: activeOpt.color }}
                                  >
                                    {t(activeOpt.name)}
                                  </span>
                                ) : null}
                              </div>
                              <div className="text-xs text-muted">
                                {t(roles[w.role])} · <span className="tabular-nums">{money(w.rate)}/{w.monthly ? t(['माह', 'mo']) : t(['दिन', 'day'])}</span>
                              </div>
                            </div>
                          </div>

                          {/* Row Bottom / Right: 5 EQUAL 48px DISTINCTLY-COLOURED PILLS (long-press for custom 0–5) */}
                          <div
                            className="grid w-full min-w-0 grid-cols-5 gap-1 sm:gap-1.5 md:w-[300px] md:flex-none"
                            role="group"
                            aria-label={`Hazri for ${t(w.name)}`}
                          >
                            {statusOptions.map(opt => {
                              const selected = m === opt.value
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={isLocked}
                                  aria-pressed={selected}
                                  title={`${t(opt.name)} (${opt.value})`}
                                  onPointerDown={() => startLongPress(w.id)}
                                  onPointerUp={clearLongPress}
                                  onPointerLeave={clearLongPress}
                                  onPointerCancel={clearLongPress}
                                  onClick={() => markOne(w.id, opt.value)}
                                  className={`flex min-h-12 items-center justify-center rounded-xl border-[1.5px] text-sm font-extrabold tabular-nums transition-all duration-300 ease-out active:scale-95 disabled:opacity-50 ${
                                    selected && isJustMarked ? 'hb-mark-pop' : ''
                                  }`}
                                  style={selected ? {
                                    backgroundColor: opt.color,
                                    borderColor: opt.color,
                                    color: '#ffffff',
                                    boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
                                  } : {
                                    backgroundColor: 'var(--paper)',
                                    borderColor: 'var(--line)',
                                    color: opt.color,
                                  }}
                                >
                                  {unitChipLabels[opt.value] ?? opt.value}
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* HZ-6: DESKTOP STICKY SUMMARY PANEL (NO overlapping fixed bar!) */}
          <aside className={`${card} hidden space-y-4 p-4 lg:sticky lg:top-6 lg:block`}>
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-muted">{siteName}</div>
              <div className="text-base font-extrabold text-primary">{t(dateCopy(day))}</div>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-soft">
              <div className={`h-full rounded-full transition-all ${totals.pct === 100 ? 'bg-navy' : 'bg-safety'}`} style={{ width: `${totals.pct}%` }} />
            </div>
            <div className="grid grid-cols-2 gap-2 text-center text-sm tabular-nums">
              <div className="rounded-xl bg-paper p-2.5"><div className="text-lg font-extrabold text-primary">{totals.present}</div><div className="text-[11px] text-muted">{t(['हाज़िर', 'Present'])}</div></div>
              <div className="rounded-xl bg-paper p-2.5"><div className="text-lg font-extrabold text-due">{totals.absent}</div><div className="text-[11px] text-muted">{t(['गैरहाज़िर', 'Absent'])}</div></div>
              <div className="rounded-xl bg-paper p-2.5"><div className="text-lg font-extrabold text-[#805100]">{totals.pending}</div><div className="text-[11px] text-muted">{t(['बाकी', 'Pending'])}</div></div>
              <div className="rounded-xl bg-paper p-2.5"><div className="text-lg font-extrabold text-primary">{totals.units}</div><div className="text-[11px] text-muted">{t(['यूनिट', 'Units'])}</div></div>
            </div>
            <div className="flex items-center justify-between border-y border-line py-3">
              <span className="text-sm font-semibold text-muted">{t(['आज का खर्च', "Today's cost"])}</span>
              <strong className="text-xl font-extrabold tabular-nums text-primary">{money(totals.cost)}</strong>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                disabled={isLocked || saving}
                onClick={() => void saveAll()}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-safety px-4 font-extrabold text-[#1e1206] shadow-sm hover:bg-[#ffaa52] disabled:opacity-50"
              >
                {saving && <ActionSpinner />}
                <span>{dirtyCount > 0 ? t([`सेव करें (${dirtyCount})`, `Save (${dirtyCount})`]) : t(['हाज़री सेव करें', 'Save Hazri'])}</span>
              </button>
              <button
                type="button"
                disabled={isLocked}
                onClick={markAllPresent}
                className="min-h-11 w-full rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-[#294c78] disabled:opacity-50"
              >
                {t(['सब हाज़िर (1)', 'All Present (1)'])}
              </button>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => void copyYesterday()}
                className="min-h-11 w-full rounded-xl border border-line bg-surface px-4 text-sm font-bold text-primary hover:bg-soft disabled:opacity-50"
              >
                {t(['कल जैसा', 'Copy Yesterday'])}
              </button>
            </div>
            <p className="text-[11px] text-muted">
              {t(['शॉर्टकट: ↑/↓ चुनें · Enter हाज़िर · Ctrl+S सेव', 'Keys: ↑/↓ move · Enter = Present · Ctrl+S save'])}
            </p>
          </aside>

          {/* HZ-2: MOBILE 1-ROW SAVE BAR (ONLY shown while dirty, replaces bottom nav!) */}
          {dirtyCount > 0 && (
            <div className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-navy bg-surface px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(23,44,69,0.16)] lg:hidden">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 text-sm font-extrabold tabular-nums text-primary">
                  {totals.present} {t(['हाज़िर', 'present'])} · {money(totals.cost)}
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveAll()}
                  className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl bg-safety px-5 font-extrabold text-[#1e1206] shadow-sm active:scale-[0.98] disabled:opacity-60"
                >
                  {saving && <ActionSpinner className="size-4" />}
                  {t(['सेव करें', 'Save'])}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* MONTHLY GRID (HZ-10: Sticky worker column, tap cell -> Daily Sheet on that date) */
        <div role="region" aria-label={t(['महीने की हाज़री', 'Monthly Hazri grid'])} tabIndex={0} className={`${card} overflow-x-auto`}>
          <table className="min-w-max border-separate border-spacing-0 text-xs tabular-nums">
            <thead>
              <tr className="bg-soft text-primary">
                <th className="sticky left-0 z-20 border-r border-b border-line bg-soft px-3 py-2 text-left font-bold">
                  {t(['मज़दूर', 'Worker'])}
                </th>
                {monthDates.map((d, i) => (
                  <th
                    key={d}
                    className={`border-b border-line px-1 py-2 text-center font-bold ${d === day ? 'bg-[#fde9d4] text-[#67380b]' : ''}`}
                  >
                    {i + 1}
                  </th>
                ))}
                <th className="sticky right-0 z-20 border-b border-l border-line bg-soft px-3 py-2 text-right font-bold">
                  {t(['कुल', 'Total'])}
                </th>
              </tr>
            </thead>
            <tbody>
              {workers.map(w => {
                const vals = monthDates.map(d => getMark(d, w.id))
                const sum = vals.reduce<number>((acc, v) => acc + (v ?? 0), 0)
                return (
                  <tr key={w.id}>
                    <th className="sticky left-0 z-10 border-r border-b border-line bg-surface px-3 py-2 text-left font-bold text-primary whitespace-nowrap">
                      {t(w.name)}
                    </th>
                    {monthDates.map((d, idx) => {
                      const val = vals[idx]
                      const opt = statusOptions.find(o => o.value === val)
                      return (
                        <td key={d} className="border-b border-line p-0.5 text-center">
                          <button
                            type="button"
                            onClick={() => { onDay(d); setMode('daily') }}
                            className="grid size-8 place-items-center rounded font-bold hover:ring-2 hover:ring-navy"
                            style={opt ? { backgroundColor: opt.tint, color: opt.color } : undefined}
                            title={`${t(w.name)} · ${d}`}
                          >
                            {val === 0 ? 'A' : val ?? '–'}
                          </button>
                        </td>
                      )
                    })}
                    <td className="sticky right-0 z-10 border-b border-l border-line bg-surface px-3 py-2 text-right font-extrabold text-primary">
                      {Number(sum.toFixed(1))}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
