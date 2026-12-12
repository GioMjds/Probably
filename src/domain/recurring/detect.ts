import { getDaysInMonth, parseISO } from 'date-fns';
import { addDays, diffDays } from '../dates';
import type {
  IsoDate,
  RecurringCadence,
  RecurringItem,
  Transaction,
} from '../types';

// Heuristic recurring detection (spec §7): group by merchant + sign, cluster
// by amount similarity (±15% of median), require >= 3 occurrences, then infer
// cadence. Day-of-month anchoring wins over plain intervals: a series always
// landing on the 15th/last day is semi-monthly payroll, however regular a
// ~15-day interval might look.

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2
    : (sorted[mid] ?? 0);
}

function mean(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);
}

function stdDev(values: number[]): number {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
}

function isLastDayOfMonth(iso: IsoDate): boolean {
  const d = parseISO(iso);
  return d.getDate() === getDaysInMonth(d);
}

function dayOfMonth(iso: IsoDate): number {
  return parseISO(iso).getDate();
}

function nextMatchingDay(after: IsoDate, matches: (iso: IsoDate) => boolean): IsoDate {
  for (let offset = 1; offset <= 62; offset += 1) {
    const candidate = addDays(after, offset);
    if (matches(candidate)) return candidate;
  }
  return addDays(after, 30);
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function inferCadence(
  occurrences: Transaction[],
  medianGapDays: number,
): { cadence: RecurringCadence; nextExpectedDate: IsoDate } {
  const last = occurrences[occurrences.length - 1]?.date ?? '';
  const days = occurrences.map((t) => t.date);

  const isSemiMonthly =
    occurrences.length >= 4 &&
    days.every((d) => dayOfMonth(d) === 15 || isLastDayOfMonth(d)) &&
    days.some((d) => dayOfMonth(d) === 15) &&
    days.some((d) => isLastDayOfMonth(d));
  if (isSemiMonthly) {
    return {
      cadence: { kind: 'semi-monthly', days: [15, 'last'] },
      nextExpectedDate: nextMatchingDay(
        last,
        (d) => dayOfMonth(d) === 15 || isLastDayOfMonth(d),
      ),
    };
  }

  const firstDay = dayOfMonth(days[0] ?? '');
  const allLastDay = days.every((d) => isLastDayOfMonth(d));
  if (allLastDay && !days.every((d) => dayOfMonth(d) === firstDay)) {
    return {
      cadence: { kind: 'monthly', day: 'last' },
      nextExpectedDate: nextMatchingDay(last, isLastDayOfMonth),
    };
  }
  if (days.every((d) => dayOfMonth(d) === firstDay)) {
    return {
      cadence: { kind: 'monthly', day: firstDay },
      nextExpectedDate: nextMatchingDay(last, (d) => dayOfMonth(d) === firstDay),
    };
  }

  const gap = Math.max(1, Math.round(medianGapDays));
  return {
    cadence: { kind: 'interval', days: gap },
    nextExpectedDate: addDays(last, gap),
  };
}

export function detectRecurring(transactions: Transaction[]): RecurringItem[] {
  const groups = new Map<string, Transaction[]>();
  for (const txn of transactions) {
    const kind = txn.amountMinor >= 0 ? 'income' : 'expense';
    const key = `${txn.merchant}|${kind}`;
    const list = groups.get(key) ?? [];
    list.push(txn);
    groups.set(key, list);
  }

  const items: RecurringItem[] = [];
  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const magnitudes = sorted.map((t) => Math.abs(t.amountMinor));
    const medianMagnitude = median(magnitudes);
    if (medianMagnitude <= 0) continue;
    const cluster = sorted.filter(
      (t) => Math.abs(Math.abs(t.amountMinor) - medianMagnitude) <= 0.15 * medianMagnitude,
    );
    if (cluster.length < 3) continue;

    const dates = cluster.map((t) => t.date);
    const gaps: number[] = [];
    for (let i = 1; i < dates.length; i += 1) {
      gaps.push(diffDays(dates[i] ?? '', dates[i - 1] ?? ''));
    }
    const medianGap = median(gaps);
    if (medianGap <= 0) continue;

    const amounts = cluster.map((t) => t.amountMinor);
    const gapCv = mean(gaps) > 0 ? stdDev(gaps) / mean(gaps) : 1;
    if (gapCv > 0.35) continue; // too irregular to call recurring

    const { cadence, nextExpectedDate } = inferCadence(cluster, medianGap);

    const clusterMagnitudes = cluster.map((t) => Math.abs(t.amountMinor));
    const earlierMedian = median(clusterMagnitudes.slice(0, -1));
    const latestMagnitude = clusterMagnitudes[clusterMagnitudes.length - 1] ?? 0;
    const creep =
      earlierMedian > 0
        ? ((latestMagnitude - earlierMedian) / earlierMedian) * 100
        : 0;

    const amountStability = 1 - Math.min(1, stdDev(amounts) / Math.max(1, Math.abs(mean(amounts))));
    const regularity = 1 - Math.min(1, gapCv);
    const countFactor = Math.min(cluster.length / 8, 1);
    const confidence = Math.min(
      0.99,
      Math.max(0.05, 0.45 * regularity + 0.3 * amountStability + 0.25 * countFactor),
    );

    const kind = (amounts[0] ?? 0) >= 0 ? 'income' : 'expense';
    items.push({
      id: `detected-${slugify(cluster[0]?.merchant ?? 'unknown')}-${kind}`,
      merchant: cluster[cluster.length - 1]?.merchant ?? '',
      kind,
      cadence,
      cadenceDays: Math.round(medianGap),
      nextExpectedDate,
      typicalAmountMinor: Math.round(median(amounts)),
      amountStdMinor: Math.round(stdDev(amounts)),
      confidence: Math.round(confidence * 100) / 100,
      status: 'detected',
      priceCreepPct: creep > 5 ? Math.round(creep * 10) / 10 : null,
    });
  }

  items.sort(
    (a, b) =>
      b.confidence - a.confidence ||
      Math.abs(b.typicalAmountMinor) - Math.abs(a.typicalAmountMinor),
  );
  return items;
}
