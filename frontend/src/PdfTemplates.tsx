import { useEffect, useMemo, useState } from 'react'
import { Action, card, copyAt } from './HazriControls'
import { money, sampleDate } from './hazri-data'
import type { Copy } from './hazri-data'
import { apiFetch, apiFetchBlob } from './lib/api'
import { formatDateDMY, monthBoundsOf, paiseToRupees } from './lib/types'
import type { ApiTxn, MappedWorker } from './lib/types'
import { ActionSpinner, ReportPrintLoader } from './Loaders'

function WhatsAppIcon({ size = 18 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className="shrink-0">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.86 9.86 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.07c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.26-4.81-4.19-4.96-4.38-.15-.2-1.19-1.58-1.19-3.02 0-1.43.75-2.14 1.02-2.43.27-.29.58-.36.78-.36h.56c.18 0 .42-.07.66.5.24.58.82 2 .89 2.14.07.15.12.32.02.51-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.15.27.1 1.7.8 1.99.95.29.15.48.22.55.34.08.12.08.7-.16 1.38Z" />
    </svg>
  )
}

type ReportTab = 'statement' | 'monthly' | 'site' | 'muster' | 'baaki'

function shiftMonth(ym: string, delta: number): string {
  const y = Number(ym.slice(0, 4))
  const m = Number(ym.slice(5, 7))
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return d.toISOString().slice(0, 7)
}

function monthTitle(ym: string, en: boolean): string {
  const d = new Date(`${ym}-15T12:00:00Z`)
  return new Intl.DateTimeFormat(en ? 'en-IN' : 'hi-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d)
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (v: string | number) => {
    const s = String(v ?? '')
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [headers.map(escape).join(','), ...rows.map(r => r.map(escape).join(','))].join('\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function cellColorClass(u: number | undefined): string {
  if (u === undefined) return 'bg-transparent text-muted/45'
  if (u === 0) return 'bg-[#ffefed] text-[#c62828]'
  if (u === 0.5) return 'bg-[#fff3d9] text-[#805100]'
  if (u === 1.5) return 'bg-[#e4f6f2] text-[#00695f]'
  if (u >= 2) return 'bg-[#eaf0fa] text-[#1f3a5f]'
  return 'bg-[#eaf5e9] text-[#2e7d32]'
}

export default function PdfTemplates({
  en,
  orgName,
  siteId,
  siteName,
  day,
  workers,
  txns,
  initialWorkerApiId,
  initialTab,
}: {
  en: boolean
  orgName?: string
  siteId?: string
  siteName?: string
  day?: string
  workers?: MappedWorker[]
  txns?: ApiTxn[]
  initialWorkerApiId?: string | null
  initialTab?: ReportTab
}) {
  const [kind, setKind] = useState<ReportTab>(initialTab ?? 'statement')
  useEffect(() => {
    if (initialTab) setKind(initialTab)
  }, [initialTab])
  const [selectedMonth, setSelectedMonth] = useState(() => (day ?? sampleDate).slice(0, 7))
  const [scopeAllSites, setScopeAllSites] = useState(false)
  const [selectedWorkerId, setSelectedWorkerId] = useState(initialWorkerApiId ?? workers?.[0]?.apiId ?? '')
  const [selectedTxnId, setSelectedTxnId] = useState(() => txns?.find(x => x.type !== 'opening' && x.type !== 'reversal')?.id ?? '')
  const [showEmptyMonths, setShowEmptyMonths] = useState(false)

  const [statement, setStatement] = useState<any | null>(null)
  const [statementWa, setStatementWa] = useState('')
  const [monthly, setMonthly] = useState<any | null>(null)
  const [siteSummary, setSiteSummary] = useState<any | null>(null)
  const [siteWa, setSiteWa] = useState('')
  const [muster, setMuster] = useState<any | null>(null)
  const [outstanding, setOutstanding] = useState<any | null>(null)
  const [receipt, setReceipt] = useState<any | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [waSending, setWaSending] = useState(false)
  const [pdfDownloading, setPdfDownloading] = useState(false)
  const [waNotice, setWaNotice] = useState<{ tone: 'ok' | 'info' | 'err'; text: string; url?: string } | null>(null)

  const t = (c: Copy) => copyAt(en, c)
  const bounds = useMemo(() => monthBoundsOf(`${selectedMonth}-01`), [selectedMonth])
  const monthDates = useMemo(
    () => Array.from({ length: bounds.days }, (_, i) => `${selectedMonth}-${String(i + 1).padStart(2, '0')}`),
    [bounds.days, selectedMonth]
  )
  const effectiveSiteId = scopeAllSites ? undefined : siteId

  useEffect(() => {
    if (initialWorkerApiId) setSelectedWorkerId(initialWorkerApiId)
    else if (!selectedWorkerId && workers?.[0]?.apiId) setSelectedWorkerId(workers[0].apiId)
  }, [initialWorkerApiId, workers, selectedWorkerId])

  useEffect(() => {
    const valid = txns?.filter(x => x.type !== 'opening' && x.type !== 'reversal' && !x.is_reversed) ?? []
    if ((!selectedTxnId || !valid.some(x => x.id === selectedTxnId)) && valid[0]?.id) {
      setSelectedTxnId(valid[0].id)
    }
  }, [txns, selectedTxnId])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      setLoading(true)
      setError('')
      try {
        if (kind === 'statement') {
          if (!selectedWorkerId) { setStatement(null); return }
          const res = await apiFetch<any>('/reports/worker-statement', {
            method: 'POST',
            body: { worker_id: selectedWorkerId, period_start: bounds.start, period_end: bounds.end },
          })
          if (!cancelled) { setStatement(res.statement); setStatementWa(res.whatsapp_message ?? '') }
        } else if (kind === 'monthly') {
          const res = await apiFetch<any>('/reports/monthly-overview', {
            method: 'POST',
            body: { site_id: effectiveSiteId, months: 12 },
          })
          if (!cancelled) setMonthly(res)
        } else if (kind === 'site') {
          const res = await apiFetch<any>('/reports/site-summary', {
            method: 'POST',
            body: { site_id: effectiveSiteId, period_start: bounds.start, period_end: bounds.end },
          })
          if (!cancelled) { setSiteSummary(res.summary ?? res); setSiteWa(res.whatsapp_message ?? '') }
        } else if (kind === 'muster') {
          const res = await apiFetch<any>('/reports/muster-roll', {
            method: 'POST',
            body: { site_id: effectiveSiteId, period_start: bounds.start, period_end: bounds.end },
          })
          if (!cancelled) setMuster(res.muster_roll ?? res)
        } else if (kind === 'baaki') {
          const tasks: Promise<any>[] = [
            apiFetch<any>('/reports/outstanding', { method: 'POST' }),
          ]
          if (selectedTxnId) {
            tasks.push(
              apiFetch<any>('/reports/payment-receipt', {
                method: 'POST',
                body: { transaction_id: selectedTxnId },
              }).catch(() => null)
            )
          }
          const [outRes, recRes] = await Promise.all(tasks)
          if (!cancelled) {
            setOutstanding(outRes?.report ?? null)
            setReceipt(recRes?.receipt ?? null)
          }
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.message ?? (en ? 'Could not load report.' : 'रिपोर्ट लोड नहीं हो पाई।'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    return () => { cancelled = true }
  }, [kind, selectedWorkerId, effectiveSiteId, bounds.start, bounds.end, selectedTxnId, en])

  // Computed unit-wise breakdown for Worker Statement
  const earningsBreakdown = useMemo(() => {
    const att: any[] = statement?.attendance ?? []
    const buckets = new Map<string, { label: Copy; count: number; earned: number }>()
    for (const row of att) {
      const u = Number(row.units)
      const earned = Number(row.earned_paise ?? 0)
      if (u <= 0) continue
      const key = String(u)
      const label: Copy =
        u === 1 ? ['पूरी हाज़री (1)', 'Full Day (1)']
        : u === 0.5 ? ['आधी हाज़री (0.5)', 'Half Day (0.5)']
        : u === 1.5 ? ['डेढ़ हाज़री (1.5)', '1.5 Day Shift']
        : u === 2 ? ['डबल हाज़री (2)', 'Double Day (2)']
        : [`${u} यूनिट`, `${u} Units`]
      const cur = buckets.get(key) ?? { label, count: 0, earned: 0 }
      cur.count += 1
      cur.earned += earned
      buckets.set(key, cur)
    }
    return Array.from(buckets.values())
  }, [statement])

  const statementDayMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const row of statement?.attendance ?? []) {
      map.set(row.work_date, (map.get(row.work_date) ?? 0) + Number(row.units))
    }
    return map
  }, [statement])

  const exportCsv = () => {
    if (kind === 'statement' && statement) {
      downloadCsv(
        `hazribook-${statement.worker?.name ?? 'worker'}-${selectedMonth}.csv`,
        ['Date', 'Entry', 'Details', 'Amount (INR)'],
        [
          ...(statement.attendance ?? []).map((a: any) => [formatDateDMY(a.work_date), 'Attendance', `${a.units} units (${a.mark})`, paiseToRupees(a.earned_paise)]),
          ...(statement.transactions ?? []).map((tx: any) => [formatDateDMY(tx.txn_date), tx.type, tx.mode ?? '', `${tx.direction === 'credit' ? '' : '-'}${paiseToRupees(tx.amount_paise)}`]),
        ]
      )
    } else if (kind === 'site' && siteSummary) {
      downloadCsv(
        `hazribook-site-summary-${selectedMonth}.csv`,
        ['Worker', 'Category', 'Days Worked', 'Absent', 'Units', 'Earned (INR)', 'Piece Work (INR)', 'Advances (INR)', 'Payments (INR)', 'Deductions (INR)', 'Net Period (INR)', 'Live Balance (INR)'],
        (siteSummary.workers ?? []).map((w: any) => [
          w.worker_name, w.category, w.days_worked, w.absent_days, w.total_units,
          paiseToRupees(w.attendance_earned_paise), paiseToRupees(w.piece_earned_paise),
          paiseToRupees(w.advances_paise),
          paiseToRupees(w.payments_paise), paiseToRupees(w.deductions_paise),
          paiseToRupees(w.net_paise), paiseToRupees(w.current_balance_paise),
        ])
      )
    } else if (kind === 'monthly' && monthly?.months) {
      downloadCsv(
        `hazribook-monthly-overview.csv`,
        ['Month', 'Days Recorded', 'Units', 'Wages (INR)', 'Piece Work (INR)', 'Advances (INR)', 'Payments (INR)', 'Deductions (INR)', 'Net Period (INR)'],
        monthly.months.map((m: any) => [
          m.label, m.days_recorded, m.total_units,
          paiseToRupees(m.total_wages_paise ?? (m.attendance_earned_paise + m.piece_earned_paise)),
          paiseToRupees(m.piece_earned_paise),
          paiseToRupees(m.advances_paise),
          paiseToRupees(m.payments_paise),
          paiseToRupees(m.deductions_paise),
          paiseToRupees(m.net_dues_paise),
        ])
      )
    } else if (kind === 'muster' && muster?.rows) {
      downloadCsv(
        `hazribook-muster-${selectedMonth}.csv`,
        ['Worker', ...monthDates.map(d => d.slice(8)), 'Present', 'Half', 'Absent', 'Total Units', 'Attendance (INR)', 'Piece (INR)', 'Total Earned (INR)'],
        muster.rows.map((r: any) => [
          r.worker_name,
          ...monthDates.map(d => r.days?.[d] ?? ''),
          r.present_days, r.half_days, r.absent_days, r.total_units,
          paiseToRupees(r.attendance_earned_paise ?? r.total_earned_paise),
          paiseToRupees(r.piece_earned_paise ?? 0),
          paiseToRupees(r.total_earned_paise),
        ])
      )
    } else if (kind === 'baaki' && outstanding) {
      downloadCsv(
        `hazribook-outstanding-${selectedMonth}.csv`,
        ['Worker', 'Phone', 'Type', 'Amount (INR)'],
        [
          ...(outstanding.to_pay ?? []).map((w: any) => [w.worker_name, w.phone_e164, 'Dena hai', paiseToRupees(w.balance_paise)]),
          ...(outstanding.to_collect ?? []).map((w: any) => [w.worker_name, w.phone_e164, 'Lena hai', paiseToRupees(Math.abs(w.balance_paise))]),
        ]
      )
    }
  }

  const activeWa = kind === 'statement' ? statementWa : kind === 'site' ? siteWa : ''

  useEffect(() => {
    setWaNotice(null)
  }, [kind, selectedWorkerId, selectedMonth])

  const downloadStatementPdf = async () => {
    if (!selectedWorkerId) return
    setPdfDownloading(true)
    setWaNotice(null)
    try {
      const { blob, filename } = await apiFetchBlob('/reports/worker-statement/pdf', {
        body: { worker_id: selectedWorkerId, period_start: bounds.start, period_end: bounds.end },
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename ?? `HazriBook-statement-${selectedMonth}.pdf`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err: any) {
      setWaNotice({ tone: 'err', text: err?.message ?? (en ? 'Could not generate PDF.' : 'PDF नहीं बन पाया।') })
    } finally {
      setPdfDownloading(false)
    }
  }

  const sendStatementWhatsApp = async () => {
    if (!selectedWorkerId) return
    setWaSending(true)
    setWaNotice(null)
    try {
      const body = { worker_id: selectedWorkerId, period_start: bounds.start, period_end: bounds.end }
      const res = await apiFetch<{
        sent: boolean
        mode: 'cloud_api' | 'fallback'
        reason?: string
        error_detail?: string
        recipient?: string
        filename?: string
        caption?: string
        whatsapp_url?: string
      }>('/reports/worker-statement/send-whatsapp', { method: 'POST', body })

      if (res.sent && res.mode === 'cloud_api') {
        setWaNotice({
          tone: 'ok',
          text: en
            ? `Single-page PDF sent directly on WhatsApp to ${res.recipient} (not saved on device).`
            : `एक-पेज PDF सीधे WhatsApp पर ${res.recipient} को भेज दिया गया (डिवाइस में सेव नहीं हुआ)।`,
        })
        return
      }

      // Honest fallback: try zero-download Web Share API with in-memory PDF File first (ideal on mobile!)
      const fallbackUrl = res.whatsapp_url
      const filename = res.filename ?? `HazriBook-statement-${selectedMonth}.pdf`
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean
      }
      if (typeof nav.share === 'function' && typeof File === 'function') {
        try {
          const { blob } = await apiFetchBlob('/reports/worker-statement/pdf', { body })
          const pdfFile = new File([blob], filename, { type: 'application/pdf' })
          if (!nav.canShare || nav.canShare({ files: [pdfFile] })) {
            await nav.share({
              files: [pdfFile],
              title: filename,
              text: res.caption ?? '',
            })
            setWaNotice({
              tone: 'ok',
              text: en
                ? `Opened Share Sheet with 1-page PDF for ${res.recipient} (no download saved).`
                : `${res.recipient} के लिए 1-पेज PDF बिना डाउनलोड किए शेयर शीट में खुल गया।`,
            })
            return
          }
        } catch (shareErr: any) {
          if (shareErr?.name === 'AbortError') return
        }
      }

      // Desktop fallback: open WhatsApp chat directly to the worker's saved DB phone number
      if (fallbackUrl) {
        window.open(fallbackUrl, '_blank', 'noopener,noreferrer')
      }
      setWaNotice({
        tone: 'info',
        url: fallbackUrl,
        text: en
          ? `Opened WhatsApp chat for ${res.recipient}. For automatic direct PDF delivery without clicking, add Meta WhatsApp API keys (WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID) on Vercel. You can also use Download PDF or share a screenshot.`
          : `${res.recipient} की WhatsApp चैट खुल गई है। बिना क्लिक किए सीधा PDF भेजने के लिए Vercel में WhatsApp Cloud API keys जोड़ें। अभी आप Download PDF या स्क्रीनशॉट भेज सकते हैं।`,
      })
    } catch (err: any) {
      setWaNotice({
        tone: 'err',
        text: err?.message ?? (en ? 'Could not send on WhatsApp.' : 'WhatsApp पर भेजने में दिक्कत आई।'),
      })
    } finally {
      setWaSending(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Control Toolbar (Hidden on Print) */}
      <div className={`${card} space-y-3 p-3.5 print:hidden`}>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Report type">
          {([
            ['statement', ['मज़दूर स्टेटमेंट', 'Worker Statement']],
            ['monthly', ['महीना सारांश', 'Month-Wise']],
            ['site', ['साइट सारांश', 'Site Summary']],
            ['muster', ['मस्टर रोल', 'Muster Roll']],
            ['baaki', ['बकाया व रसीद', 'Baaki & Receipt']],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              onClick={() => setKind(k)}
              className={`min-h-11 rounded-xl px-3.5 text-sm font-bold transition ${
                kind === k ? 'bg-navy text-white shadow-sm' : 'bg-soft text-primary hover:bg-navy/10'
              }`}
            >
              {t(lbl)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {/* Month Switcher (hidden on 12-month overview & outstanding) */}
          {kind !== 'monthly' && kind !== 'baaki' && (
            <div className="flex items-center rounded-xl border border-line bg-paper p-0.5">
              <button
                type="button"
                aria-label={t(['पिछला महीना', 'Previous month'])}
                onClick={() => setSelectedMonth(m => shiftMonth(m, -1))}
                className="grid size-10 place-items-center rounded-lg font-extrabold text-primary hover:bg-soft"
              >
                ‹
              </button>
              <input
                type="month"
                aria-label={t(['महीना चुनें', 'Select month'])}
                value={selectedMonth}
                onChange={e => e.target.value && setSelectedMonth(e.target.value)}
                className="h-10 bg-transparent px-2 text-sm font-bold text-primary focus:outline-none"
              />
              <button
                type="button"
                aria-label={t(['अगला महीना', 'Next month'])}
                onClick={() => setSelectedMonth(m => shiftMonth(m, 1))}
                className="grid size-10 place-items-center rounded-lg font-extrabold text-primary hover:bg-soft"
              >
                ›
              </button>
            </div>
          )}

          {/* Worker Selector for Statement */}
          {kind === 'statement' && workers && workers.length > 0 && (
            <select value={selectedWorkerId} onChange={e => setSelectedWorkerId(e.target.value)} className="min-h-11 text-sm">
              {workers.map(w => <option key={w.apiId} value={w.apiId}>{t(w.name)}</option>)}
            </select>
          )}

          {/* Scope Toggle (This Site / All Sites) */}
          {(kind === 'site' || kind === 'monthly' || kind === 'muster') && (
            <div className="flex rounded-xl border border-line bg-paper p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setScopeAllSites(false)}
                className={`min-h-9 rounded-lg px-3 ${!scopeAllSites ? 'bg-navy text-white' : 'text-primary'}`}
              >
                {siteName ?? t(['यह साइट', 'This Site'])}
              </button>
              <button
                type="button"
                onClick={() => setScopeAllSites(true)}
                className={`min-h-9 rounded-lg px-3 ${scopeAllSites ? 'bg-navy text-white' : 'text-primary'}`}
              >
                {t(['सभी साइट्स', 'All Sites'])}
              </button>
            </div>
          )}

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {kind === 'statement' && statement ? (
              <button
                type="button"
                disabled={waSending}
                onClick={() => void sendStatementWhatsApp()}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-extrabold text-[#0b2e16] shadow-sm transition hover:bg-[#1ebe5b] disabled:opacity-60"
              >
                {waSending ? <ActionSpinner /> : <WhatsAppIcon size={18} />}
                <span>{waSending ? t(['भेजा जा रहा है…', 'Sending…']) : t(['WhatsApp पर भेजें', 'Send on WhatsApp'])}</span>
              </button>
            ) : activeWa && (
              <a
                href={`https://wa.me/?text=${encodeURIComponent(activeWa)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#25D366] px-3.5 text-sm font-extrabold text-[#0b2e16] hover:bg-[#1ebe5b]"
              >
                <WhatsAppIcon size={17} />
                <span>WhatsApp</span>
              </a>
            )}
            {kind === 'statement' && statement && (
              <button
                type="button"
                disabled={pdfDownloading}
                onClick={() => void downloadStatementPdf()}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-sm font-bold text-primary hover:bg-soft disabled:opacity-60"
              >
                {pdfDownloading && <ActionSpinner />}
                <span>{t(['डाउनलोड PDF', 'Download PDF'])}</span>
              </button>
            )}
            <button
              type="button"
              onClick={exportCsv}
              className="min-h-11 rounded-xl border border-line bg-surface px-3.5 text-sm font-bold text-primary hover:bg-soft"
            >
              CSV / Excel
            </button>
            <Action kind="secondary" onClick={() => window.print()}>
              {t(['प्रिंट', 'Print'])}
            </Action>
          </div>
        </div>
      </div>

      {waNotice && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-semibold print:hidden sm:text-sm ${
            waNotice.tone === 'ok'
              ? 'border-[#25D366]/40 bg-[#eaf8ef] text-[#14532d]'
              : waNotice.tone === 'err'
                ? 'border-due/30 bg-[#ffefed] text-due'
                : 'border-navy/20 bg-soft text-primary'
          }`}
        >
          <span>{waNotice.text}</span>
          {waNotice.url && (
            <a
              href={waNotice.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-extrabold text-[#0b2e16]"
            >
              <WhatsAppIcon size={14} />
              {t(['चैट खोलें', 'Open Chat'])}
            </a>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-due/30 bg-[#ffefed] p-4 text-sm font-semibold text-due">
          {error}
        </div>
      )}

      {loading ? (
        <ReportPrintLoader en={en} />
      ) : (
        <>
          {/* ================================================================
              1. DETAILED WORKER STATEMENT (A4 PRINT-READY)
              ================================================================ */}
          {kind === 'statement' && (
            !statement ? (
              <div className={`${card} p-8 text-center text-sm text-muted`}>
                {t(['स्टेटमेंट देखने के लिए एक मज़दूर चुनें।', 'Select a worker to generate their statement.'])}
              </div>
            ) : (
              <article data-print-report className="mx-auto w-full max-w-[740px] overflow-hidden rounded-2xl border border-[#d4dce6] bg-white text-[#1a1a1a] shadow-[0_12px_36px_rgba(20,40,68,0.1)]">
                {/* Premium Navy Header Banner with Orange Accent Strip */}
                <header className="relative overflow-hidden bg-gradient-to-br from-[#13263e] via-[#1f3a5f] to-[#2a4f80] px-5 py-6 text-white sm:px-8">
                  <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-[#f28c28]/20 blur-2xl" />
                  <div className="relative flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#ffd8a8] uppercase">
                        {t(['मासिक मज़दूर स्टेटमेंट', 'Monthly Worker Statement'])} · {monthTitle(selectedMonth, en)}
                      </span>
                      <h2 className="mt-2 truncate text-2xl font-extrabold tracking-tight text-white sm:text-[26px]">
                        {statement.business_name}
                      </h2>
                      <p className="mt-1 text-xs font-medium text-[#cfe0f5] tabular-nums">
                        {formatDateDMY(statement.period_start)} → {formatDateDMY(statement.period_end)}
                        {siteName && !scopeAllSites ? ` · ${siteName}` : ''}
                      </p>
                    </div>
                    <div className="grid size-13 shrink-0 place-items-center rounded-2xl bg-[#f28c28] text-lg font-black text-[#1e1206] shadow-lg">
                      HB
                    </div>
                  </div>
                </header>
                <div className="h-1.5 w-full bg-gradient-to-r from-[#f28c28] via-[#ffb15e] to-[#1f3a5f]" />

                <div className="space-y-5 p-5 sm:p-7">
                  {/* Worker Profile Card with Initials Avatar */}
                  {(() => {
                    const wName = String(statement.worker?.name ?? 'Worker')
                    const initials = wName.split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'W'
                    const paidAmt = Number(statement.totals?.paymentsPaise ?? 0) + Number(statement.totals?.advancesPaise ?? 0)
                    const hasPaidStat = paidAmt > 0
                    return (
                      <>
                        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e3e7ed] bg-[#f8f9fb] p-4">
                          <div className="flex min-w-0 items-center gap-3.5">
                            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-navy text-base font-extrabold text-white shadow-sm">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <strong className="block truncate text-xl font-extrabold text-navy">{wName}</strong>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5b6470]">
                                <span className="rounded-md bg-white px-2 py-0.5 font-bold capitalize text-navy border border-[#e3e7ed]">{statement.worker?.category}</span>
                                <span className="tabular-nums font-medium">{statement.worker?.phone_e164}</span>
                              </div>
                            </div>
                          </div>
                          {statement.worker?.current_rate_paise != null && (
                            <div className="rounded-xl border border-[#f28c28]/35 bg-[#fff5e8] px-3.5 py-2 text-right">
                              <div className="text-[10px] font-extrabold tracking-wide text-[#8d4e13] uppercase">{t(['दर', 'Rate'])}</div>
                              <div className="text-lg leading-tight font-extrabold tabular-nums text-navy">
                                {money(paiseToRupees(statement.worker.current_rate_paise))}<span className="text-xs font-bold text-[#5b6470]">/{statement.worker.current_rate_type === 'month' ? t(['माह', 'mo']) : t(['दिन', 'day'])}</span>
                              </div>
                            </div>
                          )}
                        </section>

                        {/* Clean Mini Stat Strip */}
                        <section className={`grid gap-2.5 ${hasPaidStat ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                          <div className="rounded-xl border border-[#e3e7ed] bg-white px-3 py-2.5 text-center">
                            <div className="text-[10px] font-bold tracking-wide text-[#5b6470] uppercase">{t(['दिन काम', 'Days'])}</div>
                            <div className="mt-0.5 text-lg font-extrabold tabular-nums text-navy">{statement.totals?.days_worked ?? 0}</div>
                          </div>
                          <div className="rounded-xl border border-[#e3e7ed] bg-white px-3 py-2.5 text-center">
                            <div className="text-[10px] font-bold tracking-wide text-[#5b6470] uppercase">{t(['कुल यूनिट', 'Units'])}</div>
                            <div className="mt-0.5 text-lg font-extrabold tabular-nums text-[#00695f]">{statement.totals?.total_units ?? 0}</div>
                          </div>
                          <div className="rounded-xl border border-[#e3e7ed] bg-[#edf2f7]/60 px-3 py-2.5 text-center">
                            <div className="text-[10px] font-bold tracking-wide text-[#5b6470] uppercase">{t(['कुल कमाई', 'Earned'])}</div>
                            <div className="mt-0.5 text-lg font-extrabold tabular-nums text-navy">{money(paiseToRupees(statement.totals?.earnedPaise ?? 0))}</div>
                          </div>
                          {hasPaidStat && (
                            <div className="rounded-xl border border-[#e3e7ed] bg-[#fff5f4] px-3 py-2.5 text-center">
                              <div className="text-[10px] font-bold tracking-wide text-[#9f2323] uppercase">{t(['दिया गया', 'Paid / Adv'])}</div>
                              <div className="mt-0.5 text-lg font-extrabold tabular-nums text-[#c62828]">{money(paiseToRupees(paidAmt))}</div>
                            </div>
                          )}
                        </section>
                      </>
                    )
                  })()}

                  {/* Real 1–31 Attendance Calendar */}
                  <section className="rounded-2xl border border-[#e3e7ed] bg-[#fafbfd] p-3.5 sm:p-4">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-extrabold tracking-wide text-navy uppercase">
                        {t(['महीने की हाज़री कैलेंडर', 'Monthly Attendance Calendar'])}
                      </h3>
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                        <span className="rounded-full bg-[#eaf5e9] px-2 py-0.5 text-[#2e7d32]">1 Full</span>
                        <span className="rounded-full bg-[#fff3d9] px-2 py-0.5 text-[#805100]">0.5 Half</span>
                        <span className="rounded-full bg-[#e4f6f2] px-2 py-0.5 text-[#00695f]">1.5 OT</span>
                        <span className="rounded-full bg-[#eaf0fa] px-2 py-0.5 text-[#1f3a5f]">2 Double</span>
                        <span className="rounded-full bg-[#ffefed] px-2 py-0.5 text-[#c62828]">A Absent</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold tabular-nums">
                      {monthDates.map(d => {
                        const val = statementDayMap.get(d)
                        return (
                          <div
                            key={d}
                            className={`rounded-xl border py-1.5 transition ${val === undefined ? 'border-[#e6e9ef] bg-white text-[#9aa3af]' : 'border-black/10 shadow-[0_1px_2px_rgba(0,0,0,0.04)]'} ${cellColorClass(val)}`}
                          >
                            <div className="text-[9px] font-semibold opacity-70">{Number(d.slice(8))}</div>
                            <div className="text-xs font-extrabold">{val === undefined ? '–' : val === 0 ? 'A' : val}</div>
                          </div>
                        )
                      })}
                    </div>
                  </section>

                  {/* Earnings Breakdown (+ Work Done only when present) */}
                  {(() => {
                    const workDone: any[] = statement.work_done ?? []
                    const hasPiece = (statement.totals?.pieceEarnedPaise ?? 0) > 0
                    return (
                      <section className={`grid gap-4 ${workDone.length > 0 ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
                        <div>
                          <h3 className="mb-1.5 text-xs font-extrabold tracking-wide text-navy uppercase">{t(['कमाई का ब्योरा', 'Earnings Breakdown'])}</h3>
                          <div className="overflow-hidden rounded-xl border border-[#e3e7ed]">
                            <table className="w-full text-xs tabular-nums">
                              <tbody className="divide-y divide-[#e8ecf2]">
                                {earningsBreakdown.length === 0 ? (
                                  <tr><td className="p-3 text-[#5b6470]">{t(['कोई हाज़री दर्ज नहीं', 'No attendance earnings'])}</td></tr>
                                ) : earningsBreakdown.map((b, i) => (
                                  <tr key={i} className="bg-white">
                                    <td className="px-3 py-2.5 font-medium">{b.count} × {t(b.label)}</td>
                                    <td className="px-3 py-2.5 text-right font-extrabold text-navy">{money(paiseToRupees(b.earned))}</td>
                                  </tr>
                                ))}
                                {hasPiece && (
                                  <tr className="bg-white">
                                    <td className="px-3 py-2.5 font-medium">{t(['काम (ठेका / पीस-रेट)', 'Piece-rate work'])}</td>
                                    <td className="px-3 py-2.5 text-right font-extrabold text-navy">{money(paiseToRupees(statement.totals.pieceEarnedPaise))}</td>
                                  </tr>
                                )}
                                <tr className="bg-[#edf2f7] font-extrabold text-navy">
                                  <td className="px-3 py-2.5">{hasPiece ? t(['कुल कमाई (हाज़री + काम)', 'Total Earned (Hazri + Piece)']) : t(['कुल कमाई', 'Total Earned'])}</td>
                                  <td className="px-3 py-2.5 text-right text-sm">{money(paiseToRupees(statement.totals?.earnedPaise ?? 0))}</td>
                                </tr>
                                {(statement.totals?.bonusPaise ?? 0) > 0 && (
                                  <tr className="bg-white text-[#2e7d32]">
                                    <td className="px-3 py-2.5">{t(['बोनस', 'Bonus'])}</td>
                                    <td className="px-3 py-2.5 text-right font-bold">+{money(paiseToRupees(statement.totals.bonusPaise))}</td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {workDone.length > 0 && (
                          <div>
                            <h3 className="mb-1.5 text-xs font-extrabold tracking-wide text-navy uppercase">{t(['किया गया काम', 'Work Log'])}</h3>
                            <div className="overflow-hidden rounded-xl border border-[#e3e7ed]">
                              <table className="w-full text-xs tabular-nums">
                                <thead className="bg-[#edf2f7] text-navy">
                                  <tr><th className="px-3 py-2 text-left font-bold">{t(['तारीख', 'Date'])}</th><th className="px-3 py-2 text-left font-bold">{t(['काम', 'Work'])}</th><th className="px-3 py-2 text-right font-bold">{t(['मात्रा', 'Qty'])}</th></tr>
                                </thead>
                                <tbody className="divide-y divide-[#e8ecf2] bg-white">
                                  {workDone.map((w: any, i: number) => (
                                    <tr key={i}>
                                      <td className="px-3 py-2 whitespace-nowrap text-[#5b6470]">{formatDateDMY(w.work_date)}</td>
                                      <td className="px-3 py-2 font-medium">{w.work_type}</td>
                                      <td className="px-3 py-2 text-right font-bold text-navy">{w.quantity} {w.unit}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </section>
                    )
                  })()}

                  {/* Payments & other entries (dynamic heading: only types actually present) */}
                  {(() => {
                    const stTxns: any[] = statement.transactions ?? []
                    const present = new Set(stTxns.map((x: any) => String(x.type)))
                    const headingParts: string[] = []
                    if (present.has('payment')) headingParts.push(t(['भुगतान', 'Payments']))
                    if (present.has('advance')) headingParts.push(t(['पेशगी', 'Advances']))
                    if (present.has('deduction')) headingParts.push(t(['कटौती', 'Deductions']))
                    if (present.has('bonus')) headingParts.push(t(['बोनस', 'Bonus']))
                    if (present.has('opening')) headingParts.push(t(['ओपनिंग', 'Opening']))
                    if (present.has('reversal')) headingParts.push(t(['रिवर्सल', 'Reversals']))
                    const heading = headingParts.length > 0 ? headingParts.join(' · ') : t(['भुगतान', 'Payments'])
                    return (
                      <section>
                        <h3 className="mb-1.5 text-xs font-extrabold tracking-wide text-navy uppercase">{heading}</h3>
                        <div className="overflow-hidden rounded-xl border border-[#e3e7ed]">
                          <table className="w-full text-xs tabular-nums">
                            <thead className="bg-[#edf2f7] text-navy">
                              <tr><th className="px-3 py-2 text-left font-bold">{t(['तारीख', 'Date'])}</th><th className="px-3 py-2 text-left font-bold">{t(['प्रकार', 'Type'])}</th><th className="px-3 py-2 text-left font-bold">{t(['माध्यम', 'Mode'])}</th><th className="px-3 py-2 text-left font-bold">{t(['नोट', 'Note'])}</th><th className="px-3 py-2 text-right font-bold">{t(['रकम', 'Amount'])}</th></tr>
                            </thead>
                            <tbody className="divide-y divide-[#e8ecf2] bg-white">
                              {stTxns.length === 0 ? (
                                <tr><td colSpan={5} className="p-3.5 text-center text-[#5b6470]">{t(['इस महीने कोई भुगतान दर्ज नहीं है।', 'No payments recorded in this month.'])}</td></tr>
                              ) : stTxns.map((tx: any) => (
                                <tr key={tx.id}>
                                  <td className="px-3 py-2.5 whitespace-nowrap text-[#5b6470]">{formatDateDMY(tx.txn_date)}</td>
                                  <td className="px-3 py-2.5 capitalize font-bold text-navy">{tx.type}</td>
                                  <td className="px-3 py-2.5 uppercase text-[#5b6470]">{tx.mode ?? '—'}</td>
                                  <td className="px-3 py-2.5 text-[#5b6470]">{tx.note ?? ''}</td>
                                  <td className={`px-3 py-2.5 text-right font-extrabold ${tx.direction === 'credit' ? 'text-[#2e7d32]' : 'text-[#c62828]'}`}>
                                    {tx.direction === 'credit' ? '+' : '−'}{money(paiseToRupees(tx.amount_paise))}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    )
                  })()}

                  {/* Premium Balance Due Hero Card — ONLY non-zero fields */}
                  {(() => {
                    const totals = statement.totals ?? {}
                    const opening = Number(totals.openingPaise ?? 0)
                    const earned = Number(totals.earnedPaise ?? 0)
                    const bonus = Number(totals.bonusPaise ?? 0)
                    const advances = Number(totals.advancesPaise ?? 0)
                    const payments = Number(totals.paymentsPaise ?? 0)
                    const deductions = Number(totals.deductionsPaise ?? 0)
                    const bal = Number(totals.balancePaise ?? 0)

                    const pills: Array<{ label: string; value: string; tone?: string }> = []
                    if (opening !== 0) pills.push({ label: t(['ओपनिंग', 'Opening']), value: money(paiseToRupees(opening)) })
                    pills.push({ label: t(['कमाई', 'Earned']), value: money(paiseToRupees(earned)) })
                    if (bonus !== 0) pills.push({ label: t(['बोनस', 'Bonus']), value: `${bonus > 0 ? '+' : '−'}${money(paiseToRupees(Math.abs(bonus)))}`, tone: 'text-[#2e7d32]' })
                    if (advances > 0) pills.push({ label: t(['पेशगी', 'Advances']), value: `−${money(paiseToRupees(advances))}`, tone: 'text-[#c62828]' })
                    if (payments > 0) pills.push({ label: t(['भुगतान', 'Payments']), value: `−${money(paiseToRupees(payments))}`, tone: 'text-[#c62828]' })
                    if (deductions > 0) pills.push({ label: t(['कटौती', 'Deduction']), value: `−${money(paiseToRupees(deductions))}`, tone: 'text-[#c62828]' })

                    const statusBg = bal > 0 ? 'border-[#c62828]/30 bg-gradient-to-r from-[#fff5f4] to-[#ffecea]' : bal < 0 ? 'border-[#2e7d32]/30 bg-gradient-to-r from-[#f1fbf2] to-[#e6f6e7]' : 'border-[#1f3a5f]/25 bg-[#edf2f7]'

                    return (
                      <section className={`relative overflow-hidden rounded-2xl border-2 p-4 sm:p-5 ${statusBg}`}>
                        <div className={`absolute inset-y-0 left-0 w-1.5 ${bal > 0 ? 'bg-[#c62828]' : bal < 0 ? 'bg-[#2e7d32]' : 'bg-navy'}`} />
                        <div className="flex flex-wrap items-center justify-between gap-3 pl-2">
                          <div className="flex flex-wrap gap-2">
                            {pills.map(p => (
                              <div key={p.label} className="rounded-xl border border-black/8 bg-white/85 px-3 py-1.5 text-xs">
                                <span className="text-[#5b6470]">{p.label}: </span>
                                <strong className={`tabular-nums ${p.tone ?? 'text-navy'}`}>{p.value}</strong>
                              </div>
                            ))}
                          </div>
                          <div className="ml-auto text-right">
                            <div className="text-[11px] font-extrabold tracking-wide text-navy uppercase">
                              {bal > 0 ? t(['कुल बाकी / देना है', 'Balance Due (Dena hai)']) : bal < 0 ? t(['एडवांस / लेना है', 'Advance Excess (Lena hai)']) : t(['हिसाब चुकता', 'Settled'])}
                            </div>
                            <div className={`text-3xl leading-tight font-black tabular-nums sm:text-[34px] ${bal > 0 ? 'text-[#c62828]' : bal < 0 ? 'text-[#2e7d32]' : 'text-navy'}`}>
                              {money(paiseToRupees(Math.abs(bal)))}
                            </div>
                          </div>
                        </div>
                      </section>
                    )
                  })()}

                  <footer className="space-y-4 pt-6">
                    <div className="grid grid-cols-2 gap-10 text-center text-xs font-bold text-[#5b6470]">
                      <div className="border-t border-[#1f3a5f]/40 pt-1.5">{t(['मज़दूर हस्ताक्षर', 'Worker Signature'])}</div>
                      <div className="border-t border-[#1f3a5f]/40 pt-1.5">{t(['ठेकेदार हस्ताक्षर', 'Contractor Signature'])}</div>
                    </div>
                    <div className="border-t border-[#e8ecf2] pt-2.5 text-center text-[10px] font-semibold tracking-wide text-[#8a94a0]">
                      HazriBook · {t(['डिजिटल साइट रजिस्टर', 'Digital Site Register'])}
                    </div>
                  </footer>
                </div>
              </article>
            )
          )}

          {/* ================================================================
              2. MONTH-WISE OVERVIEW (12-MONTH COMPARISON + BAR CHART)
              ================================================================ */}
          {kind === 'monthly' && monthly && (() => {
            const allMonths: any[] = monthly.months ?? []
            const activeMonths = allMonths.filter(
              m => m.days_recorded > 0 || m.total_wages_paise > 0 || m.bonus_paise > 0 || m.advances_paise > 0 || m.payments_paise > 0 || m.deductions_paise > 0 || (m.opening_adjustments_paise ?? 0) !== 0
            )
            const shownMonths = showEmptyMonths || activeMonths.length === 0 ? allMonths : activeMonths
            const maxVal = Math.max(1, ...shownMonths.map(m => Math.max(m.total_wages_paise ?? m.total_cost_paise, m.total_paid_out_paise)))
            return (
            <div data-print-report className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className={`${card} p-4`}><div className="text-xs font-semibold text-muted">{t(['कुल मज़दूरी', 'Total Wages'])}</div><div className="mt-1 text-2xl font-extrabold tabular-nums text-primary">{money(paiseToRupees(monthly.totals?.total_wages_paise ?? monthly.totals?.total_cost_paise))}</div></div>
                <div className={`${card} p-4`}><div className="text-xs font-semibold text-muted">{t(['कुल दिया (Adv + Pay)', 'Total Paid Out'])}</div><div className="mt-1 text-2xl font-extrabold tabular-nums text-primary">{money(paiseToRupees(monthly.totals?.total_paid_out_paise))}</div></div>
                <div className={`${card} p-4`}><div className="text-xs font-semibold text-muted">{t(['कुल हाज़री यूनिट', 'Total Units'])}</div><div className="mt-1 text-2xl font-extrabold tabular-nums text-navy">{monthly.totals?.total_units ?? 0}</div></div>
              </div>

              {/* Active Months Grouped Bar Chart */}
              <section className={`${card} p-5`}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-primary">{t(['महीनेवार खर्च बनाम भुगतान', 'Month-Wise Wages vs Paid'])}</h2>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-navy" />{t(['मज़दूरी', 'Wages'])}</span>
                    <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-safety" />{t(['भुगतान', 'Paid'])}</span>
                    {activeMonths.length < allMonths.length && (
                      <button type="button" onClick={() => setShowEmptyMonths(v => !v)} className="rounded-full border border-line px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-soft print:hidden">
                        {showEmptyMonths ? t(['खाली महीने छिपाएँ', 'Hide empty']) : t([`सभी ${allMonths.length} दिखाएँ`, `Show all ${allMonths.length}`])}
                      </button>
                    )}
                  </div>
                </div>
                <div className="overflow-x-auto pb-1">
                  <div className="flex h-44 items-end gap-3" style={{ minWidth: shownMonths.length > 6 ? '540px' : 'auto' }}>
                    {shownMonths.map(m => {
                      const wagesVal = m.total_wages_paise ?? m.total_cost_paise
                      return (
                        <button
                          key={m.month}
                          type="button"
                          onClick={() => { setSelectedMonth(m.month); setKind('site') }}
                          className="group flex flex-1 flex-col items-center gap-1.5 rounded-lg p-1 hover:bg-soft"
                          title={`${m.label}: Wages ${money(paiseToRupees(wagesVal))}, Paid ${money(paiseToRupees(m.total_paid_out_paise))}`}
                        >
                          <div className="flex h-32 w-full items-end justify-center gap-1.5">
                            <div className="w-4 max-w-6 rounded-t bg-navy transition group-hover:opacity-90" style={{ height: `${Math.max(wagesVal > 0 ? 6 : 2, (wagesVal / maxVal) * 100)}%` }} />
                            <div className="w-4 max-w-6 rounded-t bg-safety transition group-hover:opacity-90" style={{ height: `${Math.max(m.total_paid_out_paise > 0 ? 6 : 2, (m.total_paid_out_paise / maxVal) * 100)}%` }} />
                          </div>
                          <span className="text-[11px] font-bold text-muted">{m.label.slice(0, 3)}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </section>

              {/* Month-Wise Breakdown Table */}
              <div className={`${card} overflow-x-auto`}>
                <table className="w-full text-left text-sm tabular-nums">
                  <thead className="bg-soft text-primary">
                    <tr>
                      <th className="p-3">{t(['महीना', 'Month'])}</th>
                      <th className="p-3 text-right">{t(['दिन', 'Days'])}</th>
                      <th className="p-3 text-right">{t(['यूनिट', 'Units'])}</th>
                      <th className="p-3 text-right">{t(['मज़दूरी', 'Wages'])}</th>
                      <th className="p-3 text-right">{t(['पेशगी', 'Advances'])}</th>
                      <th className="p-3 text-right">{t(['भुगतान', 'Paid'])}</th>
                      <th className="p-3 text-right">{t(['कटौती', 'Ded'])}</th>
                      <th className="p-3 text-right">{t(['शुद्ध अंतर', 'Net'])}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {[...shownMonths].reverse().map((m: any) => (
                      <tr
                        key={m.month}
                        onClick={() => { setSelectedMonth(m.month); setKind('site') }}
                        className="cursor-pointer hover:bg-soft/70"
                      >
                        <td className="p-3 font-bold text-primary underline decoration-dotted">{m.label}</td>
                        <td className="p-3 text-right">{m.days_recorded}</td>
                        <td className="p-3 text-right">{m.total_units}</td>
                        <td className="p-3 text-right">{money(paiseToRupees(m.total_wages_paise ?? (m.attendance_earned_paise + m.piece_earned_paise)))}</td>
                        <td className="p-3 text-right">{money(paiseToRupees(m.advances_paise))}</td>
                        <td className="p-3 text-right">{money(paiseToRupees(m.payments_paise))}</td>
                        <td className="p-3 text-right">{money(paiseToRupees(m.deductions_paise))}</td>
                        <td className={`p-3 text-right font-extrabold ${m.net_dues_paise >= 0 ? 'text-due' : 'text-credit'}`}>{money(paiseToRupees(m.net_dues_paise))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted print:hidden">{t(['किसी भी महीने पर क्लिक करके उसका पूरा साइट सारांश देखें।', 'Click any month row or bar to open its detailed Site Summary.'])}</p>
            </div>
            )
          })()}

          {/* ================================================================
              3. DETAILED SITE SUMMARY (KPIs + DAILY CHART + WORKER TABLE)
              ================================================================ */}
          {kind === 'site' && siteSummary && (
            <article data-print-report className="space-y-4">
              <div className={`${card} border-t-4 border-t-navy p-5`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold tracking-wider text-navy uppercase">{siteSummary.business_name} · {monthTitle(selectedMonth, en)}</div>
                    <h2 className="mt-0.5 text-2xl font-extrabold text-primary">{siteSummary.site?.name} — {t(['साइट सारांश', 'Site Summary'])}</h2>
                  </div>
                  <div className="rounded-xl bg-soft px-3 py-1.5 text-xs font-bold text-primary">
                    {siteSummary.worker_count ?? 0} {t(['मज़दूर', 'Workers'])} · {siteSummary.total_units ?? 0} {t(['यूनिट', 'Units'])}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className={`${card} p-4`}><div className="text-xs font-semibold text-muted">{t(['कुल मज़दूरी', 'Total Cost'])}</div><div className="mt-1 text-2xl font-extrabold tabular-nums text-primary">{money(paiseToRupees(siteSummary.total_cost_paise))}</div></div>
                <div className={`${card} p-4`}><div className="text-xs font-semibold text-muted">{t(['पेशगी दी', 'Advances'])}</div><div className="mt-1 text-2xl font-extrabold tabular-nums text-[#805100]">{money(paiseToRupees(siteSummary.advances_paise))}</div></div>
                <div className={`${card} p-4`}><div className="text-xs font-semibold text-muted">{t(['भुगतान किया', 'Payments'])}</div><div className="mt-1 text-2xl font-extrabold tabular-nums text-credit">{money(paiseToRupees(siteSummary.payments_paise))}</div></div>
                <div className={`${card} p-4`}><div className="text-xs font-semibold text-muted">{t(['महीने का शुद्ध बाकी', 'Net Period Balance'])}</div><div className={`mt-1 text-2xl font-extrabold tabular-nums ${(siteSummary.net_payable_paise ?? 0) >= 0 ? 'text-due' : 'text-credit'}`}>{money(paiseToRupees(siteSummary.net_payable_paise))}</div></div>
              </div>

              {(siteSummary.daily_totals ?? []).length > 0 && (
                <section className={`${card} p-4`}>
                  <h3 className="mb-3 text-sm font-extrabold text-primary">{t(['रोज़ की हाज़री और खर्च', 'Daily Attendance & Cost'])}</h3>
                  <div className="overflow-x-auto pb-1">
                    {(() => {
                      const days: any[] = siteSummary.daily_totals ?? []
                      const maxU = Math.max(1, ...days.map(d => d.total_units))
                      return (
                        <div className="flex h-32 min-w-[420px] items-end gap-1.5">
                          {days.map(d => (
                            <div key={d.work_date} className="flex flex-1 flex-col items-center gap-1" title={`${formatDateDMY(d.work_date)}: ${d.total_units} units, ${money(paiseToRupees(d.cost_paise))}`}>
                              <span className="text-[10px] font-bold text-muted">{d.total_units}</span>
                              <div className="w-full max-w-8 rounded-t bg-navy" style={{ height: `${Math.max(8, (d.total_units / maxU) * 86)}px` }} />
                              <span className="text-[10px] font-semibold text-muted">{Number(d.work_date.slice(8))}</span>
                            </div>
                          ))}
                        </div>
                      )
                    })()}
                  </div>
                </section>
              )}

              <div className={`${card} overflow-x-auto`}>
                <table className="w-full text-left text-xs tabular-nums sm:text-sm">
                  <thead className="bg-soft text-primary">
                    <tr>
                      <th className="p-3">{t(['मज़दूर', 'Worker'])}</th>
                      <th className="p-3 text-right">{t(['दिन', 'Days'])}</th>
                      <th className="p-3 text-right">{t(['यूनिट', 'Units'])}</th>
                      <th className="p-3 text-right">{t(['कमाई', 'Earned'])}</th>
                      <th className="p-3 text-right">{t(['पेशगी', 'Adv'])}</th>
                      <th className="p-3 text-right">{t(['भुगतान', 'Paid'])}</th>
                      <th className="p-3 text-right">{t(['कटौती', 'Ded'])}</th>
                      <th className="p-3 text-right">{t(['कुल बाकी', 'Live Baaki'])}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(siteSummary.workers ?? []).length === 0 ? (
                      <tr><td colSpan={8} className="p-6 text-center text-muted">{t(['इस महीने कोई डेटा नहीं मिला।', 'No worker activity for this period.'])}</td></tr>
                    ) : (siteSummary.workers ?? []).map((w: any) => (
                      <tr key={w.worker_id} className="hover:bg-paper/70">
                        <td className="p-3">
                          <button type="button" onClick={() => { setSelectedWorkerId(w.worker_id); setKind('statement') }} className="text-left font-bold text-primary hover:underline">
                            {w.worker_name}
                          </button>
                        </td>
                        <td className="p-3 text-right">{w.days_worked}</td>
                        <td className="p-3 text-right font-semibold">{w.total_units}</td>
                        <td className="p-3 text-right">{money(paiseToRupees(w.attendance_earned_paise + w.piece_earned_paise))}</td>
                        <td className="p-3 text-right">{money(paiseToRupees(w.advances_paise))}</td>
                        <td className="p-3 text-right">{money(paiseToRupees(w.payments_paise))}</td>
                        <td className="p-3 text-right">{money(paiseToRupees(w.deductions_paise))}</td>
                        <td className={`p-3 text-right font-extrabold ${w.current_balance_paise >= 0 ? 'text-due' : 'text-credit'}`}>{money(paiseToRupees(w.current_balance_paise))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          )}

          {/* ================================================================
              4. REAL 1–31 MUSTER ROLL (RP-2 Piece column + RP-10 clean cols)
              ================================================================ */}
          {kind === 'muster' && (() => {
            const rows: any[] = muster?.rows ?? []
            const maxRecordedDay = rows.reduce((mx, r) => {
              for (const k of Object.keys(r.days ?? {})) {
                const dn = Number(k.slice(8))
                if (dn > mx) mx = dn
              }
              return mx
            }, 0)
            const visibleDates = maxRecordedDay > 0 && selectedMonth === (day ?? sampleDate).slice(0, 7)
              ? monthDates.slice(0, maxRecordedDay)
              : monthDates
            return (
            <article data-print-report className={`${card} overflow-hidden p-4 sm:p-5`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-extrabold text-primary">{muster?.site_name ?? siteName ?? t(['मस्टर रोल', 'Muster Roll'])} — {monthTitle(selectedMonth, en)}</h2>
                  <p className="text-xs text-muted">{t(['प्रिंट और Excel CSV के लिए तैयार (हाज़री + ठेका काम)', 'Ready for print & Excel CSV (Attendance + Piece-work)'])}</p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                  <span className="rounded bg-[#eaf5e9] px-2 py-0.5 text-[#2e7d32]">1 = Full</span>
                  <span className="rounded bg-[#fff3d9] px-2 py-0.5 text-[#805100]">0.5 = Half</span>
                  <span className="rounded bg-[#eaf0fa] px-2 py-0.5 text-[#1f3a5f]">1.5/2 = OT</span>
                  <span className="rounded bg-[#ffefed] px-2 py-0.5 text-[#c62828]">A = Absent</span>
                </div>
              </div>

              {rows.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted">{t(['इस महीने अभी कोई हाज़री दर्ज नहीं है।', 'No attendance recorded for this month yet.'])}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-max border-separate border-spacing-0 text-xs tabular-nums">
                    <thead>
                      <tr className="bg-soft text-primary">
                        <th className="sticky left-0 z-10 border-b border-r border-line bg-soft px-3 py-2 text-left font-bold">{t(['मज़दूर', 'Worker'])}</th>
                        {visibleDates.map(d => (
                          <th key={d} className="border-b border-line px-1.5 py-2 text-center font-bold">{Number(d.slice(8))}</th>
                        ))}
                        <th className="border-b border-l border-line px-2 py-2 text-center font-bold text-[#2e7d32]">P</th>
                        <th className="border-b border-line px-2 py-2 text-center font-bold text-[#805100]">½</th>
                        <th className="border-b border-line px-2 py-2 text-center font-bold text-[#c62828]">A</th>
                        <th className="border-b border-line px-2.5 py-2 text-right font-extrabold">{t(['यूनिट', 'Units'])}</th>
                        <th className="border-b border-line px-2.5 py-2 text-right font-extrabold">{t(['काम (ठेका)', 'Piece'])}</th>
                        <th className="border-b border-line px-3 py-2 text-right font-extrabold">{t(['कुल कमाई', 'Earned'])}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r: any) => (
                        <tr key={r.worker_id}>
                          <th className="sticky left-0 z-10 border-b border-r border-line bg-surface px-3 py-2 text-left font-bold text-primary whitespace-nowrap">
                            {r.worker_name}
                          </th>
                          {visibleDates.map(d => {
                            const val = r.days?.[d]
                            return (
                              <td key={d} className={`border-b border-line px-1 py-1.5 text-center font-bold ${cellColorClass(val)}`}>
                                {val === undefined ? '·' : val === 0 ? 'A' : val}
                              </td>
                            )
                          })}
                          <td className="border-b border-l border-line px-2 py-1.5 text-center font-bold text-[#2e7d32]">{r.present_days}</td>
                          <td className="border-b border-line px-2 py-1.5 text-center font-bold text-[#805100]">{r.half_days}</td>
                          <td className="border-b border-line px-2 py-1.5 text-center font-bold text-[#c62828]">{r.absent_days}</td>
                          <td className="border-b border-line px-2.5 py-1.5 text-right font-extrabold">{r.total_units}</td>
                          <td className="border-b border-line px-2.5 py-1.5 text-right text-muted">{money(paiseToRupees(r.piece_earned_paise ?? 0))}</td>
                          <td className="border-b border-line px-3 py-1.5 text-right font-extrabold text-navy">{money(paiseToRupees(r.total_earned_paise))}</td>
                        </tr>
                      ))}
                      {muster?.totals && (
                        <tr className="bg-soft font-extrabold text-primary">
                          <th className="sticky left-0 z-10 border-r border-line bg-soft px-3 py-2 text-left">{t(['कुल योग', 'Total'])}</th>
                          <td colSpan={visibleDates.length + 4} className="px-3 py-2 text-right text-xs text-muted">{t(['हाज़री:', 'Attendance:'])} {money(paiseToRupees(muster.totals.attendance_earned_paise))}</td>
                          <td className="px-2.5 py-2 text-right">{money(paiseToRupees(muster.totals.piece_earned_paise))}</td>
                          <td className="px-3 py-2 text-right text-navy">{money(paiseToRupees(muster.totals.total_earned_paise))}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
            )
          })()}

          {/* ================================================================
              5. OUTSTANDING (BAAKI) + REAL PAYMENT RECEIPT
              ================================================================ */}
          {kind === 'baaki' && (
            <div className="grid items-start gap-4 xl:grid-cols-[1.25fr_1fr]">
              {/* Outstanding Dena hai / Lena hai */}
              <section className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className={`${card} p-4`}><div className="text-xs font-semibold text-muted">{t(['कुल देना है', 'Total Dena hai'])}</div><div className="mt-1 text-2xl font-extrabold tabular-nums text-due">{money(paiseToRupees(outstanding?.total_to_pay_paise))}</div></div>
                  <div className={`${card} p-4`}><div className="text-xs font-semibold text-muted">{t(['कुल लेना है (पेशगी)', 'Total Lena hai'])}</div><div className="mt-1 text-2xl font-extrabold tabular-nums text-credit">{money(paiseToRupees(outstanding?.total_advance_excess_paise))}</div></div>
                </div>

                <div className={`${card} overflow-hidden`}>
                  <div className="border-b border-line bg-[#ffefed] px-4 py-2.5 text-sm font-extrabold text-due">
                    {t(['देना है (बाकी)', 'To Pay (Dena hai)'])} ({outstanding?.to_pay?.length ?? 0})
                  </div>
                  {(outstanding?.to_pay ?? []).length === 0 ? (
                    <p className="p-4 text-sm text-muted">{t(['किसी का बाकी नहीं है ✓', 'All settled!'])}</p>
                  ) : (
                    <ul className="divide-y divide-line text-sm">
                      {outstanding.to_pay.map((w: any) => {
                        const msg = `Namaste ${w.worker_name} ji, ${orgName ?? 'HazriBook'} me aapka baaki hisaab ${money(paiseToRupees(w.balance_paise))} hai.`
                        return (
                          <li key={w.worker_id} className="flex items-center justify-between gap-2 px-4 py-3">
                            <div><div className="font-bold">{w.worker_name}</div><div className="text-xs text-muted">{w.phone_e164}</div></div>
                            <div className="flex items-center gap-2">
                              <strong className="tabular-nums text-due">{money(paiseToRupees(w.balance_paise))}</strong>
                              <a href={`https://wa.me/${w.phone_e164.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" className="rounded-lg bg-[#e4f6ea] px-2.5 py-1.5 text-xs font-bold text-[#1b7e3e]">WA</a>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>

                {(outstanding?.to_collect ?? []).length > 0 && (
                  <div className={`${card} overflow-hidden`}>
                    <div className="border-b border-line bg-[#eaf5e9] px-4 py-2.5 text-sm font-extrabold text-credit">
                      {t(['मज़दूर से लेना है (ज़्यादा पेशगी)', 'To Collect (Advance Excess)'])} ({outstanding.to_collect.length})
                    </div>
                    <ul className="divide-y divide-line text-sm">
                      {outstanding.to_collect.map((w: any) => (
                        <li key={w.worker_id} className="flex items-center justify-between px-4 py-3">
                          <div><div className="font-bold">{w.worker_name}</div><div className="text-xs text-muted">{w.phone_e164}</div></div>
                          <strong className="tabular-nums text-credit">{money(paiseToRupees(Math.abs(w.balance_paise)))}</strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* Real Printable Payment Receipt */}
              <section className="space-y-3">
                {txns && txns.some(x => x.type !== 'opening' && x.type !== 'reversal' && !x.is_reversed) && (
                  <label className="grid gap-1 text-xs font-bold text-primary print:hidden">
                    {t(['रसीद के लिए लेनदेन चुनें', 'Pick payment for receipt'])}
                    <select value={selectedTxnId} onChange={e => setSelectedTxnId(e.target.value)} className="min-h-11 text-sm">
                      {txns.filter(x => x.type !== 'opening' && x.type !== 'reversal' && !x.is_reversed).map(tx => (
                        <option key={tx.id} value={tx.id}>
                          {formatDateDMY(tx.txn_date)} · {tx.worker_name} · {tx.type} · {money(paiseToRupees(tx.amount_paise))}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {receipt ? (
                  <article data-print-report className="rounded-sm border-2 border-navy bg-white p-6 text-[#1a1a1a] shadow-card space-y-4">
                    <div className="border-b-2 border-dashed border-line pb-3 text-center">
                      <div className="text-[11px] font-extrabold tracking-widest text-navy uppercase">{t(['भुगतान रसीद', 'PAYMENT RECEIPT'])}</div>
                      <h3 className="mt-1 text-xl font-extrabold text-navy">{receipt.business_name}</h3>
                      <p className="text-xs text-[#5b6470]">{formatDateDMY(receipt.txn_date)} · #{String(receipt.transaction_id).slice(0, 8).toUpperCase()}</p>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between"><span className="text-[#5b6470]">{t(['मज़दूर', 'Worker'])}</span><strong>{receipt.worker_name}</strong></div>
                      <div className="flex justify-between"><span className="text-[#5b6470]">{t(['प्रकार', 'Type'])}</span><strong className="capitalize">{receipt.type}</strong></div>
                      <div className="flex justify-between"><span className="text-[#5b6470]">{t(['माध्यम', 'Mode'])}</span><strong className="uppercase">{receipt.mode ?? 'Cash'}</strong></div>
                      {receipt.note && <div className="flex justify-between gap-4"><span className="text-[#5b6470]">{t(['नोट', 'Note'])}</span><strong className="text-right">{receipt.note}</strong></div>}
                      <div className="flex items-center justify-between border-y border-line py-3">
                        <span className="font-bold text-navy">{t(['रकम', 'Amount'])}</span>
                        <strong className="text-2xl font-extrabold tabular-nums text-navy">{money(paiseToRupees(receipt.amount_paise))}</strong>
                      </div>
                      <div className="flex justify-between text-xs"><span className="text-[#5b6470]">{t(['वर्तमान बाकी', 'Current Balance'])}</span><strong className={receipt.current_balance_paise >= 0 ? 'text-[#c62828]' : 'text-[#2e7d32]'}>{money(paiseToRupees(Math.abs(receipt.current_balance_paise)))}</strong></div>
                    </div>
                    <div className="grid grid-cols-2 gap-8 pt-8 text-center text-xs font-semibold text-[#5b6470]">
                      <div className="border-t border-[#1a1a1a] pt-1">{t(['प्राप्तकर्ता', 'Received by'])}</div>
                      <div className="border-t border-[#1a1a1a] pt-1">{t(['ठेकेदार', 'Contractor'])}</div>
                    </div>
                  </article>
                ) : (
                  <div className={`${card} p-6 text-center text-sm text-muted`}>
                    {t(['रसीद देखने के लिए पहले कोई भुगतान / पेशगी दर्ज करें।', 'Record a payment or advance to generate a receipt.'])}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  )
}
