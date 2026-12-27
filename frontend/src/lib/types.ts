import type { Copy, Worker } from '../hazri-data'

export interface SiteItem {
  id: string
  name: string
  client_name?: string | null
  address?: string | null
  status: 'active' | 'archived'
  worker_count?: number
}

export interface ApiWorker {
  id: string
  name: string
  phone_e164: string
  category: 'labour' | 'skilled' | 'staff' | 'piece' | 'gang_member'
  status: 'active' | 'archived'
  id_type?: string | null
  id_last4?: string | null
  upi_id?: string | null
  notes?: string | null
  balance_paise: number | null
  month_days?: number
  month_earned_paise?: number | null
  last_payment_at?: string | null
  current_rate_paise: number | null
  current_rate_type: 'day' | 'month' | 'hour' | null
}

export type MappedWorker = Worker & {
  id: number
  apiId: string
  category: ApiWorker['category']
  idLast4?: string | null
  upiId?: string | null
  notes?: string | null
  monthDays?: number
  monthEarned?: number
  lastPaymentAt?: string | null
  rateType: 'day' | 'month' | 'hour'
}

export interface ApiWorkType {
  id: string
  name: string
  name_hi?: string | null
  unit: string
  default_rate_paise: number
}

export interface ApiWorkLog {
  id: string
  worker_id: string
  worker_name: string
  site_id: string | null
  work_date: string
  work_type_id: string
  work_type_name: string
  work_type_name_hi?: string | null
  quantity: number
  unit: string
  rate_paise: number
  amount_paise: number
  counts_for_pay: boolean
  note?: string | null
}

export interface ApiTxn {
  id: string
  worker_id: string
  worker_name: string
  site_id: string | null
  txn_date: string
  type: 'advance' | 'payment' | 'deduction' | 'bonus' | 'opening' | 'reversal'
  direction: 'credit' | 'debit'
  amount_paise: number
  mode: 'cash' | 'upi' | 'bank' | 'cheque' | 'other' | null
  note?: string | null
  reverses_txn_id?: string | null
  is_reversed?: boolean
}

export interface ApiSettlementLine {
  worker_id: string
  worker_name: string
  category: string
  opening_paise: number
  earned_paise: number
  bonus_paise: number
  advances_paise: number
  payments_paise: number
  deductions_paise: number
  payable_paise: number
}

export interface ApiSettlement {
  id: string
  period_start: string
  period_end: string
  status: 'open' | 'closed'
  worker_count?: number
  total_payable_paise?: number
  notes?: string | null
  closed_at?: string | null
}

export interface ApiOrgSettings {
  pay_cycle: 'weekly' | 'fortnightly' | 'monthly' | 'custom'
  ot_multiplier: number
  monthly_divisor: '26' | '30' | 'actual'
  leave_paid_for_staff: boolean
  wo_paid_for_staff: boolean
  leave_paid_for_labour: boolean
  wo_paid_for_labour: boolean
  munshi_backdate_days: number
  munshi_can_view_rates: boolean
  default_language: 'hi' | 'en' | 'hinglish'
}

export interface ApiMember {
  id: string
  user_id: string
  name: string
  email?: string | null
  phone_e164?: string | null
  role: 'owner' | 'munshi' | 'accountant'
  status: 'active' | 'disabled'
}

export interface ApiInvite {
  id: string
  code: string
  role: 'munshi' | 'accountant'
  invited_name?: string | null
  expires_at: string
}

export const paiseToRupees = (paise: number | null | undefined) =>
  Math.round(((paise ?? 0) / 100) * 100) / 100

export const rupeesToPaise = (rupees: number) => Math.round(rupees * 100)

export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map(part => Array.from(part)[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'W'
}

export function categoryToRoleIndex(cat: ApiWorker['category']): number {
  if (cat === 'skilled') return 0
  if (cat === 'staff') return 5
  if (cat === 'piece') return 2
  if (cat === 'gang_member') return 4
  return 1
}

export function mapApiWorker(w: ApiWorker, idx: number, hazri: number | null): MappedWorker {
  const nameCopy: Copy = [w.name, w.name]
  const rateType = w.current_rate_type ?? 'day'
  return {
    id: idx,
    apiId: w.id,
    name: nameCopy,
    initials: initialsOf(w.name),
    role: categoryToRoleIndex(w.category),
    category: w.category,
    rate: paiseToRupees(w.current_rate_paise),
    rateType,
    monthly: rateType === 'month',
    mobile: w.phone_e164,
    idLast4: w.id_last4,
    upiId: w.upi_id,
    notes: w.notes,
    monthDays: w.month_days ?? 0,
    monthEarned: paiseToRupees(w.month_earned_paise),
    lastPaymentAt: w.last_payment_at ?? null,
    hazri,
    balance: paiseToRupees(w.balance_paise),
  }
}

export function monthBoundsOf(dateStr: string) {
  const year = Number(dateStr.slice(0, 4))
  const month = Number(dateStr.slice(5, 7))
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const ym = dateStr.slice(0, 7)
  return {
    start: `${ym}-01`,
    end: `${ym}-${String(days).padStart(2, '0')}`,
    days,
  }
}

/** Formats ISO YYYY-MM-DD (or timestamp starting with YYYY-MM-DD) as DD-MM-YYYY. */
export function formatDateDMY(value?: string | null): string {
  if (!value) return '—'
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value).trim())
  if (!m) return String(value)
  return `${m[3]}-${m[2]}-${m[1]}`
}
