import { card, copyAt } from './HazriControls'
import type { Copy } from './hazri-data'

/** Slim glowing progress strip across top of app during ANY API call */
export function TopApiBar({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-navy/15">
      <div className="hb-topbar-runner h-full w-1/2 rounded-full bg-gradient-to-r from-navy via-safety to-navy" />
    </div>
  )
}

/** Compact inline spinner for Save / Submit / Action buttons */
export function ActionSpinner({ className = 'size-4' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`hb-spin inline-block rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  )
}

/** 1. Full-screen Blueprint Plumb-Bob loader on app boot / session check */
export function BootBlueprintLoader({ en }: { en: boolean }) {
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-paper px-4 text-primary">
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.06]" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <pattern id="boot-grid" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M8 0H0v8" fill="none" stroke="#1f3a5f" strokeWidth="0.4" />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#boot-grid)" />
      </svg>
      <div className="relative z-10 flex flex-col items-center gap-4 text-center">
        <div className="relative grid size-20 place-items-center rounded-2xl bg-navy text-white shadow-card">
          <div className="hb-plumb flex flex-col items-center">
            <span className="h-5 w-0.5 bg-[#ffba78]" />
            <span className="size-4 rotate-45 rounded-[2px] bg-safety shadow-sm" />
          </div>
        </div>
        <div>
          <div className="text-3xl font-extrabold tracking-tight text-primary">
            HazriBook<span className="text-safety">.</span>
          </div>
          <p className="mt-1 text-sm font-semibold text-muted">
            {copyAt(en, ['आपका रजिस्टर खुल रहा है…', 'Opening your site register…'])}
          </p>
        </div>
      </div>
    </div>
  )
}

/** 2. Home Dashboard Skeleton with rising 7-day bars */
export function HomeSkeletonLoader({ en }: { en: boolean }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label={copyAt(en, ['होम लोड हो रहा है', 'Loading home'])}>
      <div className="relative overflow-hidden rounded-2xl bg-navy px-6 py-7 text-white">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2.5">
            <div className="h-3.5 w-44 rounded-full bg-white/20" />
            <div className="h-8 w-56 rounded-xl bg-white/25" />
            <div className="h-4 w-72 rounded-full bg-white/15" />
          </div>
          <div className="h-14 w-48 rounded-xl bg-safety/80" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className={`${card} space-y-2.5 p-4`}>
            <div className="hb-skeleton h-3.5 w-24 rounded-full" />
            <div className="hb-skeleton h-7 w-28 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <div className={`${card} space-y-3 p-4`}>
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="flex items-center gap-3">
              <div className="hb-skeleton size-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <div className="hb-skeleton h-4 w-36 rounded" />
                <div className="hb-skeleton h-3 w-24 rounded" />
              </div>
              <div className="hb-skeleton h-6 w-16 rounded-lg" />
            </div>
          ))}
        </div>
        <div className={`${card} flex flex-col justify-between gap-4 p-4`}>
          <div className="hb-skeleton h-4 w-28 rounded" />
          <div className="flex h-32 items-end gap-2">
            {[55, 80, 65, 92, 48, 76, 62].map((h, i) => (
              <div
                key={i}
                className={`hb-bar flex-1 rounded-t-lg ${i === 6 ? 'bg-safety' : 'bg-navy/75'}`}
                style={{ height: `${h}%`, animationDelay: `${i * 110}ms` }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** 3. Hazri Stamp Loader (0 · 0.5 · 1 · 1.5 · 2 sequential muster pills) */
export function HazriStampLoader({ en, label }: { en: boolean; label?: Copy }) {
  return (
    <div className={`${card} flex flex-col items-center gap-3 p-6 text-center`} role="status" aria-live="polite">
      <div className="flex items-center gap-1.5">
        {['0', '0.5', '1', '1.5', '2'].map((v, i) => (
          <span
            key={v}
            className="hb-stamp grid h-10 min-w-10 place-items-center rounded-xl border border-line px-2 text-sm font-extrabold tabular-nums"
            style={{ animationDelay: `${i * 160}ms` }}
          >
            {v}
          </span>
        ))}
      </div>
      <p className="text-sm font-bold text-primary">
        {copyAt(en, label ?? ['हाज़री सेव हो रही है…', 'Updating attendance register…'])}
      </p>
    </div>
  )
}

/** 4. Workers Card Shimmer Loader */
export function WorkersCardLoader({ en, count = 5 }: { en: boolean; count?: number }) {
  return (
    <div className={`${card} divide-y divide-line overflow-hidden`} aria-busy="true" aria-label={copyAt(en, ['मज़दूर लोड हो रहे हैं', 'Loading workers'])}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <div className="hb-skeleton size-11 shrink-0 rounded-full" style={{ animationDelay: `${i * 90}ms` }} />
          <div className="flex-1 space-y-2">
            <div className="hb-skeleton h-4 w-40 rounded" style={{ animationDelay: `${i * 90}ms` }} />
            <div className="hb-skeleton h-3 w-28 rounded" style={{ animationDelay: `${i * 90}ms` }} />
          </div>
          <div className="hb-skeleton h-8 w-20 rounded-xl" style={{ animationDelay: `${i * 90}ms` }} />
        </div>
      ))}
    </div>
  )
}

/** 5. Work Log Stacked-Brick Loader */
export function WorkBrickLoader({ en, label }: { en: boolean; label?: Copy }) {
  return (
    <div className={`${card} flex flex-col items-center gap-3 p-6 text-center`} role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-1">
        <div className="flex gap-1">
          <span className="hb-brick h-3 w-7 rounded-[3px] bg-safety" style={{ animationDelay: '360ms' }} />
          <span className="hb-brick h-3 w-7 rounded-[3px] bg-safety" style={{ animationDelay: '240ms' }} />
        </div>
        <div className="flex gap-1">
          <span className="hb-brick h-3 w-7 rounded-[3px] bg-navy" style={{ animationDelay: '120ms' }} />
          <span className="hb-brick h-3 w-7 rounded-[3px] bg-navy" style={{ animationDelay: '0ms' }} />
          <span className="hb-brick h-3 w-7 rounded-[3px] bg-navy" style={{ animationDelay: '60ms' }} />
        </div>
      </div>
      <p className="text-sm font-bold text-primary">
        {copyAt(en, label ?? ['काम दर्ज हो रहा है…', 'Saving work log…'])}
      </p>
    </div>
  )
}

/** 6. Paisa Bouncing ₹ Coin Loader */
export function PaisaCoinLoader({ en, label }: { en: boolean; label?: Copy }) {
  return (
    <div className={`${card} flex flex-col items-center gap-2 p-6 text-center`} role="status" aria-live="polite">
      <div className="relative flex h-14 flex-col items-center justify-end">
        <div className="hb-coin grid size-10 place-items-center rounded-full border-2 border-[#c96f13] bg-safety text-lg font-black text-[#1e1206] shadow-md">
          ₹
        </div>
        <div className="hb-coin-shadow mt-1 h-1.5 w-8 rounded-full bg-navy/35" />
      </div>
      <p className="text-sm font-bold text-primary">
        {copyAt(en, label ?? ['हिसाब अपडेट हो रहा है…', 'Updating ledger…'])}
      </p>
    </div>
  )
}

/** 7. Settlement Lock Loader */
export function SettlementLockLoader({ en, label }: { en: boolean; label?: Copy }) {
  return (
    <div className={`${card} flex flex-col items-center gap-3 p-6 text-center`} role="status" aria-live="polite">
      <div className="hb-lock grid size-13 place-items-center rounded-2xl bg-[#fff1df] text-[#805100]">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      </div>
      <p className="text-sm font-bold text-primary">
        {copyAt(en, label ?? ['हिसाब जोड़ रहे हैं…', 'Calculating settlement…'])}
      </p>
    </div>
  )
}

/** 8. Report A4 Paper Print Loader */
export function ReportPrintLoader({ en }: { en: boolean }) {
  return (
    <div className={`${card} flex flex-col items-center gap-3 p-7 text-center`} role="status" aria-live="polite">
      <div className="relative h-14 w-12 overflow-hidden rounded-t-sm border-b-4 border-navy bg-soft px-1 pt-2">
        <div className="hb-paper mx-auto flex h-12 w-9 flex-col gap-1.5 rounded-sm border border-line bg-white p-1.5 shadow-sm">
          <span className="h-1.5 w-full rounded bg-navy" />
          <span className="h-1 w-4/5 rounded bg-line" />
          <span className="h-1 w-full rounded bg-line" />
          <span className="h-1.5 w-3/5 self-end rounded bg-safety" />
        </div>
      </div>
      <p className="text-sm font-bold text-primary">
        {copyAt(en, ['PDF रिपोर्ट तैयार हो रही है…', 'Preparing your report…'])}
      </p>
    </div>
  )
}

/** 9. Archive Box Restore Loader */
export function ArchiveBoxLoader({ en, label }: { en: boolean; label?: Copy }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl bg-paper p-6 text-center" role="status" aria-live="polite">
      <div className="relative grid size-14 place-items-center">
        <span className="hb-float absolute top-0 text-base font-extrabold text-[#2e7d32]">↑</span>
        <div className="hb-box mt-4 grid h-9 w-12 place-items-center rounded-lg border-2 border-navy bg-soft text-navy">
          <span className="h-1 w-5 rounded bg-navy" />
        </div>
      </div>
      <p className="text-sm font-bold text-primary">
        {copyAt(en, label ?? ['आर्काइव सूची खुल रही है…', 'Loading archived workers…'])}
      </p>
    </div>
  )
}
