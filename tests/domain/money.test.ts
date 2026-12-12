import { describe, expect, it } from 'vitest';
import {
  addMinor,
  assertMinorUnit,
  formatMinor,
  parseAmount,
  subtractMinor,
} from '../../src/domain/money';

describe('formatMinor', () => {
  it('formats whole pesos without decimals', () => {
    expect(formatMinor(3500000)).toBe('₱35,000');
    expect(formatMinor(0)).toBe('₱0');
    expect(formatMinor(-50000)).toBe('-₱500');
  });

  it('formats centavos when present', () => {
    expect(formatMinor(123456)).toBe('₱1,234.56');
    expect(formatMinor(-1)).toBe('-₱0.01');
  });

  it('rejects non-integer minor units', () => {
    expect(() => formatMinor(1.5)).toThrow(TypeError);
    expect(() => formatMinor(Number.NaN)).toThrow(TypeError);
  });
});

describe('parseAmount', () => {
  it('parses en-style amounts', () => {
    expect(parseAmount('1,234.56')).toBe(123456);
    expect(parseAmount('35000')).toBe(3500000);
    expect(parseAmount('₱35,000')).toBe(3500000);
  });

  it('parses comma-decimal amounts', () => {
    expect(parseAmount('1.234,56')).toBe(123456);
    expect(parseAmount('1234,5')).toBe(123450);
  });

  it('parses negatives, parentheses, and sign conventions', () => {
    expect(parseAmount('-1,234.56')).toBe(-123456);
    expect(parseAmount('(1,234.56)')).toBe(-123456);
    expect(parseAmount('100.00', 'positive-outflow')).toBe(-10000);
    expect(parseAmount('-100.00', 'positive-outflow')).toBe(10000);
  });

  it('treats a lone separator with 3 trailing digits as thousands', () => {
    expect(parseAmount('1,234')).toBe(123400);
    expect(parseAmount('1.234')).toBe(123400);
  });

  it('rejects invalid input and fractional centavos', () => {
    expect(() => parseAmount('')).toThrow(TypeError);
    expect(() => parseAmount('abc')).toThrow(TypeError);
    expect(() => parseAmount('1.234,567')).toThrow(RangeError);
  });

  it('round-trips through formatMinor', () => {
    const values = [0, 1, -1, 99, 100, 123456, -123456, 3500000, 100000001];
    for (const value of values) {
      expect(parseAmount(formatMinor(value))).toBe(value);
    }
  });
});

describe('minor-unit arithmetic', () => {
  it('adds and subtracts integers', () => {
    expect(addMinor(100, 250)).toBe(350);
    expect(subtractMinor(100, 250)).toBe(-150);
  });

  it('rejects non-integers', () => {
    expect(() => addMinor(1.5, 1)).toThrow(TypeError);
    expect(() => subtractMinor(1, 0.5)).toThrow(TypeError);
    expect(() => assertMinorUnit(0.01)).toThrow(TypeError);
  });
});
