import { format, getDaysInMonth, parseISO } from 'date-fns';
import { addDays, diffDays } from '../domain/dates';
import type {
  DailyBand,
  IsoDate,
  RecurringCadence,
  RecurringItem,
  Scenario,
  SimResult,
} from '../domain/types';

// PREVIEW ONLY: a small seeded Monte Carlo that drives the visual prototype.
// The real engine lands in src/domain/sim (Step 3) with block bootstrap;
// this stand-in exists so the UI can be judged on real-feeling numbers.

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dayOfMonthMatches(date: IsoDate, day: number | 'last'): boolean {
  const d = parseISO(date);
  return day === 'last' ? d.getDate() === getDaysInMonth(d) : d.getDate() === day;
}

function occurrenceDays(
  cadence: RecurringCadence,
  firstDate: IsoDate,
  startDate: IsoDate,
  horizonDays: number,
): Set<number> {
  const days = new Set<number>();
  for (let offset = 0; offset <= horizonDays; offset += 1) {
    const date = addDays(startDate, offset);
    let hit: boolean;
    if (cadence.kind === 'interval') {
      const gap = diffDays(date, firstDate);
      hit = gap >= 0 && gap % cadence.days === 0;
    } else if (cadence.kind === 'monthly') {
      hit = dayOfMonthMatches(date, cadence.day);
    } else {
      hit = cadence.days.some((day) => dayOfMonthMatches(date, day));
    }
    if (hit) days.add(offset);
  }
  return days;
}

function percentile(sorted: number[], p: number): number {
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * sorted.length)));
  return sorted[idx] ?? 0;
}

export type PreviewInput = {
  scenario: Scenario;
  recurring: RecurringItem[]; // confirmed items only
  anchorBalanceMinor: number;
  anchorDate: IsoDate;
  meanDailySpendMinor?: number; // variable outflow per day; demo average if absent
};

const MEAN_DAILY_SPEND_MINOR = 80500; // ≈ ₱805/day: demo GCash average
const STD_DAILY_SPEND_MINOR = 55000;
const PREVIEW_PATH_CAP = 2000;

export function runPreviewSimulation(input: PreviewInput): SimResult {
  const { scenario, recurring, anchorBalanceMinor, anchorDate } = input;
  const horizon = scenario.horizonDays;
  const paths = Math.min(scenario.paths, PREVIEW_PATH_CAP);
  const rand = mulberry32(scenario.seed);
  const spendingScale = scenario.assumptions.spendingScale;
  const meanDailySpend = input.meanDailySpendMinor ?? MEAN_DAILY_SPEND_MINOR;
  const jitter = scenario.assumptions.incomeJitterDays;

  const schedules = recurring.map((item) => ({
    item,
    days: occurrenceDays(item.cadence, item.nextExpectedDate, anchorDate, horizon),
  }));
  const purchaseByDay = new Map<number, number>();
  for (const purchase of scenario.purchases) {
    const offset = diffDays(purchase.date, anchorDate);
    if (offset >= 0 && offset <= horizon) {
      purchaseByDay.set(offset, (purchaseByDay.get(offset) ?? 0) - Math.abs(purchase.amountMinor));
    }
  }

  const balancesByDay: number[][] = Array.from({ length: horizon + 1 }, () => []);
  let stayAbove = 0;
  let shortfallTotal = 0;

  for (let path = 0; path < paths; path += 1) {
    let balance = anchorBalanceMinor;
    let minBalance = anchorBalanceMinor;
    // Per-path income jitter, applied as a day shift per income item.
    const jitterByItem = new Map<string, number>();
    for (const { item } of schedules) {
      jitterByItem.set(
        item.id,
        item.kind === 'income' ? Math.floor((rand() * 2 - 1) * jitter) : 0,
      );
    }

    for (let day = 0; day <= horizon; day += 1) {
      if (day > 0) {
        for (const { item, days } of schedules) {
          if (days.has(day - (jitterByItem.get(item.id) ?? 0))) {
            const noise =
              item.amountStdMinor > 0
                ? Math.round(((rand() + rand() + rand()) / 3 - 0.5) * 2 * item.amountStdMinor)
                : 0;
            balance += item.typicalAmountMinor + noise;
          }
        }
        const gaussian = (rand() + rand() + rand() - 1.5) / 1.5;
        const spend = Math.max(
          0,
          Math.round((meanDailySpend + gaussian * STD_DAILY_SPEND_MINOR) * spendingScale),
        );
        balance -= spend;
        balance += purchaseByDay.get(day) ?? 0;
        if (balance < minBalance) minBalance = balance;
      }
      balancesByDay[day]?.push(balance);
    }

    if (minBalance >= scenario.bufferMinor) stayAbove += 1;
    else shortfallTotal += scenario.bufferMinor - minBalance;
  }

  const dailyBands: DailyBand[] = balancesByDay.map((values, day) => {
    const sorted = [...values].sort((a, b) => a - b);
    return {
      date: addDays(anchorDate, day),
      p10Minor: percentile(sorted, 0.1),
      p50Minor: percentile(sorted, 0.5),
      p90Minor: percentile(sorted, 0.9),
    };
  });

  let tightSpotDate: IsoDate | null = null;
  let lowestMedian = Number.POSITIVE_INFINITY;
  for (const band of dailyBands) {
    if (band.p50Minor < lowestMedian) {
      lowestMedian = band.p50Minor;
      tightSpotDate = band.date;
    }
  }

  const failures = paths - stayAbove;
  return {
    probabilityStayAboveBuffer: paths === 0 ? 0 : stayAbove / paths,
    probabilityReachGoal: null,
    expectedShortfallMinor: failures > 0 ? Math.round(shortfallTotal / failures) : 0,
    tightSpotDate,
    dailyBands,
    lowConfidence: scenario.assumptions.lookbackMonths < 3,
    pathsRun: paths,
    seed: scenario.seed,
  };
}

export function formatLongDate(iso: IsoDate): string {
  return format(parseISO(iso), 'd MMMM');
}

export function formatTightSpot(iso: IsoDate): string {
  const d = parseISO(iso);
  const day = d.getDate();
  const week =
    day <= 7
      ? 'first week of'
      : day <= 14
        ? 'second week of'
        : day <= 21
          ? 'third week of'
          : day <= 28
            ? 'fourth week of'
            : 'end of';
  return `${week} ${format(d, 'MMMM')}`;
}
