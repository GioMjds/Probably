import type { Account, RecurringItem, Transaction } from '../domain/types';

// Golden demo fixture: Jul-Dec 2026, one PHP account. Amounts are integer
// centavos (negative = outflow). Ids are sequential in chronological order;
// dedupeKey is FNV-1a over accountId|date|amountMinor|rawDescription.
// Expected values are pinned in tests/domain/demo/ — change this file only
// with hand-verified updates to those tests.
export const demoAccountId = 'demo-account-main';
export const demoImportBatchId = 'demo-import-2026-h2';

export const demoAccount: Account = {
  id: demoAccountId,
  name: 'Main Account (Demo)',
  currency: 'PHP',
  anchorBalanceMinor: 4650000, // PHP 46,500.00
  anchorDate: '2026-06-30', // day before the first transaction
};

function dedupeKeyFor(date: string, amountMinor: number, rawDescription: string): string {
  const s = `${demoAccountId}|${date}|${amountMinor}|${rawDescription}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function t(
  date: string,
  amountMinor: number,
  merchant: string,
  categoryId: string,
  rawDescription?: string,
): Omit<Transaction, 'id' | 'dedupeKey'> {
  return {
    accountId: demoAccountId,
    date,
    amountMinor,
    currency: 'PHP',
    rawDescription: rawDescription ?? `GCASH - ${merchant.toUpperCase()}`,
    merchant,
    categoryId,
    importBatchId: demoImportBatchId,
  };
}

const rows: Omit<Transaction, 'id' | 'dedupeKey'>[] = [
  // 2026-07
  t('2026-07-03', -421875, 'SM Supermarket', 'groceries'),
  t('2026-07-05', -1700000, 'Sunrise Residences', 'housing', 'SUNRISE RESIDENCES RENT'),
  t('2026-07-10', -24900, 'PlayBox Streaming', 'subscriptions', 'PLAYBOX STREAMING SUBSCRIPTION'),
  t('2026-07-12', -368050, 'Puregold', 'groceries'),
  t('2026-07-15', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
  t('2026-07-17', -412300, 'GrabFood', 'food-delivery'),
  t('2026-07-19', -96400, 'Angkas', 'transport'),
  t('2026-07-22', -385900, 'Mercury Drug', 'health'),
  t('2026-07-26', -218600, 'Jollibee', 'food-dining'),
  t('2026-07-29', -265555, 'Shopee', 'shopping'),
  t('2026-07-31', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
  // 2026-08
  t('2026-08-02', -186400, 'McDonalds', 'food-dining'),
  t('2026-08-05', -1700000, 'Sunrise Residences', 'housing', 'SUNRISE RESIDENCES RENT'),
  t('2026-08-08', -412500, 'Watsons', 'health'),
  t('2026-08-10', -24900, 'PlayBox Streaming', 'subscriptions', 'PLAYBOX STREAMING SUBSCRIPTION'),
  t('2026-08-12', -524600, 'Robinsons Supermarket', 'groceries'),
  t('2026-08-15', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
  t('2026-08-17', -298300, 'foodpanda', 'food-delivery'),
  t('2026-08-21', -124600, 'JoyRide', 'transport'),
  t('2026-08-25', -412700, 'Lazada', 'shopping'),
  t('2026-08-28', -376535, 'SM Supermarket', 'groceries'),
  t('2026-08-31', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
  // 2026-09
  t('2026-09-03', -145600, 'Starbucks', 'food-dining'),
  t('2026-09-05', -1700000, 'Sunrise Residences', 'housing', 'SUNRISE RESIDENCES RENT'),
  t('2026-09-07', -612400, 'Landers', 'groceries'),
  t('2026-09-10', -24900, 'PlayBox Streaming', 'subscriptions', 'PLAYBOX STREAMING SUBSCRIPTION'),
  t('2026-09-11', -284900, 'Uniqlo', 'shopping'),
  t('2026-09-15', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
  t('2026-09-15', -96700, 'Southstar Drug', 'health'),
  t('2026-09-19', -385200, 'Petron', 'transport'),
  t('2026-09-23', -312800, 'GrabFood', 'food-delivery'),
  t('2026-09-27', -355435, 'Healthy Options', 'health'),
  t('2026-09-30', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
  // 2026-10
  t('2026-10-02', -198400, 'Army Navy', 'food-dining'),
  t('2026-10-05', -1700000, 'Sunrise Residences', 'housing', 'SUNRISE RESIDENCES RENT'),
  t('2026-10-06', -598200, 'Puregold', 'groceries'),
  t('2026-10-10', -29900, 'PlayBox Streaming', 'subscriptions', 'PLAYBOX STREAMING SUBSCRIPTION'),
  t('2026-10-13', -286500, 'Maxs Restaurant', 'food-dining'),
  t('2026-10-15', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
  t('2026-10-18', -298600, 'Jollibee', 'food-dining'),
  t('2026-10-22', -92400, 'Angkas', 'transport'),
  t('2026-10-26', -648900, 'Mercury Drug', 'health'),
  t('2026-10-29', -246450, 'Lazada', 'shopping'),
  t('2026-10-31', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
  // 2026-11
  t('2026-11-02', -214800, 'Yellow Cab', 'food-dining'),
  t('2026-11-05', -1700000, 'Sunrise Residences', 'housing', 'SUNRISE RESIDENCES RENT'),
  t('2026-11-08', -168900, 'McDonalds', 'food-dining'),
  t('2026-11-10', -29900, 'PlayBox Streaming', 'subscriptions', 'PLAYBOX STREAMING SUBSCRIPTION'),
  t('2026-11-12', -112400, 'JoyRide', 'transport'),
  t('2026-11-15', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
  t('2026-11-16', -452300, 'Watsons', 'health'),
  t('2026-11-20', -298600, 'foodpanda', 'food-delivery'),
  t('2026-11-24', -845200, 'Robinsons Supermarket', 'groceries'),
  t('2026-11-28', -479840, 'Shopee', 'shopping'),
  t('2026-11-30', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
  // 2026-12
  t('2026-12-02', -598400, 'Metro Gaisano', 'groceries'),
  t('2026-12-05', -1700000, 'Sunrise Residences', 'housing', 'SUNRISE RESIDENCES RENT'),
  t('2026-12-07', -186700, 'National Book Store', 'shopping'),
  t('2026-12-10', -29900, 'PlayBox Streaming', 'subscriptions', 'PLAYBOX STREAMING SUBSCRIPTION'),
  t('2026-12-11', -486300, 'Decathlon', 'shopping'),
  t('2026-12-14', -412500, 'H&M', 'shopping'),
  t('2026-12-15', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
  t('2026-12-16', -124600, 'Starbucks', 'food-dining'),
  t('2026-12-18', 5200000, 'Kasama Technologies Payroll', 'income', '13TH MONTH PAY - KASAMA TECHNOLOGIES INC'),
  t('2026-12-21', -712800, 'Landers', 'groceries'),
  t('2026-12-26', -412500, 'Uniqlo', 'shopping'),
  t('2026-12-29', -241815, 'Petron', 'transport'),
  t('2026-12-31', 2600000, 'Kasama Technologies Payroll', 'income', 'PAYROLL - KASAMA TECHNOLOGIES INC'),
];

export const demoTransactions: Transaction[] = rows.map((row, i) => ({
  ...row,
  id: `demo-txn-${String(i + 1).padStart(3, '0')}`,
  dedupeKey: dedupeKeyFor(row.date, row.amountMinor, row.rawDescription),
}));

// The recurring items a correct detector must find in the fixture above
// (pinned in tests/domain/demo/demoRecurringExpectations.test.ts), as the
// review UI's starting state. Next-expected dates roll past the last
// transaction (2026-12-31).
export const demoRecurringItems: RecurringItem[] = [
  {
    id: 'r-payroll',
    merchant: 'Kasama Technologies Payroll',
    kind: 'income',
    cadence: { kind: 'semi-monthly', days: [15, 'last'] },
    cadenceDays: 15,
    nextExpectedDate: '2027-01-15',
    typicalAmountMinor: 2600000,
    amountStdMinor: 0,
    confidence: 0.98,
    status: 'confirmed',
    priceCreepPct: null,
  },
  {
    id: 'r-13th',
    merchant: '13th-month pay',
    kind: 'income',
    cadence: { kind: 'interval', days: 365 },
    cadenceDays: 365,
    nextExpectedDate: '2027-12-18',
    typicalAmountMinor: 5200000,
    amountStdMinor: 0,
    confidence: 0.9,
    status: 'confirmed',
    priceCreepPct: null,
  },
  {
    id: 'r-rent',
    merchant: 'Sunrise Residences',
    kind: 'expense',
    cadence: { kind: 'monthly', day: 5 },
    cadenceDays: 31,
    nextExpectedDate: '2027-01-05',
    typicalAmountMinor: -1700000,
    amountStdMinor: 0,
    confidence: 0.97,
    status: 'confirmed',
    priceCreepPct: null,
  },
  {
    id: 'r-playbox',
    merchant: 'PlayBox Streaming',
    kind: 'expense',
    cadence: { kind: 'monthly', day: 10 },
    cadenceDays: 31,
    nextExpectedDate: '2027-01-10',
    typicalAmountMinor: -29900,
    amountStdMinor: 0,
    confidence: 0.94,
    status: 'confirmed',
    priceCreepPct: 20.08,
  },
];
