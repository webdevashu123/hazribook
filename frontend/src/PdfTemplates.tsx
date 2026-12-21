import { useEffect, useState } from 'react'
import { Action, card, copyAt } from './HazriControls'
import { business, dateCopy, money, sampleDate, sites, staff } from './hazri-data'
import type { Copy } from './hazri-data'
import { apiFetch } from './lib/api'
import { monthBoundsOf, paiseToRupees } from './lib/types'
import type { MappedWorker } from './lib/types'

type PdfType = 'statement' | 'receipt' | 'site' | 'muster'

export default function PdfTemplates({
  en,
  orgName,
  siteId,
  siteName,
  day,
  workers,
  initialWorkerApiId,
}: {
  en: boolean
  orgName?: string
  siteId?: string
  siteName?: string
  day?: string
  workers?: MappedWorker[]
  initialWorkerApiId?: string | null
}) {
  const [kind, setKind] = useState<PdfType>('statement')
  const [selectedWorkerId, setSelectedWorkerId] = useState(initialWorkerApiId ?? workers?.[0]?.apiId ?? '')
  const [statement, setStatement] = useState<any | null>(null)
  const [waText, setWaText] = useState('')
  const [siteSummary, setSiteSummary] = useState<any | null>(null)
  const [muster, setMuster] = useState<any | null>(null)
  const [loading, setLoading] = useState(false)
  const t = (c: Copy) => copyAt(en, c)
  const activeDate = day ?? sampleDate
  const bounds = monthBoundsOf(activeDate)
  const isLive = Boolean(siteId && workers)

  useEffect(() => {
    if (initialWorkerApiId) setSelectedWorkerId(initialWorkerApiId)
    else if (!selectedWorkerId && workers?.[0]?.apiId) setSelectedWorkerId(workers[0].apiId)
  }, [initialWorkerApiId, workers, selectedWorkerId])

  useEffect(() => {
    if (!isLive) return
    let cancelled = false
    const run = async () => {
      setLoading(true)
      try {
        if (kind === 'statement' && selectedWorkerId) {
          const res = await apiFetch<any>('/reports/worker-statement', {
            method: 'POST',
            body: { worker_id: selectedWorkerId, period_start: bounds.start, period_end: bounds.end },
          })
          if (!cancelled) { setStatement(res.statement); setWaText(res.whatsapp_message ?? '') }
        } else if (kind === 'site' && siteId) {
          const res = await apiFetch<any>('/reports/site-summary', {
            method: 'POST',
            body: { site_id: siteId, period_start: bounds.start, period_end: bounds.end },
          })
          if (!cancelled) setSiteSummary(res.summary ?? res)
        } else if (kind === 'muster' && siteId) {
          const res = await apiFetch<any>('/reports/muster-roll', {
            method: 'POST',
            body: { site_id: siteId, period_start: bounds.start, period_end: bounds.end },
          })
          if (!cancelled) setMuster(res.muster_roll ?? res)
        }
      } catch {
        // leave empty on error (e.g., permission or empty site)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    return () => { cancelled = true }
  }, [isLive, kind, selectedWorkerId, siteId, bounds.start, bounds.end])

  const ramesh = staff[0]
  const calendarMarks = [1, 1, 1, 1.5, 1, 1, 0, 1, 1, 2, 1, 0.5, 1, 1, 1.5, 1, 1, 1, 0.5, 1, 1.5, 1, 1, 0, 1, 1]

  return (
    <div className="space-y-4">
      <div className={`${card} flex flex-wrap items-center justify-between gap-2 p-3 print:hidden`}>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="PDF template">
          {([
            ['statement', ['मज़दूर स्टेटमेंट', 'Worker Statement']],
            ['receipt', ['भुगतान रसीद', 'Payment Receipt']],
            ['site', ['साइट सारांश', 'Site Summary']],
            ['muster', ['मस्टर रोल', 'Muster Roll']],
          ] as const).map(([k, lbl]) => (
            <button key={k} type="button" onClick={() => setKind(k)} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${kind === k ? 'bg-navy text-white' : 'bg-soft text-primary'}`}>
              {t(lbl)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isLive && kind === 'statement' && workers && workers.length > 0 && (
            <select value={selectedWorkerId} onChange={e => setSelectedWorkerId(e.target.value)} className="min-h-11 text-sm">
              {workers.map(w => <option key={w.apiId} value={w.apiId}>{t(w.name)}</option>)}
            </select>
          )}
          {waText && kind === 'statement' && (
            <a href={`https://wa.me/?text=${encodeURIComponent(waText)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-[#1b7e3e] px-3.5 text-sm font-bold text-white">
              WhatsApp
            </a>
          )}
          <Action kind="secondary" onClick={() => window.print()}>{t(['प्रिंट / PDF', 'Print / Save PDF'])}</Action>
        </div>
      </div>

      {loading && <p className="text-center text-sm text-muted">{t(['रिपोर्ट तैयार हो रही है…', 'Generating live report…'])}</p>}

      {/* 1. WORKER STATEMENT */}
      {kind === 'statement' && (
        isLive && statement ? (
          <article data-print-report className="mx-auto w-full max-w-[680px] space-y-4 rounded-sm border border-line bg-white p-5 text-[#1a1a1a] shadow-card sm:p-7">
            <header className="flex items-start justify-between border-b-4 border-navy pb-3">
              <div>
                <div className="text-xs font-bold tracking-wider text-navy">HAZRIBOOK · A4 STATEMENT</div>
                <h2 className="mt-1 text-2xl font-extrabold text-navy">{statement.business_name}</h2>
                <p className="text-xs text-[#5b6470]">{statement.period_start} → {statement.period_end}</p>
              </div>
              <div className="grid size-12 place-items-center rounded-lg border-2 border-navy text-xs font-extrabold text-navy">HB</div>
            </header>
            <section className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-[#f7f5f2] p-3 text-sm">
              <div>
                <strong className="text-base">{statement.worker?.name}</strong>
                <div className="text-xs text-[#5b6470]">{statement.worker?.category} · {statement.worker?.phone_e164}</div>
              </div>
              <div className="text-right text-xs text-[#5b6470]">
                <div>Days worked: <strong>{statement.totals?.days_worked ?? 0}</strong></div>
                <div>Total units: <strong>{statement.totals?.total_units ?? 0}</strong></div>
              </div>
            </section>
            <section>
              <h3 className="mb-1 text-xs font-bold text-navy uppercase">{t(['भुगतान और पेशगी', 'Payments & Advances'])}</h3>
              <table className="w-full border border-line text-xs tabular-nums">
                <thead className="bg-[#f7f5f2]"><tr><th className="p-1.5 text-left">Date</th><th className="p-1.5 text-left">Type</th><th className="p-1.5 text-left">Mode</th><th className="p-1.5 text-right">Amount</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {(statement.transactions ?? []).length === 0 ? (
                    <tr><td colSpan={4} className="p-3 text-center text-[#5b6470]">No transactions in this period</td></tr>
                  ) : (statement.transactions ?? []).map((tx: any) => (
                    <tr key={tx.id}><td className="p-1.5">{tx.txn_date}</td><td className="p-1.5 capitalize">{tx.type}</td><td className="p-1.5 uppercase">{tx.mode ?? '—'}</td><td className="p-1.5 text-right">{tx.direction === 'credit' ? '+' : '−'}{money(paiseToRupees(tx.amount_paise))}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section className="flex flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-navy bg-[#edf2f7] p-4">
              <div className="text-xs space-y-0.5">
                <div>Opening: <strong>{money(paiseToRupees(statement.totals?.openingPaise))}</strong> · Earned: <strong>{money(paiseToRupees(statement.totals?.earnedPaise))}</strong></div>
                <div>Bonus: <strong>+{money(paiseToRupees(statement.totals?.bonusPaise))}</strong> · Adv+Paid: <strong>−{money(paiseToRupees((statement.totals?.advancesPaise ?? 0) + (statement.totals?.paymentsPaise ?? 0)))}</strong> · Ded: <strong>−{money(paiseToRupees(statement.totals?.deductionsPaise))}</strong></div>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold uppercase text-navy">{t(['बाकी / देना है', 'Balance Due'])}</div>
                <div className={`text-3xl font-extrabold tabular-nums ${(statement.totals?.balancePaise ?? 0) >= 0 ? 'text-[#c62828]' : 'text-[#2e7d32]'}`}>{money(paiseToRupees(statement.totals?.balancePaise))}</div>
              </div>
            </section>
          </article>
        ) : (
          <article data-print-report className="mx-auto w-full max-w-[595px] space-y-4 rounded-sm border border-line bg-white p-5 text-[#1a1a1a] shadow-card sm:p-7">
            <header className="flex items-start justify-between border-b-4 border-navy pb-3">
              <div>
                <div className="text-xs font-bold tracking-wider text-navy">HAZRIBOOK · A4 STATEMENT · #HB-2026-1201</div>
                <h2 className="mt-1 text-2xl font-extrabold text-navy">{orgName ?? t(business)}</h2>
                <p className="text-xs text-[#5b6470]">{bounds.start} → {bounds.end}</p>
              </div>
              <div className="grid size-12 place-items-center rounded-lg border-2 border-navy text-xs font-extrabold text-navy">HB</div>
            </header>
            <section className="grid grid-cols-[48px_1fr_auto] items-center gap-3 rounded-lg border border-line bg-[#f7f5f2] p-3 text-sm">
              <div className="grid size-12 place-items-center rounded-full bg-navy font-bold text-white">RK</div>
              <div><strong className="text-base">{t(ramesh.name)}</strong><div className="text-xs text-[#5b6470]">Mistri · +91 98111 00001 · {siteName ?? t(sites[0])}</div></div>
              <div className="text-right"><div className="text-xs text-[#5b6470]">{t(['दैनिक दर', 'Day rate'])}</div><strong className="text-base tabular-nums">{money(ramesh.rate)}</strong></div>
            </section>
            <div className="grid grid-cols-13 gap-1 text-center text-[11px] font-bold tabular-nums">
              {calendarMarks.map((u, idx) => (
                <div key={idx} className={`rounded border border-black/15 py-1 ${u === 0 ? 'bg-[#ffefed] text-[#c62828]' : u === 0.5 ? 'bg-[#fff3d9] text-[#805100]' : 'bg-[#eaf5e9] text-[#2e7d32]'}`}>{u === 0 ? 'A' : u}</div>
              ))}
            </div>
          </article>
        )
      )}

      {/* 2. PAYMENT RECEIPT */}
      {kind === 'receipt' && (
        <article data-print-report className="mx-auto w-full max-w-[420px] space-y-4 rounded-sm border-2 border-navy bg-white p-6 text-[#1a1a1a] shadow-card">
          <div className="text-center border-b border-line pb-3">
            <h2 className="text-xl font-extrabold text-navy">{orgName ?? t(business)}</h2>
            <p className="text-xs text-[#5b6470]">{t(['भुगतान रसीद', 'Payment Receipt'])} · {t(dateCopy(activeDate))}</p>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span>Site</span><strong>{siteName ?? t(sites[0])}</strong></div>
            <div className="flex justify-between"><span>Worker</span><strong>{workers?.[0] ? t(workers[0].name) : t(ramesh.name)}</strong></div>
            <div className="flex justify-between"><span>Balance</span><strong className="text-due">{money(workers?.[0]?.balance ?? ramesh.balance)}</strong></div>
          </div>
          <div className="grid grid-cols-2 gap-6 pt-8 text-center text-xs font-semibold">
            <div className="border-t border-[#1a1a1a] pt-1">{t(['प्राप्तकर्ता', 'Received by'])}</div>
            <div className="border-t border-[#1a1a1a] pt-1">{t(['ठेकेदार', 'Contractor'])}</div>
          </div>
        </article>
      )}

      {/* 3. SITE SUMMARY */}
      {kind === 'site' && (
        <article data-print-report className="mx-auto w-full max-w-[760px] space-y-4 rounded-sm border border-line bg-white p-6 text-[#1a1a1a] shadow-card">
          <header className="border-b-4 border-navy pb-3">
            <h2 className="text-2xl font-extrabold text-navy">{siteName ?? t(sites[0])} — {t(['साइट सारांश', 'Site Summary'])}</h2>
            <p className="text-xs text-[#5b6470]">{bounds.start} → {bounds.end}</p>
          </header>
          <p className="text-sm text-[#5b6470]">
            {siteSummary ? `Total labour cost: ${money(paiseToRupees(siteSummary.total_cost_paise ?? siteSummary.totals?.earned_paise ?? 0))} · Workers: ${siteSummary.worker_count ?? workers?.length ?? 0}` : t(['साइट डेटा तैयार हो रहा है।', 'Select a site to inspect totals.'])}
          </p>
        </article>
      )}

      {/* 4. MUSTER ROLL */}
      {kind === 'muster' && (
        <article data-print-report className="mx-auto w-full overflow-x-auto rounded-sm border border-line bg-white p-6 text-[#1a1a1a] shadow-card">
          <h2 className="mb-3 text-xl font-extrabold text-navy">{siteName ?? t(sites[0])} — {t(['मस्टर रोल', 'Muster Roll'])} ({activeDate.slice(0, 7)})</h2>
          {muster?.rows?.length ? (
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="bg-[#edf2f7]"><tr><th className="p-2">Worker</th><th className="p-2 text-right">Units</th><th className="p-2 text-right">Earned</th></tr></thead>
              <tbody className="divide-y divide-line">
                {muster.rows.map((r: any) => (
                  <tr key={r.worker_id}><td className="p-2 font-bold">{r.worker_name}</td><td className="p-2 text-right">{r.total_units}</td><td className="p-2 text-right">{money(paiseToRupees(r.total_earned_paise))}</td></tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-[#5b6470]">{t(['इस महीने अभी कोई हाज़री दर्ज नहीं है।', 'No attendance recorded for this month yet.'])}</p>
          )}
        </article>
      )}
    </div>
  )
}
