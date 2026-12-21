import type { ReactNode } from 'react'
import { Avatar, Bilingual, card, copyAt, SyncBadge } from './HazriControls'
import { dateCopy, money, roles } from './hazri-data'
import type { Copy, Worker } from './hazri-data'

const glyph = {
  book: <><path d="M5 3h13a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2Z"/><path d="M3 17a2 2 0 0 1 2-2h15M8 7h7m-7 4h5"/></>,
  hazri: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-12 5 2 2 4-4"/></>,
  paisa: <><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18m0 4h-6a2 2 0 1 0 0 4h6"/></>,
  worker: <><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m4-12v8m-4-4h8"/></>,
  report: <><path d="M6 3h8l4 4v14H6zM14 3v5h4m-9 9v-2m3 2v-5m3 5v-3"/></>,
  pin: <><path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
}

export function HomeIcon({ name, size = 24 }: { name: keyof typeof glyph; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{glyph[name]}</svg>
}

type Sync = 'local' | 'synced' | 'problem'
export function MobileHome({ en, businessName, location, tools, sync, day, workers, cost, onHazri, onPay, onWorker, onReport, onRetry }: {
  en: boolean; businessName: Copy; location: ReactNode; tools?: ReactNode; sync: Sync; day: string; workers: Worker[]; cost: number
  onHazri: () => void; onPay: () => void; onWorker: () => void; onReport: () => void; onRetry?: () => void
}) {
  const t = (text: Copy) => copyAt(en, text)
  const unmarked = workers.filter(worker => worker.hazri === null).length
  const present = workers.filter(worker => (worker.hazri ?? 0) > 0).length
  const absent = workers.filter(worker => worker.hazri === 0).length
  const due = workers.filter(worker => worker.balance > 0).sort((a, b) => b.balance - a.balance)
  const total = due.reduce((sum, worker) => sum + worker.balance, 0)
  const quick = [
    { icon: 'hazri', name: ['हाज़री', 'Hazri'], action: onHazri, tone: 'bg-[#e9eff9] text-navy' },
    { icon: 'paisa', name: ['पैसा दें', 'Paisa dena'], action: onPay, tone: 'bg-[#fff0dc] text-[#79480b]' },
    { icon: 'worker', name: ['नया मज़दूर', 'New worker'], action: onWorker, tone: 'bg-[#e8f2ea] text-[#245c32]' },
    { icon: 'report', name: ['रिपोर्ट', 'Report'], action: onReport, tone: 'bg-[#eeeafa] text-[#594173]' },
  ] as const
  const stats: { label: Copy; value: string | number; tone: string }[] = [
    { label: ['आज हाज़िर', 'Present today'], value: present, tone: 'text-credit' },
    { label: ['आज का खर्च', 'Today’s cost'], value: money(cost), tone: 'text-primary' },
    { label: ['कुल बाकी', 'Total baaki'], value: money(total), tone: 'text-due' },
  ]
  return <div className="mx-auto max-w-xl space-y-4">
    <div className="space-y-2">
      <div className="flex items-center gap-2.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-white"><HomeIcon name="book" size={21}/></span>
        <div className="min-w-0 flex-1 text-lg leading-tight font-extrabold text-primary"><Bilingual text={businessName} en={en}/></div>{tools}
      </div>
      <div className="flex flex-wrap items-center gap-2">{location}{sync === 'local' ? <span className="inline-flex items-center gap-1.5 rounded-full bg-soft px-2.5 py-1.5 text-sm font-semibold text-primary"><span aria-hidden="true" className="size-1.5 rounded-full bg-current"/>{t(['इस सत्र में', 'Local demo'])}</span> : <SyncBadge en={en} state={sync}/>}</div>
    </div>
    {sync === 'problem' && <div role="status" className="flex items-center gap-2 rounded-xl border border-[#ead3aa] bg-[#fff3df] px-3 py-1 text-[#623c0b]"><div className="flex-1 text-sm font-semibold"><Bilingual text={['ध्यान दें', 'Needs attention']} en={en} secondary="text-inherit"/><p className="mt-1 font-normal">{t(['सिंक नहीं हुआ। डेटा इस सत्र में है।', 'Sync failed. Data stays in this session.'])}</p></div>{onRetry && <button className="min-h-12 shrink-0 rounded-lg px-1.5 text-sm font-bold" onClick={onRetry}>{t(['फिर से', 'Retry'])}</button>}</div>}
    <section className="relative isolate overflow-hidden rounded-xl bg-navy p-4 text-white">
      <svg aria-hidden="true" className="pointer-events-none absolute -right-3 -top-2 -z-10 h-31 w-35" viewBox="0 0 145 115" fill="none" stroke="#83a3ca" strokeOpacity=".5"><path d="M0 16h145M0 32h145M0 48h145M0 64h145M0 80h145M0 96h145M16 0v115M32 0v115M48 0v115M64 0v115M80 0v115M96 0v115M112 0v115M128 0v115" strokeOpacity=".19"/><path d="m54 73 44 16 35-25-45-15zm0 11 44 17 35-25M54 48l44 16 35-25-45-15zM54 48v36m44-20v37m35-62v37M71 54v36m48-41v37"/><circle cx="98" cy="64" r="3" fill="#f28c28" stroke="none"/></svg>
      <time dateTime={day} className="text-sm font-semibold text-[#ffbd83]">{t(dateCopy(day))}</time>
      <h1 className="mt-1 text-[24px] leading-tight font-bold"><Bilingual text={['आज की हाज़री', 'Today’s Hazri']} en={en} secondary="text-[#dce9fa]"/></h1>
      {workers.length === 0 ? <p className="mt-3 text-sm text-[#e1edfd]">{t(['पहले अपनी साइट पर मज़दूर जोड़ें।', 'Add a worker to start taking Hazri.'])}</p> : unmarked > 0 ? <p className="mt-3 text-sm font-medium text-[#e1edfd]">{unmarked}/{workers.length} {t(['की हाज़री बाकी', 'Hazri pending'])}</p> : <p className="mt-3 flex flex-wrap gap-x-2 text-sm font-semibold text-[#e1edfd]"><span>{present} {t(['हाज़िर', 'present'])}</span><span aria-hidden="true">·</span><span>{absent} {t(['गैरहाज़िर', 'absent'])}</span><span aria-hidden="true">·</span><span className="font-bold text-white">{money(cost)}</span></p>}
      <button onClick={workers.length ? onHazri : onWorker} className={`mt-3 inline-flex min-h-12 items-center gap-2 rounded-xl px-3.5 py-1.5 text-left text-sm font-bold ${workers.length && unmarked === 0 ? 'border border-[#a5bbd7] bg-white/10 text-white hover:bg-white/20' : 'bg-safety text-[#231408] hover:bg-[#ffad5a]'}`}><HomeIcon name={workers.length ? 'hazri' : 'worker'} size={20}/><Bilingual text={workers.length === 0 ? ['पहला मज़दूर जोड़ें', 'Add first worker'] : unmarked ? ['हाज़री लगाएं', 'Mark Hazri'] : ['हाज़री देखें', 'View Hazri']} en={en} secondary="text-inherit"/></button>
    </section>
    <section aria-label={t(['आज का सारांश', 'Today’s summary'])} className="grid grid-cols-3 gap-2">
      {stats.map(stat => <div key={stat.label[1]} className={`${card} min-w-0 px-2.5 py-2.5`}>
        <div className={`break-words text-[clamp(0.9rem,4.5vw,1.25rem)] leading-tight font-extrabold tabular-nums ${stat.tone}`}>{stat.value}</div>
        <div className="mt-1 text-sm leading-tight font-semibold"><Bilingual text={stat.label} en={en}/></div>
      </div>)}
    </section>
    <section>
      <h2 className="mb-2 text-lg leading-tight font-bold text-primary"><Bilingual text={['ज़रूरी काम', 'Quick actions']} en={en} inline/></h2>
      <div className="grid grid-cols-2 gap-2">
        {quick.map(item => <button key={item.icon} onClick={item.action} disabled={workers.length === 0 && (item.icon === 'hazri' || item.icon === 'paisa')} className={`${card} flex min-h-16 min-w-0 items-center gap-2 p-2 text-left text-sm leading-tight font-bold text-primary hover:bg-soft disabled:cursor-not-allowed disabled:bg-paper`}><span className={`grid size-9 shrink-0 place-items-center rounded-lg ${item.tone}`}><HomeIcon name={item.icon} size={21}/></span><Bilingual text={item.name} en={en}/></button>)}
      </div>
    </section>
    <section className={card}>
      <h2 className="border-b border-line px-3 py-3 text-lg leading-tight font-bold text-primary"><Bilingual text={['बाकी वाले', 'Baaki wale']} en={en} inline/></h2>
      {due.length ? <ul className="divide-y divide-line">{due.slice(0, 5).map(worker => <li key={worker.name[1]} className="flex items-center gap-2.5 px-3 py-2.5"><Avatar initials={worker.initials} role={worker.role}/><div className="min-w-0 flex-1"><span className="block break-words text-sm font-bold">{t(worker.name)}</span><span className="text-sm text-muted">{t(roles[worker.role])}</span></div><span className="shrink-0 font-bold tabular-nums text-due">{money(worker.balance)}</span></li>)}</ul> : <p className="px-3 py-4 text-sm text-muted"><Bilingual text={['अभी कोई बकाया नहीं है।', 'No outstanding balances yet.']} en={en}/></p>}
    </section>
  </div>
}
