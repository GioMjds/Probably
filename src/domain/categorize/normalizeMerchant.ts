// Light merchant cleanup for imported rows: collapse whitespace and
// title-case, e.g. "GCASH - SM SUPERMARKET" -> "GCash - Sm Supermarket".
// Rule-based categorization proper lands with the categorize step.
export function normalizeMerchant(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (cleaned === '') return '';
  return cleaned.replace(/[a-z]+/gi, (word) => {
    const lower = word.toLowerCase();
    return lower === 'gcash'
      ? 'GCash'
      : lower.charAt(0).toUpperCase() + lower.slice(1);
  });
}
