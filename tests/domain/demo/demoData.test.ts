import { describe, expect, it } from 'vitest';
import {
  demoAccount,
  demoAccountId,
  demoImportBatchId,
  demoTransactions,
} from '../../../src/demo/demoData';
import { diffDays } from '../../../src/domain/dates';
import { assertMinorUnit } from '../../../src/domain/money';

// Golden expectations for the demo fixture (src/demo/demoData.ts). These are
// hand-checked expected values, not snapshots: changing the dataset should
// fail here deliberately until the new values are verified by hand.

const sumMinor = (amounts: number[]): number =>
  amounts.reduce((total, amount) => total + amount, 0);

describe('demoAccount anchor', () => {
  it('is the known PHP anchor as of the day before the first transaction', () => {
    expect(demoAccount).toEqual({
      id: 'demo-account-main',
      name: 'Main Account (Demo)',
      currency: 'PHP',
      anchorBalanceMinor: 4_650_000, // PHP 46,500.00
      anchorDate: '2026-06-30',
    });
  });
});

describe('demoTransactions shape', () => {
  it('has 68 transactions in one PHP demo account and batch', () => {
    expect(demoTransactions).toHaveLength(68);
    for (const txn of demoTransactions) {
      expect(txn.accountId).toBe(demoAccountId);
      expect(txn.currency).toBe('PHP');
      expect(txn.importBatchId).toBe(demoImportBatchId);
      expect(txn.categoryId).not.toBeNull();
    }
    expect(
      [...new Set(demoTransactions.map((txn) => txn.categoryId))].sort(),
    ).toEqual([
      'food-delivery',
      'food-dining',
      'groceries',
      'health',
      'housing',
      'income',
      'shopping',
      'subscriptions',
      'transport',
    ]);
  });

  it('uses valid ISO dates inside Jul-Dec 2026, in chronological order', () => {
    for (const txn of demoTransactions) {
      expect(txn.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(diffDays(txn.date, txn.date)).toBe(0); // throws if not real
      expect(txn.date >= '2026-07-01' && txn.date <= '2026-12-31').toBe(true);
    }
    for (let i = 1; i < demoTransactions.length; i++) {
      expect(
        diffDays(demoTransactions[i].date, demoTransactions[i - 1].date),
      ).toBeGreaterThanOrEqual(0);
    }
    expect(demoTransactions[0].date).toBe('2026-07-03');
    expect(demoTransactions[demoTransactions.length - 1].date).toBe(
      '2026-12-31',
    );
  });

  it('stores every amount as integer centavos', () => {
    for (const txn of demoTransactions) {
      expect(Number.isSafeInteger(txn.amountMinor)).toBe(true);
      expect(() => assertMinorUnit(txn.amountMinor)).not.toThrow();
    }
    expect(demoAccount.anchorBalanceMinor).toBe(4_650_000);
  });

  it('assigns sequential ids in chronological order', () => {
    const expectedIds = Array.from(
      { length: 68 },
      (_, i) => `demo-txn-${String(i + 1).padStart(3, '0')}`,
    );
    expect(demoTransactions.map((txn) => txn.id)).toEqual(expectedIds);
  });
});

describe('known transactions', () => {
  it('starts with the first GCash grocery payment', () => {
    expect(demoTransactions[0]).toEqual({
      id: 'demo-txn-001',
      accountId: 'demo-account-main',
      date: '2026-07-03',
      amountMinor: -421_875, // PHP 4,218.75
      currency: 'PHP',
      rawDescription: 'GCASH - SM SUPERMARKET',
      merchant: 'SM Supermarket',
      categoryId: 'groceries',
      importBatchId: 'demo-import-2026-h2',
      dedupeKey: 'c99bfa50',
    });
  });

  it('pays semi-monthly payroll on the 15th and the last day', () => {
    const payroll = demoTransactions.filter(
      (txn) => txn.rawDescription === 'PAYROLL - KASAMA TECHNOLOGIES INC',
    );
    expect(payroll.map((txn) => txn.date)).toEqual([
      '2026-07-15',
      '2026-07-31',
      '2026-08-15',
      '2026-08-31',
      '2026-09-15',
      '2026-09-30',
      '2026-10-15',
      '2026-10-31',
      '2026-11-15',
      '2026-11-30',
      '2026-12-15',
      '2026-12-31',
    ]);
    for (const txn of payroll) {
      expect(txn.amountMinor).toBe(2_600_000); // PHP 26,000 per cut-off
      expect(txn.merchant).toBe('Kasama Technologies Payroll');
      expect(txn.categoryId).toBe('income');
    }
  });

  it('charges fixed rent on the 5th', () => {
    const rentTxns = demoTransactions.filter(
      (txn) => txn.merchant === 'Sunrise Residences',
    );
    expect(rentTxns.map((txn) => txn.date)).toEqual([
      '2026-07-05',
      '2026-08-05',
      '2026-09-05',
      '2026-10-05',
      '2026-11-05',
      '2026-12-05',
    ]);
    for (const txn of rentTxns) {
      expect(txn.amountMinor).toBe(-1_700_000); // PHP 17,000
      expect(txn.categoryId).toBe('housing');
    }
  });

  it('steps the PlayBox subscription from PHP 249 to PHP 299 in October', () => {
    const subs = demoTransactions.filter(
      (txn) => txn.merchant === 'PlayBox Streaming',
    );
    expect(subs.map((txn) => txn.date)).toEqual([
      '2026-07-10',
      '2026-08-10',
      '2026-09-10',
      '2026-10-10',
      '2026-11-10',
      '2026-12-10',
    ]);
    expect(subs.map((txn) => txn.amountMinor)).toEqual([
      -24_900, -24_900, -24_900, -29_900, -29_900, -29_900,
    ]);
  });

  it('contains exactly one 13th-month payment, in December', () => {
    const thirteenth = demoTransactions.filter((txn) =>
      txn.rawDescription.includes('13TH MONTH'),
    );
    expect(thirteenth).toHaveLength(1);
    expect(thirteenth[0]).toEqual({
      id: 'demo-txn-064',
      accountId: 'demo-account-main',
      date: '2026-12-18',
      amountMinor: 5_200_000, // PHP 52,000
      currency: 'PHP',
      rawDescription: '13TH MONTH PAY - KASAMA TECHNOLOGIES INC',
      merchant: 'Kasama Technologies Payroll',
      categoryId: 'income',
      importBatchId: 'demo-import-2026-h2',
      dedupeKey: 'f581c452',
    });
  });

  it('ends with the December 31 payroll', () => {
    expect(demoTransactions[demoTransactions.length - 1]).toEqual({
      id: 'demo-txn-068',
      accountId: 'demo-account-main',
      date: '2026-12-31',
      amountMinor: 2_600_000,
      currency: 'PHP',
      rawDescription: 'PAYROLL - KASAMA TECHNOLOGIES INC',
      merchant: 'Kasama Technologies Payroll',
      categoryId: 'income',
      importBatchId: 'demo-import-2026-h2',
      dedupeKey: '52c7c625',
    });
  });
});

describe('dedupe stability', () => {
  it('gives every transaction a unique id and dedupe key', () => {
    expect(new Set(demoTransactions.map((txn) => txn.id)).size).toBe(68);
    const keys = demoTransactions.map((txn) => txn.dedupeKey);
    expect(new Set(keys).size).toBe(68);
    for (const key of keys) {
      expect(key).toMatch(/^[0-9a-f]{8}$/);
    }
  });

  it('has no duplicate (account, date, amount, rawDescription) tuples', () => {
    const tuples = demoTransactions.map(
      (txn) =>
        `${txn.accountId}|${txn.date}|${txn.amountMinor}|${txn.rawDescription}`,
    );
    expect(new Set(tuples).size).toBe(68);
    // Re-importing the same fixture must therefore dedupe to nothing new:
    // every key is already present exactly once in the first import.
    const firstImportKeys = new Set(
      demoTransactions.map((txn) => txn.dedupeKey),
    );
    for (const txn of demoTransactions) {
      expect(firstImportKeys.has(txn.dedupeKey)).toBe(true);
    }
  });
});

describe('totals and balance path', () => {
  it('totals income, outflow, and net flow to known centavo values', () => {
    const income = sumMinor(
      demoTransactions
        .filter((txn) => txn.amountMinor > 0)
        .map((txn) => txn.amountMinor),
    );
    const outflow = sumMinor(
      demoTransactions
        .filter((txn) => txn.amountMinor < 0)
        .map((txn) => txn.amountMinor),
    );
    expect(income).toBe(36_400_000); // 12 x 26,000 + 52,000 13th month
    expect(outflow).toBe(-25_178_855);
    expect(income + outflow).toBe(11_221_145);
    expect(demoAccount.anchorBalanceMinor + income + outflow).toBe(15_871_145);
  });

  it('rolls the anchor forward to known month-end balances', () => {
    const monthEnds: Array<[string, number]> = [
      ['2026-07-31', 5_956_420],
      ['2026-08-31', 7_095_885],
      ['2026-09-30', 8_377_950],
      ['2026-10-31', 9_478_600],
      ['2026-11-30', 10_376_660],
      ['2026-12-31', 15_871_145],
    ];
    for (const [monthEnd, expectedBalance] of monthEnds) {
      const rolled = demoTransactions
        .filter((txn) => txn.date <= monthEnd)
        .reduce(
          (balance, txn) => balance + txn.amountMinor,
          demoAccount.anchorBalanceMinor,
        );
      expect(rolled).toBe(expectedBalance);
    }
  });

  it('never dips below zero; the tightest point is 2026-07-12', () => {
    let balance = demoAccount.anchorBalanceMinor;
    let minBalance = balance;
    let minDate = demoAccount.anchorDate;
    for (const txn of demoTransactions) {
      balance += txn.amountMinor;
      if (balance < minBalance) {
        minBalance = balance;
        minDate = txn.date;
      }
    }
    expect(minBalance).toBe(2_135_175); // PHP 21,351.75
    expect(minDate).toBe('2026-07-12');
    expect(balance).toBe(15_871_145);
  });
});
