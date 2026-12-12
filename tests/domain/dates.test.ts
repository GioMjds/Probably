import { describe, expect, it } from 'vitest';
import { addDays, diffDays, nthWeekdayOfMonth, weekday } from '../../src/domain/dates';

describe('addDays', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('handles leap years', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('rejects invalid dates and offsets', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow(TypeError);
    expect(() => addDays('12/01/2026', 1)).toThrow(TypeError);
    expect(() => addDays('2026-01-01', 1.5)).toThrow(TypeError);
  });
});

describe('diffDays', () => {
  it('returns signed whole days', () => {
    expect(diffDays('2026-03-01', '2026-02-28')).toBe(1);
    expect(diffDays('2026-02-28', '2026-03-01')).toBe(-1);
    expect(diffDays('2026-01-01', '2026-01-01')).toBe(0);
    expect(diffDays('2027-01-01', '2026-01-01')).toBe(365);
  });
});

describe('weekday', () => {
  it('returns 0=Sunday .. 6=Saturday', () => {
    expect(weekday('2026-12-12')).toBe(6); // Saturday
    expect(weekday('2026-12-13')).toBe(0); // Sunday
    expect(weekday('2026-01-01')).toBe(4); // Thursday
  });
});

describe('nthWeekdayOfMonth', () => {
  it('finds the nth occurrence', () => {
    // Mondays in Jan 2026: 5, 12, 19, 26
    expect(nthWeekdayOfMonth('2026-01-15', 1, 2)).toBe('2026-01-12');
    expect(nthWeekdayOfMonth('2026-01-01', 1, 1)).toBe('2026-01-05');
  });

  it('finds the last occurrence with n=-1', () => {
    // Fridays in Jan 2026: 2, 9, 16, 23, 30
    expect(nthWeekdayOfMonth('2026-01-15', 5, -1)).toBe('2026-01-30');
  });

  it('throws when the day does not exist', () => {
    // No 5th Monday in Feb 2026: Mondays are 2, 9, 16, 23
    expect(() => nthWeekdayOfMonth('2026-02-10', 1, 5)).toThrow(RangeError);
    expect(() => nthWeekdayOfMonth('2026-01-10', 7, 1)).toThrow(RangeError);
    expect(() => nthWeekdayOfMonth('2026-01-10', 1, 0)).toThrow(RangeError);
  });
});
