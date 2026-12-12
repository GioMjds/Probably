import { describe, expect, it } from 'vitest';
import {
  detectColumns,
  parseCsv,
  readCsvHeaders,
  type ColumnMapping,
} from '../../../src/domain/csv/parse';
import type { SignConvention } from '../../../src/domain/money';

const ACCOUNT = 'test-account';
const BATCH = 'test-batch';

function parse(
  text: string,
  mapping: ColumnMapping,
  dateFormat = 'auto',
  signConvention: SignConvention = 'negative-outflow',
) {
  return parseCsv(
    text,
    mapping,
    { dateFormat, signConvention },
    ACCOUNT,
    BATCH,
  );
}

const amountMapping: ColumnMapping = {
  dateColumn: 'Date',
  descriptionColumn: 'Description',
  amountColumn: 'Amount',
  debitColumn: null,
  creditColumn: null,
};

describe('parseCsv: single amount column', () => {
  const csv = [
    'Date,Description,Amount',
    '2026-11-15,"PAYROLL - ACME INC","26,000.00"',
    '2026-11-20,"GCASH - JOLLIBEE","-1,234.56"',
    '2026-11-20,"GCASH - JOLLIBEE","-1,234.56"',
  ].join('\n');

  it('parses en amounts and ISO dates', () => {
    const result = parse(csv, amountMapping);
    expect(result.errors).toEqual([]);
    expect(result.rowCount).toBe(3);
    expect(result.transactions).toHaveLength(2); // duplicate row deduped
    expect(result.duplicateCount).toBe(1);
    expect(result.transactions[0]?.amountMinor).toBe(2600000);
    expect(result.transactions[1]?.amountMinor).toBe(-123456);
    expect(result.transactions[1]?.merchant).toBe('GCash - Jollibee');
    expect(result.transactions[1]?.dedupeKey).toMatch(/^[0-9a-f]{8}$/);
  });

  it('flips signs under positive-outflow convention', () => {
    const csv = ['Date,Description,Amount', '2026-11-20,"X","100.00"'].join('\n');
    const result = parse(csv, amountMapping, 'auto', 'positive-outflow');
    expect(result.transactions[0]?.amountMinor).toBe(-10000);
  });

  it('parses comma-decimal amounts with a forced date format', () => {
    const csv = ['Date,Description,Amount', '03/07/2026,"X","1.234,56"'].join('\n');
    const result = parse(csv, amountMapping, 'dd/MM/yyyy');
    expect(result.errors).toEqual([]);
    expect(result.transactions[0]?.date).toBe('2026-07-03');
    expect(result.transactions[0]?.amountMinor).toBe(123456);
  });

  it('skips and reports unparseable rows without dropping the rest', () => {
    const csv = [
      'Date,Description,Amount',
      '2026-11-15,"OK","10.00"',
      'not-a-date,"BAD","10.00"',
      '2026-11-16,"BAD AMOUNT","xyz"',
    ].join('\n');
    const result = parse(csv, amountMapping);
    expect(result.transactions).toHaveLength(1);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toContain('Row 3');
  });
});

describe('parseCsv: debit/credit columns', () => {
  it('treats debit as outflow and credit as inflow', () => {
    const csv = [
      'Date,Description,Debit,Credit',
      '2026-11-15,"PAYROLL",,26000.00',
      '2026-11-18,"RENT",17000.00,',
    ].join('\n');
    const result = parse(csv, {
      dateColumn: 'Date',
      descriptionColumn: 'Description',
      amountColumn: null,
      debitColumn: 'Debit',
      creditColumn: 'Credit',
    });
    expect(result.errors).toEqual([]);
    expect(result.transactions.map((t) => t.amountMinor)).toEqual([
      2600000, -1700000,
    ]);
  });
});

describe('column detection', () => {
  it('reads trimmed headers', () => {
    expect(readCsvHeaders(' Date , Description , Amount\n2026-01-01,X,1')).toEqual([
      'Date',
      'Description',
      'Amount',
    ]);
  });

  it('guesses a single amount column', () => {
    const mapping = detectColumns(['Date', 'Description', 'Amount']);
    expect(mapping.amountColumn).toBe('Amount');
    expect(mapping.debitColumn).toBeNull();
  });

  it('guesses debit/credit pairs', () => {
    const mapping = detectColumns(['Transaction Date', 'Narration', 'Debit', 'Credit']);
    expect(mapping.debitColumn).toBe('Debit');
    expect(mapping.creditColumn).toBe('Credit');
    expect(mapping.amountColumn).toBeNull();
    expect(mapping.descriptionColumn).toBe('Narration');
  });
});
