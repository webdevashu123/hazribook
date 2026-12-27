import { useId, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { dateCopy, money, moveDay } from './hazri-data'
import type { Copy } from './hazri-data'

export const card = 'rounded-xl border border-line bg-surface shadow-card'
export const iconButton = 'inline-flex size-12 shrink-0 items-center justify-center rounded-xl text-primary hover:bg-soft'
export const field = 'min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink'
export const statusOptions: { value: number; name: Copy; color: string; tint: string }[] = [
  { value: 0, name: ['गैरहाज़िर', 'Absent'], color: '#c62828', tint: '#ffefed' },
  { value: 0.5, name: ['आधी हाज़री', 'Half day'], color: '#b45309', tint: '#fff3d9' },
  { value: 1, name: ['पूरी हाज़री', 'Full day'], color: '#2e7d32', tint: '#eaf5e9' },
  { value: 1.5, name: ['डेढ़ हाज़री', 'One and a half'], color: '#00695f', tint: '#e4f6f2' },
  { value: 2, name: ['डबल हाज़री', 'Double'], color: '#1f3a5f', tint: '#eaf0fa' },
]
export const copyAt = (en: boolean, copy: Copy) => copy[en ? 1 : 0]

export function Bilingual({ text, en }: { text: Copy; en: boolean; secondary?: string; inline?: boolean }) {
  // GL-1: Single-language mode — render ONLY the active language (no noisy double titles!)
  return <span lang={en ? 'en' : 'hi'}>{copyAt(en, text)}</span>
}

export function Action({ children, onClick, disabled, kind = 'primary', type = 'button' }: { children: ReactNode; onClick?: () => void; disabled?: boolean; kind?: 'primary' | 'secondary' | 'text' | 'danger'; type?: 'button' | 'submit' }) {
  const tone = {
    primary: 'min-h-12 w-full bg-navy text-white hover:bg-[#294c78]',
    secondary: 'min-h-11 border border-line bg-surface text-primary hover:bg-soft',
    text: 'min-h-11 text-primary hover:bg-soft',
    danger: 'min-h-11 bg-[#a92121] text-white hover:bg-[#861b1b]',
  }
  return <button type={type} onClick={onClick} disabled={disabled} className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-1.5 text-center font-semibold disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted ${tone[kind]}`}>{children}</button>
}

export function Balance({ value, en }: { value: number; en: boolean }) {
  const name: Copy = value > 0 ? ['देना है', 'Dena hai'] : value < 0 ? ['लेना है', 'Lena hai'] : ['चुकता', 'Settled']
  return <span className={`inline-flex flex-wrap items-baseline gap-x-2 rounded-full px-2.5 py-1.5 text-sm font-semibold tabular-nums ${value > 0 ? 'bg-[#ffefed] text-[#a92121]' : value < 0 ? 'bg-[#eaf5e9] text-[#24652a]' : 'bg-soft text-settled'}`}><span>{money(Math.abs(value))}</span><span>{copyAt(en, name)}</span></span>
}

export function Avatar({ initials, role = 0 }: { initials: string; role?: number }) {
  const tones = ['bg-[#eaf0f9] text-navy', 'bg-[#fbefdf] text-[#704612]', 'bg-[#e8f2e9] text-[#285b34]', 'bg-[#f1eaf6] text-[#604475]']
  return <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold ${tones[role % tones.length]}`}>{initials}</span>
}

export function HazriChips({ value, onChange, en }: { value: number | null; onChange: (value: number | null) => void; en: boolean }) {
  const id = useId()
  const [more, setMore] = useState(false)
  return <fieldset className="min-w-0"><legend className="mb-2 font-semibold">{copyAt(en, ['हाज़री चुनें', 'Choose Hazri'])}</legend>
    <div className="flex flex-wrap gap-2">
      {statusOptions.map(option => <label key={option.value} style={{ '--chip': option.color } as CSSProperties} className="relative cursor-pointer">
        <input type="radio" name={id} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} aria-label={`${option.value} ${copyAt(en, option.name)}`} className="peer sr-only"/>
        <span className="flex min-h-12 min-w-12 items-center justify-center rounded-full border border-[var(--chip)] bg-white px-2.5 font-bold tabular-nums text-[var(--chip)] peer-checked:bg-[var(--chip)] peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">{option.value}</span>
      </label>)}
      <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="min-h-12 rounded-full border border-line px-3 text-sm font-semibold text-primary hover:bg-soft">{copyAt(en, ['और', 'More'])}</button>
    </div>
    {more && <label className="mt-3 grid gap-1 text-sm font-medium">{copyAt(en, ['अपनी हाज़री (0–5)', 'Custom Hazri (0–5)'])}<input type="number" min="0" max="5" step="0.5" className={field} value={value ?? ''} onChange={event => { const n = event.target.valueAsNumber; onChange(n >= 0 && n <= 5 && n % 0.5 === 0 ? n : null) }}/></label>}
  </fieldset>
}

export function DateStrip({ day, onChange, en, maxDate }: { day: string; onChange: (date: string) => void; en: boolean; maxDate?: string }) {
  const nextDay = moveDay(day, 1)
  const nextDisabled = Boolean(maxDate && nextDay > maxDate)
  return <div className="flex w-full min-w-0 items-center gap-0.5 overflow-hidden rounded-xl border border-line bg-surface p-0.5 sm:w-auto sm:max-w-sm sm:gap-1 sm:p-1">
    <button type="button" className={`${iconButton} !size-9 !min-w-9 shrink-0 sm:!size-11 sm:!min-w-11`} onClick={() => onChange(moveDay(day, -1))} aria-label={copyAt(en, ['पिछला दिन', 'Previous day'])}><span aria-hidden="true" className="text-xl sm:text-2xl">‹</span></button>
    <time dateTime={day} className="min-w-0 flex-1 truncate px-0.5 text-center text-xs font-semibold text-primary sm:px-1 sm:text-sm">{copyAt(en, dateCopy(day))}</time>
    <button type="button" disabled={nextDisabled} className={`${iconButton} !size-9 !min-w-9 shrink-0 disabled:cursor-not-allowed disabled:opacity-35 sm:!size-11 sm:!min-w-11`} onClick={() => !nextDisabled && onChange(nextDay)} aria-label={copyAt(en, ['अगला दिन', 'Next day'])}><span aria-hidden="true" className="text-xl sm:text-2xl">›</span></button>
    <div className="relative grid size-9 shrink-0 place-items-center text-primary sm:size-11">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18"/></svg>
      <input type="date" aria-label={copyAt(en, ['तारीख चुनें', 'Choose date'])} value={day} min="1900-01-01" max={maxDate ?? '2099-12-31'} onChange={event => { if (event.target.value && event.target.validity.valid && (!maxDate || event.target.value <= maxDate)) onChange(event.target.value) }} className="absolute inset-0 size-full cursor-pointer rounded-xl text-transparent [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"/>
    </div>
  </div>
}

export function Keypad({ value, onChange, en }: { value: string; onChange: (amount: string) => void; en: boolean }) {
  return <div className="grid gap-3">
    <output aria-label={copyAt(en, ['रकम', 'Amount'])} className="rounded-xl bg-soft p-4 text-center text-[32px] font-bold tabular-nums text-primary">{money(Number(value))}</output>
    <div className="grid grid-cols-3 gap-2">{['1','2','3','4','5','6','7','8','9','00','0','⌫'].map(key => <button key={key} type="button" className="min-h-12 rounded-xl border border-line bg-surface text-lg font-bold text-primary hover:bg-soft" aria-label={key === '⌫' ? copyAt(en, ['अंक मिटाएँ', 'Delete digit']) : key} onClick={() => onChange(key === '⌫' ? value.slice(0, -1) : `${value}${key}`.replace(/^0+/, '').slice(0, 7))}>{key}</button>)}</div>
  </div>
}

export function SyncBadge({ state, count = 2, en }: { state: 'synced' | 'waiting' | 'problem'; count?: number; en: boolean }) {
  const label: Record<typeof state, Copy> = { synced: ['सिंक हो गया', 'Synced'], waiting: [`${count} बाकी`, `Waiting ${count}`], problem: ['सिंक में दिक्कत', 'Sync problem'] }
  return <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${state === 'synced' ? 'bg-[#eaf5e9] text-[#24652a]' : state === 'waiting' ? 'bg-[#fff3d9] text-[#805100]' : 'bg-[#ffefed] text-[#a92121]'}`}><span aria-hidden="true" className="size-2 rounded-full bg-current"/>{copyAt(en, label[state])}</span>
}

export function Empty({ en, onReset }: { en: boolean; onReset: () => void }) {
  return <div className="flex flex-col items-center gap-3 p-6 text-center">
    <svg aria-hidden="true" width="76" height="62" viewBox="0 0 76 62" fill="none"><rect x="2" y="7" width="58" height="46" rx="11" fill="#edf2fa"/><path d="M17 20h27m-27 8h18m-18 8h10" stroke="#1f3a5f" strokeWidth="2" strokeLinecap="round"/><circle cx="52" cy="39" r="11" fill="#fff" stroke="#1f3a5f" strokeWidth="2"/><path d="m60 47 9 9" stroke="#f28c28" strokeWidth="4" strokeLinecap="round"/></svg>
    <strong className="text-primary"><Bilingual text={['कोई मज़दूर नहीं मिला', 'No workers found']} en={en}/></strong>
    <Action kind="secondary" onClick={onReset}>{copyAt(en, ['फ़िल्टर हटाएँ', 'Clear filters'])}</Action>
  </div>
}

export function Offline({ en, simulated = false }: { en: boolean; simulated?: boolean }) {
  return <div role="status" className="rounded-xl border border-[#e8d2a6] bg-[#fff3df] p-4 text-sm text-[#633e0c]"><strong>{copyAt(en, ['इंटरनेट नहीं है', 'You’re offline'])}</strong><p className="mt-1">{copyAt(en, simulated ? ['नमूना: इस सत्र का डेटा यहाँ सुरक्षित है।', 'Preview: this session’s data stays here.'] : ['इस पेज को खुला रखें। बदलाव अभी इसी सत्र में रहते हैं।', 'Keep this page open. Changes stay in this session.'])}</p></div>
}
