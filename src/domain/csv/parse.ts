import { format, isValid, parse as parseDate } from 'date-fns';
import { parse as parseCsvLib } from 'papaparse';
import { normalizeMerchant } from '../categorize/normalizeMerchant';
import { parseAmount, type SignConvention } from '../money';
import type { Transaction } from '../types';
import { dedupeKeyFor, dedupeTransactions } from './dedupe';

export type ColumnMapping = {
  dateColumn: string;
  descriptionColumn: string;
  amountColumn: string | null;
  debitColumn: string | null;
  creditColumn: string | null;
};

export type CsvParseOptions = {
  dateFormat: string; // 'auto' or a date-fns format pattern
  signConvention: SignConvention;
};

export type CsvParseResult = {
  transactions: Transaction[];
  errors: string[];
  headers: string[];
  rowCount: number;
  duplicateCount: number;
};

export const DATE_FORMATS = [
  'yyyy-MM-dd',
  'yyyy/MM/dd',
  'MM/dd/yyyy',
  'dd/MM/yyyy',
  'MM-dd-yyyy',
  'dd-MM-yyyy',
  'dd MMM yyyy',
  'MMM dd, yyyy',
  'dd.MM.yyyy',
] as const;

function findHeader(headers: string[], needles: string[]): string | null {
  const lower = headers.map((h) => h.toLowerCase());
  for (const needle of needles) {
    const idx = lower.findIndex((h) => h.includes(needle));
    if (idx !== -1) return headers[idx] ?? null;
  }
  return null;
}

// Best-effort header guess; the import wizard lets the user override every pick.
export function detectColumns(headers: string[]): ColumnMapping {
  const debitColumn = findHeader(headers, ['debit', 'withdrawal']);
  const creditColumn = findHeader(headers, ['credit', 'deposit']);
  const amountColumn =
    debitColumn && creditColumn
      ? null
      : findHeader(headers, ['amount', 'value', 'sum']);
  return {
    dateColumn: findHeader(headers, ['date', 'posting', 'trans']) ?? headers[0] ?? '',
    descriptionColumn:
      findHeader(headers, ['description', 'merchant', 'particulars', 'narration', 'memo', 'name']) ??
      headers[1] ??
      '',
    amountColumn,
    debitColumn,
    creditColumn,
  };
}

export function readCsvHeaders(text: string): string[] {
  const parsed = parseCsvLib<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  return parsed.meta.fields ?? [];
}

function parseToIsoDate(text: string, dateFormat: string): string {
  const formats = dateFormat === 'auto' ? DATE_FORMATS : [dateFormat];
  for (const fmt of formats) {
    const parsed = parseDate(text, fmt, new Date(2000, 0, 1));
    if (isValid(parsed) && format(parsed, fmt) === text) {
      return format(parsed, 'yyyy-MM-dd');
    }
  }
  throw new TypeError(`Unrecognized date "${text}"`);
}

export function parseCsv(
  text: string,
  mapping: ColumnMapping,
  options: CsvParseOptions,
  accountId: string,
  importBatchId: string,
): CsvParseResult {
  const parsed = parseCsvLib<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  const headers = parsed.meta.fields ?? [];
  const errors: string[] = parsed.errors.map(
    (e) => `CSV syntax: ${e.message} (row ${e.row ?? '?'})`,
  );
  const transactions: Transaction[] = [];

  parsed.data.forEach((row, index) => {
    const rowNumber = index + 2; // header is row 1
    try {
      const rawDate = (row[mapping.dateColumn] ?? '').trim();
      const date = parseToIsoDate(rawDate, options.dateFormat);
      const rawDescription = (row[mapping.descriptionColumn] ?? '')
        .replace(/\s+/g, ' ')
        .trim();

      let amountMinor: number;
      if (mapping.debitColumn && mapping.creditColumn && !mapping.amountColumn) {
        const debitText = (row[mapping.debitColumn] ?? '').trim();
        const creditText = (row[mapping.creditColumn] ?? '').trim();
        if (debitText !== '') {
          amountMinor = -Math.abs(parseAmount(debitText));
        } else if (creditText !== '') {
          amountMinor = Math.abs(parseAmount(creditText));
        } else {
          throw new TypeError('Both debit and credit are empty');
        }
      } else if (mapping.amountColumn) {
        amountMinor = parseAmount(
          row[mapping.amountColumn] ?? '',
          options.signConvention,
        );
      } else {
        throw new TypeError('No amount column mapped');
      }

      transactions.push({
        id: `${importBatchId}-${index + 1}`,
        accountId,
        date,
        amountMinor,
        currency: 'PHP',
        rawDescription,
        merchant: normalizeMerchant(rawDescription),
        categoryId: null,
        importBatchId,
        dedupeKey: dedupeKeyFor(accountId, date, amountMinor, rawDescription),
      });
    } catch (err) {
      errors.push(
        `Row ${rowNumber}: ${err instanceof Error ? err.message : 'unparseable row'}`,
      );
    }
  });

  const { kept, duplicateCount } = dedupeTransactions(transactions);
  kept.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return {
    transactions: kept,
    errors,
    headers,
    rowCount: parsed.data.length,
    duplicateCount,
  };
}
