import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, PointerEvent, ReactNode } from 'react'
import { Action, Bilingual, card, copyAt, DateStrip, Empty, field, HazriChips, iconButton, Offline, statusOptions } from './HazriControls'
import { dateCopy, money, moveDay, roles } from './hazri-data'
import type { Copy, Hazri, Worker } from './hazri-data'
import { HomeIcon } from './MobileHome'

export type CrewWorker = Worker & { id: number }
export type DayMarks = Record<number, Hazri | null>
export type ShiftDetail = { ot: string; checkIn: string; checkOut: string; work: string; quantity: string; note: string; photo?: File }
const blank: ShiftDetail = { ot: '', checkIn: '', checkOut: '', work: '', quantity: '', note: '' }
const rowHeight = 72
const getTotals = (crew: CrewWorker[], values: DayMarks) => crew.reduce((sum, worker) => {
  const mark = values[worker.id]
  if (mark == null) sum.pending++
  else if (mark === 0) sum.absent++
  else sum.present++
  sum.units += mark ?? 0
  sum.cost += worker.monthly ? 0 : worker.rate * (mark ?? 0)
  return sum
}, { pending: 0, absent: 0, present: 0, units: 0, cost: 0 })
type Totals = ReturnType<typeof getTotals>
const label = (en: boolean, words: Copy) => copyAt(en, words)

function TotalsStrip({ totals, en, saved = false }: { totals: Totals; en: boolean; saved?: boolean }) {
  const items: { words: Copy; value: string | number; tone: string }[] = [
    { words: ['हाज़िर', 'Present'], value: totals.present, tone: 'text-credit' },
    ...(saved ? [{ words: ['गैरहाज़िर', 'Absent'] as Copy, value: totals.absent, tone: 'text-due' }] : []),
    { words: ['यूनिट', 'Units'], value: totals.units, tone: 'text-primary' },
    { words: ['खर्च', 'Cost'], value: money(totals.cost), tone: 'text-primary' },
  ]
  return <dl aria-live={saved ? 'off' : 'polite'} className={`grid divide-x divide-line ${saved ? 'grid-cols-2 gap-y-3' : 'grid-cols-3'}`}>
    {items.map(item => <div key={item.words[1]} className="flex min-w-0 flex-col items-center px-1 text-center"><dt className="text-sm leading-tight font-medium text-muted">{label(en, item.words)}</dt><dd className={`break-words text-lg leading-tight font-extrabold tracking-tight tabular-nums ${item.tone}`}>{item.value}</dd></div>)}
  </dl>
}

function HazriRow({ en, worker, mark, onMark, onDetails, hasDetails }: { en: boolean; worker: CrewWorker; mark: number | null; onMark: (value: number) => void; onDetails: () => void; hasDetails: boolean }) {
  const timer = useRef(0)
  const start = useRef({ x: 0, y: 0 })
  const clear = () => window.clearTimeout(timer.current)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const hold = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button') || event.button !== 0) return
    start.current = { x: event.clientX, y: event.clientY }
    clear()
    timer.current = window.setTimeout(onDetails, 520)
  }
  const name = label(en, worker.name)
  const custom = mark != null && !statusOptions.some(option => option.value === mark)
  return <li className="grid h-[72px] grid-rows-[24px_48px] bg-surface px-2 shadow-[inset_0_-1px_var(--line)] sm:grid-cols-[minmax(0,1fr)_minmax(290px,52%)] sm:grid-rows-1 sm:items-center sm:px-3">
    <div onPointerDown={hold} onPointerUp={clear} onPointerCancel={clear} onPointerLeave={clear} onPointerMove={event => { if (Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > 8) clear() }} className="flex min-w-0 items-center gap-1.5 select-none sm:gap-2">
      <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-soft text-xs font-extrabold text-primary sm:size-9 sm:text-sm">{worker.initials}</span>
      <span className="min-w-0 truncate text-sm font-extrabold text-ink" title={name}>{name}</span>
      <span className="min-w-0 shrink truncate text-sm text-muted">· {label(en, roles[worker.role])}</span>
      {custom && <span className="shrink-0 text-sm font-bold tabular-nums text-primary">{mark}</span>}
    </div>
    <div role="group" aria-label={`${label(en, ['हाज़री', 'Hazri'])}: ${name}`} className="grid min-w-0 grid-cols-[repeat(5,minmax(0,1fr))_48px] items-center gap-0.5 min-[360px]:gap-1.5">
      {statusOptions.map(option => {
        const selected = mark === option.value
        return <button key={option.value} aria-pressed={selected} aria-label={`${name}: ${option.value} ${label(en, option.name)}`} onClick={() => onMark(option.value)} className="flex min-h-12 min-w-0 items-center justify-center rounded-full px-0.5">
          <span className="flex min-h-8 w-full items-center justify-center rounded-full border bg-white text-sm leading-none font-extrabold tabular-nums" style={{ borderColor: option.color, color: selected ? '#ffffff' : option.color, backgroundColor: selected ? option.color : '#ffffff' }}>{option.value}</span>
        </button>
      })}
      <button onClick={onDetails} aria-label={`${label(en, ['काम की जानकारी', 'Shift details'])}: ${name}`} className={`${iconButton} relative`}><span aria-hidden="true" className="text-xl font-bold leading-none">⋯</span>{hasDetails && <span aria-hidden="true" className="absolute top-2 right-2 size-1.5 rounded-full bg-safety"/>}</button>
    </div>
  </li>
}

function ShiftForm({ en, initial, onSave }: { en: boolean; initial: ShiftDetail; onSave: (value: ShiftDetail) => void }) {
  const [detail, setDetail] = useState(initial)
  const [photoUrl, setPhotoUrl] = useState('')
  const [photoError, setPhotoError] = useState<Copy | null>(null)
  useEffect(() => {
    if (!detail.photo) { setPhotoUrl(''); return }
    const objectUrl = URL.createObjectURL(detail.photo)
    setPhotoUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [detail.photo])
  const update = (key: keyof Omit<ShiftDetail, 'photo'>, value: string) => setDetail(old => ({ ...old, [key]: value }))
  const submit = (event: FormEvent) => { event.preventDefault(); onSave(detail) }
  return <form className="space-y-3" onSubmit={submit}>
    <div className="grid grid-cols-2 gap-2">
      {([
        ['checkIn', ['आने का समय', 'In time'], 'time'],
        ['checkOut', ['जाने का समय', 'Out time'], 'time'],
        ['ot', ['ओवरटाइम घंटे', 'OT hours'], 'number'],
        ['quantity', ['काम की मात्रा', 'Work quantity'], 'number'],
      ] as const).map(([key, words, type]) => <label key={key} className="grid min-w-0 gap-1 text-sm font-semibold"><Bilingual text={words} en={en}/><input type={type} className={`${field} min-w-0 px-2`} value={detail[key]} onChange={event => update(key, event.target.value)} {...(type === 'number' ? { min: '0', step: '0.25', max: key === 'ot' ? 24 : 10000000 } : {})}/></label>)}
    </div>
    <label className="grid gap-1 text-sm font-semibold"><Bilingual text={['काम का प्रकार', 'Work type']} en={en}/><input value={detail.work} className={field} onChange={event => update('work', event.target.value)} maxLength={80} placeholder={label(en, ['जैसे: ईंट की चिनाई', 'e.g. Brickwork'])}/></label>
    <label className="grid gap-1 text-sm font-semibold"><Bilingual text={['नोट', 'Note']} en={en}/><textarea className={`${field} py-2`} value={detail.note} onChange={event => update('note', event.target.value)} maxLength={500} rows={2}/></label>
    <label className="grid gap-1 text-sm font-semibold"><Bilingual text={['फ़ोटो (इस सत्र में)', 'Photo (session only)']} en={en}/><input type="file" accept="image/*" className="min-h-12 max-w-full rounded-xl border border-line text-sm file:mr-2 file:min-h-12 file:border-0 file:bg-soft file:px-2 file:font-bold file:text-primary" onChange={event => {
      const file = event.target.files?.[0]
      if (!file) return
      if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) { setPhotoError(['10 MB तक की इमेज चुनें।', 'Choose an image up to 10 MB.']); event.target.value = ''; return }
      setPhotoError(null); setDetail(old => ({ ...old, photo: file }))
    }}/></label>
    {photoUrl && !photoError && <img src={photoUrl} alt={label(en, ['काम की फ़ोटो', 'Work photo'])} onError={() => setPhotoError(['फ़ोटो का पूर्वावलोकन नहीं खुला।', 'The photo preview could not open.'])} className="max-h-32 max-w-full rounded-lg object-contain"/>}
    {photoError && <p role="status" className="text-sm text-due">{label(en, photoError)}</p>}
    {detail.photo && <Action kind="text" onClick={() => { setDetail(old => ({ ...old, photo: undefined })); setPhotoError(null) }}>{label(en, ['फ़ोटो हटाएँ', 'Remove photo'])}</Action>}
    <p className="text-sm text-muted">{label(en, ['ओवरटाइम अलग दर्ज होता है; खर्च में सिर्फ़ हाज़री की दर है।', 'OT is logged separately; cost uses attendance rates only.'])}</p>
    <Action type="submit"><Bilingual text={['जानकारी सेव करें', 'Save details']} en={en} secondary="text-inherit"/></Action>
  </form>
}

function MonthlyGrid({ en, day, crew, getMark, onMonth, onEdit }: { en: boolean; day: string; crew: CrewWorker[]; getMark: (day: string, id: number) => number | null; onMonth: (day: string) => void; onEdit: (day: string, worker: CrewWorker) => void }) {
  const month = day.slice(0, 7)
  const date = new Date(`${month}-01T12:00:00Z`)
  const days = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
  const dates = Array.from({ length: days }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`)
  const monthLabel = new Intl.DateTimeFormat(en ? 'en-IN' : 'hi-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date)
  const scroll = useRef<HTMLDivElement>(null)
  const move = (offset: number) => {
    const next = new Date(date)
    next.setUTCMonth(next.getUTCMonth() + offset)
    onMonth(next.toISOString().slice(0, 10))
    scroll.current?.scrollTo(0, 0)
  }
  return <>
    <div className="flex items-center justify-between rounded-xl border border-line bg-surface">
      <button className={iconButton} onClick={() => move(-1)} aria-label={label(en, ['पिछला महीना', 'Previous month'])}>‹</button><strong className="text-primary">{monthLabel}</strong><button className={iconButton} onClick={() => move(1)} aria-label={label(en, ['अगला महीना', 'Next month'])}>›</button>
    </div>
    <p className="text-sm text-muted">{label(en, ['तारीखें देखने के लिए बाएँ–दाएँ स्क्रॉल करें। बदलने के लिए किसी खाने पर टैप करें।', 'Scroll sideways for dates. Tap any cell to edit.'])}</p>
    <div ref={scroll} role="region" aria-label={label(en, ['महीने की हाज़री तालिका', 'Monthly attendance scroll area'])} tabIndex={0} className={`${card} min-h-0 flex-1 overflow-auto overscroll-contain`}>
      <table className="min-w-max border-separate border-spacing-0 text-sm tabular-nums">
        <thead><tr className="text-primary">
          <th scope="col" className="sticky top-0 left-0 z-30 w-26 min-w-26 border-r border-b border-line bg-soft px-2 text-left">{label(en, ['मज़दूर', 'Worker'])}</th>
          {dates.map((key, index) => <th key={key} scope="col" aria-current={key === day ? 'date' : undefined} className={`sticky top-0 z-20 h-11 min-w-12 border-b border-line ${key === day ? 'bg-[#fde9d4] text-[#67380b]' : 'bg-soft'}`}>{index + 1}</th>)}
          <th scope="col" className="sticky top-0 right-0 z-30 min-w-16 border-b border-l border-line bg-soft px-2">{label(en, ['कुल', 'Total'])}</th>
        </tr></thead>
        <tbody>{crew.map(worker => {
          const marks = dates.map(key => getMark(key, worker.id))
          return <tr key={worker.id}>
            <th scope="row" className="sticky left-0 z-10 max-w-26 border-r border-b border-line bg-surface px-2 text-left leading-tight font-bold text-primary"><span className="line-clamp-2">{label(en, worker.name)}</span></th>
            {dates.map((key, index) => {
              const val = marks[index]
              const style = statusOptions.find(option => option.value === val)
              return <td key={key} className="border-b border-line"><button onClick={() => onEdit(key, worker)} aria-label={`${label(en, worker.name)}, ${label(en, dateCopy(key))}: ${val ?? label(en, ['बाकी', 'Pending'])}`} className="grid size-12 place-items-center focus-visible:outline-offset-[-2px]"><span className="grid min-h-7 min-w-8 place-items-center rounded-lg bg-soft px-1 font-bold text-primary" style={style ? { backgroundColor: style.tint, color: style.color } : undefined}>{val ?? '–'}</span></button></td>
            })}
            <td className="sticky right-0 z-10 border-b border-l border-line bg-surface text-center font-extrabold text-primary">{marks.reduce<number>((sum, mark) => sum + (mark ?? 0), 0)}</td>
          </tr>
        })}</tbody>
      </table>
    </div>
  </>
}

export default function MobileHazri({ en, day, siteName, siteControl, crew, getMark, onDay, draft, onDraft, onSave, getDetails, onSaveDetails, onEditCell, variant, offline, onLanguage }: {
  en: boolean; day: string; siteName: string; siteControl: ReactNode; crew: CrewWorker[];
  getMark: (day: string, id: number) => number | null; onDay: (day: string) => void; draft: DayMarks; onDraft: (marks: DayMarks) => void;
  onSave: (marks: DayMarks) => void; getDetails: (day: string, worker: number) => ShiftDetail | undefined; onSaveDetails: (day: string, worker: number, detail: ShiftDetail) => void;
  onEditCell: (day: string, worker: number, mark: number | null) => void; variant: string | null; offline: boolean; onLanguage: () => void;
}) {
  const [view, setView] = useState<'sheet' | 'monthly' | 'saved'>(() => variant === 'monthly' || variant === 'saved' ? variant : 'sheet')
  const [query, setQuery] = useState(() => variant === 'search' ? 'Ramesh' : '')
  const [message, setMessage] = useState<Copy | null>(null)
  const [saved, setSaved] = useState<{ total: Totals; site: string; day: string } | null>(null)
  const [editing, setEditing] = useState<{ worker: CrewWorker; day: string; mode: 'details' | 'mark' } | null>(null)
  const [cellValue, setCellValue] = useState<number | null>(null)
  const [top, setTop] = useState(0)
  const [height, setHeight] = useState(350)
  const list = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const scrollPosition = useRef(0)
  const id = useId()
  const t = (words: Copy) => label(en, words)
  const marks = Object.fromEntries(crew.map(worker => [worker.id, Object.hasOwn(draft, worker.id) ? draft[worker.id] : getMark(day, worker.id)]))
  const totals = getTotals(crew, marks)
  const results = crew.filter(worker => [...worker.name, ...roles[worker.role]].some(value => value.toLowerCase().includes(query.trim().toLowerCase())))
  const virtual = results.length > 50
  const first = virtual ? Math.min(results.length, Math.max(0, Math.floor(top / rowHeight) - 5)) : 0
  const end = virtual ? Math.min(results.length, Math.ceil((top + height) / rowHeight) + 5) : results.length
  const visible = results.slice(first, end)
  useEffect(() => {
    const el = list.current
    if (!el) return
    const observer = new ResizeObserver(() => setHeight(el.clientHeight))
    observer.observe(el)
    el.scrollTop = scrollPosition.current
    setTop(el.scrollTop)
    return () => observer.disconnect()
  }, [view])
  const changeQuery = (value: string) => { setQuery(value); scrollPosition.current = 0; if (list.current) list.current.scrollTop = 0; setTop(0) }
  const changeView = (next: typeof view) => { setView(next); setMessage(null); requestAnimationFrame(() => title.current?.focus({ preventScroll: true })) }
  const open = (worker: CrewWorker, date: string, mode: 'details' | 'mark') => {
    setEditing({ worker, day: date, mode }); setCellValue(getMark(date, worker.id)); dialog.current?.showModal()
  }
  const save = () => {
    onSave(marks)
    setSaved({ total: totals, day, site: siteName })
    changeView('saved')
  }
  const copyYesterday = () => {
    const yday = moveDay(day, -1)
    const yesterday = Object.fromEntries(crew.map(worker => [worker.id, getMark(yday, worker.id)]))
    if (Object.values(yesterday).every(mark => mark == null)) { setMessage(['कल की हाज़री नहीं मिली।', 'No Hazri found for yesterday.']); return }
    onDraft(yesterday); setMessage(['कल की हाज़री कॉपी हुई। सेव करना बाकी है।', 'Yesterday’s Hazri copied. Save to apply it.'])
  }
  const confirmation = saved ?? { total: totals, day, site: siteName }
  const summary = `${confirmation.site} · ${t(dateCopy(confirmation.day))}\n${t(['हाज़िर', 'Present'])}: ${confirmation.total.present} · ${t(['गैरहाज़िर', 'Absent'])}: ${confirmation.total.absent}\n${t(['यूनिट', 'Units'])}: ${confirmation.total.units} · ${t(['खर्च', 'Cost'])}: ${money(confirmation.total.cost)}${confirmation.total.pending ? ` · ${t(['बाकी', 'Pending'])}: ${confirmation.total.pending}` : ''}`
  return <section aria-label={t(['मोबाइल हाज़री', 'Mobile Hazri'])} className="mx-auto flex h-[calc(100dvh-61px-max(4px,env(safe-area-inset-bottom)))] min-h-[580px] max-w-3xl flex-col bg-paper lg:h-dvh">
    <header className="flex shrink-0 items-center gap-2 border-b border-line bg-surface px-3 py-2">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-navy text-white"><HomeIcon name="hazri" size={21}/></span>
      <h1 tabIndex={-1} ref={title} className="min-w-0 flex-1 text-[22px] leading-tight font-bold text-primary outline-offset-2"><Bilingual text={view === 'monthly' ? ['महीने की हाज़री', 'Monthly grid'] : view === 'saved' ? ['हाज़री सेव हुई', 'Hazri saved'] : ['हाज़री शीट', 'Hazri sheet']} en={en}/></h1>
      <button onClick={onLanguage} aria-label={en ? 'Switch to Hindi' : 'Switch to English'} className="min-h-12 shrink-0 rounded-xl border border-line bg-surface px-2 text-sm font-bold text-primary hover:bg-soft">{en ? 'EN / HI' : 'HI / EN'}</button>
    </header>
    {view === 'saved' ? <div className="flex min-h-0 flex-1 flex-col justify-center overflow-auto px-4 py-3">
      <div className={`${card} space-y-4 p-4 text-center`}>
        <span className="mx-auto grid size-19 place-items-center rounded-full bg-[#e9f6eb] text-[#276733]"><svg aria-hidden="true" width="45" height="45" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="m11 25 8 8 18-18"/></svg></span>
        <div><p className="text-xl font-bold text-primary"><Bilingual text={['हाज़री सेव हो गई!', 'Hazri saved!']} en={en}/></p><p className="mt-2 text-sm text-muted">{confirmation.site} · {t(dateCopy(confirmation.day))}</p></div>
        <div className="rounded-xl border border-line py-3"><TotalsStrip totals={confirmation.total} en={en} saved/></div>
        <p className="text-sm text-muted">{confirmation.total.pending > 0 ? `${confirmation.total.pending} ${t(['की हाज़री अभी बाकी है।', 'still pending.'])}` : t(['रिकॉर्ड इस सत्र में सेव है।', 'Saved in this session.'])}</p>
        <a href={`https://wa.me/?text=${encodeURIComponent(summary)}`} target="_blank" rel="noopener noreferrer" className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#24652a] p-2 text-sm font-bold leading-tight text-white hover:bg-[#1c5322]"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 11.5a8 8 0 0 1-11.7 7.1L4 20l1.3-4.1A8 8 0 1 1 20 11.5Z"/><path d="M8.5 9c.5 2.5 2 4 4.5 5l1-1 2 1-1 2c-4 .1-7-3-7.5-6.5L9 9"/></svg><Bilingual text={['WhatsApp पर सारांश भेजें', 'Share summary on WhatsApp']} en={en} secondary="text-inherit"/></a>
        <Action onClick={() => changeView('sheet')}><Bilingual text={['हो गया', 'Done']} en={en} secondary="text-inherit"/></Action>
      </div>
    </div> : <>
      <div className="shrink-0 space-y-2 px-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">{siteControl}<div className="flex gap-0.5 rounded-full border border-line bg-surface p-0.5" role="group" aria-label={t(['हाज़री का दृश्य', 'Attendance view'])}>
          {(['sheet', 'monthly'] as const).map(mode => <button key={mode} aria-pressed={view === mode} onClick={() => changeView(mode)} className={`min-h-12 rounded-full px-2 text-sm font-bold ${view === mode ? 'bg-navy text-white' : 'text-primary hover:bg-soft'}`}>{t(mode === 'sheet' ? ['दिन', 'Day'] : ['माह', 'Month'])}</button>)}
        </div></div>
      </div>
      {view === 'monthly' ? <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pt-2 pb-3"><MonthlyGrid en={en} day={day} crew={crew} getMark={getMark} onMonth={onDay} onEdit={(date, worker) => open(worker, date, 'mark')}/></div> : <>
        <div className="shrink-0 space-y-2 px-3 pt-2 pb-1">
          <DateStrip day={day} onChange={date => { setMessage(null); onDay(date) }} en={en}/>
          <div className={`${card} flex items-center gap-2 pl-3 text-muted`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
            <input value={query} onChange={event => changeQuery(event.target.value)} aria-label={t(['मज़दूर खोजें', 'Search workers'])} placeholder={t(['मज़दूर खोजें…', 'Search workers…'])} className="min-h-12 min-w-0 flex-1 bg-transparent pr-1 text-base text-ink placeholder:text-muted"/>
            {query && <button className={iconButton} onClick={() => changeQuery('')} aria-label={t(['खोज हटाएँ', 'Clear search'])}>×</button>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => { onDraft(Object.fromEntries(crew.map(worker => [worker.id, 1]))); setMessage(['सभी को 1 हाज़री लगी। सेव करना बाकी है।', 'Everyone set to 1. Save to apply it.']) }} className="min-h-12 rounded-xl bg-[#eaf5e9] px-2 py-1 text-sm font-bold text-[#245c32] hover:bg-[#d8ead7]"><Bilingual text={['सब हाज़िर (1)', 'Sab present (1)']} en={en} secondary="text-inherit"/></button>
            <button onClick={copyYesterday} className="min-h-12 rounded-xl bg-soft px-2 py-1 text-sm font-bold text-primary hover:bg-surface"><Bilingual text={['कल जैसा', 'Kal jaisa · Copy']} en={en} secondary="text-inherit"/></button>
          </div>
          {offline && <Offline en={en} simulated={variant === 'offline'}/>}
          {message && <p role="status" className="text-sm font-medium text-primary">{t(message)}</p>}
        </div>
        <div className="mx-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex shrink-0 items-center justify-between gap-1 border-b border-line bg-soft px-2 py-1 text-sm font-bold text-primary"><span>{t(['मज़दूर', 'Workers'])} <span className="tabular-nums">{query ? `${results.length} / ` : ''}{crew.length}</span></span><span className="text-sm font-medium text-muted">{totals.pending} {t(['बाकी', 'pending'])}</span></div>
          <div ref={list} tabIndex={0} role="region" aria-label={t(['मज़दूरों की स्क्रॉल सूची', 'Scrollable worker list'])} onScroll={event => { const value = event.currentTarget.scrollTop; scrollPosition.current = value; if (virtual) setTop(value) }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-offset-[-2px]">
            {results.length ? <ul aria-label={t(['मज़दूरों की हाज़री', 'Worker attendance'])} style={{ paddingTop: first * rowHeight, paddingBottom: (results.length - end) * rowHeight }}>
              {visible.map(worker => <HazriRow key={worker.id} en={en} worker={worker} mark={marks[worker.id]} hasDetails={!!getDetails(day, worker.id)} onMark={value => { onDraft({ ...draft, [worker.id]: value }); setMessage(null) }} onDetails={() => open(worker, day, 'details')}/>)}
            </ul> : <Empty en={en} onReset={() => changeQuery('')}/>}
          </div>
        </div>
        <footer className="shrink-0 space-y-2 border-t border-line bg-surface px-3 py-2">
          <TotalsStrip totals={totals} en={en}/>
          <Action onClick={save} disabled={!crew.length || totals.pending === crew.length}><Bilingual text={['हाज़री सेव करें', 'Save Hazri']} en={en} secondary="text-inherit"/></Action>
        </footer>
      </>}
    </>}
    <dialog ref={dialog} onClose={() => setEditing(null)} aria-labelledby={`${id}-edit`} className={`${card} fixed inset-x-0 bottom-0 mx-auto max-h-[calc(100dvh-1rem)] w-full max-w-md overflow-auto rounded-b-none p-4 text-ink backdrop:bg-[#0b1a2c]/60`}>
      <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-line" aria-hidden="true"/>
      <div className="mb-3 flex justify-between gap-2">
        <div><h2 id={`${id}-edit`} className="text-xl font-bold text-primary"><Bilingual text={editing?.mode === 'mark' ? ['हाज़री बदलें', 'Edit Hazri'] : ['काम की जानकारी', 'Shift details']} en={en}/></h2>{editing && <p className="mt-1 text-sm text-muted">{t(editing.worker.name)} · {t(dateCopy(editing.day))}</p>}</div>
        <button className={iconButton} onClick={() => dialog.current?.close()} aria-label={t(['बंद करें', 'Close'])}>×</button>
      </div>
      {editing?.mode === 'details' && <ShiftForm key={`${editing.day}-${editing.worker.id}`} en={en} initial={getDetails(editing.day, editing.worker.id) ?? blank} onSave={detail => { onSaveDetails(editing.day, editing.worker.id, detail); dialog.current?.close(); setMessage(['काम की जानकारी सेव हुई।', 'Shift details saved.']) }}/>}
      {editing?.mode === 'mark' && <div className="space-y-3"><HazriChips en={en} value={cellValue} onChange={setCellValue}/><Action onClick={() => { onEditCell(editing.day, editing.worker.id, cellValue); dialog.current?.close() }}><Bilingual text={['बदलाव सेव करें', 'Save change']} en={en} secondary="text-inherit"/></Action><Action kind="text" onClick={() => setCellValue(null)}>{t(['हाज़री हटाएँ', 'Clear mark'])}</Action></div>}
    </dialog>
  </section>
}
