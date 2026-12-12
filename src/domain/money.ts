// Integer minor-unit money helpers. Amounts are signed integers
// (negative = outflow); fractional minor units never exist.

export type SignConvention = 'negative-outflow' | 'positive-outflow';

export function assertMinorUnit(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new TypeError(`Expected integer minor units, got ${value}`);
  }
}

export function addMinor(a: number, b: number): number {
  assertMinorUnit(a);
  assertMinorUnit(b);
  const result = a + b;
  assertMinorUnit(result);
  return result;
}

export function subtractMinor(a: number, b: number): number {
  assertMinorUnit(a);
  assertMinorUnit(b);
  const result = a - b;
  assertMinorUnit(result);
  return result;
}

export function formatMinor(minor: number, currency = 'PHP'): string {
  assertMinorUnit(minor);
  const hasCentavos = Math.abs(minor) % 100 !== 0;
  const fractionDigits = hasCentavos ? 2 : 0;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(minor / 100);
}

// Parses a major-unit amount string into integer minor units.
// Accepts en ("1,234.56") and comma-decimal ("1.234,56") forms, currency
// symbols, and accounting parentheses for negatives. Separator rule: when
// both '.' and ',' appear the rightmost is the decimal separator; a lone
// separator followed by 1-2 digits is decimal, otherwise it groups
// thousands. More than 2 decimal digits throws rather than rounding.
export function parseAmount(
  text: string,
  signConvention: SignConvention = 'negative-outflow',
): number {
  let s = text.trim();
  if (s === '') throw new TypeError('Cannot parse an empty amount');

  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[\s\u00a0]/g, '');
  if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }
  // Strip currency symbols/codes; keep digits and separators only.
  s = s.replace(/[^0-9.,]/g, '');
  if (!/[0-9]/.test(s)) throw new TypeError(`Invalid amount: ${text}`);

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let intPart = s;
  let fracPart = '';

  if (lastDot !== -1 && lastComma !== -1) {
    const dec = Math.max(lastDot, lastComma);
    intPart = s.slice(0, dec).replace(/[.,]/g, '');
    fracPart = s.slice(dec + 1);
  } else if (lastComma !== -1) {
    const commas = s.split(',').length - 1;
    if (commas === 1 && /,\d{1,2}$/.test(s)) {
      intPart = s.slice(0, lastComma);
      fracPart = s.slice(lastComma + 1);
    } else {
      intPart = s.replace(/,/g, '');
    }
  } else if (lastDot !== -1) {
    const dots = s.split('.').length - 1;
    if (dots === 1 && /\.\d{1,2}$/.test(s)) {
      intPart = s.slice(0, lastDot);
      fracPart = s.slice(lastDot + 1);
    } else {
      intPart = s.replace(/\./g, '');
    }
  }

  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(fracPart)) {
    throw new TypeError(`Invalid amount: ${text}`);
  }
  if (fracPart.length > 2) {
    throw new RangeError(`Amount has fractional minor units: ${text}`);
  }

  const intDigits = intPart === '' ? '0' : intPart;
  const fracDigits = (fracPart + '00').slice(0, 2);
  const abs =
    Number.parseInt(intDigits, 10) * 100 +
    Number.parseInt(fracDigits, 10);
  assertMinorUnit(abs);

  let signed = negative ? -abs : abs;
  if (signConvention === 'positive-outflow') signed = -signed;
  return signed === 0 ? 0 : signed;
}
