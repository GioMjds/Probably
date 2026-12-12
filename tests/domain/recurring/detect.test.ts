import { describe, expect, it } from 'vitest';
import { demoTransactions } from '../../../src/demo/demoData';
import { detectRecurring } from '../../../src/domain/recurring/detect';
import type { Transaction } from '../../../src/domain/types';

// The detector must reproduce the golden expectations pinned in
// demoRecurringExpectations.test.ts against the same fixture.

function txn(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'x',
    accountId: 'a',
    date: '2026-01-15',
    amountMinor: -10000,
    currency: 'PHP',
    rawDescription: 'X',
    merchant: 'X',
    categoryId: null,
    importBatchId: 'b',
    dedupeKey: 'k',
    ...overrides,
  };
}

describe('detectRecurring on the demo fixture', () => {
  const items = detectRecurring(demoTransactions);
  const byMerchant = new Map(items.map((i) => [i.merchant, i]));

  it('finds exactly the three recurring merchants', () => {
    expect([...byMerchant.keys()].sort()).toEqual([
      'Kasama Technologies Payroll',
      'PlayBox Streaming',
      'Sunrise Residences',
    ]);
  });

  it('detects semi-monthly payroll on the 15th and last day', () => {
    const payroll = byMerchant.get('Kasama Technologies Payroll');
    expect(payroll?.kind).toBe('income');
    expect(payroll?.cadence).toEqual({ kind: 'semi-monthly', days: [15, 'last'] });
    expect(payroll?.typicalAmountMinor).toBe(2600000);
    expect(payroll?.nextExpectedDate).toBe('2027-01-15');
    expect(payroll?.priceCreepPct).toBeNull();
    expect(payroll?.confidence).toBeGreaterThan(0.9);
    expect(payroll?.status).toBe('detected');
  });

  it('detects monthly rent on the 5th', () => {
    const rent = byMerchant.get('Sunrise Residences');
    expect(rent?.cadence).toEqual({ kind: 'monthly', day: 5 });
    expect(rent?.typicalAmountMinor).toBe(-1700000);
    expect(rent?.nextExpectedDate).toBe('2027-01-05');
  });

  it('detects PlayBox monthly on the 10th with price creep', () => {
    const subs = byMerchant.get('PlayBox Streaming');
    expect(subs?.cadence).toEqual({ kind: 'monthly', day: 10 });
    expect(subs?.nextExpectedDate).toBe('2027-01-10');
    expect(subs?.priceCreepPct).toBeCloseTo(20.1, 1);
  });
});

describe('detectRecurring edge cases', () => {
  it('excludes merchants with fewer than 3 occurrences', () => {
    const items = detectRecurring([
      txn({ date: '2026-01-01' }),
      txn({ date: '2026-02-01' }),
    ]);
    expect(items).toEqual([]);
  });

  it('excludes irregular series', () => {
    const items = detectRecurring([
      txn({ date: '2026-01-01' }),
      txn({ date: '2026-01-06' }),
      txn({ date: '2026-02-15' }),
      txn({ date: '2026-03-02' }),
    ]);
    expect(items).toEqual([]);
  });

  it('infers an interval cadence for non-anchored series', () => {
    const items = detectRecurring([
      txn({ date: '2026-01-03' }),
      txn({ date: '2026-01-17' }),
      txn({ date: '2026-01-31' }),
      txn({ date: '2026-02-14' }),
    ]);
    expect(items).toHaveLength(1);
    expect(items[0]?.cadence).toEqual({ kind: 'interval', days: 14 });
    expect(items[0]?.nextExpectedDate).toBe('2026-02-28');
  });
});
