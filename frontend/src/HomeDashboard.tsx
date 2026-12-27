import { Avatar, Balance, card, copyAt, SyncBadge } from './HazriControls'
import { dateCopy, money, moneyCompact, roles, sampleDate, sites } from './hazri-data'
import type { Copy, Worker } from './hazri-data'
import { HomeIcon } from './MobileHome'
import { HomeSkeletonLoader } from './Loaders'

const weekUnits = [36.5, 38, 39.5, 34, 40.5, 42, 41.5]
const weekLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export type CrewMember = Worker & { id: number }

export default function HomeDashboard({
  en,
  siteName,
  site,
  day,
  workers,
  wages,
  monthPaid,
  weekTrend,
  todayISO,
  loading,
  sync,
  onMarkHazri,
  onPay,
  onAddWorker,
  onOpenWork,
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
  monthPaid?: number
  weekTrend?: { label: string; units: number }[]
  todayISO?: string
  loading?: boolean
  sync: 'synced' | 'waiting' | 'problem'
  onMarkHazri: () => void
  onPay: (workerId?: number) => void
  onAddWorker: () => void
  onOpenWork?: () => void
  onOpenReports: () => void
  onOpenWorker: (workerId: number) => void
  onOpenWorkers: (filterDue?: boolean) => void
  onRetry?: () => void
}) {
  const t = (c: Copy) => copyAt(en, c)
  const pending = workers.filter(w => w.hazri === null).length
  const present = workers.filter(w => (w.hazri ?? 0) > 0).length
  const absent = workers.filter(w => w.hazri === 0).length
  const marked = present + absent
  const pct = workers.length > 0 ? Math.round((marked / workers.length) * 100) : 0
  const totalUnits = Number(workers.reduce((s, w) => s + (w.hazri ?? 0), 0).toFixed(2))
  const dueWorkers = workers.filter(w => w.balance > 0).sort((a, b) => b.balance - a.balance)
  const totalDue = dueWorkers.reduce((s, w) => s + w.balance, 0)
  const totalAdv = workers.reduce((s, w) => s + Math.max(0, -w.balance), 0)
  const trendData = weekTrend !== undefined ? weekTrend : weekLabels.map((label, i) => ({ label, units: weekUnits[i] }))
  const maxWeek = Math.max(1, ...trendData.map(x => x.units))
  const isToday = day === (todayISO ?? sampleDate)
  const allDone = workers.length > 0 && pending === 0

  if (loading && workers.length === 0) {
    return <HomeSkeletonLoader en={en} />
  }

  return (
    <div className="space-y-4">
      {/* HO-7: Sync warning banner ONLY when sync needs attention */}
      {sync === 'problem' && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ead3aa] bg-[#fff3df] px-4 py-3 text-[#623c0b]">
          <div>
            <strong className="block text-sm">{t(['सिंक में दिक्कत — डेटा सुरक्षित है', 'Sync needs attention — data is safe'])}</strong>
            <span className="text-xs">{t(['इंटरनेट आते ही दोबारा कोशिश करें।', 'Changes stay safe on this device.'])}</span>
          </div>
          <div className="flex items-center gap-2">
            <SyncBadge state={sync} en={en} />
            {onRetry && (
              <button type="button" onClick={onRetry} className="min-h-11 rounded-xl bg-surface px-4 text-sm font-bold text-primary shadow-card">
                {t(['फिर कोशिश करें', 'Retry'])}
              </button>
            )}
          </div>
        </div>
      )}

      {/* HO-1 / HO-2: COMPACT HERO (≤ 180px on mobile!) */}
      <section className="relative overflow-hidden rounded-2xl bg-navy px-4 py-4 text-white sm:px-7 sm:py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#ffba78]">
              <span className="truncate">{siteName ?? t(sites[site] ?? sites[0])}</span>
            </div>
            <div className="mt-0.5 text-xs text-[#cfe0f5]">
              <time dateTime={day}>{t(dateCopy(day))}</time>
            </div>
            <h1 className="mt-1 text-2xl leading-tight font-extrabold sm:text-[30px]">
              {workers.length === 0
                ? t(['शुरू करें', 'Get started'])
                : allDone
                ? t([`${present}/${workers.length} हाज़री पूरी ✓`, `${present}/${workers.length} Done ✓`])
                : isToday
                ? t([`${marked}/${workers.length} पूरी · ${pending} बाकी`, `${marked}/${workers.length} done · ${pending} pending`])
                : t([`${marked}/${workers.length} दर्ज`, `${marked}/${workers.length} marked`])}
            </h1>
            {workers.length > 0 && (
              <div className="mt-2 flex max-w-sm items-center gap-2.5">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/20">
                  <div
                    className={`h-full rounded-full transition-all ${allDone ? 'bg-[#81c784]' : 'bg-safety'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-xs font-bold tabular-nums text-[#dce9fa]">{pct}%</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={workers.length === 0 ? onAddWorker : onMarkHazri}
            className={`inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-extrabold shadow-md transition active:scale-[0.98] sm:min-h-13 sm:text-base ${
              allDone
                ? 'border border-white/35 bg-white/15 text-white hover:bg-white/25'
                : 'bg-safety text-[#1e1206] hover:bg-[#ffaa52]'
            }`}
          >
            <HomeIcon name={workers.length === 0 ? 'worker' : 'hazri'} size={20} />
            <span>
              {workers.length === 0
                ? t(['मज़दूर जोड़ें', 'Add worker'])
                : allDone
                ? t(['हाज़री देखें', 'View Hazri'])
                : t(['हाज़री लगाएं', 'Mark Hazri'])}
            </span>
          </button>
        </div>
      </section>

      {/* HO-4 (Mobile): Compact 4-icon Quick Row right below hero (no fold push!) */}
      <section aria-label={t(['ज़रूरी काम', 'Quick Actions'])} className="grid grid-cols-4 gap-2 lg:hidden">
        {([
          { icon: 'hazri', label: ['हाज़री', 'Hazri'], act: onMarkHazri },
          { icon: 'paisa', label: ['पैसा', 'Paisa'], act: () => onPay() },
          { icon: 'worker', label: ['काम', 'Work'], act: onOpenWork ?? onAddWorker },
          { icon: 'report', label: ['रिपोर्ट', 'Reports'], act: onOpenReports },
        ] as const).map(item => (
          <button
            key={item.icon}
            type="button"
            onClick={item.act}
            className={`${card} flex min-h-16 flex-col items-center justify-center gap-1 p-2 text-center transition hover:bg-soft active:scale-95`}
          >
            <span className="text-navy"><HomeIcon name={item.icon} size={20} /></span>
            <span className="text-xs font-bold text-primary">{t(item.label)}</span>
          </button>
        ))}
      </section>

      {/* HO-3 & HO-5: KPI TILES (compact amounts on mobile, hide Advance excess ₹0!) */}
      <section aria-label={t(['आज का सारांश', 'Summary KPIs'])} className={`grid gap-3 ${totalAdv > 0 ? 'grid-cols-2 xl:grid-cols-4' : 'grid-cols-3'}`}>
        <div className={`${card} flex min-w-0 flex-col gap-1 p-3 sm:p-4`}>
          <span className="truncate text-[11px] font-semibold text-muted sm:text-sm">{t(['आज हाज़िर', 'Present'])}</span>
          <div className="truncate text-lg leading-tight font-extrabold tabular-nums text-primary sm:text-[26px]">
            {present}/{workers.length}
          </div>
          <span className="text-[11px] font-semibold text-muted tabular-nums">{totalUnits} {t(['यूनिट', 'units'])}</span>
        </div>

        <div className={`${card} flex min-w-0 flex-col gap-1 p-3 sm:p-4`}>
          <span className="truncate text-[11px] font-semibold text-muted sm:text-sm">{t(['आज का खर्च', "Today's cost"])}</span>
          <div className="truncate text-lg leading-tight font-extrabold tabular-nums text-primary sm:text-[26px]">
            <span className="sm:hidden">{moneyCompact(wages)}</span>
            <span className="hidden sm:inline">{money(wages)}</span>
          </div>
          <span className="text-[11px] font-semibold text-muted tabular-nums">{pending} {t(['बाकी', 'pending'])}</span>
        </div>

        <button
          type="button"
          onClick={() => onOpenWorkers(true)}
          className={`${card} flex min-w-0 flex-col gap-1 p-3 text-left transition hover:border-navy sm:p-4`}
        >
          <span className="truncate text-[11px] font-semibold text-muted sm:text-sm">{t(['देना है', 'Dena hai'])}</span>
          <div className="truncate text-lg leading-tight font-extrabold tabular-nums text-due sm:text-[26px]">
            <span className="sm:hidden">{moneyCompact(totalDue)}</span>
            <span className="hidden sm:inline">{money(totalDue)}</span>
          </div>
          <span className="text-[11px] font-semibold text-muted tabular-nums">{dueWorkers.length} {t(['मज़दूर', 'workers'])}</span>
        </button>

        {totalAdv > 0 ? (
          <div className={`${card} flex min-w-0 flex-col gap-1 p-3 sm:p-4`}>
            <span className="truncate text-[11px] font-semibold text-muted sm:text-sm">{t(['लेना है', 'Lena hai'])}</span>
            <div className="truncate text-lg leading-tight font-extrabold tabular-nums text-credit sm:text-[26px]">
              <span className="sm:hidden">{moneyCompact(totalAdv)}</span>
              <span className="hidden sm:inline">{money(totalAdv)}</span>
            </div>
            <span className="text-[11px] font-semibold text-muted">{t(['ज़्यादा पेशगी', 'Advance'])}</span>
          </div>
        ) : monthPaid != null && monthPaid > 0 ? (
          <div className={`${card} hidden min-w-0 flex-col gap-1 p-3 sm:p-4 xl:flex`}>
            <span className="truncate text-sm font-semibold text-muted">{t(['इस महीने दिया', 'Paid this month'])}</span>
            <div className="truncate text-[26px] leading-tight font-extrabold tabular-nums text-primary">{money(monthPaid)}</div>
            <span className="text-[11px] font-semibold text-muted">{t(['भुगतान + पेशगी', 'Pay + Adv'])}</span>
          </div>
        ) : null}
      </section>

      {/* BOTTOM SPLIT: TOP BAAKI (up to 8 on desktop + See All -> Workers due filter) + 7-DAY CHART / CHECKLIST */}
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <section className={`${card} overflow-hidden`}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-base font-extrabold text-primary sm:text-lg">{t(['बाकी वाले मज़दूर', 'Top Baaki Workers'])}</h2>
            <button
              type="button"
              onClick={() => onOpenWorkers(true)}
              className="min-h-11 rounded-lg px-3 text-sm font-bold text-primary hover:bg-soft"
            >
              {t(['सभी देखें →', 'See all →'])}
            </button>
          </div>
          {dueWorkers.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">{t(['अभी किसी का बकाया नहीं है।', 'All settled! No pending balances.'])}</p>
          ) : (
            <ul className="divide-y divide-line">
              {dueWorkers.slice(0, 8).map(w => (
                <li key={w.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-paper/70">
                  <button type="button" onClick={() => onOpenWorker(w.id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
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
                      className="hidden min-h-11 rounded-lg bg-navy px-3 text-xs font-bold text-white hover:bg-[#294c78] sm:inline-flex sm:items-center"
                    >
                      {t(['दें', 'Pay'])}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-4">
          {/* HO-4 Desktop: Today's Tasks Checklist (no duplicate quick actions!) */}
          <section className={`${card} hidden space-y-2 p-4 lg:block`}>
            <h2 className="text-base font-extrabold text-primary">{t(['आज के काम', "Today's Checklist"])}</h2>
            <button type="button" onClick={onMarkHazri} className="flex min-h-11 w-full items-center justify-between rounded-xl bg-paper px-3.5 text-left text-sm font-semibold hover:bg-soft">
              <span>{t(['बाकी हाज़री लगाएं', 'Pending Hazri'])}</span>
              <span className="rounded-full bg-soft px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-primary">{pending}</span>
            </button>
            <button type="button" onClick={() => onOpenWorkers(true)} className="flex min-h-11 w-full items-center justify-between rounded-xl bg-paper px-3.5 text-left text-sm font-semibold hover:bg-soft">
              <span>{t(['बाकी भुगतान देखें', 'Workers with Baaki'])}</span>
              <span className="rounded-full bg-[#ffefed] px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-due">{dueWorkers.length}</span>
            </button>
            <button type="button" onClick={onAddWorker} className="flex min-h-11 w-full items-center justify-between rounded-xl bg-paper px-3.5 text-left text-sm font-semibold hover:bg-soft">
              <span>{t(['नया मज़दूर जोड़ें', 'Add new worker'])}</span>
              <span className="text-base font-bold text-primary">+</span>
            </button>
          </section>

          <section className={`${card} p-4`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-primary">{t(['पिछले 7 दिन', 'Last 7 Days'])}</h2>
              <span className="text-xs font-semibold text-muted">{t(['कुल यूनिट', 'Units'])}</span>
            </div>
            <div className="flex h-32 items-end gap-2" role="img" aria-label="Last 7 days hazri units chart">
              {trendData.map((item, i) => (
                <div key={item.label + i} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[11px] font-bold tabular-nums text-muted">{item.units}</span>
                  <div
                    className={`w-full rounded-t-lg transition ${i === trendData.length - 1 ? 'bg-safety' : 'bg-navy/85'}`}
                    style={{ height: `${Math.max(item.units > 0 ? 12 : 4, (item.units / maxWeek) * 90)}px` }}
                  />
                  <span className="text-[11px] font-semibold text-muted">{item.label}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
