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
});
