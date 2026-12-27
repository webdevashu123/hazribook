/**
 * HazriBook Shared Calculation Engine (TypeScript)
 *
 * Single source of truth for ALL money arithmetic (PRD Section 5).
 * Rules:
 *  - Every monetary value is an INTEGER in paise (₹1 = 100 paise).
 *  - Each row is rounded to the nearest paisa ONCE using half-up rounding.
 *  - Totals are ALWAYS sums of already-rounded rows (never re-rounded).
 *  - Balance sign:
 *      positive (> 0) => contractor owes worker ("Dena hai")
 *      negative (< 0) => worker took extra advance ("Lena hai")
 *      zero (=== 0)   => settled
 */

export type AttendanceMark = 'P' | 'H' | 'A' | 'L' | 'WO' | 'X';
export type TxnType = 'advance' | 'payment' | 'deduction' | 'bonus' | 'opening' | 'reversal';
export type TxnDirection = 'credit' | 'debit';
export type MonthlyDivisorSetting = '26' | '30' | 'actual';

/**
 * Exact half-up rounding for non-negative and negative numbers.
 * Using a tiny epsilon guards against IEEE-754 drift (e.g., 49999.49999999999).
 */
export function roundHalfUp(value: number): number {
  const eps = 1e-9;
  if (value >= 0) {
    return Math.floor(value + 0.5 + eps);
  }
  return -Math.floor(-value + 0.5 + eps);
}

/** Ensures a monetary input is a safe finite integer in paise. */
export function assertPaiseInt(value: number, fieldName = 'amount_paise'): number {
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    throw new Error(`${fieldName} must be an integer in paise, got ${value}`);
  }
  return value;
}

/** Convert rupees (number or decimal string) to whole paise using half-up rounding. */
export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new Error(`Invalid rupee amount: ${rupees}`);
  }
  return roundHalfUp(rupees * 100);
}

/** Compute the default mark symbol from numeric hazri units if omitted. */
export function inferMarkFromUnits(units: number): AttendanceMark {
  if (units === 0) return 'A';
  if (units === 0.5) return 'H';
  if (units === 1) return 'P';
  return 'X';
}

export interface DailyEarningsInput {
  units: number;
  dayRatePaise: number;
  otHours?: number;
  otMultiplier?: number;
}

export interface DailyEarningsResult {
  earnedPaise: number;
  basePaise: number;
  otPaise: number;
  warnings: string[];
}

/**
 * PRD Section 5:
 * Earned = Units * DayRate + OTHours * (DayRate / 8) * OTMultiplier
 * Rounded ONCE to the nearest integer paisa (half-up).
 */
export function calculateDailyEarnings(input: DailyEarningsInput): DailyEarningsResult {
  const { units, dayRatePaise, otHours = 0, otMultiplier = 2 } = input;
  assertPaiseInt(dayRatePaise, 'dayRatePaise');

  if (dayRatePaise < 0) {
    throw new Error('dayRatePaise cannot be negative');
  }
  if (!Number.isFinite(units) || units < 0 || units > 3) {
    throw new Error(`units must be between 0 and 3, got ${units}`);
  }
  if (!Number.isFinite(otHours) || otHours < 0 || otHours > 16) {
    throw new Error(`otHours must be between 0 and 16, got ${otHours}`);
  }
  if (!Number.isFinite(otMultiplier) || otMultiplier < 1 || otMultiplier > 4) {
    throw new Error(`otMultiplier must be between 1 and 4, got ${otMultiplier}`);
  }

  const rawBase = units * dayRatePaise;
  const rawOt = otHours * (dayRatePaise / 8) * otMultiplier;
  const earnedPaise = roundHalfUp(rawBase + rawOt);
  const basePaise = roundHalfUp(rawBase);
  const otPaise = earnedPaise - basePaise;

  const warnings: string[] = [];
  if (units > 1 && otHours > 0) {
    warnings.push(
      'OVERTIME_DOUBLE_CHECK: Hazri units > 1 and OT hours are both filled. Confirm you are not paying overtime twice.'
    );
  }

  return { earnedPaise, basePaise, otPaise, warnings };
}

/** Return the numeric divisor for monthly salary calculation. */
export function resolveMonthlyDivisor(
  setting: MonthlyDivisorSetting,
  year?: number,
  month?: number
): number {
  if (setting === '26') return 26;
  if (setting === '30') return 30;
  // actual days in the given month (month is 1..12)
  if (!year || !month) {
    throw new Error('year and month are required when monthly divisor is "actual"');
  }
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export interface MonthlyEarningsResult {
  dailyRatePaise: number;
  earnedPaise: number;
}

/**
 * PRD Section 5:
 * DailyRate = MonthlySalary / Divisor
 * Earned    = PayableDays * DailyRate
 */
export function calculateMonthlyStaffEarnings(
  monthlySalaryPaise: number,
  divisor: number,
  payableDays: number
): MonthlyEarningsResult {
  assertPaiseInt(monthlySalaryPaise, 'monthlySalaryPaise');
  if (monthlySalaryPaise < 0) throw new Error('monthlySalaryPaise cannot be negative');
  if (!Number.isFinite(divisor) || divisor <= 0) throw new Error('divisor must be > 0');
  if (!Number.isFinite(payableDays) || payableDays < 0) throw new Error('payableDays must be >= 0');

  const exactDailyRate = monthlySalaryPaise / divisor;
  return {
    dailyRatePaise: roundHalfUp(exactDailyRate),
    earnedPaise: roundHalfUp(payableDays * exactDailyRate),
  };
}

/**
 * Piece / measured work:
 * Earned = Quantity * RatePerUnit (half-up rounded once).
 */
export function calculatePieceWorkEarnings(quantity: number, ratePerUnitPaise: number): number {
  assertPaiseInt(ratePerUnitPaise, 'ratePerUnitPaise');
  if (!Number.isFinite(quantity) || quantity < 0) throw new Error('quantity must be >= 0');
  if (ratePerUnitPaise < 0) throw new Error('ratePerUnitPaise cannot be negative');
  return roundHalfUp(quantity * ratePerUnitPaise);
}

/** Default ledger direction for each transaction type (PRD Section 11). */
export function getDefaultTxnDirection(
  type: TxnType,
  openingOwedToWorker = true
): TxnDirection {
  switch (type) {
    case 'bonus':
      return 'credit';
    case 'advance':
    case 'payment':
    case 'deduction':
      return 'debit';
    case 'opening':
      return openingOwedToWorker ? 'credit' : 'debit';
    case 'reversal':
      throw new Error('Reversal direction must be copied as the opposite of the target transaction');
  }
}

export interface LedgerTransactionItem {
  type: TxnType;
  direction: TxnDirection;
  amountPaise: number;
}

export interface LedgerBreakdown {
  openingPaise: number;
  earnedPaise: number;
  bonusPaise: number;
  advancesPaise: number;
  paymentsPaise: number;
  deductionsPaise: number;
  reversalsNetPaise: number;
  totalDebitsPaise: number;
  totalCreditsPaise: number;
  balancePaise: number;
}

export interface AttendanceSummaryItem {
  earnedPaise: number;
  otHours?: number;
  dayRatePaise?: number;
  otMultiplier?: number;
}

export interface WorkerPeriodSummary {
  openingPaise: number;
  attendanceEarnedPaise: number;
  baseAttendancePaise: number;
  otEarnedPaise: number;
  pieceEarnedPaise: number;
  earnedPaise: number;
  bonusPaise: number;
  advancesPaise: number;
  paidPaise: number;
  deductionsPaise: number;
  periodOpeningTxnPaise: number;
  reversalsNetPaise: number;
  adjustmentsPaise: number;
  periodNetPaise: number;
  payablePaise: number;
}

/**
 * B5 Single Source of Truth for ALL reports & settlements:
 * Statement, Site Summary, Muster Roll, Month-Wise Overview, and Settlement Preview
 * MUST all compute worker-period totals through this function.
 *
 * Invariants:
 *   earnedPaise    === attendanceEarnedPaise + pieceEarnedPaise   (bonus excluded)
 *   adjustments    === periodOpeningTxnPaise + reversalsNetPaise
 *   periodNetPaise === earnedPaise + bonusPaise + adjustments - advancesPaise - paidPaise - deductionsPaise
 *   payablePaise   === openingPaise + periodNetPaise
 */
export function summarizeWorkerPeriod(input: {
  openingPaise?: number;
  attendanceRows: AttendanceSummaryItem[];
  pieceEarningsPaise?: number[];
  transactions: LedgerTransactionItem[];
}): WorkerPeriodSummary {
  const priorOpeningPaise = assertPaiseInt(input.openingPaise ?? 0, 'openingPaise');

  let attendanceEarnedPaise = 0;
  let otEarnedPaise = 0;
  for (const row of input.attendanceRows) {
    const rowEarned = assertPaiseInt(row.earnedPaise, 'attendance.earnedPaise');
    attendanceEarnedPaise += rowEarned;
    const otHrs = row.otHours ?? 0;
    if (otHrs > 0 && row.dayRatePaise != null && row.dayRatePaise > 0) {
      const mult = row.otMultiplier ?? 2;
      const ot = roundHalfUp(otHrs * (row.dayRatePaise / 8) * mult);
      otEarnedPaise += Math.min(ot, rowEarned);
    }
  }
  const baseAttendancePaise = attendanceEarnedPaise - otEarnedPaise;

  let pieceEarnedPaise = 0;
  for (const p of input.pieceEarningsPaise ?? []) {
    pieceEarnedPaise += assertPaiseInt(p, 'pieceEarnedPaise');
  }
  const earnedPaise = attendanceEarnedPaise + pieceEarnedPaise;

  let bonusPaise = 0;
  let advancesPaise = 0;
  let paidPaise = 0;
  let deductionsPaise = 0;
  let periodOpeningTxnPaise = 0;
  let reversalsNetPaise = 0;

  for (const txn of input.transactions) {
    const amt = assertPaiseInt(txn.amountPaise, 'transaction.amountPaise');
    if (amt <= 0) throw new Error('transaction.amountPaise must be > 0');
    const signed = txn.direction === 'credit' ? amt : -amt;
    switch (txn.type) {
      case 'bonus':
        bonusPaise += txn.direction === 'credit' ? amt : -amt;
        break;
      case 'advance':
        advancesPaise += txn.direction === 'debit' ? amt : -amt;
        break;
      case 'payment':
        paidPaise += txn.direction === 'debit' ? amt : -amt;
        break;
      case 'deduction':
        deductionsPaise += txn.direction === 'debit' ? amt : -amt;
        break;
      case 'opening':
        periodOpeningTxnPaise += signed;
        break;
      case 'reversal':
        reversalsNetPaise += signed;
        break;
    }
  }

  const adjustmentsPaise = periodOpeningTxnPaise + reversalsNetPaise;
  const periodNetPaise =
    earnedPaise + bonusPaise + adjustmentsPaise - advancesPaise - paidPaise - deductionsPaise;
  const payablePaise = priorOpeningPaise + periodNetPaise;

  return {
    openingPaise: priorOpeningPaise,
    attendanceEarnedPaise,
    baseAttendancePaise,
    otEarnedPaise,
    pieceEarnedPaise,
    earnedPaise,
    bonusPaise,
    advancesPaise,
    paidPaise,
    deductionsPaise,
    periodOpeningTxnPaise,
    reversalsNetPaise,
    adjustmentsPaise,
    periodNetPaise,
    payablePaise,
  };
}

/**
 * PRD Section 5 & 11:
 * Balance = Opening + Sum(AttendanceEarned) + Sum(PieceEarned) + Sum(Credits) - Sum(Debits)
 */
export function calculateLedgerBalance(input: {
  openingPaise?: number;
  attendanceEarningsPaise: number[];
  pieceEarningsPaise?: number[];
  transactions: LedgerTransactionItem[];
}): LedgerBreakdown {
  const openingPaise = assertPaiseInt(input.openingPaise ?? 0, 'openingPaise');
  let earnedPaise = 0;
  for (const amt of input.attendanceEarningsPaise) {
    earnedPaise += assertPaiseInt(amt, 'attendanceEarnedPaise');
  }
  for (const amt of input.pieceEarningsPaise ?? []) {
    earnedPaise += assertPaiseInt(amt, 'pieceEarnedPaise');
  }

  let bonusPaise = 0;
  let advancesPaise = 0;
  let paymentsPaise = 0;
  let deductionsPaise = 0;
  let openingFromTxns = 0;
  let reversalsNetPaise = 0;
  let totalCreditsPaise = openingPaise > 0 ? openingPaise : 0;
  let totalDebitsPaise = openingPaise < 0 ? Math.abs(openingPaise) : 0;

  for (const txn of input.transactions) {
    const amt = assertPaiseInt(txn.amountPaise, 'transaction.amountPaise');
    if (amt <= 0) throw new Error('transaction.amountPaise must be > 0');
    const signed = txn.direction === 'credit' ? amt : -amt;

    if (txn.direction === 'credit') {
      totalCreditsPaise += amt;
    } else {
      totalDebitsPaise += amt;
    }

    switch (txn.type) {
      case 'bonus':
        bonusPaise += txn.direction === 'credit' ? amt : -amt;
        break;
      case 'advance':
        advancesPaise += txn.direction === 'debit' ? amt : -amt;
        break;
      case 'payment':
        paymentsPaise += txn.direction === 'debit' ? amt : -amt;
        break;
      case 'deduction':
        deductionsPaise += txn.direction === 'debit' ? amt : -amt;
        break;
      case 'opening':
        openingFromTxns += signed;
        break;
      case 'reversal':
        reversalsNetPaise += signed;
        break;
    }
  }

  const finalOpeningPaise = openingPaise + openingFromTxns;
  const balancePaise = earnedPaise + totalCreditsPaise - totalDebitsPaise;

  return {
    openingPaise: finalOpeningPaise,
    earnedPaise,
    bonusPaise,
    advancesPaise,
    paymentsPaise,
    deductionsPaise,
    reversalsNetPaise,
    totalDebitsPaise,
    totalCreditsPaise,
    balancePaise,
  };
}

/**
 * Format integer paise using Indian numbering system (₹1,25,000 or ₹687.50).
 * Omits ".00" when whole rupees for clean contractor readability.
 */
export function formatINRPaise(paise: number): string {
  assertPaiseInt(paise, 'paise');
  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const wholeRupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const digits = wholeRupees.toString();
  let grouped: string;
  if (digits.length <= 3) {
    grouped = digits;
  } else {
    const last3 = digits.slice(-3);
    const rest = digits.slice(0, -3);
    grouped = `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}`;
  }

  const fraction = remPaise > 0 ? `.${remPaise.toString().padStart(2, '0')}` : '';
  return `${isNegative ? '-' : ''}₹${grouped}${fraction}`;
}

/**
 * Build the WhatsApp worker statement text summary.
 * Fixed from PRD p. 14 so Bonus, Advances, Payments & Deductions ALWAYS add up visibly!
 */
export function buildWhatsAppSummaryMessage(params: {
  workerName: string;
  periodLabel: string;
  totalUnits: number;
  openingPaise: number;
  earnedPaise: number;
  bonusPaise: number;
  advancesPaise: number;
  paymentsPaise: number;
  deductionsPaise: number;
  balancePaise: number;
  includePdfNote?: boolean;
}): string {
  const firstName = params.workerName.trim().split(/\s+/)[0] || params.workerName;
  const lines: string[] = [
    `${firstName} ji, ${params.periodLabel} ka hisaab`,
    `Hazri: ${params.totalUnits} din`,
  ];

  if (params.openingPaise !== 0) {
    lines.push(`Purani baaki: ${formatINRPaise(params.openingPaise)}`);
  }
  lines.push(`Kamayi: ${formatINRPaise(params.earnedPaise)}`);
  if (params.bonusPaise > 0) {
    lines.push(`Bonus: +${formatINRPaise(params.bonusPaise)}`);
  }
  const paidAndAdv = params.advancesPaise + params.paymentsPaise;
  lines.push(`Paid / Advance: -${formatINRPaise(paidAndAdv)}`);
  if (params.deductionsPaise > 0) {
    lines.push(`Deduction: -${formatINRPaise(params.deductionsPaise)}`);
  }

  if (params.balancePaise > 0) {
    lines.push(`Baaki (Dena hai): ${formatINRPaise(params.balancePaise)}`);
  } else if (params.balancePaise < 0) {
    lines.push(`Advance excess (Lena hai): ${formatINRPaise(Math.abs(params.balancePaise))}`);
  } else {
    lines.push(`Baaki: ₹0 (Hisaab barabar)`);
  }

  if (params.includePdfNote !== false) {
    lines.push('PDF attached.');
  }
  return lines.join('\n');
}
