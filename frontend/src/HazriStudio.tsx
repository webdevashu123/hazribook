import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Action, Avatar, Balance, Bilingual, card, copyAt, DateStrip, Empty, field, HazriChips, Keypad, Offline, SyncBadge } from './HazriControls'
import { business, dateCopy, money, roles, sampleDate, sites, staff } from './hazri-data'
import type { Copy, Worker } from './hazri-data'
import MobileOnboarding from './MobileOnboarding'
import MobileWorkersMoney from './MobileWorkersMoney'
import MobileReportsSettings from './MobileReportsSettings'
import DesktopViews from './DesktopViews'
import PdfTemplates from './PdfTemplates'

const pages: Copy[] = [
  ['कवर और फ़्लो मैप', 'Cover & flow map'], ['डिज़ाइन सिस्टम', 'Design system'], ['मोबाइल ऑनबोर्डिंग', 'Mobile onboarding'],
  ['मोबाइल मुख्य स्क्रीन', 'Mobile core'], ['मोबाइल पैसा', 'Mobile money'], ['रिपोर्ट और शेयरिंग', 'Reports & sharing'],
  ['सेटिंग्स और स्टेट्स', 'Settings & states'], ['डेस्कटॉप वेब', 'Desktop web'], ['पीडीएफ़ टेम्पलेट', 'PDF templates'], ['प्रोटोटाइप फ़्लो', 'Prototype flows'],
]
const numbered = (number: number) => String(number).padStart(2, '0')
const scenarios: { label: Copy; steps: Copy[]; page: number }[] = [
  { label: ['खाते में प्रवेश', 'Start a session'], steps: [['साइन इन', 'Sign in'], ['टीम से जुड़ें', 'Join team'], ['होम', 'Home']], page: 2 },
  { label: ['रोज़ की हाज़री', 'Daily Hazri'], steps: [['होम', 'Home'], ['हाज़री', 'Hazri'], ['दर्ज करें / वापस लें', 'Mark / undo']], page: 3 },
  { label: ['भुगतान या पेशगी', 'Payment or Peshgi'], steps: [['पैसा', 'Paisa'], ['रकम दर्ज करें', 'Enter amount'], ['बाकी देखें', 'Check Baaki']], page: 4 },
  { label: ['रिपोर्ट भेजें', 'Share a report'], steps: [['रिपोर्ट', 'Reports'], ['पूर्वावलोकन', 'Preview'], ['पीडीएफ़ / शेयर', 'PDF / share']], page: 5 },
]

function Panel({ title, en, children }: { title: Copy; en: boolean; children: ReactNode }) {
  return <section className={`${card} min-w-0 space-y-4 p-4 sm:p-5`}><h2 className="text-lg leading-tight font-semibold text-primary"><Bilingual text={title} en={en}/></h2>{children}</section>
}

type Template = 'hazri' | 'ledger'
export function Report({ en, day, site, workers, templates = false }: { en: boolean; day: string; site: number; workers: Worker[]; templates?: boolean }) {
  const [template, setTemplate] = useState<Template>('hazri')
  const [message, setMessage] = useState('')
  const [print, setPrint] = useState(templates)
  const t = (copy: Copy) => copyAt(en, copy)
  const title: Copy = template === 'hazri' ? ['हाज़री रिपोर्ट', 'Hazri report'] : ['बकाया हिसाब', 'Balance statement']
  const summary = `${t(business)} • ${t(sites[site])} • ${t(dateCopy(day))}\n${t(title)}\n${template === 'hazri' ? `${workers.filter(worker => worker.hazri !== null).length}/${workers.length} ${t(['हाज़री दर्ज', 'Hazri marked'])}` : `${t(['कुल देना है', 'Total due'])}: ${money(workers.reduce((sum, worker) => sum + Math.max(worker.balance, 0), 0))}`}`
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: t(title), text: summary })
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(summary); setMessage(t(['सारांश कॉपी हुआ।', 'Summary copied.'])) }
      else setMessage(t(['नीचे दिया सारांश चुनकर कॉपी करें।', 'Select and copy the summary below.']))
    } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) setMessage(t(['शेयर नहीं हुआ। सारांश नीचे है।', 'Couldn’t share. The summary is below.'])) }
  }
  return <div className="space-y-4">
    <div className={`${card} space-y-3 p-4 print:hidden`}>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t(['रिपोर्ट का प्रकार', 'Report type'])}>{(['hazri', 'ledger'] as const).map(key => <button key={key} onClick={() => { setTemplate(key); setMessage('') }} aria-pressed={template === key} className={`min-h-12 rounded-xl px-3 font-semibold ${template === key ? 'bg-navy text-white' : 'bg-soft text-primary'}`}>{t(key === 'hazri' ? ['हाज़री रिपोर्ट', 'Hazri report'] : ['बकाया हिसाब', 'Balance statement'])}</button>)}</div>
      <p className="whitespace-pre-line text-sm text-muted">{summary}</p>
      <div className="flex flex-wrap gap-2"><Action kind="secondary" onClick={() => setPrint(!print)}>{t(print ? ['पूर्वावलोकन छिपाएँ', 'Hide preview'] : ['पूर्वावलोकन देखें', 'Preview report'])}</Action><Action kind="secondary" onClick={share}>{t(['सारांश शेयर करें', 'Share summary'])}</Action>{print && <Action kind="secondary" onClick={() => window.print()}>{t(['प्रिंट / PDF', 'Print / PDF'])}</Action>}</div>
      {message && <p role="status" className="text-sm text-muted">{message}</p>}
    </div>
    {print && <article data-print-report className="mx-auto min-h-[min(842px,118vw)] w-full max-w-[595px] rounded-sm border border-[#e4e0d8] bg-white p-4 text-[#1a1a1a] shadow-card sm:p-8 print:m-0 print:min-h-0 print:max-w-none print:border-0 print:p-0 print:shadow-none">
      <div className="border-b-2 border-navy pb-4"><div className="text-sm font-bold tracking-wide text-navy">HAZRIBOOK · A4 / 595 × 842</div><h2 className="mt-2 text-[22px] font-bold text-navy"><Bilingual text={title} en={en} secondary="text-[#5b6470]"/></h2><p className="mt-2 text-sm text-[#5b6470]">{t(business)} · {t(sites[site])} · {t(dateCopy(day))}</p></div>
      <table className="mt-3 w-full table-fixed text-left text-sm"><thead className="text-navy"><tr><th className="w-[44%] py-2" scope="col">{t(['मज़दूर', 'Worker'])}</th><th className="py-2" scope="col">{t(['काम', 'Role'])}</th><th className="py-2 text-right" scope="col">{t(template === 'hazri' ? ['हाज़री', 'Hazri'] : ['बाकी', 'Baaki'])}</th></tr></thead>
        <tbody>{workers.map(worker => <tr key={worker.name[1]} className="break-inside-avoid border-t border-[#e4e0d8]"><td className="break-words py-2 pr-1">{t(worker.name)}</td><td className="break-words py-2">{t(roles[worker.role])}</td><td className="py-2 text-right tabular-nums">{template === 'hazri' ? worker.hazri ?? '—' : money(worker.balance)}</td></tr>)}</tbody>
      </table>
      <p className="mt-6 border-t border-[#e4e0d8] pt-4 text-sm text-[#5b6470]">{t(['साइट सुपरवाइज़र के हस्ताक्षर', 'Site supervisor signature'])}: __________________</p>
    </article>}
  </div>
}

function Specimens({ en }: { en: boolean }) {
  const t = (copy: Copy) => copyAt(en, copy)
  const [sample, setSample] = useState<number | null>(1)
  const [amount, setAmount] = useState('1200')
  const [day, setDay] = useState(sampleDate)
  const [search, setSearch] = useState('')
  const [mode, setMode] = useState<'light' | 'dark'>('light')
  const [message, setMessage] = useState<Copy | null>(null)
  const toastTimer = useRef<number>(0)
  const [layout, setLayout] = useState<'dialog' | 'sheet' | 'danger'>('dialog')
  const dialog = useRef<HTMLDialogElement>(null)
  const [tab, setTab] = useState(0)
  const [showError, setShowError] = useState(true)
  const [searchError, setSearchError] = useState(false)
  const show = (notice: Copy) => { window.clearTimeout(toastTimer.current); setMessage(notice); toastTimer.current = window.setTimeout(() => setMessage(null), 10000) }
  useEffect(() => () => window.clearTimeout(toastTimer.current), [])
  const swatches = [['Navy', '#1F3A5F'], ['Safety orange', '#F28C28'], ['Paper', '#F7F5F2'], ['Divider', '#E4E0D8'], ['Dena hai', '#C62828'], ['Lena hai', '#2E7D32'], ['Settled', '#6B7280'], ['Warning', '#F9A825'], ['Info', '#1565C0'], ['Teal', '#00897B']]
  return <div className="grid gap-4 lg:grid-cols-3">
    <div className="lg:col-span-3"><Panel title={['रंग और टाइप', 'Color & type']} en={en}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 xl:grid-cols-10">{swatches.map(([name, hex]) => <div key={hex} className="rounded-xl border border-line p-2 text-sm"><div className="mb-2 h-12 rounded-lg border border-line" style={{ backgroundColor: hex }}/><b>{name}</b><p className="text-muted">{hex}</p></div>)}</div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-primary"><span className="text-[32px] font-bold tabular-nums">₹1,25,000</span><span className="text-[22px] font-semibold">आज की हाज़री</span><span className="text-lg font-semibold">Section</span><span>Body</span><span className="text-sm text-muted">Caption</span></div>
    </Panel></div>
    <Panel title={['बटन और ऐक्शन', 'Buttons & actions']} en={en}>
      <Action onClick={() => show(['नमूना ऐक्शन पूरा हुआ', 'Sample action completed'])}><Bilingual text={['हाज़री सेव करें', 'Save Hazri']} en={en} secondary="text-inherit"/></Action>
      <div className="flex flex-wrap gap-2"><Action kind="secondary" onClick={() => show(['सेकंडरी ऐक्शन', 'Secondary action'])}>{t(['सेकंडरी', 'Secondary'])}</Action><Action kind="text" onClick={() => show(['टेक्स्ट ऐक्शन', 'Text action'])}>{t(['टेक्स्ट', 'Text'])}</Action><Action kind="secondary" onClick={() => show(['खोज खुली', 'Search opened'])}><span aria-hidden="true">⌕</span>{t(['खोजें', 'Search'])}</Action></div>
      <Action disabled>{t(['अभी उपलब्ध नहीं', 'Unavailable'])}</Action>
      <button className="grid size-14 place-items-center rounded-full bg-navy text-2xl text-white shadow-card" aria-label={t(['नमूना जोड़ें', 'Add sample'])} onClick={() => show(['नमूना जोड़ा गया', 'Sample added'])}>+</button>
    </Panel>
    <Panel title={['हाज़री और बाकी', 'Hazri & balance']} en={en}>
      <HazriChips value={sample} onChange={setSample} en={en}/>
      <div className="flex flex-wrap gap-2">{[5600, -1200, 0].map(value => <Balance key={value} value={value} en={en}/>)}</div>
      <div className="flex items-center gap-3 border-t border-line pt-3"><Avatar initials="RK"/><div className="font-semibold"><Bilingual text={staff[0].name} en={en}/></div><span className="ml-auto text-sm text-muted">{money(600)}</span></div>
    </Panel>
    <Panel title={['तारीख और रकम', 'Date & amount']} en={en}><DateStrip en={en} day={day} onChange={setDay}/><Keypad en={en} value={amount} onChange={setAmount}/></Panel>
    <Panel title={['फ़ील्ड, टैब और खाली स्टेट', 'Fields, tabs & empty state']} en={en}>
      <div role="group" aria-label={t(['फ़ॉर्म उदाहरण', 'Form examples'])} className="flex flex-wrap gap-1 rounded-xl bg-soft p-1">{([['खोज', 'Search'], ['फ़ॉर्म', 'Form']] as Copy[]).map((title, index) => <button key={index} aria-pressed={tab === index} onClick={() => setTab(index)} className={`min-h-12 flex-1 rounded-lg px-2 font-semibold text-primary ${tab === index ? 'bg-surface shadow-card' : ''}`}>{t(title)}</button>)}</div>
      {tab === 0 ? <><input type="search" aria-label={t(['मज़दूर खोजें', 'Search workers'])} placeholder={t(['मज़दूर खोजें', 'Search workers'])} className={field} value={search} onChange={event => setSearch(event.target.value)}/>{search ? (staff.find(worker => worker.name.some(name => name.toLowerCase().includes(search.toLowerCase())))?.name.map(word => <p key={word} className="text-sm text-muted">{word}</p>) ?? <Empty en={en} onReset={() => setSearch('')}/>) : <Empty en={en} onReset={() => setSearch('Ramesh')}/>}</> : <form onSubmit={event => { event.preventDefault(); setSearchError(!String(new FormData(event.currentTarget).get('name') ?? '').trim()); setShowError(false) }} noValidate className="space-y-2"><label className="grid gap-1 text-sm font-semibold">{t(['मज़दूर का नाम', 'Worker name'])}<input name="name" className={field} aria-invalid={showError || searchError} aria-describedby={showError || searchError ? 'spec-error' : undefined}/></label>{(showError || searchError) && <p id="spec-error" className="text-sm text-due">{t(['नाम दर्ज करें।', 'Enter a worker name.'])}</p>}<Action kind="secondary" type="submit">{t(['जाँचें', 'Validate'])}</Action></form>}
    </Panel>
    <Panel title={['सिंक और ऑफ़लाइन', 'Sync & offline']} en={en}>
      <div className="flex flex-wrap gap-2">{(['synced', 'waiting', 'problem'] as const).map(state => <SyncBadge key={state} en={en} state={state}/>)}</div>
      <Offline en={en} simulated/>
      <div role="img" aria-label={t(['लोडिंग का नमूना', 'Skeleton loading example'])} className="flex animate-pulse items-center gap-3 rounded-xl border border-line p-3"><span className="size-10 rounded-full bg-soft"/><div className="flex-1 space-y-2"><div className="h-3 w-2/3 rounded bg-soft"/><div className="h-3 w-1/3 rounded bg-soft"/></div></div>
    </Panel>
    <Panel title={['शीट, डायलॉग और थीम', 'Sheet, dialog & theme']} en={en}>
      <div className="flex flex-wrap gap-2">{(['sheet', 'dialog', 'danger'] as const).map((item, index) => <Action key={item} kind="secondary" onClick={() => { setLayout(item); dialog.current?.showModal() }}>{t(([['बॉटम शीट', 'Bottom sheet'], ['पुष्टि', 'Confirm'], ['हटाएँ', 'Destructive']] as Copy[])[index])}</Action>)}</div>
      <div data-theme={mode} className="rounded-xl border border-line bg-paper p-3 text-ink"><Action kind="secondary" onClick={() => setMode(mode === 'light' ? 'dark' : 'light')}>{t(mode === 'light' ? ['डार्क थीम का नमूना', 'Preview dark theme'] : ['लाइट थीम का नमूना', 'Preview light theme'])}</Action></div>
      <dialog ref={dialog} aria-labelledby="spec-dialog-title" className={`${card} fixed inset-x-0 w-[calc(100%-2rem)] max-w-sm space-y-4 p-5 text-ink backdrop:bg-black/45 ${layout === 'sheet' ? 'bottom-0 mx-auto rounded-b-none' : 'inset-y-0 m-auto'}`}><h3 id="spec-dialog-title" className="text-lg font-semibold">{t(layout === 'danger' ? ['नमूना हटाएँ?', 'Remove sample?'] : layout === 'sheet' ? ['नमूना ऐक्शन', 'Sample actions'] : ['बदलाव की पुष्टि करें', 'Confirm change'])}</h3><div className="flex flex-wrap gap-2"><Action kind="secondary" onClick={() => dialog.current?.close()}>{t(['रद्द करें', 'Cancel'])}</Action><Action kind={layout === 'danger' ? 'danger' : 'secondary'} onClick={() => { const removal = layout === 'danger'; dialog.current?.close(); show(removal ? ['नमूना हटाया गया', 'Sample removed'] : ['बदलाव की पुष्टि हुई', 'Change confirmed']) }}>{t(layout === 'danger' ? ['हटाएँ', 'Remove'] : ['पुष्टि करें', 'Confirm'])}</Action></div></dialog>
    </Panel>
    {message && <div className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-lg items-center gap-3 rounded-xl bg-navy p-2 pl-4 text-white shadow-card"><span role="status" className="flex-1">{t(message)}</span><button className="min-h-12 rounded-lg px-3 font-bold text-[#ffbc81] hover:bg-white/10" onClick={() => { window.clearTimeout(toastTimer.current); setMessage(null) }}>{t(['वापस लें', 'UNDO'])}</button></div>}
  </div>
}

function Preview({ target, en, desktop = false, home, hazri }: { target: string; en: boolean; desktop?: boolean; home?: string; hazri?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const initialLanguage = useRef(en)
  const [scale, setScale] = useState(1)
  const width = desktop ? 1440 : 360
  const height = desktop ? 900 : 800
  useEffect(() => {
    const element = host.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setScale(Math.min(1, entry.contentRect.width / width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [width])
  useEffect(() => { frame.current?.contentWindow?.postMessage({ hazriPreviewLanguage: en }, window.location.origin) }, [en])
  return <div className="rounded-xl border border-line bg-soft p-2 sm:p-4"><div ref={host} className={`mx-auto overflow-hidden rounded-xl border border-line bg-surface shadow-card ${desktop ? 'max-w-[1440px]' : 'max-w-[360px]'}`} style={{ height: height * scale }}>
    <iframe ref={frame} key={`${target}:${home ?? hazri ?? ''}`} title={`${desktop ? '1440 × 900 desktop' : '360 × 800 mobile'} HazriBook preview`} src={`?preview=${target}&lang=${initialLanguage.current ? 'en' : 'hi'}${home ? `&home=${home}` : ''}${hazri ? `&hazri=${hazri}` : ''}`} onLoad={() => frame.current?.contentWindow?.postMessage({ hazriPreviewLanguage: en }, window.location.origin)} width={width} height={height} style={{ transform: `scale(${scale})`, transformOrigin: 'top left', maxWidth: 'none' }} className="block border-0"/>
  </div></div>
}

export default function HazriStudio({ en, onLanguage, page, setPage, onExit, onHome }: { en: boolean; onLanguage: (value: boolean) => void; page: number; setPage: (page: number) => void; onExit: () => void; onHome: () => void }) {
  const [mobileTab, setMobileTab] = useState('overview')
  const [home, setHome] = useState('unmarked')
  const [hazri, setHazri] = useState('mixed')
  const t = (copy: Copy) => copyAt(en, copy)
  const next = (index: number) => { setPage(index); window.scrollTo(0, 0) }
  return <div className="mx-auto max-w-[1520px] px-4 pt-4 pb-10 sm:px-8">
    <header className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-2 print:hidden">
      <Action kind="text" onClick={onExit}><span aria-hidden="true">←</span>{t(['ऐप पर लौटें', 'Back to app'])}</Action><strong className="order-first w-full px-3 text-primary sm:order-0 sm:w-auto">HazriBook / {t(['डिज़ाइन स्टूडियो', 'Design studio'])}</strong><Action kind="secondary" onClick={() => onLanguage(!en)}>{en ? 'EN / HI' : 'HI / EN'}</Action>
    </header>
    <div className="grid items-start gap-4 lg:grid-cols-[230px_minmax(0,1fr)]">
      <nav className={`${card} grid grid-cols-2 gap-1 p-2 sm:grid-cols-3 lg:grid-cols-1 print:hidden`} aria-label={t(['डिज़ाइन पेज', 'Design pages'])}>
        {pages.map((name, index) => <button key={index} aria-current={page === index ? 'page' : undefined} onClick={() => next(index)} className={`flex min-h-12 items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold ${page === index ? 'bg-navy text-white' : 'text-primary hover:bg-soft'}`}><span className={`tabular-nums ${page === index ? 'text-[#ffbc81]' : 'text-muted'}`}>{numbered(index)}</span><span>{t(name)}</span></button>)}
      </nav>
      <main className="min-w-0 space-y-4">
        {page === 0 ? <section className="relative overflow-hidden rounded-xl bg-navy p-5 text-white sm:p-8">
          <div className="relative z-10 max-w-lg"><p className="font-bold tracking-wide text-[#ffbc81]">{t(['00 / उत्पाद डिज़ाइन', '00 / PRODUCT DESIGN'])}</p><h1 className="mt-2 text-[clamp(2.5rem,7vw,5.25rem)] leading-[1.05] font-extrabold tracking-tight">HazriBook<span className="text-safety">.</span></h1><p className="mt-4 text-[22px] font-semibold"><Bilingual text={['साइट की हाज़री, साफ़ हिसाब', 'Site Hazri, clear accounts']} en={en} secondary="text-[#d4e2f4]"/></p><p className="mt-4 text-sm text-[#d4e2f4]">{t(business)} · {t(sites[0])} · {t(dateCopy(sampleDate))}</p><div className="mt-5"><Action kind="secondary" onClick={() => next(1)}>{t(['डिज़ाइन सिस्टम देखें', 'Explore the design system'])} →</Action></div></div>
          <svg aria-hidden="true" viewBox="0 0 260 220" className="pointer-events-none absolute right-4 bottom-0 hidden h-full w-[38%] lg:block" fill="none"><g stroke="#8ba7ca" strokeWidth="1.3"><path d="m17 169 112-96 114 33-111 99zM17 146l112-96 114 33-111 99zM17 120l112-96 114 33-111 99zM17 120v49m115-13v49M243 57v49m-114-82v49M67 78l113 36m-84-61 115 35m-155 43 56-48m-17 63 56-48m-17 62 56-48" strokeDasharray="4 3"/><path d="m86 119 38 13 52-44" stroke="#f28c28" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></g></svg>
        </section> : <header className="flex items-start gap-3 print:hidden"><span className="mt-1 rounded-lg bg-soft px-2 py-1 text-sm font-bold tabular-nums text-primary">{numbered(page)}</span><h1 className="text-[28px] leading-tight font-bold text-primary sm:text-[32px]"><Bilingual text={pages[page]} en={en}/></h1></header>}
        {(page === 0 || page === 9) && <div className="grid gap-4 sm:grid-cols-2">{scenarios.map(flow => <Panel key={flow.page} title={flow.label} en={en}><ol className="flex flex-wrap items-center gap-2">{flow.steps.map((step, index) => <li key={step[1]} className="flex items-center gap-2 text-sm"><span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-soft text-primary">{index + 1}</span>{t(step)}</li>)}</ol><Action kind="text" onClick={() => next(flow.page)}>{t(['फ़्लो आज़माएँ', 'Try flow'])} →</Action></Panel>)}</div>}
        {(page === 1 || page === 6) && <>{page === 6 ? <MobileReportsSettings en={en} initialScreen="more" onLanguage={onLanguage}/> : <Specimens en={en}/>}</>}
        {page === 2 && <MobileOnboarding en={en} onLanguage={onLanguage} openApp={onHome}/>}
        {page === 3 && <>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t(['मोबाइल स्क्रीन', 'Mobile screens'])}>{([['overview', ['होम', 'Home']], ['attendance', ['हाज़री', 'Hazri']], ['workers', ['मज़दूर (09–11)', 'Workers (09–11)']]] as const).map(([key, title]) => <button key={key} aria-pressed={mobileTab === key} onClick={() => setMobileTab(key)} className={`min-h-12 rounded-xl px-3 font-semibold ${mobileTab === key ? 'bg-navy text-white' : 'bg-soft text-primary'}`}>{t(title)}</button>)}</div>
          {mobileTab === 'overview' && <div className={`${card} flex flex-wrap items-center gap-2 p-2`} role="group" aria-label={t(['होम की स्थिति', 'Home states'])}>{([['unmarked', ['हाज़री बाकी', 'Not marked']], ['marked', ['हाज़री पूरी', 'Marked']], ['sync-error', ['सिंक में दिक्कत', 'Sync failed']]] as const).map(([key, title]) => <button key={key} aria-pressed={home === key} onClick={() => setHome(key)} className={`min-h-12 rounded-xl px-3 text-sm font-semibold text-primary ${home === key ? 'bg-soft' : 'hover:bg-paper'}`}>{t(title)}</button>)}<p className="px-2 text-sm text-muted">{t(['नमूना स्थितियाँ', 'Simulated states'])}</p></div>}
          {mobileTab === 'attendance' && <div className={`${card} flex flex-wrap items-center gap-2 p-2`} role="group" aria-label={t(['हाज़री के नमूने', 'Hazri previews'])}>{([
            ['mixed', ['कुछ गैरहाज़िर', 'Some absent']], ['all', ['सब हाज़िर', 'All present']], ['search', ['खोज चालू', 'Search active']], ['large', ['200 मज़दूर', '200 workers']], ['offline', ['ऑफ़लाइन', 'Offline']], ['saved', ['हाज़री सेव हुई', 'Saved confirmation']], ['monthly', ['महीने की हाज़री', 'Monthly grid']],
          ] as const).map(([key, words]) => <button key={key} aria-pressed={hazri === key} onClick={() => setHazri(key)} className={`min-h-12 rounded-xl px-3 text-sm font-semibold text-primary ${hazri === key ? 'bg-soft' : 'hover:bg-paper'}`}>{t(words)}</button>)}</div>}
          {mobileTab === 'workers' ? <MobileWorkersMoney en={en} workers={staff} initialScreen="list" onShareStatement={() => next(5)}/> : <Preview target={mobileTab} en={en} home={mobileTab === 'overview' ? home : undefined} hazri={mobileTab === 'attendance' ? hazri : undefined}/>}
        </>}
        {page === 4 && <MobileWorkersMoney en={en} workers={staff} initialScreen="paisa" onShareStatement={() => next(5)}/>}
        {page === 5 && <MobileReportsSettings en={en} initialScreen="reports" onLanguage={onLanguage}/>}
        {page === 7 && <DesktopViews en={en}/>}
        {page === 8 && <PdfTemplates en={en}/>}
      </main>
    </div>
  </div>
}
