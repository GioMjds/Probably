import type { Transaction } from '../types';

// dedupeKey = FNV-1a 32-bit over accountId|date|amountMinor|rawDescription,
// rendered as 8 hex chars. See ARCHITECTURE.md §5.
export function dedupeKeyFor(
  accountId: string,
  date: string,
  amountMinor: number,
  rawDescription: string,
): string {
  const s = `${accountId}|${date}|${amountMinor}|${rawDescription}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function dedupeTransactions(transactions: Transaction[]): {
  kept: Transaction[];
  duplicateCount: number;
} {
  const seen = new Set<string>();
  const kept: Transaction[] = [];
  let duplicateCount = 0;
  for (const txn of transactions) {
    if (seen.has(txn.dedupeKey)) {
      duplicateCount += 1;
    } else {
      seen.add(txn.dedupeKey);
      kept.push(txn);
    }
  }
  return { kept, duplicateCount };
}
