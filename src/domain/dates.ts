import {
  addDays as addDaysFns,
  differenceInCalendarDays,
  endOfMonth,
  format,
  getDay,
  isValid,
  parseISO,
  startOfMonth,
} from 'date-fns';

// ISO yyyy-mm-dd strings in, strings out. Date objects never leave this module.

function parseIsoDate(iso: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    throw new TypeError(`Expected ISO yyyy-mm-dd date, got "${iso}"`);
  }
  const date = parseISO(iso);
  if (!isValid(date) || format(date, 'yyyy-MM-dd') !== iso) {
    throw new TypeError(`Invalid calendar date: "${iso}"`);
  }
  return date;
}

function toIsoDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function addDays(iso: string, days: number): string {
  if (!Number.isInteger(days)) {
    throw new TypeError(`Expected integer day offset, got ${days}`);
  }
  return toIsoDate(addDaysFns(parseIsoDate(iso), days));
}

// Days from b to a (a - b).
export function diffDays(a: string, b: string): number {
  return differenceInCalendarDays(parseIsoDate(a), parseIsoDate(b));
}

// 0 = Sunday .. 6 = Saturday, matching Date.getDay.
export function weekday(iso: string): number {
  return getDay(parseIsoDate(iso));
}

// nth occurrence of a weekday within the month containing iso.
// n is 1..5, or -1 for the last occurrence. Throws if there is no such day.
export function nthWeekdayOfMonth(
  iso: string,
  targetWeekday: number,
  n: number,
): string {
  if (!Number.isInteger(targetWeekday) || targetWeekday < 0 || targetWeekday > 6) {
    throw new RangeError(`Weekday must be 0..6, got ${targetWeekday}`);
  }
  const month = startOfMonth(parseIsoDate(iso));

  if (n === -1) {
    const last = endOfMonth(month);
    const delta = (getDay(last) - targetWeekday + 7) % 7;
    return toIsoDate(addDaysFns(last, -delta));
  }
  if (!Number.isInteger(n) || n < 1 || n > 5) {
    throw new RangeError(`n must be 1..5 or -1, got ${n}`);
  }
  const firstDelta = (targetWeekday - getDay(month) + 7) % 7;
  const result = addDaysFns(month, firstDelta + (n - 1) * 7);
  if (getDay(result) !== targetWeekday || result.getMonth() !== month.getMonth()) {
    throw new RangeError(`No ${n}th weekday ${targetWeekday} in ${toIsoDate(month).slice(0, 7)}`);
  }
  return toIsoDate(result);
}
