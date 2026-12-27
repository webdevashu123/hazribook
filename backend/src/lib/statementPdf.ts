/**
 * Zero-dependency, pure-TypeScript single-page A4 PDF generator for HazriBook Worker Statements.
 *
 * Design goals:
 * - Zero disk I/O & zero database storage: returns an in-memory Buffer only.
 * - Zero external native binaries or font files: bundles cleanly into Vercel api/index.js via esbuild.
 * - Always fits cleanly on ONE crisp A4 page (595.28 x 841.89 pt).
 * - Matches HazriBook statement design: color-coded 1-31 calendar, clean earnings breakdown,
 *   dynamic payments heading, and summary box with ONLY non-zero fields.
 */

import { formatINRPaise } from '../calc/engine';

export interface StatementPdfInput {
  business_name: string;
  site_name?: string | null;
  period_start: string;
  period_end: string;
  worker: {
    id: string;
    name: string;
    phone_e164?: string | null;
    category?: string | null;
    current_rate_paise?: number | null;
    current_rate_type?: string | null;
  };
  totals: {
    openingPaise: number;
    earnedPaise: number;
    pieceEarnedPaise?: number;
    bonusPaise: number;
    advancesPaise: number;
    paymentsPaise: number;
    deductionsPaise: number;
    balancePaise: number;
    days_worked: number;
    total_units: number;
  };
  attendance: Array<{
    work_date: string;
    units: number;
    earned_paise: number;
  }>;
  work_done: Array<{
    work_date: string;
    work_type: string;
    quantity: number;
    unit: string;
  }>;
  transactions: Array<{
    txn_date: string;
    type: string;
    direction: 'credit' | 'debit';
    amount_paise: number;
    mode?: string | null;
    note?: string | null;
  }>;
}

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 36;
const CONTENT_W = PAGE_W - MARGIN * 2;

function toPdfAscii(input: string | null | undefined): string {
  const s = String(input ?? '')
    .replace(/₹/g, 'Rs.')
    .replace(/−|–|—/g, '-')
    .replace(/·|•/g, '|')
    .replace(/→/g, '->')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    // Keep printable ASCII (WinAnsi safe for built-in Helvetica)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

function pdfEscape(input: string): string {
  return toPdfAscii(input).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function rs(paise: number): string {
  return formatINRPaise(Math.round(Number(paise || 0))).replace('₹', 'Rs.');
}

function truncateText(text: string, maxChars: number): string {
  const clean = toPdfAscii(text);
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 3))}...`;
}

function rgb(hex: string): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
}

function formatDateDMY(value: string | null | undefined): string {
  if (!value) return '-';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value).trim());
  if (!m) return String(value);
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function monthTitleAscii(periodStart: string): string {
  const d = new Date(`${periodStart.slice(0, 7)}-15T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return periodStart.slice(0, 7);
  return new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d).toUpperCase();
}

function daysInMonthOf(ym: string): number {
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7));
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function approxTextWidth(text: string, fontSize: number, bold = false): number {
  const factor = bold ? 0.56 : 0.51;
  return toPdfAscii(text).length * fontSize * factor;
}

class PdfCanvas {
  private ops: string[] = [];

  rect(x: number, yTop: number, w: number, h: number, opts: { fill?: string; stroke?: string; lineWidth?: number } = {}) {
    const y = PAGE_H - yTop - h;
    this.ops.push('q');
    if (opts.lineWidth) this.ops.push(`${opts.lineWidth.toFixed(2)} w`);
    if (opts.fill) this.ops.push(`${rgb(opts.fill)} rg`);
    if (opts.stroke) this.ops.push(`${rgb(opts.stroke)} RG`);
    this.ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
    if (opts.fill && opts.stroke) this.ops.push('B');
    else if (opts.fill) this.ops.push('f');
    else if (opts.stroke) this.ops.push('S');
    this.ops.push('Q');
  }

  line(x1: number, y1Top: number, x2: number, y2Top: number, color: string, lineWidth = 1) {
    const y1 = PAGE_H - y1Top;
    const y2 = PAGE_H - y2Top;
    this.ops.push('q');
    this.ops.push(`${lineWidth.toFixed(2)} w ${rgb(color)} RG`);
    this.ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
    this.ops.push('Q');
  }

  text(
    str: string,
    x: number,
    yTop: number,
    opts: { size?: number; bold?: boolean; color?: string; align?: 'left' | 'right' | 'center' } = {}
  ) {
    const size = opts.size ?? 10;
    const bold = Boolean(opts.bold);
    const color = opts.color ?? '#1a1a1a';
    const clean = pdfEscape(str);
    const width = approxTextWidth(str, size, bold);
    let drawX = x;
    if (opts.align === 'right') drawX = x - width;
    else if (opts.align === 'center') drawX = x - width / 2;
    const yBaseline = PAGE_H - yTop - size * 0.82;
    this.ops.push('BT');
    this.ops.push(`/${bold ? 'F2' : 'F1'} ${size.toFixed(2)} Tf`);
    this.ops.push(`${rgb(color)} rg`);
    this.ops.push(`1 0 0 1 ${drawX.toFixed(2)} ${yBaseline.toFixed(2)} Tm`);
    this.ops.push(`(${clean}) Tj`);
    this.ops.push('ET');
  }

  buildStream(): string {
    return this.ops.join('\n');
  }
}

export function buildWorkerStatementPdfFilename(workerName: string, periodStart: string): string {
  const safeName = toPdfAscii(workerName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'worker';
  const ym = /^\d{4}-\d{2}/.test(periodStart) ? periodStart.slice(0, 7) : 'statement';
  return `HazriBook-${safeName}-${ym}.pdf`;
}

export function buildCleanWhatsAppCaption(data: StatementPdfInput): string {
  const t = data.totals;
  const monthLabel = monthTitleAscii(data.period_start);
  const lines: string[] = [
    `*${data.business_name}*`,
    `Worker Statement: ${data.worker.name} (${monthLabel})`,
    `Days: ${t.days_worked} | Units: ${t.total_units}`,
  ];
  if (t.openingPaise !== 0) lines.push(`Opening: ${formatINRPaise(t.openingPaise)}`);
  lines.push(`Earned: ${formatINRPaise(t.earnedPaise)}`);
  if (t.bonusPaise !== 0) lines.push(`Bonus: +${formatINRPaise(t.bonusPaise)}`);
  if (t.advancesPaise > 0) lines.push(`Advances: -${formatINRPaise(t.advancesPaise)}`);
  if (t.paymentsPaise > 0) lines.push(`Payments: -${formatINRPaise(t.paymentsPaise)}`);
  if (t.deductionsPaise > 0) lines.push(`Deductions: -${formatINRPaise(t.deductionsPaise)}`);
  const balLabel = t.balancePaise >= 0 ? 'Balance Due (Dena hai)' : 'Advance Excess (Lena hai)';
  lines.push(`*${balLabel}: ${formatINRPaise(Math.abs(t.balancePaise))}*`);
  return lines.join('\n');
}

export function buildWorkerStatementPdf(data: StatementPdfInput): Buffer {
  const c = new PdfCanvas();
  let y = 34;

  // Colors
  const NAVY_DEEP = '#13263e';
  const NAVY = '#1f3a5f';
  const ORANGE = '#f28c28';
  const SOFT_NAVY = '#edf2f7';
  const PAPER = '#f7f8fa';
  const LINE = '#d8dee6';
  const MUTED = '#5b6470';
  const INK = '#1a1a1a';
  const RED = '#c62828';
  const GREEN = '#2e7d32';
  const TEAL = '#00695f';

  // 1. FULL-BLEED PREMIUM NAVY HEADER BANNER + ORANGE ACCENT BAR
  c.rect(0, 0, PAGE_W, 88, { fill: NAVY_DEEP });
  c.rect(0, 88, PAGE_W, 5, { fill: ORANGE });
  // Monogram HB badge (orange accent)
  c.rect(PAGE_W - MARGIN - 46, 22, 46, 46, { fill: ORANGE });
  c.text('HB', PAGE_W - MARGIN - 23, 36, { size: 17, bold: true, color: '#1e1206', align: 'center' });

  c.text(`MONTHLY WORKER STATEMENT  |  ${monthTitleAscii(data.period_start)}`, MARGIN, 21, {
    size: 8.2,
    bold: true,
    color: '#ffd8a8',
  });
  c.text(truncateText(data.business_name, 34), MARGIN, 35, { size: 22, bold: true, color: '#ffffff' });
  const subHeader = [
    `${formatDateDMY(data.period_start)} -> ${formatDateDMY(data.period_end)}`,
    data.site_name ? truncateText(data.site_name, 26) : '',
  ].filter(Boolean).join('  |  ');
  c.text(subHeader, MARGIN, 64, { size: 8.8, color: '#cfe0f5' });

  y = 108;

  // 2. WORKER PROFILE CARD WITH INITIALS BADGE + RATE BOX
  c.rect(MARGIN, y, CONTENT_W, 54, { fill: PAPER, stroke: LINE, lineWidth: 0.9 });
  const initials = toPdfAscii(data.worker.name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase() || 'W';
  c.rect(MARGIN + 12, y + 10, 34, 34, { fill: NAVY });
  c.text(initials, MARGIN + 29, y + 20, { size: 12.5, bold: true, color: '#ffffff', align: 'center' });

  c.text(truncateText(data.worker.name, 30), MARGIN + 56, y + 11, { size: 14.5, bold: true, color: NAVY });
  const metaParts = [
    data.worker.category ? data.worker.category.charAt(0).toUpperCase() + data.worker.category.slice(1) : '',
    data.worker.phone_e164 ?? '',
  ].filter(Boolean);
  c.text(truncateText(metaParts.join('  |  '), 48), MARGIN + 56, y + 31, { size: 8.6, color: MUTED });

  if (data.worker.current_rate_paise != null) {
    const unitLbl = data.worker.current_rate_type === 'month' ? 'mo' : 'day';
    c.rect(PAGE_W - MARGIN - 112, y + 9, 100, 36, { fill: '#fff5e8', stroke: '#f0c28f', lineWidth: 0.8 });
    c.text('RATE', PAGE_W - MARGIN - 62, y + 14, { size: 6.8, bold: true, color: '#8d4e13', align: 'center' });
    c.text(`${rs(data.worker.current_rate_paise)}/${unitLbl}`, PAGE_W - MARGIN - 62, y + 25, {
      size: 11.2,
      bold: true,
      color: NAVY,
      align: 'center',
    });
  }
  y += 66;

  // 2B. MINI STAT STRIP (3 or 4 glanceable KPI cards)
  const paidOutTotal = Number(data.totals.paymentsPaise ?? 0) + Number(data.totals.advancesPaise ?? 0);
  const kpis: Array<{ lbl: string; val: string; bg: string; color: string }> = [
    { lbl: 'DAYS WORKED', val: String(data.totals.days_worked), bg: '#ffffff', color: NAVY },
    { lbl: 'TOTAL UNITS', val: String(data.totals.total_units), bg: '#e4f6f2', color: TEAL },
    { lbl: 'TOTAL EARNED', val: rs(data.totals.earnedPaise), bg: SOFT_NAVY, color: NAVY },
  ];
  if (paidOutTotal > 0) {
    kpis.push({ lbl: 'PAID / ADVANCE', val: rs(paidOutTotal), bg: '#fff5f4', color: RED });
  }
  const kGap = 8;
  const kW = (CONTENT_W - kGap * (kpis.length - 1)) / kpis.length;
  for (let i = 0; i < kpis.length; i++) {
    const k = kpis[i];
    const kx = MARGIN + i * (kW + kGap);
    c.rect(kx, y, kW, 40, { fill: k.bg, stroke: LINE, lineWidth: 0.7 });
    c.text(k.lbl, kx + kW / 2, y + 7, { size: 6.8, bold: true, color: MUTED, align: 'center' });
    c.text(k.val, kx + kW / 2, y + 19, { size: 12.2, bold: true, color: k.color, align: 'center' });
  }
  y += 54;

  // 3. MONTHLY ATTENDANCE CALENDAR (1-31)
  c.text('MONTHLY ATTENDANCE CALENDAR', MARGIN, y, { size: 8.5, bold: true, color: NAVY });
  const legends: Array<{ lbl: string; bg: string; fg: string; w: number }> = [
    { lbl: '1=Full', bg: '#eaf5e9', fg: GREEN, w: 38 },
    { lbl: '0.5=Half', bg: '#fff3d9', fg: '#805100', w: 46 },
    { lbl: '1.5=OT', bg: '#e4f6f2', fg: TEAL, w: 40 },
    { lbl: '2=2x', bg: '#eaf0fa', fg: NAVY, w: 34 },
    { lbl: 'A=Abs', bg: '#ffefed', fg: RED, w: 38 },
  ];
  let lx = PAGE_W - MARGIN;
  for (let i = legends.length - 1; i >= 0; i--) {
    const lg = legends[i];
    lx -= lg.w;
    c.rect(lx, y - 3, lg.w, 13, { fill: lg.bg });
    c.text(lg.lbl, lx + lg.w / 2, y, { size: 6.7, bold: true, color: lg.fg, align: 'center' });
    lx -= 4;
  }
  y += 16;

  const ym = data.period_start.slice(0, 7);
  const totalDays = daysInMonthOf(ym);
  const attMap = new Map<string, number>();
  for (const a of data.attendance) {
    attMap.set(a.work_date, (attMap.get(a.work_date) ?? 0) + Number(a.units));
  }

  const cols = 7;
  const gap = 4;
  const cellW = (CONTENT_W - gap * (cols - 1)) / cols;
  const cellH = 26;
  const rowsCount = Math.ceil(totalDays / cols);

  for (let d = 1; d <= totalDays; d++) {
    const idx = d - 1;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = MARGIN + col * (cellW + gap);
    const cy = y + row * (cellH + gap);
    const dateKey = `${ym}-${String(d).padStart(2, '0')}`;
    const u = attMap.get(dateKey);

    let bg = '#ffffff';
    let fg = '#9aa3af';
    let border = '#e5e9ef';
    if (u !== undefined) {
      if (u === 0) { bg = '#ffefed'; fg = RED; border = '#f3b7b3'; }
      else if (u === 0.5) { bg = '#fff3d9'; fg = '#805100'; border = '#f2d38a'; }
      else if (u === 1.5) { bg = '#e4f6f2'; fg = '#00695f'; border = '#9fd7cb'; }
      else if (u >= 2) { bg = '#eaf0fa'; fg = NAVY; border = '#adc0de'; }
      else { bg = '#eaf5e9'; fg = GREEN; border = '#a7d7a6'; }
    }

    c.rect(cx, cy, cellW, cellH, { fill: bg, stroke: border, lineWidth: 0.7 });
    c.text(String(d), cx + cellW / 2, cy + 3.5, { size: 6.8, color: '#6b7280', align: 'center' });
    c.text(u === undefined ? '-' : u === 0 ? 'A' : String(u), cx + cellW / 2, cy + 12.5, {
      size: 9.5,
      bold: u !== undefined,
      color: fg,
      align: 'center',
    });
  }
  y += rowsCount * (cellH + gap) + 14;

  // 4. EARNINGS BREAKDOWN (+ WORK LOG only when non-empty)
  const buckets = new Map<string, { label: string; count: number; earned: number }>();
  for (const a of data.attendance) {
    const u = Number(a.units);
    if (u <= 0) continue;
    const key = String(u);
    const lbl = u === 1 ? 'Full Day (1)' : u === 0.5 ? 'Half Day (0.5)' : u === 1.5 ? '1.5 Day Shift' : u === 2 ? 'Double Day (2)' : `${u} Units`;
    const cur = buckets.get(key) ?? { label: lbl, count: 0, earned: 0 };
    cur.count += 1;
    cur.earned += Number(a.earned_paise || 0);
    buckets.set(key, cur);
  }
  const bucketList = Array.from(buckets.values());
  const hasPiece = Number(data.totals.pieceEarnedPaise ?? 0) > 0;
  const hasWorkLog = data.work_done.length > 0;
  const earnW = hasWorkLog ? CONTENT_W * 0.5 - 6 : CONTENT_W;
  const earnStartY = y;

  c.text('EARNINGS BREAKDOWN', MARGIN, y, { size: 8.5, bold: true, color: NAVY });
  let ey = y + 13;
  const rowH = 20;

  if (bucketList.length === 0) {
    c.rect(MARGIN, ey, earnW, rowH, { fill: '#ffffff', stroke: LINE, lineWidth: 0.6 });
    c.text('No attendance earnings', MARGIN + 8, ey + 6, { size: 8.5, color: MUTED });
    ey += rowH;
  } else {
    for (const b of bucketList) {
      c.rect(MARGIN, ey, earnW, rowH, { fill: '#ffffff', stroke: LINE, lineWidth: 0.6 });
      c.text(`${b.count} x ${b.label}`, MARGIN + 8, ey + 6, { size: 8.5, color: INK });
      c.text(rs(b.earned), MARGIN + earnW - 8, ey + 6, { size: 8.5, bold: true, color: INK, align: 'right' });
      ey += rowH;
    }
  }
  if (hasPiece) {
    c.rect(MARGIN, ey, earnW, rowH, { fill: '#ffffff', stroke: LINE, lineWidth: 0.6 });
    c.text('Piece-rate work', MARGIN + 8, ey + 6, { size: 8.5, color: INK });
    c.text(rs(data.totals.pieceEarnedPaise ?? 0), MARGIN + earnW - 8, ey + 6, { size: 8.5, bold: true, color: INK, align: 'right' });
    ey += rowH;
  }
  c.rect(MARGIN, ey, earnW, rowH + 1, { fill: SOFT_NAVY, stroke: LINE, lineWidth: 0.7 });
  c.text(hasPiece ? 'Total Earned (Hazri + Piece)' : 'Total Earned', MARGIN + 8, ey + 6.5, { size: 8.5, bold: true, color: NAVY });
  c.text(rs(data.totals.earnedPaise), MARGIN + earnW - 8, ey + 6.5, { size: 8.8, bold: true, color: NAVY, align: 'right' });
  ey += rowH + 1;

  if (data.totals.bonusPaise > 0) {
    c.rect(MARGIN, ey, earnW, rowH, { fill: '#ffffff', stroke: LINE, lineWidth: 0.6 });
    c.text('Bonus', MARGIN + 8, ey + 6, { size: 8.5, color: GREEN });
    c.text(`+${rs(data.totals.bonusPaise)}`, MARGIN + earnW - 8, ey + 6, { size: 8.5, bold: true, color: GREEN, align: 'right' });
    ey += rowH;
  }

  let wy = earnStartY;
  if (hasWorkLog) {
    const wx = MARGIN + earnW + 12;
    const ww = CONTENT_W - earnW - 12;
    c.text('WORK LOG', wx, wy, { size: 8.5, bold: true, color: NAVY });
    wy += 13;
    c.rect(wx, wy, ww, rowH, { fill: PAPER, stroke: LINE, lineWidth: 0.6 });
    c.text('Date', wx + 6, wy + 6, { size: 7.8, bold: true, color: INK });
    c.text('Work', wx + 62, wy + 6, { size: 7.8, bold: true, color: INK });
    c.text('Qty', wx + ww - 6, wy + 6, { size: 7.8, bold: true, color: INK, align: 'right' });
    wy += rowH;
    const shownWork = data.work_done.slice(0, 6);
    for (const w of shownWork) {
      c.rect(wx, wy, ww, rowH, { fill: '#ffffff', stroke: LINE, lineWidth: 0.6 });
      c.text(formatDateDMY(w.work_date), wx + 6, wy + 6, { size: 7.6, color: MUTED });
      c.text(truncateText(w.work_type, 18), wx + 62, wy + 6, { size: 7.8, color: INK });
      c.text(`${w.quantity} ${w.unit}`, wx + ww - 6, wy + 6, { size: 7.8, bold: true, color: INK, align: 'right' });
      wy += rowH;
    }
    if (data.work_done.length > shownWork.length) {
      c.text(`+ ${data.work_done.length - shownWork.length} more work entries`, wx + 6, wy + 4, { size: 7.5, color: MUTED });
      wy += 14;
    }
  }
  y = Math.max(ey, wy) + 18;

  // 5. PAYMENTS & TRANSACTIONS (Dynamic heading: ONLY types actually present)
  const presentTypes = new Set(data.transactions.map((t) => String(t.type)));
  const headingParts: string[] = [];
  if (presentTypes.has('payment')) headingParts.push('PAYMENTS');
  if (presentTypes.has('advance')) headingParts.push('ADVANCES');
  if (presentTypes.has('deduction')) headingParts.push('DEDUCTIONS');
  if (presentTypes.has('bonus')) headingParts.push('BONUS');
  if (presentTypes.has('opening')) headingParts.push('OPENING');
  if (presentTypes.has('reversal')) headingParts.push('REVERSALS');
  const txnHeading = headingParts.length > 0 ? headingParts.join(' | ') : 'PAYMENTS';

  c.text(txnHeading, MARGIN, y, { size: 8.5, bold: true, color: NAVY });
  y += 13;

  // Table header
  c.rect(MARGIN, y, CONTENT_W, rowH, { fill: PAPER, stroke: LINE, lineWidth: 0.7 });
  c.text('Date', MARGIN + 8, y + 6, { size: 8, bold: true, color: INK });
  c.text('Type', MARGIN + 84, y + 6, { size: 8, bold: true, color: INK });
  c.text('Mode', MARGIN + 158, y + 6, { size: 8, bold: true, color: INK });
  c.text('Note', MARGIN + 220, y + 6, { size: 8, bold: true, color: INK });
  c.text('Amount', PAGE_W - MARGIN - 8, y + 6, { size: 8, bold: true, color: INK, align: 'right' });
  y += rowH;

  if (data.transactions.length === 0) {
    c.rect(MARGIN, y, CONTENT_W, 28, { fill: '#ffffff', stroke: LINE, lineWidth: 0.6 });
    c.text('No payments recorded in this month.', MARGIN + CONTENT_W / 2, y + 10, {
      size: 8.5,
      color: MUTED,
      align: 'center',
    });
    y += 28;
  } else {
    // Keep strictly 1 page by capping visible rows based on remaining vertical space
    const maxBottomForTable = PAGE_H - 165;
    const maxRows = Math.max(4, Math.floor((maxBottomForTable - y) / 19));
    const shownTxns = data.transactions.slice(0, maxRows);
    for (const tx of shownTxns) {
      const trH = 19;
      c.rect(MARGIN, y, CONTENT_W, trH, { fill: '#ffffff', stroke: LINE, lineWidth: 0.55 });
      c.text(formatDateDMY(tx.txn_date), MARGIN + 8, y + 5.5, { size: 8, color: MUTED });
      const typeTitle = tx.type.charAt(0).toUpperCase() + tx.type.slice(1);
      c.text(typeTitle, MARGIN + 84, y + 5.5, { size: 8, bold: true, color: INK });
      c.text((tx.mode ?? '-').toUpperCase(), MARGIN + 158, y + 5.5, { size: 7.8, color: MUTED });
      c.text(truncateText(tx.note ?? '', 34), MARGIN + 220, y + 5.5, { size: 7.8, color: MUTED });
      const isCredit = tx.direction === 'credit';
      c.text(`${isCredit ? '+' : '-'}${rs(tx.amount_paise)}`, PAGE_W - MARGIN - 8, y + 5.5, {
        size: 8.2,
        bold: true,
        color: isCredit ? GREEN : RED,
        align: 'right',
      });
      y += trH;
    }
    if (data.transactions.length > shownTxns.length) {
      c.rect(MARGIN, y, CONTENT_W, 18, { fill: PAPER, stroke: LINE, lineWidth: 0.5 });
      c.text(
        `+ ${data.transactions.length - shownTxns.length} more transactions included in the balance total below.`,
        MARGIN + 8,
        y + 5,
        { size: 7.6, color: MUTED }
      );
      y += 18;
    }
  }
  y += 18;

  // 6. CLOSING SUMMARY BOX (ONLY non-zero fields!)
  const t = data.totals;
  const line1Parts: string[] = [];
  if (t.openingPaise !== 0) line1Parts.push(`Opening: ${rs(t.openingPaise)}`);
  line1Parts.push(`Earned: ${rs(t.earnedPaise)}`);
  if (t.bonusPaise !== 0) line1Parts.push(`Bonus: ${t.bonusPaise > 0 ? '+' : '-'}${rs(Math.abs(t.bonusPaise))}`);

  const line2Parts: string[] = [];
  if (t.advancesPaise > 0) line2Parts.push(`Advances: -${rs(t.advancesPaise)}`);
  if (t.paymentsPaise > 0) line2Parts.push(`Payments: -${rs(t.paymentsPaise)}`);
  if (t.deductionsPaise > 0) line2Parts.push(`Deduction: -${rs(t.deductionsPaise)}`);

  const isDue = t.balancePaise > 0;
  const isAdv = t.balancePaise < 0;
  const heroBg = isDue ? '#fff3f2' : isAdv ? '#effaf0' : SOFT_NAVY;
  const heroBorder = isDue ? '#e7b1ad' : isAdv ? '#a7d7a6' : NAVY;
  const heroAccent = isDue ? RED : isAdv ? GREEN : NAVY;

  const boxH = line2Parts.length > 0 ? 64 : 54;
  c.rect(MARGIN, y, CONTENT_W, boxH, { fill: heroBg, stroke: heroBorder, lineWidth: 1.2 });
  c.rect(MARGIN, y, 5, boxH, { fill: heroAccent });
  const textY1 = line2Parts.length > 0 ? y + 17 : y + 22;
  c.text(line1Parts.join('  |  '), MARGIN + 18, textY1, { size: 9.2, bold: true, color: INK });
  if (line2Parts.length > 0) {
    c.text(line2Parts.join('  |  '), MARGIN + 18, y + 36, { size: 9.2, bold: true, color: INK });
  }

  c.text(
    isDue ? 'BALANCE DUE (DENA HAI)' : isAdv ? 'ADVANCE EXCESS (LENA HAI)' : 'SETTLED (CHUKTA)',
    PAGE_W - MARGIN - 16,
    y + (line2Parts.length > 0 ? 13 : 10),
    { size: 7.8, bold: true, color: NAVY, align: 'right' }
  );
  c.text(rs(Math.abs(t.balancePaise)), PAGE_W - MARGIN - 16, y + (line2Parts.length > 0 ? 27 : 21), {
    size: 22,
    bold: true,
    color: heroAccent,
    align: 'right',
  });

  // 7. SIGNATURE FOOTER (anchored neatly at bottom of the single A4 page)
  const sigY = Math.max(y + boxH + 40, PAGE_H - 76);
  c.line(MARGIN + 20, sigY, MARGIN + 210, sigY, INK, 0.8);
  c.text('Worker Signature', MARGIN + 115, sigY + 6, { size: 8.5, bold: true, color: MUTED, align: 'center' });
  c.line(PAGE_W - MARGIN - 210, sigY, PAGE_W - MARGIN - 20, sigY, INK, 0.8);
  c.text('Contractor Signature', PAGE_W - MARGIN - 115, sigY + 6, { size: 8.5, bold: true, color: MUTED, align: 'center' });
  c.text('Powered by HazriBook  |  Digital Site Register', PAGE_W / 2, PAGE_H - 30, { size: 7.5, color: '#7b8794', align: 'center' });

  // Assemble valid PDF 1.4 document with exact byte offsets
  const contentStream = c.buildStream();
  const streamLen = Buffer.byteLength(contentStream, 'latin1');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamLen} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  const header = '%PDF-1.4\n';
  const chunks: Buffer[] = [Buffer.from(header, 'latin1')];
  const offsets: number[] = [0];
  let pos = Buffer.byteLength(header, 'latin1');

  for (const obj of objects) {
    offsets.push(pos);
    const buf = Buffer.from(obj, 'latin1');
    chunks.push(buf);
    pos += buf.length;
  }

  const xrefPos = pos;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  chunks.push(Buffer.from(xref + trailer, 'latin1'));

  return Buffer.concat(chunks);
}
