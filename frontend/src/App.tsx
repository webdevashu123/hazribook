import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Action, Avatar, Bilingual, card, field, HazriChips, iconButton, Keypad, Offline } from './HazriControls'
import { ActionSpinner, BootBlueprintLoader, HazriStampLoader, HomeSkeletonLoader, PaisaCoinLoader, TopApiBar } from './Loaders'
import { usePwaInstall } from './InstallBanner'
import { dateCopy, money, moveDay, roles } from './hazri-data'
import type { Copy, Hazri } from './hazri-data'
import AuthGate from './AuthGate'
import type { SessionInfo } from './AuthGate'
import HomeDashboard from './HomeDashboard'
import InlineHazriSheet from './InlineHazriSheet'
import { MoreSection, PaisaSection, SettlementSection, WorkersSection, WorkSection } from './AppSections'
import PdfTemplates from './PdfTemplates'
import { WorkerForm } from './MobileOnboarding'
import type { NewWorker } from './MobileOnboarding'
import { apiFetch, clearTokens, flushOutbox, getAccessToken, getOutbox, isSessionExpired, todayIST } from './lib/api'
import { formatDateDMY, mapApiWorker, monthBoundsOf, paiseToRupees, rupeesToPaise } from './lib/types'
import type {
  ApiInvite,
  ApiMember,
  ApiOrgSettings,
  ApiSettlement,
  ApiTxn,
  ApiWorker,
  ApiWorkLog,
  ApiWorkType,
  MappedWorker,
  SiteItem,
} from './lib/types'

type View = 'overview' | 'attendance' | 'workers' | 'work' | 'payments' | 'settlement' | 'reports' | 'more'
type IconName = 'book' | 'grid' | 'calendar' | 'work' | 'wallet' | 'pin' | 'down' | 'next' | 'users' | 'check' | 'clock' | 'rupee' | 'search' | 'edit' | 'sun' | 'moon' | 'x' | 'plus' | 'more'

const paths: Record<IconName, ReactNode> = {
  book: <><path d="M5 3h13a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2Z" /><path d="M3 17a2 2 0 0 1 2-2h15M8 7h7m-7 4h5" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18m-12 5 2 2 4-4" /></>,
  work: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18m-11 0v2h4v-2" /></>,
  wallet: <><path d="M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6" /><path d="M21 12h-5a2 2 0 0 0 0 4h5" /></>,
  pin: <><path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  down: <path d="m6 9 6 6 6-6" />,
  next: <path d="m9 6 6 6-6 6" />,
  users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-15a3 3 0 0 1 0 6m5 9v-2a4 4 0 0 0-3-4" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  rupee: <path d="M6 5h12M6 9h12M6 5h4a4 4 0 1 1 0 8H6l9 7" />,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></>,
  edit: <><path d="m14 6 4 4M4 20l4-.8L20 7a2.8 2.8 0 0 0-4-4L4.8 15Z" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>,
  moon: <path d="M20 15A8.5 8.5 0 0 1 9 4a8.5 8.5 0 1 0 11 11Z" />,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
}

function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      {paths[name]}
    </svg>
  )
}

// GL-4: Clean 6-item single-line desktop sidebar; sub-features live in Hazri/Paisa segmented sub-tabs
const sidebarNav: { id: View; text: Copy; icon: IconName }[] = [
  { id: 'overview', text: ['होम', 'Home'], icon: 'grid' },
  { id: 'attendance', text: ['हाज़री', 'Hazri'], icon: 'calendar' },
  { id: 'workers', text: ['मज़दूर', 'Workers'], icon: 'users' },
  { id: 'payments', text: ['पैसा', 'Paisa'], icon: 'wallet' },
  { id: 'reports', text: ['रिपोर्ट', 'Reports'], icon: 'book' },
  { id: 'more', text: ['और', 'More'], icon: 'more' },
]

const nav: { id: View; text: Copy; icon: IconName }[] = [
  ...sidebarNav,
  { id: 'work', text: ['काम', 'Work'], icon: 'work' },
  { id: 'settlement', text: ['हिसाब बंद', 'Settlement'], icon: 'check' },
]

export default function App() {
  const [en, setEn] = useState(() => localStorage.getItem('hz_lang') === 'en')
  const [dark, setDark] = useState(() => localStorage.getItem('hz_theme') === 'dark')
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [pinLocked, setPinLocked] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')
  const [pinChecking, setPinChecking] = useState(false)

  const [view, setView] = useState<View>(() => {
    const tab = new URLSearchParams(window.location.search).get('tab')
    return nav.some(item => item.id === tab) ? (tab as View) : 'overview'
  })
  const pwa = usePwaInstall()
  const [day, setDay] = useState(() => todayIST())
  const [online, setOnline] = useState(navigator.onLine)
  const [syncState, setSyncState] = useState<'synced' | 'waiting' | 'problem'>('synced')
  const [outboxCount, setOutboxCount] = useState(() => getOutbox().length)
  const [hazriDirtyCount, setHazriDirtyCount] = useState(0)
  const [hazriMode, setHazriMode] = useState<'daily' | 'month'>('daily')
  const [workerFilterSeed, setWorkerFilterSeed] = useState<'all' | 'due'>('all')
  const [reportInitialTab, setReportInitialTab] = useState<'statement' | 'monthly' | 'site' | 'muster' | 'baaki' | undefined>(undefined)
  const [toast, setToast] = useState<{ text: string; tone?: 'ok' | 'err' } | null>(null)
  const outboxDialog = useRef<HTMLDialogElement>(null)

  // Live PostgreSQL state
  const [sites, setSites] = useState<SiteItem[]>([])
  const [activeSiteId, setActiveSiteId] = useState<string | null>(null)
  const [apiWorkers, setApiWorkers] = useState<ApiWorker[]>([])
  const [archivedWorkers, setArchivedWorkers] = useState<ApiWorker[]>([])
  const [marksByDate, setMarksByDate] = useState<Record<string, Record<string, number | null>>>({})
  const [dayLocked, setDayLocked] = useState(false)
  const [weekTrend, setWeekTrend] = useState<{ label: string; units: number }[]>([])
  const [workTypes, setWorkTypes] = useState<ApiWorkType[]>([])
  const [workLogs, setWorkLogs] = useState<ApiWorkLog[]>([])
  const [txns, setTxns] = useState<ApiTxn[]>([])
  const [settlements, setSettlements] = useState<ApiSettlement[]>([])
  const [orgSettings, setOrgSettings] = useState<ApiOrgSettings | null>(null)
  const [members, setMembers] = useState<ApiMember[]>([])
  const [invites, setInvites] = useState<ApiInvite[]>([])
  const [reportWorkerApiId, setReportWorkerApiId] = useState<string | null>(null)
  const [savingHazri, setSavingHazri] = useState(false)
  const [savingCash, setSavingCash] = useState(false)
  const [dataLoading, setDataLoading] = useState(false)
  const [workspaceReady, setWorkspaceReady] = useState(false)
  const [siteDataReady, setSiteDataReady] = useState(false)
  const [apiBusy, setApiBusy] = useState(false)

  // Dialog states
  const [editingIdx, setEditingIdx] = useState<number | null>(null)
  const [draftMark, setDraftMark] = useState<Hazri | null>(null)
  const [payWorkerIdx, setPayWorkerIdx] = useState<number | null>(null)
  const [amount, setAmount] = useState('')
  const [transaction, setTransaction] = useState<'payment' | 'advance' | 'deduction'>('payment')
  const [payMode, setPayMode] = useState<'cash' | 'upi' | 'bank'>('cash')
  const [payDate, setPayDate] = useState(() => todayIST())
  const [payWorkerSearch, setPayWorkerSearch] = useState('')
  const [payNote, setPayNote] = useState('')
  const [pickerTarget, setPickerTarget] = useState<'cash' | 'edit'>('cash')
  const [editingTxn, setEditingTxn] = useState<ApiTxn | null>(null)
  const [editTxnWorkerIdx, setEditTxnWorkerIdx] = useState<number | null>(null)
  const [editTxnType, setEditTxnType] = useState<'payment' | 'advance' | 'deduction'>('payment')
  const [editTxnAmount, setEditTxnAmount] = useState('')
  const [editTxnDate, setEditTxnDate] = useState(() => todayIST())
  const [editTxnMode, setEditTxnMode] = useState<'cash' | 'upi' | 'bank'>('cash')
  const [editTxnNote, setEditTxnNote] = useState('')
  const [editTxnReason, setEditTxnReason] = useState('')
  const [savingEditTxn, setSavingEditTxn] = useState(false)
  const [workerFormKey, setWorkerFormKey] = useState(0)
  const [workerCategory, setWorkerCategory] = useState<'labour' | 'skilled' | 'staff'>('labour')
  const [editingWorker, setEditingWorker] = useState<MappedWorker | null>(null)
  const [editName, setEditName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editCategory, setEditCategory] = useState<ApiWorker['category']>('labour')
  const [editRate, setEditRate] = useState('')
  const [editRateType, setEditRateType] = useState<'day' | 'month' | 'hour'>('day')
  const [editUpi, setEditUpi] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  const hazriDialog = useRef<HTMLDialogElement>(null)
  const cashDialog = useRef<HTMLDialogElement>(null)
  const editTxnDialog = useRef<HTMLDialogElement>(null)
  const workerPickerDialog = useRef<HTMLDialogElement>(null)
  const workerDialog = useRef<HTMLDialogElement>(null)
  const editWorkerDialog = useRef<HTMLDialogElement>(null)

  const t = (copy: Copy) => copy[en ? 1 : 0]
  const showToast = (text: string, tone: 'ok' | 'err' = 'ok') => setToast({ text, tone })

  useEffect(() => {
    const onOutbox = () => {
      const n = getOutbox().length
      setOutboxCount(n)
      if (n > 0) setSyncState('waiting')
    }
    window.addEventListener('hz-outbox-changed', onOutbox)
    return () => window.removeEventListener('hz-outbox-changed', onOutbox)
  }, [])

  const setLang = (nextEn: boolean) => {
    setEn(nextEn)
    if (session) {
      void apiFetch('/me/preferences', { method: 'PATCH', body: { lang: nextEn ? 'en' : 'hi' } }).catch(() => {})
    }
  }

  useEffect(() => {
    document.documentElement.lang = en ? 'en' : 'hi'
    localStorage.setItem('hz_lang', en ? 'en' : 'hi')
  }, [en])

  useEffect(() => {
    localStorage.setItem('hz_theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    const onApi = (e: Event) => {
      const count = Number((e as CustomEvent<number>).detail ?? 0)
      setApiBusy(count > 0)
    }
    window.addEventListener('hz-api-activity', onApi)
    return () => window.removeEventListener('hz-api-activity', onApi)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const refresh = () => {
      setOnline(navigator.onLine)
      if (navigator.onLine && session) {
        void flushOutbox().then(r => {
          if (r.synced > 0) showToast(en ? `Synced ${r.synced} offline changes` : `${r.synced} बदलाव सिंक हुए`)
        }).catch(() => {})
      }
    }
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    return () => { window.removeEventListener('online', refresh); window.removeEventListener('offline', refresh) }
  }, [session, en])

  // Allow physical keyboard digits (0-9 / Backspace) on m-PIN lock screen without focusing a password input
  useEffect(() => {
    if (!pinLocked || !session || pinChecking) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^\d$/.test(e.key)) {
        setPinInput(prev => {
          if (prev.length >= 4) return prev
          const next = `${prev}${e.key}`
          setPinError('')
          if (next.length === 4) {
            void (async () => {
              setPinChecking(true)
              try {
                if (session.hasAppPin) {
                  await apiFetch('/me/pin/verify', { method: 'POST', body: { pin: next } })
                  setPinLocked(false)
                  setPinInput('')
                } else if (next === localStorage.getItem('hz_app_pin')) {
                  setPinLocked(false)
                  setPinInput('')
                } else {
                  setPinError(t(['गलत m-PIN', 'Wrong m-PIN']))
                  setPinInput('')
                }
              } catch (err: any) {
                setPinInput('')
                setPinError(err?.status === 401 ? t(['गलत m-PIN', 'Wrong m-PIN']) : (err?.message ?? t(['जाँच नहीं हो पाई', 'Could not verify m-PIN'])))
              } finally {
                setPinChecking(false)
              }
            })()
          }
          return next
        })
      } else if (e.key === 'Backspace') {
        setPinInput(prev => prev.slice(0, -1))
        setPinError('')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinLocked, session, pinChecking, en])

  // Check existing session on load (auto-logout cleanly on next day / after 24h)
  useEffect(() => {
    const boot = async () => {
      if (!getAccessToken()) {
        setAuthLoading(false)
        return
      }
      if (isSessionExpired()) {
        clearTokens()
        setSession(null)
        setPinLocked(false)
        setAuthLoading(false)
        return
      }
      try {
        const me = await apiFetch<any>('/me')
        const currentOrg = me.organizations?.find((o: any) => o.id === me.current_org_id)
        const hasPin = Boolean(me.has_app_pin)
        const hasLegacyLocalPin = Boolean(localStorage.getItem('hz_app_pin'))
        setSession({
          user: me.user,
          orgId: me.current_org_id,
          orgName: currentOrg?.name ?? 'HazriBook',
          role: me.role,
          permissions: me.permissions,
          hasAppPin: hasPin,
        })
        if (hasPin || hasLegacyLocalPin) setPinLocked(true)
      } catch {
        clearTokens()
        setSession(null)
      } finally {
        setAuthLoading(false)
      }
    }
    void boot()
  }, [])

  // Enforce 1-day session expiry when app comes back to foreground next day
  useEffect(() => {
    if (!session) return
    const checkExpiry = () => {
      if (document.visibilityState === 'visible' && isSessionExpired()) {
        clearTokens()
        setPinLocked(false)
        setPinInput('')
        setPinError('')
        setSession(null)
      }
    }
    document.addEventListener('visibilitychange', checkExpiry)
    const timer = window.setInterval(checkExpiry, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', checkExpiry)
      window.clearInterval(timer)
    }
  }, [session])

  // Load workspace bootstrap data after login
  const loadWorkspace = useCallback(async (preferredSiteId?: string | null) => {
    if (!session) return
    try {
      const [sitesRes, wtRes, settingsRes, membersRes, archivedRes] = await Promise.all([
        apiFetch<{ sites: SiteItem[] }>('/sites'),
        apiFetch<{ work_types: ApiWorkType[] }>('/work-types'),
        apiFetch<{ settings: ApiOrgSettings }>('/org/settings'),
        apiFetch<{ members: ApiMember[]; pending_invites: ApiInvite[] }>('/org/members'),
        apiFetch<{ workers: ApiWorker[] }>('/workers?status=archived').catch(() => ({ workers: [] })),
      ])
      setSites(sitesRes.sites)
      setWorkTypes(wtRes.work_types)
      setOrgSettings(settingsRes.settings)
      setMembers(membersRes.members)
      setInvites(membersRes.pending_invites)
      setArchivedWorkers(archivedRes.workers ?? [])
      const nextSite = preferredSiteId && sitesRes.sites.some(s => s.id === preferredSiteId)
        ? preferredSiteId
        : sitesRes.sites[0]?.id ?? null
      setActiveSiteId(nextSite)
      setSyncState('synced')
    } catch (err: any) {
      setSyncState('problem')
      showToast(err?.message ?? 'Failed to load workspace', 'err')
    } finally {
      setWorkspaceReady(true)
    }
  }, [session])

  // Load site-scoped live workers, attendance, trend, work logs, txns, settlements
  const loadSiteData = useCallback(async (siteId: string, targetDay: string) => {
    if (!session) return
    setDataLoading(true)
    try {
      const bounds = monthBoundsOf(targetDay)
      const promises: Promise<any>[] = [
        apiFetch<{ workers: ApiWorker[] }>(`/workers?site=${encodeURIComponent(siteId)}`),
        apiFetch<{ entries: Array<{ worker_id: string; units: number }>; is_locked: boolean }>(`/attendance?site=${encodeURIComponent(siteId)}&date=${targetDay}`),
        apiFetch<{ work_logs: ApiWorkLog[] }>(`/worklogs?site=${encodeURIComponent(siteId)}`),
        apiFetch<{ muster_roll?: { rows: any[] }; rows?: any[] }>('/reports/muster-roll', {
          method: 'POST',
          body: { site_id: siteId, period_start: bounds.start, period_end: bounds.end },
        }).catch(() => ({ rows: [] })),
      ]
      if (session.permissions.canViewRatesAndBalances) {
        promises.push(apiFetch<{ transactions: ApiTxn[] }>('/transactions'))
      }
      if (session.permissions.canManageSettlements) {
        promises.push(apiFetch<{ settlements: ApiSettlement[] }>('/settlements'))
      }

      const [wRes, aRes, wlRes, mRes, txRes, stRes] = await Promise.all(promises)
      setApiWorkers(wRes.workers ?? [])
      setDayLocked(Boolean(aRes.is_locked))

      // Populate monthly grid marks + today's exact marks
      const nextMap: Record<string, Record<string, number | null>> = {}
      const musterRows = mRes?.rows ?? mRes?.muster_roll?.rows ?? []
      for (const row of musterRows) {
        for (const [dKey, units] of Object.entries(row.days ?? {})) {
          if (!nextMap[dKey]) nextMap[dKey] = {}
          nextMap[dKey][row.worker_id] = Number(units)
        }
      }
      nextMap[targetDay] = {}
      for (const e of aRes.entries ?? []) {
        nextMap[targetDay][e.worker_id] = Number(e.units)
      }
      setMarksByDate(nextMap)

      // Build 7-day trend bar chart from real attendance data
      const trend: { label: string; units: number }[] = []
      for (let i = 6; i >= 0; i--) {
        const dKey = moveDay(targetDay, -i)
        const total = Object.values(nextMap[dKey] ?? {}).reduce<number>((sum, v) => sum + (v ?? 0), 0)
        const label = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${dKey}T12:00:00Z`))
        trend.push({ label, units: Number(total.toFixed(1)) })
      }
      setWeekTrend(trend)

      setWorkLogs(wlRes.work_logs ?? [])
      if (txRes?.transactions) setTxns(txRes.transactions)
      if (stRes?.settlements) setSettlements(stRes.settlements)
      setSyncState('synced')
    } catch (err: any) {
      setSyncState('problem')
      showToast(err?.message ?? 'Could not refresh data', 'err')
    } finally {
      setDataLoading(false)
      setSiteDataReady(true)
    }
  }, [session])

  useEffect(() => {
    if (session) {
      setWorkspaceReady(false)
      setSiteDataReady(false)
      void loadWorkspace()
    }
  }, [session, loadWorkspace])

  useEffect(() => {
    if (session && activeSiteId) {
      setSiteDataReady(false)
      void loadSiteData(activeSiteId, day)
    }
  }, [session, activeSiteId, day, loadSiteData])

  const activeSiteIdx = Math.max(0, sites.findIndex(s => s.id === activeSiteId))
  const activeSite = sites[activeSiteIdx] ?? null
  const workers = useMemo(() => {
    const dayMap = marksByDate[day] ?? {}
    return apiWorkers.map((w, idx) => mapApiWorker(w, idx, Object.hasOwn(dayMap, w.id) ? dayMap[w.id] : null))
  }, [apiWorkers, marksByDate, day])

  const wages = workers.reduce((sum, w) => sum + (w.monthly ? 0 : w.rate * (w.hazri ?? 0)), 0)
  const current = nav.find(item => item.id === view)
  const switchView = (next: View) => { setView(next); window.scrollTo(0, 0) }

  // Actions wired to real backend API
  const saveDayMarks = async (marks: Record<number, Hazri | null>) => {
    if (!activeSiteId) return
    const entries = Object.entries(marks)
      .filter(([, val]) => val !== null)
      .map(([idxStr, val]) => {
        const w = workers[Number(idxStr)]
        return w ? { worker_id: w.apiId, units: Number(val), ot_hours: 0 } : null
      })
      .filter(Boolean) as Array<{ worker_id: string; units: number; ot_hours: number }>

    if (entries.length === 0) return
    setSavingHazri(true)
    try {
      await apiFetch('/attendance/day', {
        method: 'PUT',
        body: { site_id: activeSiteId, work_date: day, entries },
      })
      showToast(en ? `Saved Hazri for ${entries.length} workers` : `${entries.length} मज़दूरों की हाज़री सेव हुई`)
      await loadSiteData(activeSiteId, day)
    } catch (err: any) {
      showToast(err?.message ?? 'Failed to save Hazri', 'err')
    } finally {
      setSavingHazri(false)
    }
  }

  const copyYesterdayFromApi = async () => {
    if (!activeSiteId) return
    try {
      const res = await apiFetch<{ copied?: number; count?: number }>('/attendance/copy', {
        method: 'POST',
        body: { site_id: activeSiteId, from_date: moveDay(day, -1), to_date: day },
      })
      const copied = res?.copied ?? res?.count
      if (copied === 0) {
        showToast(en ? 'No attendance found for yesterday to copy' : 'कल की कोई हाज़री नहीं मिली', 'err')
        return
      }
      showToast(en ? 'Copied yesterday’s Hazri' : 'कल की हाज़री कॉपी हो गई')
      await loadSiteData(activeSiteId, day)
    } catch (err: any) {
      showToast(err?.message ?? (en ? 'No yesterday attendance found' : 'कल की कोई हाज़री नहीं मिली'), 'err')
    }
  }

  const saveSingleEditor = async () => {
    if (editingIdx === null || draftMark === null) return
    await saveDayMarks({ [editingIdx]: draftMark })
    hazriDialog.current?.close()
  }

  const saveNewWorker = async (entry: NewWorker) => {
    if (!activeSiteId) {
      showToast(en ? 'Create a site first in More → Settings' : 'पहले "और" में एक साइट बनाएँ', 'err')
      return
    }
    try {
      await apiFetch('/workers', {
        method: 'POST',
        body: {
          name: entry.name,
          phone: entry.mobile,
          category: workerCategory,
          rate_type: workerCategory === 'staff' ? 'month' : 'day',
          rate_paise: rupeesToPaise(entry.rate),
          site_ids: [activeSiteId],
        },
      })
      workerDialog.current?.close()
      setWorkerCategory('labour')
      showToast(en ? `Added ${entry.name}` : `${entry.name} जुड़ गए`)
      await loadSiteData(activeSiteId, day)
    } catch (err: any) {
      if (err?.code === 'DUPLICATE_WORKER_PHONE') {
        showToast(err.message, 'err')
      } else {
        showToast(err?.message ?? 'Failed to add worker', 'err')
      }
    }
  }

  const loadArchivedWorkers = useCallback(async () => {
    if (!session) return
    try {
      const res = await apiFetch<{ workers: ApiWorker[] }>('/workers?status=archived')
      setArchivedWorkers(res.workers ?? [])
    } catch {
      // keep existing state on transient error
    }
  }, [session])

  const openEditWorker = (w: MappedWorker) => {
    setEditingWorker(w)
    setEditName(w.name[0])
    setEditPhone(w.mobile ?? '')
    setEditCategory(w.category)
    setEditRate(String(w.rate || ''))
    setEditRateType(w.rateType)
    setEditUpi(w.upiId ?? '')
    setEditNotes(w.notes ?? '')
    editWorkerDialog.current?.showModal()
  }

  const saveEditWorker = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingWorker || !editName.trim() || !editPhone.trim()) return
    const parsedRate = Number(editRate)
    if (!Number.isFinite(parsedRate) || parsedRate < 0) {
      showToast(en ? 'Enter a valid rate' : 'सही दर (₹) डालें', 'err')
      return
    }
    setSavingEdit(true)
    try {
      await apiFetch(`/workers/${editingWorker.apiId}`, {
        method: 'PATCH',
        body: {
          name: editName.trim(),
          phone: editPhone.trim(),
          category: editCategory,
          upi_id: editUpi.trim() || null,
          notes: editNotes.trim() || null,
        },
      })
      if (parsedRate !== editingWorker.rate || editRateType !== editingWorker.rateType) {
        await apiFetch(`/workers/${editingWorker.apiId}/rates`, {
          method: 'POST',
          body: {
            effective_from: todayIST(),
            rate_type: editRateType,
            amount_paise: rupeesToPaise(parsedRate),
          },
        })
      }
      editWorkerDialog.current?.close()
      setEditingWorker(null)
      showToast(en ? `Updated ${editName.trim()}` : `${editName.trim()} की जानकारी सेव हो गई`)
      if (activeSiteId) await loadSiteData(activeSiteId, day)
    } catch (err: any) {
      showToast(err?.message ?? (en ? 'Could not update worker' : 'जानकारी सेव नहीं हो पाई'), 'err')
    } finally {
      setSavingEdit(false)
    }
  }

  const archiveWorker = async (workerApiId: string, workerName: string) => {
    if (!activeSiteId) return
    if (!window.confirm(en ? `Archive ${workerName}?` : `${workerName} को आर्काइव करें?`)) return
    try {
      await apiFetch(`/workers/${workerApiId}`, { method: 'DELETE' })
      showToast(en ? `${workerName} archived` : `${workerName} आर्काइव हुए`)
      await Promise.all([loadSiteData(activeSiteId, day), loadArchivedWorkers()])
    } catch (err: any) {
      showToast(err?.message ?? 'Could not archive worker', 'err')
    }
  }

  const restoreWorker = async (workerApiId: string, workerName: string) => {
    try {
      await apiFetch(`/workers/${workerApiId}/restore`, { method: 'POST' })
      showToast(en ? `${workerName} restored` : `${workerName} वापस सक्रिय हो गए`)
      await Promise.all([
        loadArchivedWorkers(),
        activeSiteId ? loadSiteData(activeSiteId, day) : Promise.resolve(),
      ])
    } catch (err: any) {
      showToast(err?.message ?? (en ? 'Could not restore worker' : 'वापस जोड़ने में दिक्कत आई'), 'err')
    }
  }

  const saveCash = async () => {
    const val = Number(amount)
    const w = payWorkerIdx !== null ? workers[payWorkerIdx] : null
    if (!w || val <= 0) return
    setSavingCash(true)
    try {
      await apiFetch('/transactions', {
        method: 'POST',
        idempotencyKey: crypto.randomUUID(),
        body: {
          worker_id: w.apiId,
          site_id: activeSiteId,
          txn_date: payDate,
          type: transaction,
          amount_paise: rupeesToPaise(val),
          mode: payMode,
          note: payNote.trim() || undefined,
        },
      })
      cashDialog.current?.close()
      setAmount('')
      setPayNote('')
      setPayMode('cash')
      setPayWorkerIdx(null)
      showToast(en ? `Recorded ${money(val)} for ${t(w.name)}` : `${t(w.name)} — ${money(val)} दर्ज हुआ`)
      if (activeSiteId) await loadSiteData(activeSiteId, day)
    } catch (err: any) {
      showToast(err?.message ?? 'Failed to record payment', 'err')
    } finally {
      setSavingCash(false)
    }
  }

  const openEditTxn = (txn: ApiTxn) => {
    if (txn.type === 'opening' || txn.type === 'reversal') return
    const idx = workers.findIndex(w => w.apiId === txn.worker_id)
    setEditingTxn(txn)
    setEditTxnWorkerIdx(idx >= 0 ? idx : null)
    setEditTxnType(txn.type === 'advance' || txn.type === 'deduction' ? txn.type : 'payment')
    setEditTxnAmount(String(paiseToRupees(txn.amount_paise)))
    setEditTxnDate(txn.txn_date)
    setEditTxnMode(txn.mode === 'upi' || txn.mode === 'bank' ? txn.mode : 'cash')
    setEditTxnNote(txn.note ?? '')
    setEditTxnReason('')
    editTxnDialog.current?.showModal()
  }

  const saveEditTxn = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingTxn) return
    const w = editTxnWorkerIdx !== null ? workers[editTxnWorkerIdx] : null
    const val = Number(editTxnAmount)
    if (!w || !Number.isFinite(val) || val <= 0) return
    setSavingEditTxn(true)
    try {
      await apiFetch(`/transactions/${editingTxn.id}`, {
        method: 'PATCH',
        body: {
          worker_id: w.apiId,
          txn_date: editTxnDate,
          type: editTxnType,
          amount_paise: rupeesToPaise(val),
          mode: editTxnMode,
          note: editTxnNote.trim() || null,
          reason: editTxnReason.trim() || undefined,
        },
      })
      editTxnDialog.current?.close()
      setEditingTxn(null)
      showToast(en ? `Updated entry for ${t(w.name)} (${money(val)})` : `${t(w.name)} — ${money(val)} की एंट्री सुधर गई`)
      if (activeSiteId) await loadSiteData(activeSiteId, day)
    } catch (err: any) {
      showToast(err?.message ?? (en ? 'Failed to update entry' : 'एंट्री बदलने में दिक्कत आई'), 'err')
    } finally {
      setSavingEditTxn(false)
    }
  }

  const reverseTxn = async (txnId: string, reason: string) => {
    try {
      await apiFetch(`/transactions/${txnId}/reverse`, { method: 'POST', body: { reason } })
      showToast(en ? 'Entry reversed cleanly' : 'एंट्री रिवर्स हो गई')
      if (activeSiteId) await loadSiteData(activeSiteId, day)
    } catch (err: any) {
      showToast(err?.message ?? 'Failed to reverse', 'err')
    }
  }

  const addWorkLog = async (payload: { worker_id: string; work_type_id: string; work_date: string; quantity: number; unit: string; counts_for_pay: boolean; note?: string }) => {
    if (!activeSiteId) return
    try {
      await apiFetch('/worklogs', { method: 'POST', body: { ...payload, site_id: activeSiteId } })
      showToast(en ? 'Work logged' : 'काम दर्ज हुआ')
      await loadSiteData(activeSiteId, day)
    } catch (err: any) {
      showToast(err?.message ?? 'Could not log work', 'err')
    }
  }

  const handleLogout = async () => {
    try { await apiFetch('/auth/logout', { method: 'POST' }) } catch {}
    clearTokens()
    setPinLocked(false)
    setPinInput('')
    setPinError('')
    setSession(null)
    setSites([])
    setActiveSiteId(null)
    setApiWorkers([])
    setArchivedWorkers([])
    setTxns([])
    setWorkLogs([])
    setSettlements([])
    setWorkspaceReady(false)
    setSiteDataReady(false)
  }

  if (authLoading) {
    return (
      <div data-theme={dark ? 'dark' : 'light'}>
        <BootBlueprintLoader en={en} />
      </div>
    )
  }

  if (!session) {
    return (
      <div data-theme={dark ? 'dark' : 'light'}>
        <AuthGate en={en} onToggleLang={() => setEn(!en)} onAuthenticated={s => setSession(s)} />
      </div>
    )
  }

  if (pinLocked) {
    const legacyLocalPin = localStorage.getItem('hz_app_pin')
    const unlockApp = async (overridePin?: string) => {
      const code = overridePin ?? pinInput
      if (!/^\d{4}$/.test(code)) {
        setPinError(t(['4 अंकों का PIN डालें', 'Enter a 4-digit m-PIN']))
        return
      }
      setPinError('')
      setPinChecking(true)
      try {
        if (session.hasAppPin) {
          await apiFetch('/me/pin/verify', { method: 'POST', body: { pin: code } })
          setPinLocked(false)
          setPinInput('')
        } else if (code === legacyLocalPin) {
          setPinLocked(false)
          setPinInput('')
        } else {
          setPinError(t(['गलत m-PIN', 'Wrong m-PIN']))
          setPinInput('')
        }
      } catch (err: any) {
        setPinInput('')
        if (err?.status === 401) {
          setPinError(t(['गलत m-PIN', 'Wrong m-PIN']))
        } else if (err?.status === 429) {
          setPinError(t(['बहुत ज़्यादा कोशिशें — 1 मिनट बाद कोशिश करें', 'Too many tries — wait 1 minute']))
        } else {
          setPinError(err?.message ?? t(['जाँच नहीं हो पाई', 'Could not verify m-PIN']))
        }
      } finally {
        setPinChecking(false)
      }
    }
    const pushDigit = (d: string) => {
      if (pinChecking || pinInput.length >= 4) return
      const next = `${pinInput}${d}`
      setPinInput(next)
      setPinError('')
      if (next.length === 4) {
        void unlockApp(next)
      }
    }
    const popDigit = () => {
      if (pinChecking) return
      setPinInput(p => p.slice(0, -1))
      setPinError('')
    }
    return (
      <div data-theme={dark ? 'dark' : 'light'} className="grid min-h-screen place-items-center bg-navy p-4 text-white">
        <div
          role="dialog"
          aria-label={t(['4-अंक m-PIN लॉक', '4-digit m-PIN lock'])}
          className="w-full max-w-xs space-y-5 rounded-3xl bg-surface p-6 text-center text-ink shadow-card"
        >
          <div className="space-y-1">
            <h1 className="text-xl font-extrabold text-primary">{t(['4-अंक m-PIN डालें', 'Enter 4-digit m-PIN'])}</h1>
            <p className="text-xs text-muted">{session.user.name} · {session.orgName}</p>
          </div>

          {/* 4-dot visual PIN indicator (NO type="password" input so Google never shows Save Password popup!) */}
          <div className="flex justify-center gap-3.5 py-1" aria-live="polite" aria-label={`${pinInput.length} of 4 digits entered`}>
            {[0, 1, 2, 3].map(i => {
              const filled = i < pinInput.length
              return (
                <span
                  key={i}
                  className={`size-4 rounded-full border-2 transition-all duration-150 ${
                    filled ? 'scale-110 border-navy bg-navy' : 'border-line bg-paper'
                  }`}
                />
              )
            })}
          </div>

          {/* Hidden-free keyboard capture using type="text" (ignored by password managers) */}
          <input
            type="text"
            name="hz_pin_code"
            inputMode="numeric"
            autoComplete="off"
            data-lpignore="true"
            data-1p-ignore="true"
            aria-hidden="true"
            tabIndex={-1}
            value={pinInput}
            onChange={e => {
              const cleaned = e.target.value.replace(/\D/g, '').slice(0, 4)
              setPinInput(cleaned)
              setPinError('')
              if (cleaned.length === 4) void unlockApp(cleaned)
            }}
            className="sr-only"
          />

          {pinError && <p role="alert" className="text-sm font-semibold text-due">{pinError}</p>}

          {/* Touch-friendly numeric keypad (instant banking-style unlock on 4th digit) */}
          <div className="grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => (
              <button
                key={d}
                type="button"
                disabled={pinChecking}
                onClick={() => pushDigit(d)}
                className="min-h-13 rounded-2xl border border-line bg-paper text-xl font-extrabold text-primary transition hover:bg-soft active:scale-95 disabled:opacity-50"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              disabled={pinChecking || pinInput.length === 0}
              onClick={() => { setPinInput(''); setPinError('') }}
              className="min-h-13 rounded-2xl border border-line bg-surface text-xs font-bold text-muted transition hover:bg-soft active:scale-95 disabled:opacity-40"
            >
              {t(['साफ़', 'Clear'])}
            </button>
            <button
              type="button"
              disabled={pinChecking}
              onClick={() => pushDigit('0')}
              className="min-h-13 rounded-2xl border border-line bg-paper text-xl font-extrabold text-primary transition hover:bg-soft active:scale-95 disabled:opacity-50"
            >
              0
            </button>
            <button
              type="button"
              disabled={pinChecking || pinInput.length === 0}
              onClick={popDigit}
              aria-label={t(['अंक मिटाएँ', 'Delete digit'])}
              className="min-h-13 rounded-2xl border border-line bg-surface text-lg font-bold text-primary transition hover:bg-soft active:scale-95 disabled:opacity-40"
            >
              ⌫
            </button>
          </div>

          {pinChecking && (
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-primary">
              <ActionSpinner />
              <span>{t(['जाँच हो रही है…', 'Checking…'])}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (!session.hasAppPin) {
                localStorage.removeItem('hz_app_pin')
                setPinLocked(false)
                setPinInput('')
              } else {
                void handleLogout()
              }
            }}
            className="text-xs font-semibold text-muted underline"
          >
            {session.hasAppPin
              ? t(['PIN भूल गए? लॉग आउट करें', 'Forgot m-PIN? Sign out'])
              : t(['PIN हटाएँ', 'Reset device PIN'])}
          </button>
        </div>
      </div>
    )
  }

  const getMark = (dateKey: string, workerIdx: number) => {
    const w = workers[workerIdx]
    if (!w) return null
    const dMap = marksByDate[dateKey]
    return dMap && Object.hasOwn(dMap, w.apiId) ? dMap[w.apiId] : null
  }

  return (
    <div data-theme={dark ? 'dark' : 'light'} className="min-h-screen bg-paper font-sans text-ink">
      <TopApiBar active={apiBusy} />
      {/* GL-4: Clean 6-item SINGLE-LINE Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-line px-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-navy text-white"><Icon name="book" size={20} /></span>
          <div className="min-w-0">
            <div className="text-lg leading-tight font-extrabold tracking-tight text-primary">HazriBook<span className="text-safety">.</span></div>
            <p className="truncate text-[11px] text-muted">{session.orgName}</p>
          </div>
        </div>
        <div className="px-3 pt-4">
          <nav aria-label={t(['मुख्य मेनू', 'Main navigation'])} className="space-y-1">
            {sidebarNav.map(item => {
              const active = view === item.id || (item.id === 'attendance' && view === 'work') || (item.id === 'payments' && view === 'settlement')
              return (
                <button
                  key={item.id}
                  onClick={() => switchView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-bold whitespace-nowrap ${
                    active ? 'bg-soft text-primary' : 'text-muted hover:bg-paper hover:text-primary'
                  }`}
                >
                  {active && <span className="absolute inset-y-2.5 left-0 w-1 rounded-full bg-safety" />}
                  <Icon name={item.icon} size={20} />
                  <span>{t(item.text)}</span>
                </button>
              )
            })}
          </nav>
        </div>
        <div className="mt-auto space-y-1 border-t border-line p-3">
          <button onClick={() => setDark(!dark)} aria-pressed={dark} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-primary hover:bg-soft">
            <Icon name={dark ? 'sun' : 'moon'} size={18} />
            <span>{t(dark ? ['लाइट मोड', 'Light mode'] : ['डार्क मोड', 'Dark mode'])}</span>
          </button>
        </div>
      </aside>

      <div className="lg:pl-56">
        {/* GL-5: Compact Header with Site Chip + Sync Dot + 44px HI|EN + Avatar Menu */}
        <header className="sticky top-0 z-20 border-b border-line bg-surface">
          <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-2 px-3 sm:h-16 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <div className="hidden items-center gap-2 text-sm text-muted lg:flex">
                <span className="truncate max-w-[180px]">{session.orgName}</span>
                <Icon name="next" size={14} />
                <span className="font-bold text-primary">{t(current?.text ?? ['होम', 'Home'])}</span>
              </div>
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-navy text-white lg:hidden"><Icon name="book" size={19} /></span>
              {sites.length > 0 && (
                <label className="flex min-h-11 min-w-0 max-w-[148px] items-center gap-1 rounded-xl border border-line bg-paper pl-2 pr-1 text-primary sm:max-w-[240px] sm:pl-2.5">
                  <Icon name="pin" size={15} />
                  <select
                    aria-label={t(['साइट चुनें', 'Select site'])}
                    value={activeSiteId ?? ''}
                    onChange={e => setActiveSiteId(e.target.value)}
                    className="min-h-10 w-full min-w-0 truncate !border-0 !bg-transparent !py-0 !pl-0 !pr-4 text-xs font-bold text-primary hover:!bg-transparent sm:text-sm"
                  >
                    {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </label>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {/* Sync Dot Button (GL-5) */}
              <button
                type="button"
                onClick={() => outboxDialog.current?.showModal()}
                aria-label={t(['सिंक स्थिति', 'Sync status'])}
                className="relative grid size-11 place-items-center rounded-xl border border-line bg-paper hover:bg-soft"
              >
                <span className={`size-2.5 rounded-full ${!online || syncState === 'problem' ? 'bg-due' : outboxCount > 0 || syncState === 'waiting' ? 'bg-warning' : 'bg-credit'}`} />
                {outboxCount > 0 && (
                  <span className="absolute -top-1 -right-1 grid min-w-4 h-4 place-items-center rounded-full bg-warning px-1 text-[10px] font-black text-[#1e1206]">
                    {outboxCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => setLang(!en)}
                aria-label={en ? 'Switch to Hindi' : 'Switch to English'}
                className="flex min-h-11 items-center rounded-xl border border-line p-0.5 text-xs font-extrabold text-muted"
              >
                <span className={`grid h-9 min-w-8 place-items-center rounded-lg px-1.5 ${!en ? 'bg-navy text-white' : ''}`}>HI</span>
                <span className={`grid h-9 min-w-8 place-items-center rounded-lg px-1.5 ${en ? 'bg-navy text-white' : ''}`}>EN</span>
              </button>

              <button
                type="button"
                onClick={() => switchView('more')}
                aria-label={`${session.user.name} (${session.role})`}
                className="grid size-11 place-items-center rounded-full bg-[#f6e9da] text-xs font-extrabold text-[#684422]"
                title={`${session.user.name} (${session.role})`}
              >
                {session.user.name.slice(0, 2).toUpperCase()}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1200px] px-4 pt-3 pb-24 sm:px-6 sm:pt-5 lg:pb-10">
          {!online && <div className="mb-3"><Offline en={en} /></div>}

          {/* GL-4 / WR-3: Contextual Sub-Tabs inside Hazri (Daily | Month | Kaam) */}
          {(view === 'attendance' || view === 'work') && (
            <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl bg-soft p-1" role="tablist" aria-label="Hazri sections">
              <button
                type="button" role="tab" aria-selected={view === 'attendance' && hazriMode === 'daily'}
                onClick={() => { setHazriMode('daily'); switchView('attendance') }}
                className={`min-h-11 rounded-lg text-sm font-bold transition ${view === 'attendance' && hazriMode === 'daily' ? 'bg-surface text-primary shadow-card' : 'text-muted hover:text-primary'}`}
              >{t(['दैनिक', 'Daily'])}</button>
              <button
                type="button" role="tab" aria-selected={view === 'attendance' && hazriMode === 'month'}
                onClick={() => { setHazriMode('month'); switchView('attendance') }}
                className={`min-h-11 rounded-lg text-sm font-bold transition ${view === 'attendance' && hazriMode === 'month' ? 'bg-surface text-primary shadow-card' : 'text-muted hover:text-primary'}`}
              >{t(['महीना', 'Month'])}</button>
              <button
                type="button" role="tab" aria-selected={view === 'work'}
                onClick={() => switchView('work')}
                className={`min-h-11 rounded-lg text-sm font-bold transition ${view === 'work' ? 'bg-surface text-primary shadow-card' : 'text-muted hover:text-primary'}`}
              >{t(['काम', 'Work'])}</button>
            </div>
          )}

          {/* GL-4: Contextual Sub-Tabs inside Paisa (Ledger | Settlement | Baaki) */}
          {(view === 'payments' || view === 'settlement') && (
            <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl bg-soft p-1" role="tablist" aria-label="Paisa sections">
              <button
                type="button" role="tab" aria-selected={view === 'payments'}
                onClick={() => switchView('payments')}
                className={`min-h-11 rounded-lg text-sm font-bold transition ${view === 'payments' ? 'bg-surface text-primary shadow-card' : 'text-muted hover:text-primary'}`}
              >{t(['खाता', 'Ledger'])}</button>
              <button
                type="button" role="tab" aria-selected={view === 'settlement'}
                onClick={() => switchView('settlement')}
                className={`min-h-11 rounded-lg text-sm font-bold transition ${view === 'settlement' ? 'bg-surface text-primary shadow-card' : 'text-muted hover:text-primary'}`}
              >{t(['हिसाब बंद', 'Settlement'])}</button>
              <button
                type="button" role="tab" aria-selected={false}
                onClick={() => { setReportInitialTab('baaki'); switchView('reports') }}
                className="min-h-11 rounded-lg text-sm font-bold text-muted transition hover:text-primary"
              >{t(['बाकी', 'Baaki'])}</button>
            </div>
          )}

          {!workspaceReady && view !== 'more' ? (
            <HomeSkeletonLoader en={en} />
          ) : sites.length === 0 && view !== 'more' ? (
            <div className={`${card} mx-auto max-w-lg space-y-4 p-8 text-center`}>
              <h1 className="text-2xl font-extrabold text-primary">{t(['पहली साइट बनाएँ', 'Create your first site'])}</h1>
              <p className="text-sm text-muted">{t(['हाज़री और मज़दूर जोड़ने के लिए पहले एक साइट बनाएँ।', 'Add a construction site to start tracking workers and Hazri.'])}</p>
              <Action onClick={() => switchView('more')}>{t(['सेटिंग्स में साइट बनाएँ', 'Go to Settings → Add Site'])}</Action>
            </div>
          ) : view === 'overview' ? (
            <HomeDashboard
              en={en}
              businessName={session.orgName}
              siteName={activeSite?.name ?? ''}
              site={activeSiteIdx}
              day={day}
              todayISO={todayIST()}
              workers={workers}
              wages={wages}
              weekTrend={weekTrend}
              loading={!siteDataReady || dataLoading}
              sync={syncState}
              onRetry={() => activeSiteId && void loadSiteData(activeSiteId, day)}
              onMarkHazri={() => switchView('attendance')}
              onPay={idx => { setPayWorkerIdx(idx ?? null); setAmount(''); setTransaction('payment'); setPayMode('cash'); setPayNote(''); setPayDate(todayIST()); cashDialog.current?.showModal() }}
              onAddWorker={() => { setWorkerCategory('labour'); setWorkerFormKey(k => k + 1); workerDialog.current?.showModal() }}
              onOpenReports={() => { setReportInitialTab(undefined); switchView('reports') }}
              onOpenWork={() => switchView('work')}
              onOpenWorker={idx => { setPayWorkerIdx(idx); setAmount(''); setTransaction('payment'); cashDialog.current?.showModal() }}
              onOpenWorkers={dueOnly => { setWorkerFilterSeed(dueOnly ? 'due' : 'all'); switchView('workers') }}
            />
          ) : view === 'attendance' ? (
            !siteDataReady ? (
              <HazriStampLoader en={en} label={['हाज़री रजिस्टर लोड हो रहा है…', 'Loading attendance register…']} />
            ) : (
            <InlineHazriSheet
              en={en}
              siteName={activeSite?.name ?? ''}
              day={day}
              onDay={setDay}
              workers={workers}
              getMark={getMark}
              saving={savingHazri}
              isLocked={dayLocked}
              initialMode={hazriMode}
              onDirtyChange={setHazriDirtyCount}
              onSaveDay={saveDayMarks}
              onCopyYesterday={copyYesterdayFromApi}
              onOpenDetail={idx => { setEditingIdx(idx); setDraftMark(getMark(day, idx)); hazriDialog.current?.showModal() }}
            />
            )
          ) : view === 'workers' ? (
            <WorkersSection
              en={en}
              workers={workers}
              siteName={activeSite?.name ?? ''}
              initialBalFilter={workerFilterSeed}
              loading={!siteDataReady || dataLoading}
              canAdd={session.permissions.canAddWorker}
              canViewMoney={session.permissions.canViewRatesAndBalances}
              canPay={session.permissions.canRecordMoney}
              onAddWorker={() => { setWorkerCategory('labour'); setWorkerFormKey(k => k + 1); workerDialog.current?.showModal() }}
              onEditWorker={openEditWorker}
              onPay={idx => { setPayWorkerIdx(idx); setAmount(''); setTransaction('payment'); setPayMode('cash'); setPayNote(''); setPayDate(todayIST()); cashDialog.current?.showModal() }}
              onOpenReport={apiId => { setReportWorkerApiId(apiId); switchView('reports') }}
              onArchiveWorker={archiveWorker}
            />
          ) : view === 'work' ? (
            <WorkSection
              en={en}
              workers={workers}
              workTypes={workTypes}
              entries={workLogs}
              day={day}
              loading={!siteDataReady || dataLoading}
              onAdd={addWorkLog}
            />
          ) : view === 'payments' ? (
            <PaisaSection
              en={en}
              workers={workers}
              txns={txns}
              loading={!siteDataReady || dataLoading}
              canRecord={session.permissions.canRecordMoney}
              onOpenKeypad={idx => { setPayWorkerIdx(idx); setAmount(''); setTransaction('payment'); setPayMode('cash'); setPayNote(''); setPayDate(todayIST()); cashDialog.current?.showModal() }}
              onEditTxn={openEditTxn}
              onReverse={reverseTxn}
            />
          ) : view === 'settlement' ? (
            <SettlementSection
              en={en}
              day={day}
              siteId={activeSiteId}
              settlements={settlements}
              canReopen={session.permissions.canEditLockedEntries}
              onPreview={async (period_start, period_end, site_id) => {
                const res = await apiFetch<{ lines: any[] }>('/settlements/preview', {
                  method: 'POST',
                  body: { period_start, period_end, site_id },
                })
                return res.lines
              }}
              onClosePeriod={async (period_start, period_end, site_id) => {
                const created = await apiFetch<{ settlement: ApiSettlement }>('/settlements', {
                  method: 'POST',
                  body: { period_start, period_end, site_id },
                })
                await apiFetch(`/settlements/${created.settlement.id}/close`, {
                  method: 'POST',
                  body: { mark_all_paid: false, mode: 'cash' },
                })
                showToast(en ? 'Settlement closed & locked' : 'अवधि बंद और लॉक हो गई')
                if (activeSiteId) await loadSiteData(activeSiteId, day)
              }}
              onPayAndClose={async (period_start, period_end, mode, site_id) => {
                const created = await apiFetch<{ settlement: ApiSettlement }>('/settlements', {
                  method: 'POST',
                  body: { period_start, period_end, site_id },
                })
                await apiFetch(`/settlements/${created.settlement.id}/close`, {
                  method: 'POST',
                  body: { mark_all_paid: true, mode },
                })
                showToast(en ? 'All paid, settlement closed & locked' : 'सभी भुगतान दर्ज, हिसाब बंद और लॉक हो गया')
                if (activeSiteId) await loadSiteData(activeSiteId, day)
              }}
              onReopen={async (settlementId, reason) => {
                await apiFetch(`/settlements/${settlementId}/reopen`, {
                  method: 'POST',
                  body: { reason },
                })
                showToast(en ? 'Settlement reopened' : 'सेटलमेंट दोबारा खुल गया')
                if (activeSiteId) await loadSiteData(activeSiteId, day)
              }}
            />
          ) : view === 'reports' ? (
            <section className="space-y-4">
              <h1 className="text-[26px] font-extrabold text-primary print:hidden"><Bilingual text={['रिपोर्ट', 'Reports']} en={en} inline /></h1>
              <PdfTemplates
                en={en}
                orgName={session.orgName}
                siteId={activeSiteId ?? undefined}
                siteName={activeSite?.name}
                day={day}
                workers={workers}
                txns={txns}
                initialWorkerApiId={reportWorkerApiId}
                initialTab={reportInitialTab}
              />
            </section>
          ) : (
            <MoreSection
              en={en}
              dark={dark}
              userName={session.user.name}
              userPhone={session.user.phone_e164 ?? session.user.email ?? ''}
              orgName={session.orgName}
              role={session.role}
              sites={sites}
              settings={orgSettings}
              members={members}
              invites={invites}
              archivedWorkers={archivedWorkers}
              canManage={session.permissions.canManageUsersAndSites}
              canRestore={session.permissions.canSoftDelete}
              canViewMoney={session.permissions.canViewRatesAndBalances}
              onToggleDark={() => setDark(!dark)}
              onToggleLang={() => setLang(!en)}
              onOpenReports={() => { setReportInitialTab(undefined); switchView('reports') }}
              onOpenSettlement={() => switchView('settlement')}
              onOpenWork={() => switchView('work')}
              onCreateInvite={async (role, site_ids) => {
                const res = await apiFetch<{ invite: ApiInvite; whatsapp_message: string }>('/org/members/invite', {
                  method: 'POST',
                  body: { role, site_ids },
                })
                setInvites(old => [res.invite, ...old])
                showToast(en ? `Invite code ${res.invite.code} created` : `कोड ${res.invite.code} तैयार है`)
                return { code: res.invite.code, whatsapp_message: res.whatsapp_message }
              }}
              onSaveSettings={async patch => {
                const res = await apiFetch<{ settings: ApiOrgSettings }>('/org/settings', { method: 'PATCH', body: patch })
                setOrgSettings(res.settings)
                showToast(en ? 'Settings saved' : 'नियम सेव हो गए')
              }}
              onCreateSite={async (name, address) => {
                const res = await apiFetch<{ site: SiteItem }>('/sites', { method: 'POST', body: { name, address } })
                showToast(en ? `Site "${res.site.name}" added` : `"${res.site.name}" जुड़ गई`)
                await loadWorkspace(res.site.id)
              }}
              onRestoreWorker={restoreWorker}
              onRefreshArchived={loadArchivedWorkers}
              hasAppPin={Boolean(session.hasAppPin)}
              onSetAppPin={async pin => {
                await apiFetch('/me/pin', { method: 'PUT', body: { pin } })
                localStorage.removeItem('hz_app_pin')
                setSession(prev => prev ? { ...prev, hasAppPin: true } : prev)
                showToast(en ? 'm-PIN saved & synced across devices' : 'm-PIN सेव और सभी डिवाइस पर सिंक हो गया')
              }}
              onClearAppPin={async () => {
                await apiFetch('/me/pin', { method: 'DELETE' })
                localStorage.removeItem('hz_app_pin')
                setSession(prev => prev ? { ...prev, hasAppPin: false } : prev)
                showToast(en ? 'm-PIN turned off' : 'm-PIN बंद हो गया')
              }}
              appInstalled={pwa.installed}
              canInstallApp={pwa.canPrompt || pwa.isIOS}
              onInstallApp={() => void pwa.triggerInstall()}
              onLogout={() => void handleLogout()}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav (HZ-2: hidden while Hazri dirty save bar takes its place!) */}
      <nav aria-label={t(['मुख्य मेनू', 'Main navigation'])} className={`fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 gap-0.5 border-t border-line bg-surface px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:hidden ${view === 'attendance' && hazriDirtyCount > 0 ? 'hidden' : ''}`}>
        {sidebarNav.filter(item => item.id !== 'reports').map(item => {
          const active = view === item.id || (item.id === 'attendance' && view === 'work') || (item.id === 'payments' && view === 'settlement') || (item.id === 'more' && view === 'reports')
          return (
            <button key={item.id} onClick={() => switchView(item.id)} aria-current={active ? 'page' : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-center text-xs leading-tight font-bold ${active ? 'bg-soft text-primary' : 'text-muted hover:bg-paper'}`}>
              <Icon name={item.icon} size={20} />
              <span>{t(item.text)}</span>
            </button>
          )
        })}
      </nav>

      {/* GL-5: Sync & Outbox Status Dialog */}
      <dialog ref={outboxDialog} className={`${card} fixed inset-x-0 bottom-0 mx-auto max-h-[calc(100%-1rem)] w-full max-w-sm space-y-3 overflow-auto rounded-b-none p-5 text-ink backdrop:bg-[#0b1a2c]/60 sm:inset-y-0 sm:m-auto sm:rounded-xl`}>
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-extrabold text-primary">{t(['सिंक और डेटा स्थिति', 'Sync & Offline Queue'])}</h2>
          <button className={iconButton} onClick={() => outboxDialog.current?.close()} aria-label={t(['बंद करें', 'Close'])}><Icon name="x" /></button>
        </div>
        <div className="space-y-2 rounded-xl bg-paper p-3 text-sm">
          <div className="flex justify-between"><span className="text-muted">{t(['कनेक्शन', 'Network'])}</span><strong className={online ? 'text-credit' : 'text-due'}>{online ? t(['ऑनलाइन', 'Online']) : t(['ऑफ़लाइन', 'Offline'])}</strong></div>
          <div className="flex justify-between"><span className="text-muted">{t(['बाकी सिंक बदलाव', 'Pending offline ops'])}</span><strong className="tabular-nums">{outboxCount}</strong></div>
        </div>
        <Action onClick={async () => {
          const r = await flushOutbox().catch(() => ({ synced: 0, rejected: 0 }))
          setOutboxCount(getOutbox().length)
          if (activeSiteId) await loadSiteData(activeSiteId, day)
          outboxDialog.current?.close()
          showToast(en ? `Synced (${r.synced} queued)` : `सिंक पूरा (${r.synced} बदलाव)`)
        }}>{t(['अभी सिंक करें', 'Sync now'])}</Action>
      </dialog>

      {/* Live Toast Notification */}
      {toast && (
        <div role="status" className={`fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-xl px-4 py-3 text-center text-sm font-bold text-white shadow-card lg:bottom-8 ${toast.tone === 'err' ? 'bg-due' : 'bg-navy'}`}>
          {toast.text}
        </div>
      )}

      {/* Single Worker Hazri Detail Dialog */}
      <dialog ref={hazriDialog} onClose={() => setEditingIdx(null)} className={`${card} fixed inset-x-0 bottom-0 mx-auto max-h-[calc(100%-1rem)] w-full max-w-md overflow-auto rounded-b-none p-5 text-ink backdrop:bg-[#0b1a2c]/60 sm:inset-y-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-xl`}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[22px] font-semibold text-primary"><Bilingual text={['हाज़री लगाएँ', 'Mark Hazri']} en={en} /></h2>
            {editingIdx !== null && workers[editingIdx] && <p className="mt-1 text-base text-muted">{t(workers[editingIdx].name)} · {t(dateCopy(day))}</p>}
          </div>
          <button className={iconButton} onClick={() => hazriDialog.current?.close()} aria-label={t(['बंद करें', 'Close'])}><Icon name="x" /></button>
        </div>
        <div className="mt-5"><HazriChips key={editingIdx} en={en} value={draftMark} onChange={setDraftMark} /></div>
        <div className="mt-6"><Action disabled={draftMark === null || savingHazri} onClick={() => void saveSingleEditor()}><Bilingual text={['हाज़री सेव करें', 'Save Hazri']} en={en} secondary="text-inherit" /></Action></div>
      </dialog>

      {/* PA-5: Money / Ledger Keypad Dialog (Searchable Worker Picker + 4 Full-Name Type Chips + Date & Mode Chips) */}
      <dialog ref={cashDialog} className={`${card} fixed inset-x-0 bottom-0 mx-auto max-h-[calc(100%-1rem)] w-full max-w-md space-y-3 overflow-auto rounded-b-none p-4 text-ink backdrop:bg-[#0b1a2c]/60 sm:inset-y-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-xl`}>
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-xl font-extrabold text-primary">{t(['रकम दर्ज करें', 'Record amount'])}</h2>
          <button className={iconButton} onClick={() => cashDialog.current?.close()} aria-label={t(['बंद करें', 'Close'])}><Icon name="x" /></button>
        </div>

        {/* Clean single-row Worker Select trigger (opens dedicated Searchable Picker popup!) */}
        <button
          type="button"
          onClick={() => { setPickerTarget('cash'); setPayWorkerSearch(''); workerPickerDialog.current?.showModal() }}
          className="flex min-h-14 w-full items-center justify-between gap-2.5 rounded-xl border-[1.5px] border-line bg-paper px-3 py-2 text-left transition hover:border-navy hover:bg-soft"
        >
          {payWorkerIdx !== null && workers[payWorkerIdx] ? (
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <Avatar initials={workers[payWorkerIdx].initials} role={workers[payWorkerIdx].role} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-extrabold text-ink">{t(workers[payWorkerIdx].name)}</div>
                <div className="truncate text-xs text-muted">{t(roles[workers[payWorkerIdx].role])}</div>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <div className={`text-sm font-extrabold ${workers[payWorkerIdx].balance > 0 ? 'text-due' : workers[payWorkerIdx].balance < 0 ? 'text-credit' : 'text-settled'}`}>
                  {money(Math.abs(workers[payWorkerIdx].balance))}
                </div>
                <div className="text-[10px] font-bold text-muted">
                  {workers[payWorkerIdx].balance > 0 ? t(['देना है', 'Dena hai']) : workers[payWorkerIdx].balance < 0 ? t(['लेना है', 'Lena hai']) : t(['चुकता', 'Settled'])}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-full border border-dashed border-muted/60 bg-surface text-base font-bold text-muted">?</span>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-primary">{t(['मज़दूर चुनें', 'Select worker'])}</div>
                <div className="text-xs text-muted">{t(['सूची खोलने के लिए टैप करें', 'Tap to search & choose'])}</div>
              </div>
            </div>
          )}
          <Icon name="down" size={18} />
        </button>

        {/* 3 clean full-name type chips (Payment, Advance, Deduction) */}
        <div role="group" className="grid grid-cols-3 gap-1.5">
          {(['payment', 'advance', 'deduction'] as const).map(mode => (
            <button
              key={mode}
              type="button"
              onClick={() => setTransaction(mode)}
              aria-pressed={transaction === mode}
              className={`min-h-11 rounded-xl border px-2 text-xs font-extrabold transition ${
                mode === transaction ? 'border-navy bg-navy text-white' : 'border-line bg-surface text-primary hover:bg-soft'
              }`}
            >
              {t(mode === 'payment' ? ['भुगतान', 'Payment'] : mode === 'advance' ? ['पेशगी', 'Advance'] : ['कटौती', 'Deduction'])}
            </button>
          ))}
        </div>

        {/* Clean stacked Date + Mode rows */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            {([
              [todayIST(), ['आज', 'Today']],
              [moveDay(todayIST(), -1), ['कल', 'Yesterday']],
            ] as const).map(([dt, lbl]) => (
              <button key={dt} type="button" onClick={() => setPayDate(dt)} className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-bold ${payDate === dt ? 'border-navy bg-navy text-white' : 'border-line bg-paper text-primary'}`}>
                {t(lbl)}
              </button>
            ))}
            <input type="date" aria-label="Transaction date" value={payDate} onChange={e => e.target.value && setPayDate(e.target.value)} className="h-9 min-w-0 flex-1 rounded-full border border-line bg-paper px-3 text-xs font-bold text-primary" />
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-soft p-1">
            {(['cash', 'upi', 'bank'] as const).map(m => (
              <button key={m} type="button" onClick={() => setPayMode(m)} className={`min-h-9 rounded-lg text-xs font-extrabold uppercase transition ${payMode === m ? 'bg-navy text-white shadow-sm' : 'text-primary hover:bg-surface/60'}`}>
                {m}
              </button>
            ))}
          </div>
        </div>

        <input className={`${field} !min-h-10 text-sm`} placeholder={t(['नोट (वैकल्पिक)', 'Note (optional)'])} value={payNote} onChange={e => setPayNote(e.target.value)} />
        <Keypad value={amount} onChange={setAmount} en={en} />
        {Number(amount) > 0 && payWorkerIdx !== null && workers[payWorkerIdx] && (
          <div className="flex items-center justify-between rounded-xl bg-paper px-3 py-2 text-sm font-bold">
            <span className="text-muted">{t(['इसके बाद नया बाकी:', 'New balance:'])}</span>
            <span className="tabular-nums text-primary">{money(workers[payWorkerIdx].balance - Number(amount))}</span>
          </div>
        )}
        {savingCash && <PaisaCoinLoader en={en} label={['रकम सेव हो रही है…', 'Recording payment…']} />}
        <Action onClick={() => void saveCash()} disabled={savingCash || Number(amount) <= 0 || payWorkerIdx === null || !workers[payWorkerIdx]}>
          {savingCash && <ActionSpinner />}
          {t(savingCash ? ['सेव हो रहा है…', 'Saving…'] : payWorkerIdx === null ? ['पहले मज़दूर चुनें', 'Select worker first'] : ['रकम सेव करें', 'Save amount'])}
        </Action>
      </dialog>

      {/* Edit Transaction Dialog (Append-only: reverses old entry & creates corrected entry atomically) */}
      <dialog ref={editTxnDialog} onClose={() => setEditingTxn(null)} className={`${card} fixed inset-x-0 bottom-0 mx-auto max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-b-none p-4 text-ink backdrop:bg-[#0b1a2c]/60 sm:inset-y-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-xl`}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-primary">{t(['एंट्री बदलें', 'Edit transaction'])}</h2>
            <p className="text-xs text-muted">{t(['पुरानी एंट्री सुरक्षित उलट जाएगी और सही एंट्री जुड़ जाएगी', 'Old entry is safely reversed & replaced atomically'])}</p>
          </div>
          <button type="button" className={iconButton} onClick={() => editTxnDialog.current?.close()} aria-label={t(['बंद करें', 'Close'])}><Icon name="x" /></button>
        </div>
        {editingTxn && (
          <form onSubmit={e => void saveEditTxn(e)} className="space-y-3">
            {/* Worker selector reusing dedicated searchable worker picker */}
            <div className="space-y-1">
              <div className="text-xs font-semibold text-muted">{t(['मज़दूर', 'Worker'])}</div>
              <button
                type="button"
                onClick={() => { setPickerTarget('edit'); setPayWorkerSearch(''); workerPickerDialog.current?.showModal() }}
                className="flex min-h-14 w-full items-center justify-between gap-2.5 rounded-xl border-[1.5px] border-line bg-paper px-3 py-2 text-left transition hover:border-navy hover:bg-soft"
              >
                {editTxnWorkerIdx !== null && workers[editTxnWorkerIdx] ? (
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <Avatar initials={workers[editTxnWorkerIdx].initials} role={workers[editTxnWorkerIdx].role} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-extrabold text-ink">{t(workers[editTxnWorkerIdx].name)}</div>
                      <div className="truncate text-xs text-muted">{t(roles[workers[editTxnWorkerIdx].role])}</div>
                    </div>
                  </div>
                ) : (
                  <span className="text-sm font-bold text-primary">{t(['मज़दूर चुनें…', 'Select worker…'])}</span>
                )}
                <Icon name="down" size={18} />
              </button>
            </div>

            <div role="group" className="grid grid-cols-3 gap-1.5">
              {(['payment', 'advance', 'deduction'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setEditTxnType(mode)}
                  aria-pressed={editTxnType === mode}
                  className={`min-h-10 rounded-xl border px-2 text-xs font-extrabold transition ${
                    mode === editTxnType ? 'border-navy bg-navy text-white' : 'border-line bg-surface text-primary hover:bg-soft'
                  }`}
                >
                  {t(mode === 'payment' ? ['भुगतान', 'Payment'] : mode === 'advance' ? ['पेशगी', 'Advance'] : ['कटौती', 'Deduction'])}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="grid gap-1 text-xs font-semibold">
                {t(['रकम (₹)', 'Amount (₹)'])}
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  className={field}
                  value={editTxnAmount}
                  onChange={e => setEditTxnAmount(e.target.value)}
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                {t(['तारीख', 'Date'])}
                <input
                  type="date"
                  required
                  className={field}
                  value={editTxnDate}
                  onChange={e => e.target.value && setEditTxnDate(e.target.value)}
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-soft p-1">
              {(['cash', 'upi', 'bank'] as const).map(m => (
                <button key={m} type="button" onClick={() => setEditTxnMode(m)} className={`min-h-9 rounded-lg text-xs font-extrabold uppercase transition ${editTxnMode === m ? 'bg-navy text-white shadow-sm' : 'text-primary hover:bg-surface/60'}`}>
                  {m}
                </button>
              ))}
            </div>

            <label className="grid gap-1 text-xs font-semibold">
              {t(['नोट (वैकल्पिक)', 'Note (optional)'])}
              <input className={field} value={editTxnNote} onChange={e => setEditTxnNote(e.target.value)} placeholder={t(['विवरण लिखें…', 'Add details…'])} />
            </label>

            <label className="grid gap-1 text-xs font-semibold">
              {t(['बदलने का कारण (ऑडिट के लिए)', 'Reason for edit (audit log)'])}
              <input className={field} value={editTxnReason} onChange={e => setEditTxnReason(e.target.value)} placeholder={t(['जैसे: गलत आदमी / रकम सुधार', 'e.g. Wrong worker / amount fix'])} />
            </label>

            <div className="rounded-xl bg-paper px-3 py-2 text-xs text-muted">
              <strong className="text-primary">{t(['पुरानी एंट्री:', 'Original:'])}</strong> {editingTxn.worker_name} · {money(paiseToRupees(editingTxn.amount_paise))} · {editingTxn.type} ({formatDateDMY(editingTxn.txn_date)})
            </div>

            <Action type="submit" disabled={savingEditTxn || editTxnWorkerIdx === null || !workers[editTxnWorkerIdx] || !(Number(editTxnAmount) > 0)}>
              {savingEditTxn && <ActionSpinner />}
              {t(savingEditTxn ? ['सेव हो रहा है…', 'Saving…'] : ['सुधार सेव करें', 'Save correction'])}
            </Action>
          </form>
        )}
      </dialog>

      {/* Dedicated Clean Searchable Worker Picker Popup */}
      <dialog ref={workerPickerDialog} className={`${card} fixed inset-x-0 bottom-0 mx-auto max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-b-none p-0 text-ink backdrop:bg-[#0b1a2c]/65 open:flex sm:inset-y-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-2xl`}>
        <div className="border-b border-line bg-surface p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-extrabold text-primary">{t(['मज़दूर चुनें', 'Select worker'])}</h3>
            <button type="button" className={iconButton} onClick={() => workerPickerDialog.current?.close()} aria-label={t(['बंद करें', 'Close'])}><Icon name="x" /></button>
          </div>
          <div className="flex min-h-12 items-center gap-2 rounded-xl border-[1.5px] border-line bg-paper px-3 focus-within:border-navy focus-within:bg-surface">
            <Icon name="search" size={18} />
            <input
              type="search"
              autoFocus
              className="h-11 w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
              value={payWorkerSearch}
              onChange={e => setPayWorkerSearch(e.target.value)}
              placeholder={t(['नाम, नंबर या काम खोजें…', 'Search name, phone or role…'])}
            />
            {payWorkerSearch && (
              <button type="button" onClick={() => setPayWorkerSearch('')} className="grid size-7 place-items-center rounded-full bg-soft text-xs font-bold text-primary">✕</button>
            )}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-line">
          {workers
            .filter(w => {
              const q = payWorkerSearch.trim().toLowerCase()
              return !q || [...w.name, ...roles[w.role], w.mobile ?? ''].some(s => s.toLowerCase().includes(q))
            })
            .map(w => {
              const selected = (pickerTarget === 'edit' ? editTxnWorkerIdx : payWorkerIdx) === w.id
              return (
                <button
                  key={w.apiId}
                  type="button"
                  onClick={() => {
                    if (pickerTarget === 'edit') setEditTxnWorkerIdx(w.id)
                    else setPayWorkerIdx(w.id)
                    workerPickerDialog.current?.close()
                  }}
                  className={`flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition ${selected ? 'bg-soft' : 'hover:bg-paper'}`}
                >
                  <Avatar initials={w.initials} role={w.role} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[15px] font-bold text-ink">{t(w.name)}</span>
                      {selected && <span className="text-xs font-black text-navy">✓</span>}
                    </div>
                    <div className="truncate text-xs text-muted">
                      {t(roles[w.role])}{w.mobile ? ` · ${w.mobile}` : ''}
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <div className={`text-sm font-extrabold ${w.balance > 0 ? 'text-due' : w.balance < 0 ? 'text-credit' : 'text-settled'}`}>
                      {money(Math.abs(w.balance))}
                    </div>
                    <div className="text-[10px] font-bold text-muted">
                      {w.balance > 0 ? t(['देना है', 'Dena hai']) : w.balance < 0 ? t(['लेना है', 'Lena hai']) : t(['चुकता', 'Settled'])}
                    </div>
                  </div>
                </button>
              )
            })}
          {workers.filter(w => {
            const q = payWorkerSearch.trim().toLowerCase()
            return !q || [...w.name, ...roles[w.role], w.mobile ?? ''].some(s => s.toLowerCase().includes(q))
          }).length === 0 && (
            <p className="p-8 text-center text-sm text-muted">{t(['कोई मज़दूर नहीं मिला।', 'No matching workers found.'])}</p>
          )}
        </div>
      </dialog>

      {/* WK-6: Add New Worker Dialog (3 quick fields + expandable More Details!) */}
      <dialog ref={workerDialog} className={`${card} fixed inset-x-0 bottom-0 mx-auto max-h-[calc(100%-1rem)] w-full max-w-md space-y-3 overflow-auto rounded-b-none p-4 text-ink backdrop:bg-[#0b1a2c]/60 sm:inset-y-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-xl`}>
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-xl font-extrabold text-primary">{t(['नया मज़दूर', 'New worker'])}</h2>
          <button className={iconButton} onClick={() => workerDialog.current?.close()} aria-label={t(['बंद करें', 'Close'])}><Icon name="x" /></button>
        </div>
        <WorkerForm
          key={workerFormKey}
          en={en}
          isMonthly={workerCategory === 'staff'}
          extraBeforeSubmit={
            <label className="grid gap-1 text-sm font-semibold">
              {t(['श्रेणी', 'Category'])}
              <select value={workerCategory} onChange={e => setWorkerCategory(e.target.value as 'labour' | 'skilled' | 'staff')} className="min-h-11 text-sm">
                <option value="labour">{t(['मज़दूर', 'Labour'])}</option>
                <option value="skilled">{t(['मिस्त्री', 'Skilled'])}</option>
                <option value="staff">{t(['स्टाफ़ (मासिक)', 'Staff (Monthly)'])}</option>
              </select>
            </label>
          }
          onSave={entry => void saveNewWorker(entry)}
        />
      </dialog>

      {/* Edit Worker Dialog */}
      <dialog ref={editWorkerDialog} onClose={() => setEditingWorker(null)} className={`${card} fixed inset-x-0 bottom-0 mx-auto max-h-[calc(100%-1rem)] w-full max-w-md space-y-3 overflow-auto rounded-b-none p-4 text-ink backdrop:bg-[#0b1a2c]/60 sm:inset-y-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-xl`}>
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-[22px] font-semibold text-primary"><Bilingual text={['मज़दूर की जानकारी बदलें', 'Edit worker']} en={en} /></h2>
          <button className={iconButton} onClick={() => editWorkerDialog.current?.close()} aria-label={t(['बंद करें', 'Close'])}><Icon name="x" /></button>
        </div>
        <form onSubmit={e => void saveEditWorker(e)} className="space-y-3">
          <label className="grid gap-1 text-sm font-semibold">
            {t(['नाम', 'Name'])}
            <input className={field} value={editName} onChange={e => setEditName(e.target.value)} required />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {t(['मोबाइल नंबर', 'Mobile number'])}
            <input className={field} type="tel" value={editPhone} onChange={e => setEditPhone(e.target.value)} required />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-sm font-semibold">
              {t(['श्रेणी', 'Category'])}
              <select value={editCategory} onChange={e => setEditCategory(e.target.value as ApiWorker['category'])} className="min-h-11 text-sm">
                <option value="labour">{t(['मज़दूर', 'Labour'])}</option>
                <option value="skilled">{t(['मिस्त्री', 'Skilled'])}</option>
                <option value="staff">{t(['स्टाफ़ (मासिक)', 'Staff (Monthly)'])}</option>
                <option value="piece">{t(['ठेका / पीस-रेट', 'Piece Rate'])}</option>
                <option value="gang_member">{t(['टोली सदस्य', 'Gang Member'])}</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              {t(['दर प्रकार', 'Rate Type'])}
              <select value={editRateType} onChange={e => setEditRateType(e.target.value as 'day' | 'month' | 'hour')} className="min-h-11 text-sm">
                <option value="day">{t(['रोज़ाना (Day)', 'Per Day'])}</option>
                <option value="month">{t(['मासिक (Month)', 'Per Month'])}</option>
                <option value="hour">{t(['घंटा (Hour)', 'Per Hour'])}</option>
              </select>
            </label>
          </div>
          {session.permissions.canViewRatesAndBalances && (
            <label className="grid gap-1 text-sm font-semibold">
              {t(['नई दर (₹) — पुरानी हाज़री सुरक्षित रहेगी', 'Rate (₹) — past records stay unchanged'])}
              <input className={field} type="number" min="0" step="0.01" value={editRate} onChange={e => setEditRate(e.target.value)} required />
            </label>
          )}
          <label className="grid gap-1 text-sm font-semibold">
            {t(['UPI ID (वैकल्पिक)', 'UPI ID (optional)'])}
            <input className={field} value={editUpi} onChange={e => setEditUpi(e.target.value)} placeholder="name@upi" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {t(['नोट (वैकल्पिक)', 'Notes (optional)'])}
            <input className={field} value={editNotes} onChange={e => setEditNotes(e.target.value)} />
          </label>
          <Action type="submit" disabled={savingEdit || !editName.trim() || !editPhone.trim()}>
            {savingEdit && <ActionSpinner />}
            <Bilingual text={savingEdit ? ['सेव हो रहा है…', 'Saving…'] : ['बदलाव सेव करें', 'Save changes']} en={en} secondary="text-inherit" />
          </Action>
        </form>
      </dialog>
    </div>
  )
}
