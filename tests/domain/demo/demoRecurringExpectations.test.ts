import { describe, expect, it } from 'vitest';
import { demoTransactions } from '../../../src/demo/demoData';
import { addDays, diffDays } from '../../../src/domain/dates';
import type { Transaction } from '../../../src/domain/types';

// Golden expectations for what a correct recurring detector must find in the
// demo fixture. The detector itself is a later step; these tests pin the
// expected items with hand-checked values (dates, amounts, gaps, creep) so
// that step has an unambiguous target. The small helpers below only read the
// known series back out of the fixture; they are not a detector.

function series(merchant: string, amountMinor?: number): Transaction[] {
  return demoTransactions
    .filter(
      (txn) =>
        txn.merchant === merchant &&
        (amountMinor === undefined || txn.amountMinor === amountMinor),
    )
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function gapsBetween(dates: string[]): number[] {
  const gaps: number[] = [];
  for (let i = 1; i < dates.length; i++) {
    gaps.push(diffDays(dates[i], dates[i - 1]));
  }
  return gaps;
}

// Median of an odd-length list (all gap/amount series here are odd-length
// where a median is taken, except where noted).
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

// Price creep per the spec definition: latest amount vs the median of all
// earlier amounts, as a percentage increase in outflow magnitude.
function creepPct(seriesAmountsMinor: number[]): number {
  const magnitudes = seriesAmountsMinor.map((amount) => Math.abs(amount));
  const earlierMedian = median(magnitudes.slice(0, -1));
  const latest = magnitudes[magnitudes.length - 1];
  return ((latest - earlierMedian) / earlierMedian) * 100;
}

describe('expected recurring: semi-monthly payroll', () => {
  it('is detected as semi-monthly on the 15th and last day', () => {
    // Amount filter excludes the December 13th-month payment, which shares
    // the merchant but is a different (double) amount.
    const payroll = series('Kasama Technologies Payroll', 2_600_000);
    expect(payroll).toHaveLength(12);
    for (const txn of payroll) {
      expect(txn.amountMinor).toBeGreaterThan(0); // income
    }
    expect(payroll.map((txn) => txn.date.slice(8))).toEqual([
      '15',
      '31',
      '15',
      '31',
      '15',
      '30',
      '15',
      '31',
      '15',
      '30',
      '15',
      '31',
    ]);
    // Cadence a detector should report: { kind: 'semi-monthly', days: [15, 'last'] }
    const gaps = gapsBetween(payroll.map((txn) => txn.date));
    expect(gaps).toEqual([16, 15, 16, 15, 15, 15, 16, 15, 15, 15, 16]);
    expect(median(gaps)).toBe(15);
    expect(payroll[payroll.length - 1].date).toBe('2026-12-31');
    expect(addDays(payroll[payroll.length - 1].date, 15)).toBe('2027-01-15');
  });

  it('has a constant amount, so no price creep', () => {
    const payroll = series('Kasama Technologies Payroll', 2_600_000);
    expect(new Set(payroll.map((txn) => txn.amountMinor)).size).toBe(1);
    expect(creepPct(payroll.map((txn) => txn.amountMinor))).toBe(0);
  });
});

describe('expected recurring: rent', () => {
  it('is detected as monthly on the 5th with a constant amount', () => {
    const rentTxns = series('Sunrise Residences');
    expect(rentTxns).toHaveLength(6);
    expect(rentTxns.map((txn) => txn.date)).toEqual([
      '2026-07-05',
      '2026-08-05',
      '2026-09-05',
      '2026-10-05',
      '2026-11-05',
      '2026-12-05',
    ]);
    for (const txn of rentTxns) {
      expect(txn.amountMinor).toBe(-1_700_000);
    }
    // Cadence a detector should report: { kind: 'monthly', day: 5 }
    const gaps = gapsBetween(rentTxns.map((txn) => txn.date));
    expect(gaps).toEqual([31, 31, 30, 31, 30]);
    expect(median(gaps)).toBe(31);
    expect(addDays(rentTxns[rentTxns.length - 1].date, 31)).toBe('2027-01-05');
    expect(creepPct(rentTxns.map((txn) => txn.amountMinor))).toBe(0);
  });
});

describe('expected recurring: PlayBox subscription with price creep', () => {
  it('is detected as monthly on the 10th', () => {
    const subs = series('PlayBox Streaming');
    expect(subs).toHaveLength(6);
    expect(subs.map((txn) => txn.date)).toEqual([
      '2026-07-10',
      '2026-08-10',
      '2026-09-10',
      '2026-10-10',
      '2026-11-10',
      '2026-12-10',
    ]);
    // Cadence a detector should report: { kind: 'monthly', day: 10 }
    const gaps = gapsBetween(subs.map((txn) => txn.date));
    expect(gaps).toEqual([31, 31, 30, 31, 30]);
    expect(median(gaps)).toBe(31);
    expect(addDays(subs[subs.length - 1].date, 31)).toBe('2027-01-10');
  });

  it('flags price creep: PHP 249.00 steps to PHP 299.00 in October', () => {
    const subs = series('PlayBox Streaming');
    const amounts = subs.map((txn) => txn.amountMinor);
    expect(amounts).toEqual([
      -24_900, -24_900, -24_900, -29_900, -29_900, -29_900,
    ]);
    // The step lands between the September and October charges.
    expect(amounts[2]).toBe(-24_900);
    expect(amounts[3]).toBe(-29_900);
    const creep = creepPct(amounts);
    expect(creep).toBeCloseTo(20.08, 2); // (299 - 249) / 249 * 100
    expect(creep).toBeGreaterThan(5); // above the flag threshold in the spec
  });
});

describe('expected non-recurring items', () => {
  it('excludes the single 13th-month payment from the payroll series', () => {
    const thirteenth = demoTransactions.filter(
      (txn) => txn.amountMinor === 5_200_000,
    );
    expect(thirteenth).toHaveLength(1);
    expect(thirteenth[0].date).toBe('2026-12-18');
    expect(thirteenth[0].merchant).toBe('Kasama Technologies Payroll');
    // Same merchant, 13 occurrences in total; the payroll amount cluster
    // (PHP 26,000) still holds exactly the 12 semi-monthly payments.
    expect(series('Kasama Technologies Payroll')).toHaveLength(13);
    expect(series('Kasama Technologies Payroll', 2_600_000)).toHaveLength(12);
  });

  it('keeps every GCash merchant below the >= 3 occurrences rule', () => {
    const gcashTxns = demoTransactions.filter((txn) =>
      txn.rawDescription.startsWith('GCASH - '),
    );
    expect(gcashTxns).toHaveLength(43);
    for (const txn of gcashTxns) {
      expect(txn.amountMinor).toBeLessThan(0);
    }
    const counts = new Map<string, number>();
    for (const txn of gcashTxns) {
      counts.set(txn.merchant, (counts.get(txn.merchant) ?? 0) + 1);
    }
    expect(counts.size).toBe(26);
    for (const count of counts.values()) {
      expect(count).toBeLessThanOrEqual(2);
    }
    const total = gcashTxns.reduce((sum, txn) => sum + txn.amountMinor, 0);
    expect(total).toBe(-14_814_455); // PHP 148,144.55 of variable spending
  });

  it('has exactly three merchants with >= 3 occurrences in the whole fixture', () => {
    const counts = new Map<string, number>();
    for (const txn of demoTransactions) {
      counts.set(txn.merchant, (counts.get(txn.merchant) ?? 0) + 1);
    }
    const frequent = [...counts.entries()]
      .filter(([, count]) => count >= 3)
      .map(([merchant]) => merchant)
      .sort();
    expect(frequent).toEqual([
      'Kasama Technologies Payroll',
      'PlayBox Streaming',
      'Sunrise Residences',
    ]);
  });
});
