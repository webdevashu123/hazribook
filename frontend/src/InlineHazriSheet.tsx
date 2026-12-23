import { useMemo, useState } from 'react'
import { Avatar, Bilingual, card, copyAt, DateStrip, Empty, iconButton, statusOptions } from './HazriControls'
import { dateCopy, money, moveDay, roles } from './hazri-data'
import type { Copy, Hazri, Worker } from './hazri-data'
import { HomeIcon } from './MobileHome'
import { ActionSpinner, HazriStampLoader } from './Loaders'

export type HazriCrewWorker = Worker & { id: number }

function SearchGlyph() {
  return (
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted">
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
}) {
  const [mode, setMode] = useState<'daily' | 'month'>('daily')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'pending' | 'present' | 'absent'>('all')
  const [draft, setDraft] = useState<Record<number, Hazri | null>>({})
  const [banner, setBanner] = useState<Copy | null>(null)
  const [savedCard, setSavedCard] = useState<{ present: number; absent: number; units: number; cost: number } | null>(null)
  const t = (c: Copy) => copyAt(en, c)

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
  }, [workers, draft, day])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return workers.filter(w => {
      const match = !q || [...w.name, ...roles[w.role]].some(s => s.toLowerCase().includes(q))
      if (!match) return false
      const m = currentMark(w.id)
      if (filter === 'pending') return m === null
      if (filter === 'present') return m !== null && m > 0
      if (filter === 'absent') return m === 0
      return true
    })
  }, [workers, query, filter, draft, day])

  const markOne = (workerId: number, value: number) => {
    setDraft(old => ({ ...old, [workerId]: value }))
    setBanner(null)
    setSavedCard(null)
  }

  const markAllPresent = () => {
    const next: Record<number, Hazri> = {}
    for (const w of workers) next[w.id] = 1
    setDraft(next)
    setSavedCard(null)
    setBanner(['सभी मज़दूर 1 (हाज़िर) पर सेट हैं — नीचे सेव करें।', 'All workers set to 1 (Present) — tap Save below.'])
  }

  const copyYesterday = async () => {
    if (onCopyYesterday) {
      await onCopyYesterday()
      setDraft({})
      setSavedCard(null)
      setBanner(['कल की हाज़री कॉपी हो गई — ज़रूरत हो तो बदलाव करें।', 'Copied yesterday’s attendance.'])
      return
    }
    const yday = moveDay(day, -1)
    const next: Record<number, Hazri | null> = {}
    let found = 0
    for (const w of workers) {
      const m = getMark(yday, w.id)
      if (m != null) { next[w.id] = m; found++ }
    }
    if (!found) {
      setBanner(['कल की कोई हाज़री नहीं मिली।', 'No attendance found for yesterday.'])
      return
    }
    setDraft(next)
    setSavedCard(null)
    setBanner(['कल की हाज़री कॉपी हो गई — ज़रूरी बदलाव कर के सेव करें।', 'Copied yesterday — tweak exceptions & Save.'])
  }

  const saveAll = async () => {
    const out: Record<number, Hazri | null> = {}
    for (const w of workers) out[w.id] = currentMark(w.id)
    await onSaveDay(out)
    setDraft({})
    setBanner(null)
    setSavedCard({ present: totals.present, absent: totals.absent, units: totals.units, cost: totals.cost })
  }

  const monthPrefix = day.slice(0, 7)
  const daysInMonth = new Date(Date.UTC(Number(monthPrefix.slice(0, 4)), Number(monthPrefix.slice(5, 7)), 0)).getUTCDate()
  const monthDates = Array.from({ length: daysInMonth }, (_, i) => `${monthPrefix}-${String(i + 1).padStart(2, '0')}`)
  const waSummary = `${siteName} · ${t(dateCopy(day))}\nPresent: ${savedCard?.present ?? totals.present} · Absent: ${savedCard?.absent ?? totals.absent}\nUnits: ${savedCard?.units ?? totals.units} · Cost: ${money(savedCard?.cost ?? totals.cost)}`
  const dirtyCount = Object.keys(draft).length

  return (
    <div className="space-y-4 pb-28">
      {/* 1. CLEAN PROGRESS HEADER CARD */}
      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-navy px-4 py-4 text-white sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-safety text-[#1e1206]">
              <HomeIcon name="hazri" size={24} />
            </span>
            <div>
              <h1 className="text-xl leading-tight font-extrabold sm:text-2xl">
                <Bilingual text={['दैनिक हाज़री रजिस्टर', 'Daily Hazri Register']} en={en} inline secondary="text-[#d4e2f4]" />
              </h1>
              <p className="mt-0.5 text-sm text-[#dce9fa]">{siteName} · {t(dateCopy(day))}</p>
            </div>
          </div>

          <div className="flex gap-1 rounded-xl bg-white/12 p-1" role="group" aria-label="View mode">
            <button
              type="button"
              onClick={() => setMode('daily')}
              className={`min-h-10 whitespace-nowrap rounded-lg px-3.5 text-sm font-bold transition ${
                mode === 'daily' ? 'bg-surface text-navy shadow-sm' : 'text-white/90 hover:bg-white/10'
              }`}
            >
              {t(['दैनिक शीट', 'Daily Sheet'])}
            </button>
            <button
              type="button"
              onClick={() => setMode('month')}
              className={`min-h-10 whitespace-nowrap rounded-lg px-3.5 text-sm font-bold transition ${
                mode === 'month' ? 'bg-surface text-navy shadow-sm' : 'text-white/90 hover:bg-white/10'
              }`}
            >
              {t(['महीना ग्रिड', 'Monthly Grid'])}
            </button>
          </div>
        </div>

        {/* Progress Bar Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-[200px] flex-1 items-center gap-3">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-soft">
              <div
                className={`h-full rounded-full transition-all duration-300 ${totals.pct === 100 ? 'bg-[#2e7d32]' : 'bg-safety'}`}
                style={{ width: `${totals.pct}%` }}
              />
            </div>
            <span className="shrink-0 text-sm font-extrabold tabular-nums text-primary">
              {totals.marked} / {workers.length} ({totals.pct}%)
            </span>
          </div>
          <div className="flex items-center gap-3 text-sm font-bold tabular-nums">
            <span className="text-credit">✓ {totals.present}</span>
            <span className="text-due">✕ {totals.absent}</span>
            <span className="text-[#805100]">◔ {totals.pending}</span>
            <span className="rounded-full bg-soft px-2.5 py-0.5 text-primary">{money(totals.cost)}</span>
          </div>
        </div>
      </section>

      {/* Live Stamp Loader when saving / copying */}
      {saving && <HazriStampLoader en={en} />}

      {/* Saved Confirmation Card */}
      {savedCard && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#a5d6a7] bg-[#eaf5e9] p-4 text-[#1e5624]">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#2e7d32] text-xl font-bold text-white">✓</span>
            <div>
              <strong className="block text-base">{t(['हाज़री सेव हो गई!', 'Hazri saved cleanly!'])}</strong>
              <span className="text-sm font-semibold tabular-nums">
                {savedCard.present} {t(['हाज़िर', 'present'])} · {savedCard.absent} {t(['गैरहाज़िर', 'absent'])} · {savedCard.units} {t(['यूनिट', 'units'])} · {money(savedCard.cost)}
              </span>
            </div>
          </div>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(waSummary)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1b7e3e] px-4 text-sm font-bold text-white hover:bg-[#146330]"
          >
            WhatsApp {t(['भेजें', 'Share'])}
          </a>
        </div>
      )}

      {mode === 'daily' ? (
        <>
          {/* 2. TOOLBAR: Date + Magnifying-Glass Search + 2 Clear Actions */}
          <div className={`${card} space-y-3 p-3.5 sm:p-4`}>
            <div className="flex flex-wrap items-center gap-2.5">
              <DateStrip day={day} onChange={d => { setDraft({}); setSavedCard(null); setBanner(null); onDay(d) }} en={en} />

              {/* Magnifying-glass search input with clear button */}
              <div className="flex min-h-12 min-w-[200px] flex-1 items-center gap-2 rounded-xl border-[1.5px] border-line bg-paper px-3 focus-within:border-navy focus-within:bg-surface">
                <SearchGlyph />
                <input
                  type="search"
                  className="h-11 w-full min-w-0 bg-transparent text-base text-ink placeholder:text-muted focus:outline-none"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder={t(['नाम या काम से खोजें…', 'Search by name or role…'])}
                  aria-label={t(['मज़दूर खोजें', 'Search workers'])}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label={t(['खोज साफ़ करें', 'Clear search'])}
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-soft text-sm font-bold text-primary hover:bg-navy hover:text-white"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={markAllPresent}
                  className="min-h-12 whitespace-nowrap rounded-xl bg-[#2e7d32] px-4 text-sm font-bold text-white shadow-sm hover:bg-[#24652a] active:scale-[0.98]"
                >
                  ✓ {t(['सब हाज़िर (1)', 'All Present (1)'])}
                </button>
                <button
                  type="button"
                  onClick={copyYesterday}
                  className="min-h-12 whitespace-nowrap rounded-xl border-[1.5px] border-navy bg-surface px-4 text-sm font-bold text-primary hover:bg-soft active:scale-[0.98]"
                >
                  ↺ {t(['कल जैसा', 'Copy Yesterday'])}
                </button>
              </div>
            </div>

            {/* Clean filter pills with live counts */}
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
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
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition ${
                      active
                        ? 'border-navy bg-navy text-white'
                        : 'border-line bg-surface text-primary hover:bg-soft'
                    }`}
                  >
                    <span>{t(lbl)}</span>
                    <span className={`rounded-full px-1.5 text-xs font-bold tabular-nums ${active ? 'bg-white/20 text-white' : 'bg-soft text-muted'}`}>
                      {count}
                    </span>
                  </button>
                )
              })}
              {banner && <span className="ml-auto rounded-lg bg-[#fff3df] px-3 py-1 text-xs font-bold text-[#633e0c]">{t(banner)}</span>}
            </div>
          </div>

          {/* 3. SINGLE UNIFIED REGISTER LIST (NO messy heavy borders — crisp pill track!) */}
          {visible.length === 0 ? (
            <div className={card}><Empty en={en} onReset={() => { setQuery(''); setFilter('all') }} /></div>
          ) : (
            <div className={`${card} overflow-hidden`}>
              <div className="hidden items-center justify-between border-b border-line bg-soft/70 px-5 py-2.5 text-xs font-bold tracking-wide text-muted uppercase sm:flex">
                <span>{t(['मज़दूर और दैनिक दर', 'Worker & Daily Rate'])}</span>
                <span className="pr-14">{t(['हाज़री चुनें (0 · 0.5 · 1 · 1.5 · 2)', 'Mark Hazri Units'])}</span>
              </div>
              <ul className="divide-y divide-line">
                {visible.map(w => {
                  const m = currentMark(w.id)
                  const wageToday = w.monthly ? 0 : w.rate * (m ?? 0)
                  const isDirty = Object.hasOwn(draft, w.id)
                  return (
                    <li
                      key={w.id}
                      className={`flex flex-col gap-3 px-4 py-3.5 transition sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                        isDirty ? 'bg-[#fffaf2]' : 'hover:bg-paper/60'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar initials={w.initials} role={w.role} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-base font-bold text-ink">{t(w.name)}</span>
                            {m === null ? (
                              <span className="rounded-full bg-[#fff3d9] px-2 py-0.5 text-[11px] font-bold text-[#805100]">
                                {t(['बाकी', 'Pending'])}
                              </span>
                            ) : m > 0 && !w.monthly ? (
                              <span className="rounded-full bg-[#eaf5e9] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#24652a]">
                                +{money(wageToday)}
                              </span>
                            ) : m === 0 ? (
                              <span className="rounded-full bg-[#ffefed] px-2 py-0.5 text-[11px] font-bold text-[#a92121]">
                                {t(['गैरहाज़िर', 'Absent'])}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-sm text-muted">
                            {t(roles[w.role])} · <span className="tabular-nums">{money(w.rate)}/{w.monthly ? t(['माह', 'mo']) : t(['दिन', 'day'])}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Unified segmented pill track */}
                        <div
                          className="grid flex-1 grid-cols-5 gap-1 rounded-full border border-line bg-paper p-1 sm:flex-none"
                          role="group"
                          aria-label={`Hazri for ${t(w.name)}`}
                        >
                          {statusOptions.map(opt => {
                            const selected = m === opt.value
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                aria-pressed={selected}
                                title={t(opt.name)}
                                onClick={() => markOne(w.id, opt.value)}
                                className="flex min-h-10 min-w-[44px] items-center justify-center rounded-full px-2.5 text-sm font-extrabold tabular-nums transition active:scale-95"
                                style={{
                                  backgroundColor: selected ? opt.color : 'transparent',
                                  color: selected ? '#ffffff' : opt.color,
                                  boxShadow: selected ? '0 2px 6px rgba(0,0,0,0.18)' : 'none',
                                }}
                              >
                                {opt.value}
                              </button>
                            )
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenDetail(w.id)}
                          className={`${iconButton} !size-10 rounded-full border border-line text-sm font-bold`}
                          title={t(['OT / नोट / अन्य', 'OT / Custom / Note'])}
                          aria-label={`Details for ${t(w.name)}`}
                        >
                          ⋯
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          {/* 4. GORGEOUS STICKY BOTTOM SAVE BAR */}
          <div className="fixed inset-x-0 bottom-[62px] z-30 border-t-2 border-navy bg-surface/98 px-4 py-3 shadow-[0_-4px_20px_rgba(23,44,69,0.12)] backdrop-blur lg:bottom-0 lg:left-60 lg:px-8">
            <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-sm font-bold tabular-nums">
                <span className="rounded-lg bg-[#eaf5e9] px-2.5 py-1 text-credit">✓ {totals.present} {t(['हाज़िर', 'Present'])}</span>
                <span className="rounded-lg bg-[#ffefed] px-2.5 py-1 text-due">✕ {totals.absent} {t(['गैरहाज़िर', 'Absent'])}</span>
                <span className="rounded-lg bg-soft px-2.5 py-1 text-primary">{totals.units} {t(['यूनिट', 'Units'])}</span>
                <span className="px-1 text-lg font-extrabold text-primary">{money(totals.cost)}</span>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={saveAll}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-safety px-6 font-extrabold text-[#1e1206] shadow-md transition hover:bg-[#ffaa52] active:scale-[0.98] disabled:opacity-70"
              >
                {saving ? <ActionSpinner className="size-5" /> : <HomeIcon name="hazri" size={20} />}
                <span>
                  {saving
                    ? t(['सेव हो रहा है…', 'Saving…'])
                    : dirtyCount > 0
                    ? t([`हाज़री सेव करें (${dirtyCount})`, `Save Changes (${dirtyCount})`])
                    : t(['हाज़री सेव करें', 'Save Hazri'])}
                </span>
              </button>
            </div>
          </div>
        </>
      ) : (
        /* MONTHLY GRID */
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
                    <th className="sticky left-0 z-10 border-r border-b border-line bg-surface px-3 py-2 text-left font-bold text-primary">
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
                            {val ?? '–'}
                          </button>
                        </td>
                      )
                    })}
                    <td className="sticky right-0 z-10 border-b border-l border-line bg-surface px-3 py-2 text-right font-extrabold text-primary">
                      {sum}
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
