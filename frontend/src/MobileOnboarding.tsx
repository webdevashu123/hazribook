import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Action, Avatar, Bilingual, card, copyAt, field, iconButton } from './HazriControls'
import { business, money, sites } from './hazri-data'
import type { Copy } from './hazri-data'
import { HomeIcon } from './MobileHome'

export type NewWorker = { name: string; mobile: string; rate: number }
type WorkerErrors = Partial<Record<keyof NewWorker, Copy>>
const validMobile = (value: string) => /^(?:\+91[\s-]?)?[6-9]\d{9}$/.test(value)
const validAccount = (value: string) => validMobile(value) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
const nextLabel: Copy = ['जारी रखें', 'Continue']

export function WorkerForm({
  en,
  onSave,
  onLater,
  seed,
  isMonthly,
  extraBeforeSubmit,
}: {
  en: boolean
  onSave: (worker: NewWorker) => void
  onLater?: () => void
  seed?: NewWorker
  isMonthly?: boolean
  extraBeforeSubmit?: ReactNode
}) {
  const id = useId()
  const [errors, setErrors] = useState<WorkerErrors>({})
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '').trim()
    const mobile = String(form.get('mobile') ?? '').trim()
    const rate = Number(form.get('rate'))
    const invalid: WorkerErrors = {}
    if (!name) invalid.name = ['मज़दूर का नाम लिखें।', 'Enter the worker’s name.']
    if (!validMobile(mobile)) invalid.mobile = ['10 अंकों का सही मोबाइल नंबर लिखें।', 'Enter a valid 10-digit mobile number.']
    if (!Number.isFinite(rate) || rate <= 0 || rate > 100000 || Math.round(rate * 100) / 100 !== rate) invalid.rate = ['₹0.01 से ₹1,00,000 तक की दर लिखें।', 'Enter a rate from ₹0.01 to ₹1,00,000.']
    setErrors(invalid)
    const first = Object.keys(invalid)[0]
    if (first) { event.currentTarget.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus(); return }
    onSave({ name, mobile, rate })
  }
  return <form noValidate onSubmit={submit} className="space-y-3">
    {([
      { key: 'name', title: ['मज़दूर का नाम', 'Worker name'], type: 'text', example: 'Ramesh Kumar' },
      { key: 'mobile', title: ['मोबाइल नंबर', 'Mobile number'], type: 'tel', example: '+91 98765 43210' },
      { key: 'rate', title: (isMonthly ? ['मासिक वेतन (₹)', 'Monthly salary (₹)'] : ['रोज़ की दर (₹)', 'Daily rate (₹)']) as Copy, type: 'number', example: isMonthly ? '18000' : '600' },
    ] as const).map(({key, title, type, example}) => <div key={key}>
      <label htmlFor={`${id}-${key}`} className="mb-1 block text-sm font-semibold"><Bilingual text={title} en={en} inline/></label>
      <input id={`${id}-${key}`} name={key} type={type} className={`${field} ${errors[key] ? 'border-due' : ''}`} defaultValue={seed?.[key]} placeholder={example} autoComplete="off" aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${id}-${key}-error` : undefined} {...(key === 'rate' ? { min: '0.01', max: 100000, step: '0.01' } : { maxLength: key === 'name' ? 60 : 16 })}/>
      {errors[key] && <p role="alert" id={`${id}-${key}-error`} className="mt-1 text-sm text-due">{copyAt(en, errors[key])}</p>}
    </div>)}
    {extraBeforeSubmit}
    <Action type="submit"><Bilingual text={['मज़दूर जोड़ें', 'Add worker']} en={en} secondary="text-inherit"/></Action>
    {onLater && <div className="text-center"><Action kind="text" onClick={onLater}><Bilingual text={['बाद में जोड़ें', 'Add later']} en={en}/></Action></div>}
  </form>
}

const chapters = [
  { id: 'splash', name: ['स्वागत', 'Splash'] },
  { id: 'language', name: ['भाषा', 'Language'] },
  { id: 'login', name: ['लॉगिन', 'Login'] },
  { id: 'lock', name: ['ऐप लॉक', 'App Lock'] },
  { id: 'business', name: ['कारोबार', 'Business'] },
  { id: 'site', name: ['पहली साइट', 'First site'] },
  { id: 'worker', name: ['पहला मज़दूर', 'First worker'] },
  { id: 'home', name: ['नया होम', 'New Home'] },
] as const
type Chapter = typeof chapters[number]['id']
type Screen = Chapter | 'forgot' | 'register' | 'invite'
const otherTitles: Record<'forgot' | 'register' | 'invite', Copy> = {
  forgot: ['पासवर्ड भूल गए?', 'Forgot password?'],
  register: ['खाता बनाएँ', 'Create account'],
  invite: ['इनवाइट कोड', 'Invite code'],
}

function Eye({ crossed }: { crossed: boolean }) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>{crossed && <path d="m4 3 16 18"/>}</svg>
}

export default function MobileOnboarding({ en, onLanguage, openApp }: { en: boolean; onLanguage: (value: boolean) => void; openApp: () => void }) {
  const [screen, setScreen] = useState<Screen>('splash')
  const [language, setLanguage] = useState(en)
  const [visible, setVisible] = useState(false)
  const [fingerprint, setFingerprint] = useState(false)
  const [pin, setPin] = useState('')
  const [company, setCompany] = useState('')
  const [site, setSite] = useState('')
  const [worker, setWorker] = useState<NewWorker | undefined>()
  const [error, setError] = useState<Copy | null>(null)
  const [message, setMessage] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)
  const t = (copy: Copy) => copyAt(en, copy)
  const go = (next: Screen) => { setScreen(next); setError(null); setMessage(false); setVisible(false); setPin('') }
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return }
    panel.current?.scrollTo(0, 0)
    titleRef.current?.focus({ preventScroll: true })
  }, [screen])
  const chapter = chapters.find(item => item.id === screen)
  const title = chapter?.name ?? otherTitles[screen as keyof typeof otherTitles]
  const step = screen === 'business' ? 1 : screen === 'site' ? 2 : screen === 'worker' ? 3 : 0
  const previewCompany = company.trim() || t(business)
  const previewSite = site.trim() || t(sites[0])
  const back: Record<Screen, Screen> = { splash: 'splash', language: 'splash', login: 'language', forgot: 'login', register: 'login', invite: 'login', lock: 'login', business: 'lock', site: 'business', worker: 'site', home: 'worker' }
  const submitAuth = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (screen === 'invite') {
      if (!/^(GVPH2-26|https:\/\/wa\.me\/[^\s]*GVPH2-26)$/i.test(String(data.get('invite') ?? '').trim())) { setError(['डेमो कोड GVPH2-26 डालें।', 'Enter the demo code GVPH2-26.']); return }
      go('lock')
      return
    }
    if (!validAccount(String(data.get('account') ?? '').trim())) { setError(['सही ईमेल या +91 मोबाइल नंबर डालें।', 'Enter a valid email or +91 mobile number.']); return }
    if (screen === 'forgot') { setError(null); setMessage(true); return }
    if (String(data.get('password') ?? '').length < 8) { setError(['कम से कम 8 अक्षर का डेमो पासवर्ड डालें।', 'Enter a demo password with at least 8 characters.']); return }
    go('lock')
  }
  const submitSetup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!(screen === 'business' ? company : site).trim()) { setError(screen === 'business' ? ['कारोबार का नाम लिखें।', 'Enter a business name.'] : ['साइट का नाम लिखें।', 'Enter a site name.']); return }
    go(screen === 'business' ? 'site' : 'worker')
  }

  return <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_248px]">
    <div className="rounded-xl border border-line bg-soft p-2 sm:p-4">
      <div ref={panel} data-theme="light" className="relative mx-auto flex h-[min(800px,85dvh)] min-h-[420px] w-full max-w-[360px] flex-col overflow-auto rounded-[20px] border border-[#dfdcd5] bg-paper text-ink shadow-card sm:h-[800px]">
        {screen === 'splash' ? <div className="relative isolate flex min-h-full flex-col items-center overflow-hidden bg-navy px-5 pt-5 pb-6 text-center text-white">
          <span className="self-start rounded-full border border-[#718daf] px-2.5 py-1 text-sm font-semibold text-[#dbe8f9]">HAZRIBOOK</span>
          <div className="my-auto py-9">
            <div className="mx-auto mb-6 grid size-22 place-items-center rounded-3xl border border-[#f4a154] bg-safety text-[#231408] shadow-lg"><HomeIcon name="book" size={46}/></div>
            <h2 ref={titleRef} tabIndex={-1} className="text-[38px] leading-tight font-extrabold tracking-tight">HazriBook<span className="text-safety">.</span></h2>
            <p className="mt-3 text-xl leading-tight font-semibold"><Bilingual text={['हाज़री भी, हिसाब भी', 'Hazri and hisaab, together.']} en={en} secondary="text-[#dce9fa]"/></p>
          </div>
          <svg aria-hidden="true" viewBox="0 0 360 190" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 w-full" fill="none" stroke="#8da7ca" strokeOpacity=".35"><path d="M-20 111 159 33l215 61-181 81zM-20 129 159 51l215 61-181 81zM-20 147 159 69l215 61-181 81zM29 90l213 61m-167-80 213 61m-164-82 212 61m-299 16 179-78m-123 94 178-79m-122 96 179-79" strokeDasharray="4 3"/></svg>
          <button onClick={() => go('language')} className="min-h-14 w-full rounded-xl bg-safety px-3 py-2 font-bold text-[#231408] hover:bg-[#ffad5a]"><Bilingual text={['शुरू करें', 'Get started']} en={en} secondary="text-inherit"/></button>
        </div> : <>
          <header className="flex items-center gap-2 border-b border-line bg-surface p-2">
            <button onClick={() => { if (screen === 'language') setLanguage(en); go(back[screen]) }} className={iconButton} aria-label={t(['वापस जाएँ', 'Go back'])}><span aria-hidden="true" className="text-xl">←</span></button>
            <span className="grow font-extrabold text-primary">HazriBook<span className="text-safety">.</span></span>
            {step > 0 && <span className="pr-2 text-sm font-bold tabular-nums text-muted">{step}/3</span>}
            {screen === 'lock' && <Action kind="text" onClick={() => go('business')}>{t(['छोड़ें', 'Skip'])}</Action>}
          </header>
          <div className="flex flex-1 flex-col gap-4 p-4">
            {step > 0 && <ol aria-label={t(['सेटअप के चरण', 'Setup progress'])} className="flex gap-2 pt-1">{([['कारोबार', 'Business'], ['साइट', 'Site'], ['मज़दूर', 'Worker']] as Copy[]).map((name, index) => <li key={name[1]} aria-current={step === index + 1 ? 'step' : undefined} className="flex items-center gap-1.5 text-sm text-muted"><span aria-hidden="true" className={`size-2.5 rounded-full ${step === index + 1 ? 'bg-safety ring-2 ring-[#8d4e13]' : step > index + 1 ? 'bg-navy' : 'bg-line'}`}/>{t(name)}</li>)}</ol>}
            <h2 ref={titleRef} tabIndex={-1} className="text-[26px] leading-tight font-bold text-primary outline-none"><Bilingual text={screen === 'language' ? ['अपनी भाषा चुनें', 'Choose your language'] : screen === 'lock' ? ['4 अंकों का ऐप लॉक PIN', 'Set a 4-digit App Lock PIN'] : title} en={en}/></h2>
            {screen === 'language' && <div className="flex flex-1 flex-col gap-3">
              <div role="group" aria-label={t(['भाषा', 'Language'])} className="space-y-3">{([['हिन्दी', 'Hindi'], ['English', 'अंग्रेज़ी']] as const).map(([main, sub], index) => <button key={main} aria-pressed={language === Boolean(index)} onClick={() => setLanguage(Boolean(index))} className={`flex min-h-20 w-full items-center justify-between rounded-xl border px-4 text-left ${language === Boolean(index) ? 'border-navy bg-soft text-primary' : 'border-line bg-surface'}`}><span><span className="block text-xl font-bold">{main}</span><span className="text-sm text-muted">{sub}</span></span><span aria-hidden="true" className={`grid size-6 place-items-center rounded-full border ${language === Boolean(index) ? 'border-navy bg-navy text-white' : 'border-line'}`}>{language === Boolean(index) ? '✓' : ''}</span></button>)}</div>
              <div className="mt-auto"><Action onClick={() => { onLanguage(language); go('login') }}><Bilingual text={nextLabel} en={en} secondary="text-inherit"/></Action></div>
            </div>}
            {(screen === 'login' || screen === 'invite' || screen === 'register' || screen === 'forgot') && <>
              <p className="text-sm text-muted">{t(['सिर्फ़ डेमो। असली पासवर्ड या मोबाइल नंबर न डालें।', 'Prototype only. Don’t enter a real password or mobile number.'])}</p>
              {screen === 'login' && <><Action onClick={() => go('lock')}><span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-white font-bold text-info">G</span><Bilingual text={['Google से जारी रखें', 'Continue with Google']} en={en} secondary="text-inherit"/></Action><div className="flex items-center gap-2 text-sm font-semibold text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{t(['या / OR', 'OR / या'])}</div></>}
              <form key={screen} noValidate onSubmit={submitAuth} className="space-y-3">
                {screen === 'invite' ? <label className="grid gap-1 text-sm font-semibold"><Bilingual text={['WhatsApp कोड या लिंक', 'WhatsApp code or link']} en={en}/><input name="invite" className={field} placeholder="GVPH2-26" autoComplete="off" aria-describedby={error ? 'auth-message' : undefined}/></label> : <>
                  <label className="grid gap-1 text-sm font-semibold"><Bilingual text={['ईमेल या मोबाइल (+91)', 'Email or mobile (+91)']} en={en}/><input name="account" className={field} placeholder="demo@example.com" autoComplete="off" autoCapitalize="none" aria-describedby={error ? 'auth-message' : undefined}/></label>
                  {(screen === 'login' || screen === 'register') && <div><label htmlFor="preview-password" className="mb-1 block text-sm font-semibold"><Bilingual text={['पासवर्ड', 'Password']} en={en} inline/></label><div className="relative"><input id="preview-password" name="password" className={`${field} pr-13`} type={visible ? 'text' : 'password'} placeholder="••••••••" autoComplete="off" aria-describedby={error ? 'auth-message' : undefined}/><button type="button" onClick={() => setVisible(!visible)} aria-label={t(visible ? ['पासवर्ड छिपाएँ', 'Hide password'] : ['पासवर्ड दिखाएँ', 'Show password'])} aria-controls="preview-password" className={`${iconButton} absolute inset-y-0 right-0`}><Eye crossed={visible}/></button></div></div>}
                </>}
                {error && <p role="alert" id="auth-message" className="text-sm text-due">{t(error)}</p>}
                {screen === 'login' && <button type="button" onClick={() => go('forgot')} className="min-h-12 text-left text-sm font-semibold text-primary underline">{t(otherTitles.forgot)}</button>}
                {message && <p role="status" className="rounded-xl bg-soft p-3 text-sm text-primary">{t(['इस डेमो में रीसेट संदेश नहीं भेजा जाता।', 'No reset message is sent in this prototype.'])}</p>}
                <Action type="submit"><Bilingual text={screen === 'login' ? ['लॉगिन करें', 'Login'] : screen === 'forgot' ? ['रीसेट का पूर्वावलोकन', 'Preview reset'] : screen === 'register' ? otherTitles.register : ['इनवाइट स्वीकारें', 'Accept invite']} en={en} secondary="text-inherit"/></Action>
              </form>
              {screen === 'login' && <div className="grid grid-cols-2 gap-2">{(['register', 'invite'] as const).map(mode => <button key={mode} onClick={() => go(mode)} className="min-h-12 rounded-xl border border-line px-2 py-1 text-sm font-semibold text-primary hover:bg-soft"><Bilingual text={mode === 'invite' ? ['इनवाइट कोड है?', 'Have an invite code?'] : otherTitles.register} en={en}/></button>)}</div>}
            </>}
            {screen === 'lock' && <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (pin.length === 4) go('business') }}>
              <p className="text-sm text-muted">{t(['यह सिर्फ़ नमूना है। फ़ोन पर लॉक सेट नहीं होगा।', 'Preview only. This won’t set a lock on your device.'])}</p>
              <label className="grid gap-1 text-sm font-semibold"><Bilingual text={['डेमो PIN', 'Demo PIN']} en={en} inline/><input className={`${field} text-center tracking-[0.5em]`} type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={event => setPin(event.target.value.replace(/\D/g, ''))} placeholder="••••"/></label>
              <button type="button" role="switch" aria-checked={fingerprint} onClick={() => setFingerprint(!fingerprint)} className={`${card} flex min-h-14 w-full items-center justify-between gap-2 p-3 text-left font-semibold`}><Bilingual text={['फ़िंगरप्रिंट', 'Fingerprint']} en={en}/><span aria-hidden="true" className={`flex h-6 w-11 shrink-0 items-center rounded-full p-1 ${fingerprint ? 'justify-end bg-navy' : 'bg-[#687482]'}`}><span className="size-4 rounded-full bg-white"/></span></button>
              <Action type="submit" disabled={pin.length !== 4}><Bilingual text={['PIN सेट करें', 'Set PIN']} en={en} secondary="text-inherit"/></Action>
            </form>}
            {(screen === 'business' || screen === 'site') && <form key={screen} onSubmit={submitSetup} className="flex flex-1 flex-col gap-3">
              <p className="text-sm text-muted">{t(screen === 'business' ? ['यह नाम आपकी साइट और रिपोर्ट पर दिखेगा।', 'This name appears on your site and reports.'] : ['वह साइट जोड़ें जहाँ आप पहले हाज़री लेंगे।', 'Add the first site where you’ll take Hazri.'])}</p>
              <label className="grid gap-1 text-sm font-semibold"><Bilingual text={screen === 'business' ? ['कारोबार का नाम', 'Business name'] : ['साइट का नाम', 'Site name']} en={en} inline/><input className={field} value={screen === 'business' ? company : site} onChange={event => screen === 'business' ? setCompany(event.target.value) : setSite(event.target.value)} placeholder={t(screen === 'business' ? business : sites[0])} maxLength={60} aria-invalid={!!error} aria-describedby={error ? 'setup-error' : undefined}/></label>
              {error && <p id="setup-error" role="alert" className="text-sm text-due">{t(error)}</p>}
              <div className="mt-auto"><Action type="submit"><Bilingual text={nextLabel} en={en} secondary="text-inherit"/></Action></div>
            </form>}
            {screen === 'worker' && <WorkerForm en={en} seed={worker} onSave={entry => { setWorker(entry); go('home') }} onLater={() => { setWorker(undefined); go('home') }}/>}
            {screen === 'home' && <>
              <div className="rounded-xl bg-navy p-4 text-white"><p className="break-words text-xl font-bold">{previewCompany}</p><p className="mt-1 break-words text-sm text-[#dce9fa]">{previewSite}</p></div>
              {worker ? <div className={`${card} flex items-center gap-3 p-3`}><Avatar initials={Array.from(worker.name).slice(0, 2).join('').toUpperCase()}/><div className="min-w-0 flex-1"><p className="break-words font-semibold">{worker.name}</p><p className="text-sm text-muted">{t(['पहला मज़दूर', 'First worker'])}</p></div><p className="shrink-0 text-sm font-bold text-primary">{money(worker.rate)}</p></div> : <div className={`${card} space-y-3 p-4 text-center`}><span className="mx-auto grid size-14 place-items-center rounded-2xl bg-soft text-primary"><HomeIcon name="worker" size={29}/></span><h3 className="text-lg font-bold text-primary"><Bilingual text={['अभी कोई मज़दूर नहीं', 'No workers yet']} en={en}/></h3><p className="text-sm text-muted">{t(['पहला मज़दूर जोड़कर हाज़री शुरू करें।', 'Add your first worker to start taking Hazri.'])}</p><Action onClick={() => go('worker')}><Bilingual text={['पहला मज़दूर जोड़ें', 'Add first worker']} en={en} secondary="text-inherit"/></Action></div>}
              <Action kind="text" onClick={openApp}>{t(['नमूना डैशबोर्ड खोलें', 'Open sample dashboard'])} →</Action>
            </>}
          </div>
        </>}
      </div>
    </div>
    <aside className={`${card} p-3`}>
      <p className="px-2 pb-2 text-sm font-bold text-primary">ANDROID · 360 × 800</p>
      <nav aria-label={t(['ऑनबोर्डिंग फ़्रेम', 'Onboarding frames'])} className="grid grid-cols-2 gap-1 sm:grid-cols-4 xl:grid-cols-1">
        {chapters.map((item, index) => <button key={item.id} type="button" aria-current={screen === item.id ? 'step' : undefined} onClick={() => { if (item.id === 'language') setLanguage(en); go(item.id) }} className={`flex min-h-12 items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold ${screen === item.id ? 'bg-navy text-white' : 'text-primary hover:bg-soft'}`}><span className={screen === item.id ? 'text-[#ffbd83]' : 'text-muted'}>{String(index + 1).padStart(2, '0')}</span>{t(item.name)}</button>)}
      </nav>
    </aside>
  </div>
}
