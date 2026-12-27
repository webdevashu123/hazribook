import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import {
  buildWhatsAppSummaryMessage,
  calculateDailyEarnings,
  calculateLedgerBalance,
  calculateMonthlyStaffEarnings,
  calculatePieceWorkEarnings,
  formatINRPaise,
  resolveMonthlyDivisor,
  roundHalfUp,
  rupeesToPaise,
  summarizeWorkerPeriod,
} from '../src/calc/engine';

const casesPath = path.resolve(__dirname, '../../shared/calc-test-cases.json');
const cases = JSON.parse(fs.readFileSync(casesPath, 'utf8'));

describe('Shared Calculation Engine (PRD Section 5)', () => {
  it('passes all shared dailyEarnings cases', () => {
    for (const c of cases.dailyEarnings) {
      const res = calculateDailyEarnings({
        units: c.units,
        dayRatePaise: c.dayRatePaise,
        otHours: c.otHours,
        otMultiplier: c.otMultiplier,
      });
      assert.equal(res.earnedPaise, c.expectedPaise, `Failed case: ${c.name}`);
      assert.equal(res.warnings.length > 0, c.expectWarning, `Warning mismatch: ${c.name}`);
    }
  });

  it('passes all shared monthlyStaff cases', () => {
    for (const c of cases.monthlyStaff) {
      const res = calculateMonthlyStaffEarnings(
        c.monthlySalaryPaise,
        c.divisor,
        c.payableDays
      );
      assert.equal(res.dailyRatePaise, c.expectedDailyRatePaise, `Daily rate mismatch: ${c.name}`);
      assert.equal(res.earnedPaise, c.expectedEarnedPaise, `Earned mismatch: ${c.name}`);
    }
  });

  it('resolves monthly divisor including actual days in leap/non-leap months', () => {
    assert.equal(resolveMonthlyDivisor('26'), 26);
    assert.equal(resolveMonthlyDivisor('30'), 30);
    assert.equal(resolveMonthlyDivisor('actual', 2026, 12), 31);
    assert.equal(resolveMonthlyDivisor('actual', 2024, 2), 29);
    assert.equal(resolveMonthlyDivisor('actual', 2026, 2), 28);
  });

  it('passes all shared pieceWork cases', () => {
    for (const c of cases.pieceWork) {
      assert.equal(
        calculatePieceWorkEarnings(c.quantity, c.ratePerUnitPaise),
        c.expectedPaise,
        `Failed case: ${c.name}`
      );
    }
  });

  it('passes all shared ledgerBalances cases (including PRD Ramesh example)', () => {
    for (const c of cases.ledgerBalances) {
      const res = calculateLedgerBalance({
        openingPaise: c.openingPaise,
        attendanceEarningsPaise: c.attendanceEarningsPaise,
        pieceEarningsPaise: c.pieceEarningsPaise,
        transactions: c.transactions,
      });
      assert.equal(res.earnedPaise, c.expected.earnedPaise, `earned mismatch: ${c.name}`);
      assert.equal(res.bonusPaise, c.expected.bonusPaise, `bonus mismatch: ${c.name}`);
      assert.equal(res.advancesPaise, c.expected.advancesPaise, `advances mismatch: ${c.name}`);
      assert.equal(res.paymentsPaise, c.expected.paymentsPaise, `payments mismatch: ${c.name}`);
      assert.equal(res.deductionsPaise, c.expected.deductionsPaise, `deductions mismatch: ${c.name}`);
      assert.equal(res.balancePaise, c.expected.balancePaise, `balance mismatch: ${c.name}`);
    }
  });

  it('formats INR with Indian grouping properly', () => {
    for (const c of cases.indianFormatting) {
      assert.equal(formatINRPaise(c.paise), c.expected, `INR format mismatch: ${c.paise}`);
    }
  });

  it('builds a mathematically transparent WhatsApp message (fixing PRD p.14 omission)', () => {
    const msg = buildWhatsAppSummaryMessage({
      workerName: 'Ramesh Kumar',
      periodLabel: 'Dec 2026',
      totalUnits: 25.5,
      openingPaise: 0,
      earnedPaise: 1530000,
      bonusPaise: 50000,
      advancesPaise: 500000,
      paymentsPaise: 500000,
      deductionsPaise: 20000,
      balancePaise: 560000,
    });
    assert.ok(msg.includes('Ramesh ji, Dec 2026 ka hisaab'));
    assert.ok(msg.includes('Kamayi: ₹15,300'));
    assert.ok(msg.includes('Bonus: +₹500'));
    assert.ok(msg.includes('Paid / Advance: -₹10,000'));
    assert.ok(msg.includes('Deduction: -₹200'));
    assert.ok(msg.includes('Baaki (Dena hai): ₹5,600'));
  });

  it('rejects invalid units and non-integer paise', () => {
    assert.throws(() => calculateDailyEarnings({ units: 3.5, dayRatePaise: 50000 }));
    assert.throws(() => calculateDailyEarnings({ units: -0.5, dayRatePaise: 50000 }));
    assert.throws(() => calculateDailyEarnings({ units: 1, dayRatePaise: 500.5 }));
  });

  it('handles half-up rounding and rupeesToPaise accurately', () => {
    assert.equal(roundHalfUp(0.5), 1);
    assert.equal(roundHalfUp(49999.5), 50000);
    assert.equal(roundHalfUp(-0.5), -1);
    assert.equal(rupeesToPaise(687.5), 68750);
  });

  it('GOLDEN B5/RP-1/RP-2/RP-3: summarizeWorkerPeriod reconciles Anil, Deepak, Irfan, Suresh & Month-wise Dec 2026', () => {
    const anil = summarizeWorkerPeriod({
      openingPaise: 3388484,
      attendanceRows: [{ earnedPaise: 1315389 }, { earnedPaise: 138464 }, { earnedPaise: 311541 }],
      pieceEarningsPaise: [333000],
      transactions: [
        { type: 'advance', direction: 'debit', amountPaise: 150000 },
        { type: 'payment', direction: 'debit', amountPaise: 400000 },
      ],
    });
    assert.equal(anil.attendanceEarnedPaise, 1765394);
    assert.equal(anil.pieceEarnedPaise, 333000);
    assert.equal(anil.earnedPaise, 2098394);
    assert.equal(anil.payablePaise, 3388484 + 2098394 - 150000 - 400000);

    const deepak = summarizeWorkerPeriod({
      attendanceRows: [{ earnedPaise: 1500000 }],
      pieceEarningsPaise: [360000],
      transactions: [],
    });
    assert.equal(deepak.earnedPaise, 1860000);

    const irfan = summarizeWorkerPeriod({
      attendanceRows: [{ earnedPaise: 2240000 }],
      pieceEarningsPaise: [352000],
      transactions: [],
    });
    assert.equal(irfan.earnedPaise, 2592000);

    const suresh = summarizeWorkerPeriod({
      attendanceRows: [{ earnedPaise: 1650000 }],
      pieceEarningsPaise: [800000],
      transactions: [],
    });
    assert.equal(suresh.earnedPaise, 2450000);

    const restAtt = 875000 + 1560000 + 1170000;
    const totalAtt =
      anil.attendanceEarnedPaise +
      deepak.attendanceEarnedPaise +
      irfan.attendanceEarnedPaise +
      suresh.attendanceEarnedPaise +
      restAtt;
    const totalPiece =
      anil.pieceEarnedPaise +
      deepak.pieceEarnedPaise +
      irfan.pieceEarnedPaise +
      suresh.pieceEarnedPaise;
    assert.equal(totalAtt, 10760394);
    assert.equal(totalPiece, 1845000);
    assert.equal(totalAtt + totalPiece, 12605394);

    const dec = summarizeWorkerPeriod({
      openingPaise: 0,
      attendanceRows: [{ earnedPaise: totalAtt }],
      pieceEarningsPaise: [totalPiece],
      transactions: [
        { type: 'bonus', direction: 'credit', amountPaise: 50000 },
        { type: 'advance', direction: 'debit', amountPaise: 150000 },
        { type: 'payment', direction: 'debit', amountPaise: 1900000 },
        { type: 'deduction', direction: 'debit', amountPaise: 30000 },
        { type: 'opening', direction: 'credit', amountPaise: 1315000 },
        { type: 'opening', direction: 'debit', amountPaise: 120000 },
      ],
    });
    assert.equal(dec.earnedPaise, 12605394);
    assert.equal(dec.adjustmentsPaise, 1195000);
    assert.equal(dec.periodNetPaise, 11770394);
    assert.equal(
      dec.earnedPaise + dec.bonusPaise + dec.adjustmentsPaise - dec.advancesPaise - dec.paidPaise - dec.deductionsPaise,
      dec.periodNetPaise
    );
  });
});
