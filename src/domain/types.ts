// Shared domain types. Money is signed integer minor units (centavos for
// PHP); dates are ISO yyyy-mm-dd strings. See ARCHITECTURE.md §5.

export type IsoDate = string;

export type Transaction = {
  id: string;
  accountId: string;
  date: IsoDate;
  amountMinor: number; // integer minor units, negative = outflow
  currency: string; // ISO 4217, default PHP
  rawDescription: string;
  merchant: string; // normalized
  categoryId: string | null;
  importBatchId: string;
  dedupeKey: string; // hash(accountId + date + amountMinor + rawDescription)
};

export type Account = {
  id: string;
  name: string;
  currency: string;
  anchorBalanceMinor: number; // user-entered balance
  anchorDate: IsoDate; // date the balance applies to
};

export type DayOfMonth = number | 'last'; // 1-31, or last day of month

// PH payroll differentiator: semi-monthly pay lands on fixed days of month
// (typically the 15th and last day), which a fixed day interval cannot express.
export type RecurringCadence =
  | { kind: 'interval'; days: number }
  | { kind: 'monthly'; day: DayOfMonth }
  | { kind: 'semi-monthly'; days: [DayOfMonth, DayOfMonth] };

export type RecurringItem = {
  id: string;
  merchant: string;
  kind: 'income' | 'expense';
  cadence: RecurringCadence;
  cadenceDays: number; // median observed gap, kept for detection stats
  nextExpectedDate: IsoDate;
  typicalAmountMinor: number;
  amountStdMinor: number;
  confidence: number; // 0..1
  status: 'detected' | 'confirmed' | 'dismissed';
  priceCreepPct: number | null;
};

export type Scenario = {
  id: string;
  label: string;
  purchases: { date: IsoDate; amountMinor: number }[]; // installments = many rows
  bufferMinor: number; // minimum acceptable balance
  goal?: { date: IsoDate; targetBalanceMinor: number };
  horizonDays: number;
  paths: number; // default 5000
  seed: number;
  assumptions: SimAssumptions;
};

export type SimAssumptions = {
  lookbackMonths: number;
  excludeOutliers: boolean;
  outlierThresholdMinor: number;
  incomeJitterDays: number;
  spendingScale: number; // 1 = historical baseline
};

export type DailyBand = {
  date: IsoDate;
  p10Minor: number;
  p50Minor: number;
  p90Minor: number;
};

export type SimResult = {
  probabilityStayAboveBuffer: number; // 0..1, headline metric
  probabilityReachGoal: number | null;
  expectedShortfallMinor: number; // avg depth below buffer in failing paths
  tightSpotDate: IsoDate | null; // date of lowest median balance
  dailyBands: DailyBand[];
  lowConfidence: boolean;
  pathsRun: number;
  seed: number;
};
