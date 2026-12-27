import { Avatar, Balance, Bilingual, card, copyAt, SyncBadge } from './HazriControls'
import { business, dateCopy, money, moneyCompact, roles, sampleDate, sites } from './hazri-data'
import type { Copy, Worker } from './hazri-data'
import { HomeIcon } from './MobileHome'
import { HomeSkeletonLoader } from './Loaders'

const weekUnits = [36.5, 38, 39.5, 34, 40.5, 42, 41.5]
const weekLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export type CrewMember = Worker & { id: number }

export default function HomeDashboard({
  en,
  businessName,
  siteName,
  site,
  day,
  workers,
  wages,
  weekTrend,
  todayISO,
  loading,
  sync,
  onMarkHazri,
  onPay,
  onAddWorker,
  onOpenReports,
  onOpenWorker,
  onOpenWorkers,
  onRetry,
}: {
  en: boolean
  businessName?: string
  siteName?: string
  site: number
  day: string
  workers: CrewMember[]
  wages: number
  weekTrend?: { label: string; units: number }[]
  todayISO?: string
  loading?: boolean
  sync: 'synced' | 'waiting' | 'problem'
  onMarkHazri: () => void
  onPay: (workerId?: number) => void
  onAddWorker: () => void
  onOpenReports: () => void
  onOpenWorker: (workerId: number) => void
  onOpenWorkers: () => void
  onRetry?: () => void
}) {
  const t = (c: Copy) => copyAt(en, c)
  const pending = workers.filter(w => w.hazri === null).length
  const present = workers.filter(w => (w.hazri ?? 0) > 0).length
  const absent = workers.filter(w => w.hazri === 0).length
  const totalUnits = workers.reduce((s, w) => s + (w.hazri ?? 0), 0)
  const dueWorkers = workers.filter(w => w.balance > 0).sort((a, b) => b.balance - a.balance)
  const totalDue = dueWorkers.reduce((s, w) => s + w.balance, 0)
  const totalAdv = workers.reduce((s, w) => s + Math.max(0, -w.balance), 0)
  const trendData = weekTrend !== undefined ? weekTrend : weekLabels.map((label, i) => ({ label, units: weekUnits[i] }))
  const maxWeek = Math.max(1, ...trendData.map(x => x.units))
  const isToday = day === (todayISO ?? sampleDate)

  if (loading && workers.length === 0) {
    return <HomeSkeletonLoader en={en} />
  }

  const allDone = workers.length > 0 && pending === 0

  return (
    <div className="space-y-5">
      {/* Sync warning banner if needed */}
      {sync === 'problem' && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ead3aa] bg-[#fff3df] px-4 py-3 text-[#623c0b]">
          <div>
            <strong className="block text-sm">{t(['सिंक में दिक्कत — डेटा सुरक्षित है', 'Sync needs attention — data is safe'])}</strong>
            <span className="text-sm">{t(['इंटरनेट आते ही दोबारा कोशिश करें।', 'Changes stay safe on this device.'])}</span>
          </div>
          {onRetry && (
            <button type="button" onClick={onRetry} className="min-h-11 rounded-xl bg-surface px-4 text-sm font-bold text-primary shadow-card">
              {t(['फिर से कोशिश करें', 'Retry Sync'])}
            </button>
          )}
        </div>
      )}

      {/* 1. CLEAN HERO ACTION CARD (ONE unmistakable CTA!) */}
      <section className="relative overflow-hidden rounded-2xl bg-navy px-5 py-6 text-white sm:px-8 sm:py-7">
        {/* Subtle blueprint accent */}
        <svg aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[48%] md:block" viewBox="0 0 520 200" fill="none">
          <defs>
            <pattern id="home-grid" width="22" height="22" patternUnits="userSpaceOnUse">
              <path d="M22 0H0v22" stroke="#b0c6e2" strokeOpacity=".15" />
            </pattern>
            <linearGradient id="home-fade">
              <stop stopColor="#1f3a5f" />
              <stop offset=".55" stopColor="#1f3a5f" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path fill="url(#home-grid)" d="M0 0h520v200H0z" />
          <path fill="url(#home-fade)" d="M0 0h520v200H0z" />
          <g stroke="#9fbcde" strokeWidth="1.2" opacity=".62">
            <path d="m170 165 150 24 140-34-146-21zM212 155V72l108-26 98 18v88M212 72l108 22 98-28m-98 28v72M212 102l108 22 98-28" />
            <circle cx="320" cy="94" r="3.5" fill="#f28c28" stroke="none" />
            <circle cx="418" cy="66" r="3.5" fill="#f28c28" stroke="none" />
          </g>
        </svg>

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 max-w-xl">
            <div className="truncate text-sm font-semibold text-[#ffba78]">
              {siteName ?? t(sites[site] ?? sites[0])}
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#cfe0f5]">
              <time dateTime={day}>{t(dateCopy(day))}</time>
            </div>
            <h1 className="mt-1.5 text-[26px] leading-tight font-extrabold sm:text-[34px]">
              {isToday ? t(['आज की हाज़री', "Today's Hazri"]) : t(['दिन की हाज़री', 'Daily Hazri'])}
            </h1>
            {workers.length === 0 ? (
              <p className="mt-2 text-base text-[#dce9fa]">{t(['शुरू करने के लिए अपना पहला मज़दूर जोड़ें।', 'Add your first worker to start tracking attendance.'])}</p>
            ) : allDone ? (
              <p className="mt-2 flex flex-wrap items-center gap-x-2 text-base font-semibold text-[#dce9fa] tabular-nums">
                <span className="rounded-full bg-[#2e7d32] px-2.5 py-0.5 text-sm text-white">✓ {t(['पूरी हो गई', 'Done'])}</span>
                <span>{present} {t(['हाज़िर', 'present'])}</span>
                <span>·</span>
                <span>{absent} {t(['गैरहाज़िर', 'absent'])}</span>
                <span>·</span>
                <span className="font-bold text-white">{money(wages)}</span>
              </p>
            ) : (
              <p className="mt-2 text-base font-semibold text-[#ffe0bd]">
                {pending} / {workers.length} {t(['मज़दूरों की हाज़री बाकी है — 1 मिनट में पूरी करें', 'workers pending — finish in under 60 seconds'])}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={workers.length === 0 ? onAddWorker : onMarkHazri}
            className={`inline-flex min-h-14 shrink-0 items-center justify-center gap-2.5 rounded-xl px-6 py-3 text-base font-extrabold shadow-md transition active:scale-[0.98] ${
              allDone
                ? 'border border-white/40 bg-white/15 text-white hover:bg-white/25'
                : 'bg-safety text-[#1e1206] hover:bg-[#ffaa52]'
            }`}
          >
            <HomeIcon name={workers.length === 0 ? 'worker' : 'hazri'} size={22} />
            <span>
              {workers.length === 0
                ? t(['पहला मज़दूर जोड़ें', 'Add first worker'])
                : allDone
                ? t(['हाज़री देखें / बदलें', 'View / Edit Hazri'])
                : t(['हाज़री लगाएं', 'Mark Hazri Now'])}
            </span>
          </button>
        </div>
      </section>

      {/* 2. FOUR CLEAR KPI TILES (HO-3 compact on mobile, HO-5 hide ₹0 advance excess) */}
      <section aria-label={t(['आज का सारांश', 'Summary KPIs'])} className={`grid grid-cols-2 gap-3 ${totalAdv > 0 ? 'xl:grid-cols-4' : 'sm:grid-cols-3'} xl:gap-4`}>
        {[
          { label: ['आज हाज़िर', 'Present today'] as Copy, value: `${present} / ${workers.length}`, mobileVal: `${present} / ${workers.length}`, sub: [`${totalUnits} यूनिट`, `${totalUnits} units`] as Copy, tone: 'text-ink', bg: 'bg-soft' },
          { label: ['आज का खर्च', "Today's wages"] as Copy, value: money(wages), mobileVal: moneyCompact(wages), sub: [`${pending} बाकी`, `${pending} pending`] as Copy, tone: 'text-primary', bg: 'bg-[#edf2fa]' },
          { label: ['कुल देना है', 'Total Dena hai'] as Copy, value: money(totalDue), mobileVal: moneyCompact(totalDue), sub: [`${dueWorkers.length} मज़दूर`, `${dueWorkers.length} workers`] as Copy, tone: 'text-due', bg: 'bg-[#ffefed]' },
          ...(totalAdv > 0 ? [{ label: ['ज़्यादा पेशगी', 'Advance excess'] as Copy, value: money(totalAdv), mobileVal: moneyCompact(totalAdv), sub: ['लेना है', 'Lena hai'] as Copy, tone: 'text-credit', bg: 'bg-[#eaf5e9]' }] : []),
        ].map(stat => (
          <div key={stat.label[1]} className={`${card} flex min-w-0 flex-col gap-1 p-3.5 sm:p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="truncate text-xs font-semibold text-muted sm:text-sm">{t(stat.label)}</span>
              <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${stat.bg} ${stat.tone}`}>{t(stat.sub)}</span>
            </div>
            <div className={`mt-1 truncate text-xl leading-tight font-extrabold tabular-nums sm:text-[26px] ${stat.tone}`}>
              <span className="sm:hidden">{stat.mobileVal}</span>
              <span className="hidden sm:inline">{stat.value}</span>
            </div>
          </div>
        ))}
      </section>

      {/* 3. FOUR BIG ONE-TAP QUICK ACTIONS */}
      <section>
        <h2 className="mb-2.5 text-lg font-bold text-primary">
          <Bilingual text={['ज़रूरी काम', 'Quick Actions']} en={en} inline />
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([
            { icon: 'hazri', title: ['हाज़री लगाएं', 'Mark Hazri'], sub: ['एक टैप 0 · 0.5 · 1 · 1.5 · 2', 'Fast daily sheet'], tone: 'bg-[#e9eff9] text-navy', act: onMarkHazri },
            { icon: 'paisa', title: ['पैसा / पेशगी दें', 'Give Paisa'], sub: ['कैश, UPI या बैंक से', 'Cash, UPI or Bank'], tone: 'bg-[#fff0dc] text-[#79480b]', act: () => onPay() },
            { icon: 'worker', title: ['नया मज़दूर', 'Add Worker'], sub: ['मोबाइल, दर, पुरानी बाकी', 'Under 15 seconds'], tone: 'bg-[#e8f2ea] text-[#245c32]', act: onAddWorker },
            { icon: 'report', title: ['PDF / WhatsApp', 'Reports & PDF'], sub: ['स्टेटमेंट और रसीद', 'Statements & receipts'], tone: 'bg-[#eeeafa] text-[#594173]', act: onOpenReports },
          ] as const).map(item => (
            <button
              key={item.icon}
              type="button"
              onClick={item.act}
              className={`${card} flex min-h-24 flex-col items-start gap-2 p-4 text-left transition hover:border-navy hover:bg-soft/60 active:scale-[0.98]`}
            >
              <span className={`grid size-11 place-items-center rounded-xl ${item.tone}`}>
                <HomeIcon name={item.icon} size={24} />
              </span>
              <div>
                <div className="font-extrabold text-primary">{t(item.title)}</div>
                <div className="text-xs text-muted">{t(item.sub)}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. BOTTOM SPLIT: TOP BAAKI WORKERS + 7-DAY TREND CHART */}
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        {/* Top Baaki List with direct Call / WhatsApp / Pay buttons */}
        <section className={`${card} overflow-hidden`}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <div>
              <h2 className="text-lg font-bold text-primary">
                <Bilingual text={['बाकी वाले मज़दूर', 'Top Baaki Workers']} en={en} inline />
              </h2>
            </div>
            <button type="button" onClick={onOpenWorkers} className="min-h-10 rounded-lg px-3 text-sm font-bold text-primary hover:bg-soft">
              {t(['सभी देखें →', 'View all →'])}
            </button>
          </div>
          {dueWorkers.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">{t(['अभी किसी का बकाया नहीं है।', 'All settled! No pending balances.'])}</p>
          ) : (
            <ul className="divide-y divide-line">
              {dueWorkers.slice(0, 5).map(w => (
                <li key={w.id} className="flex items-center gap-3 px-4 py-3 hover:bg-paper/70">
                  <button type="button" onClick={() => onOpenWorker(w.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <Avatar initials={w.initials} role={w.role} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold text-ink">{t(w.name)}</div>
                      <div className="text-xs text-muted">{t(roles[w.role])} · {money(w.rate)}/{w.monthly ? t(['माह', 'mo']) : t(['दिन', 'day'])}</div>
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-2">
                    <Balance value={w.balance} en={en} />
                    <button
                      type="button"
                      onClick={() => onPay(w.id)}
                      className="hidden min-h-10 rounded-lg bg-soft px-2.5 text-xs font-bold text-primary hover:bg-navy hover:text-white sm:inline-flex sm:items-center"
                    >
                      + {t(['दें', 'Pay'])}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Right Side: 7-Day Hazri Bar Chart + Sync Status */}
        <div className="space-y-4">
          <section className={`${card} p-4`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-primary">{t(['पिछले 7 दिन', 'Last 7 Days'])}</h2>
              <span className="text-xs font-semibold text-muted">{t(['कुल यूनिट', 'Hazri units'])}</span>
            </div>
            <div className="flex h-36 items-end gap-2" role="img" aria-label="Last 7 days hazri units chart">
              {trendData.map((item, i) => (
                <div key={item.label + i} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[11px] font-bold tabular-nums text-muted">{item.units}</span>
                  <div
                    className={`w-full rounded-t-lg transition ${i === trendData.length - 1 ? 'bg-safety' : 'bg-navy/85'}`}
                    style={{ height: `${Math.max(item.units > 0 ? 12 : 4, (item.units / maxWeek) * 100)}px` }}
                  />
                  <span className="text-[11px] font-semibold text-muted">{item.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className={`${card} flex items-center justify-between gap-3 p-4`}>
            <div>
              <div className="text-sm font-bold text-primary">{t(['डेटा बैकअप', 'Data Safety'])}</div>
              <div className="text-xs text-muted">{t(['आपका पूरा हिसाब सुरक्षित रूप से सेव है', 'All records safely backed up'])}</div>
            </div>
            <SyncBadge state={sync} en={en} />
          </section>
        </div>
      </div>
    </div>
  )
}
