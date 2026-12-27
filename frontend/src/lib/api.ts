/**
 * HazriBook Live REST Client (/api/v1) — 100% Free, NO OTP
 * - Auto JWT access + refresh token rotation on 401
 * - Idempotency-Key support for money & attendance mutations
 * - Offline outbox queue in localStorage -> POST /api/v1/sync/push
 */

const TOKEN_KEY = 'hz_access_token'
const REFRESH_KEY = 'hz_refresh_token'
const SESSION_DAY_KEY = 'hz_login_day'
const SESSION_EXP_KEY = 'hz_session_expires_at'
const OUTBOX_KEY = 'hz_offline_outbox'
const ONE_DAY_MS = 24 * 60 * 60 * 1000
const BASE_URL = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(/\/$/, '')

export interface OutboxOp {
  op_id: string
  entity: 'worker' | 'site' | 'attendance' | 'transaction'
  action: 'create' | 'update' | 'delete'
  base_rev?: number
  data: Record<string, unknown>
  created_at: string
}

export interface ApiErrorShape {
  code: string
  message: string
  details?: Record<string, unknown>
}

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details: Record<string, unknown> = {},
  ) {
    super(message)
  }
}

export const getAccessToken = () => localStorage.getItem(TOKEN_KEY)
export const getRefreshToken = () => localStorage.getItem(REFRESH_KEY)

export function isSessionExpired(): boolean {
  const loginDay = localStorage.getItem(SESSION_DAY_KEY)
  const expRaw = localStorage.getItem(SESSION_EXP_KEY)
  if (!loginDay || !expRaw) return false
  if (loginDay !== todayIST()) return true
  const expMs = Number(expRaw)
  return Number.isFinite(expMs) && Date.now() > expMs
}

export function setTokens(access: string, refresh: string, isNewLogin = false) {
  localStorage.setItem(TOKEN_KEY, access)
  localStorage.setItem(REFRESH_KEY, refresh)
  if (isNewLogin || !localStorage.getItem(SESSION_DAY_KEY) || !localStorage.getItem(SESSION_EXP_KEY)) {
    localStorage.setItem(SESSION_DAY_KEY, todayIST())
    localStorage.setItem(SESSION_EXP_KEY, String(Date.now() + ONE_DAY_MS))
  }
}

export function clearTokens() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem(SESSION_DAY_KEY)
  localStorage.removeItem(SESSION_EXP_KEY)
}

export function getOutbox(): OutboxOp[] {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '[]')
  } catch {
    return []
  }
}

export function enqueueOutbox(op: Omit<OutboxOp, 'op_id' | 'created_at'>) {
  const list = getOutbox()
  list.push({
    ...op,
    op_id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  })
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(list))
  window.dispatchEvent(new Event('hz-outbox-changed'))
}

export function clearOutbox() {
  localStorage.setItem(OUTBOX_KEY, '[]')
  window.dispatchEvent(new Event('hz-outbox-changed'))
}

let refreshingPromise: Promise<boolean> | null = null
let activeApiCount = 0

function trackApi(delta: number) {
  activeApiCount = Math.max(0, activeApiCount + delta)
  window.dispatchEvent(new CustomEvent('hz-api-activity', { detail: activeApiCount }))
}

export function getActiveApiCount() {
  return activeApiCount
}

async function tryRefreshToken(): Promise<boolean> {
  if (isSessionExpired()) {
    clearTokens()
    return false
  }
  const refresh = getRefreshToken()
  if (!refresh) return false
  if (!refreshingPromise) {
    refreshingPromise = (async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refresh }),
        })
        if (!res.ok) {
          clearTokens()
          return false
        }
        const data = await res.json()
        setTokens(data.access_token, data.refresh_token, false)
        return true
      } catch {
        return false
      } finally {
        refreshingPromise = null
      }
    })()
  }
  return refreshingPromise
}

export async function apiFetch<T = any>(
  path: string,
  options: {
    method?: string
    body?: unknown
    idempotencyKey?: string
    skipAuth?: boolean
  } = {},
): Promise<T> {
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = getAccessToken()
  if (token && !options.skipAuth) headers.Authorization = `Bearer ${token}`
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey

  trackApi(1)
  try {
    let res = await fetch(`${BASE_URL}/api/v1${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })

    if (res.status === 401 && !options.skipAuth && getRefreshToken()) {
      const ok = await tryRefreshToken()
      if (ok) {
        headers.Authorization = `Bearer ${getAccessToken()}`
        res = await fetch(`${BASE_URL}/api/v1${path}`, {
          method,
          headers,
          body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        })
      }
    }

    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      const err = data?.error as ApiErrorShape | undefined
      throw new ApiClientError(
        res.status,
        err?.code ?? 'HTTP_ERROR',
        err?.message ?? `Request failed (${res.status})`,
        err?.details ?? {},
      )
    }
    return data as T
  } finally {
    trackApi(-1)
  }
}

export async function apiFetchBlob(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<{ blob: Blob; filename: string | null }> {
  const method = options.method ?? 'POST'
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = getAccessToken()
  if (token) headers.Authorization = `Bearer ${token}`

  trackApi(1)
  try {
    let res = await fetch(`${BASE_URL}/api/v1${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })

    if (res.status === 401 && getRefreshToken()) {
      const ok = await tryRefreshToken()
      if (ok) {
        headers.Authorization = `Bearer ${getAccessToken()}`
        res = await fetch(`${BASE_URL}/api/v1${path}`, {
          method,
          headers,
          body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        })
      }
    }

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      const err = data?.error as ApiErrorShape | undefined
      throw new ApiClientError(
        res.status,
        err?.code ?? 'HTTP_ERROR',
        err?.message ?? `Request failed (${res.status})`,
        err?.details ?? {},
      )
    }

    const disp = res.headers.get('Content-Disposition') ?? ''
    const match = disp.match(/filename="([^"]+)"/i)
    const blob = await res.blob()
    return { blob, filename: match?.[1] ?? null }
  } finally {
    trackApi(-1)
  }
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/health`, { method: 'GET' })
    return res.ok
  } catch {
    return false
  }
}

export async function flushOutbox(): Promise<{ synced: number; rejected: number }> {
  const list = getOutbox()
  if (list.length === 0 || !navigator.onLine) return { synced: 0, rejected: 0 }
  const res = await apiFetch<{ results: Array<{ op_id: string; status: string }> }>('/sync/push', {
    method: 'POST',
    body: { ops: list.map(({ created_at: _, ...rest }) => rest) },
  })
  const synced = res.results.filter(r => r.status === 'applied' || r.status === 'duplicate').length
  const rejected = res.results.filter(r => r.status === 'rejected' || r.status === 'conflict').length
  clearOutbox()
  return { synced, rejected }
}

export const todayIST = () => {
  const d = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
  return d.toISOString().slice(0, 10)
}
