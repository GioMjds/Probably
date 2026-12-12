import { useMemo, useRef, useState } from 'react';
import { demoTransactions } from '../../demo/demoData';
import {
  DATE_FORMATS,
  detectColumns,
  parseCsv,
  readCsvHeaders,
  type ColumnMapping,
} from '../../domain/csv/parse';
import { formatMinor, parseAmount, type SignConvention } from '../../domain/money';
import type { Transaction } from '../../domain/types';
import { Chip, Eyebrow, Panel } from '../shared/primitives';

export type ImportApplyPayload = {
  transactions: Transaction[];
  anchorBalanceMinor: number;
  anchorDate: string;
};

const IMPORT_ACCOUNT_ID = 'main-account';

const inputClass =
  'w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/25';

function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function ImportPreview({
  onApply,
  onResetDemo,
  isDemoActive,
}: {
  onApply: (payload: ImportApplyPayload) => void;
  onResetDemo: () => void;
  isDemoActive: boolean;
}) {
  const [rawText, setRawText] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [batchId, setBatchId] = useState('import');
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [mode, setMode] = useState<'amount' | 'debit-credit'>('amount');
  const [dateFormat, setDateFormat] = useState('auto');
  const [signConvention, setSignConvention] =
    useState<SignConvention>('negative-outflow');
  const [anchorText, setAnchorText] = useState('');
  const [anchorDateText, setAnchorDateText] = useState(todayIso());
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const headers = useMemo(
    () => (rawText ? readCsvHeaders(rawText) : []),
    [rawText],
  );

  const effectiveMapping = useMemo<ColumnMapping | null>(() => {
    if (!mapping) return null;
    if (mode === 'debit-credit') {
      return { ...mapping, amountColumn: null };
    }
    return {
      ...mapping,
      debitColumn: null,
      creditColumn: null,
      amountColumn: mapping.amountColumn ?? headers[2] ?? null,
    };
  }, [mapping, mode, headers]);

  const result = useMemo(() => {
    if (!rawText || !effectiveMapping) return null;
    return parseCsv(
      rawText,
      effectiveMapping,
      { dateFormat, signConvention },
      IMPORT_ACCOUNT_ID,
      batchId,
    );
  }, [rawText, effectiveMapping, dateFormat, signConvention, batchId]);

  const anchorMinor = useMemo(() => {
    try {
      return parseAmount(anchorText);
    } catch {
      return null;
    }
  }, [anchorText]);

  async function loadFile(file: File) {
    const text = await file.text();
    const detected = detectColumns(readCsvHeaders(text));
    setRawText(text);
    setFileName(file.name);
    setBatchId(`import-${Date.now().toString(36)}`);
    setMapping(detected);
    setMode(detected.amountColumn ? 'amount' : 'debit-credit');
  }

  const patchMapping = (patch: Partial<ColumnMapping>) =>
    setMapping((prev) => (prev ? { ...prev, ...patch } : prev));

  const netMinor = (result?.transactions ?? demoTransactions).reduce(
    (sum, t) => sum + t.amountMinor,
    0,
  );
  const rows = result ? result.transactions.slice(0, 10) : demoTransactions.slice(0, 4);
  const canApply = Boolean(result && result.transactions.length > 0 && anchorMinor !== null);

  const columnSelect = (
    label: string,
    value: string | null,
    onPick: (v: string) => void,
  ) => (
    <label className="block">
      <span className="text-sm font-bold text-ink">{label}</span>
      <select
        className={`${inputClass} mt-2`}
        value={value ?? ''}
        onChange={(e) => onPick(e.target.value)}
        disabled={headers.length === 0}
      >
        {headers.length === 0 && <option value="">Load a file first</option>}
        {headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="rise-in">
      <Eyebrow>Step 1 · Import</Eyebrow>
      <h1 className="mt-3 font-display text-4xl font-semibold text-ink">
        Bring a statement. Keep it on your device.
      </h1>
      <p className="mt-3 max-w-2xl text-ink-soft">
        Generic column-mapping wizard — no bank-specific parsers, nothing leaves
        this browser. Drop a CSV, fix the mapping if the guess is wrong, then
        apply it.
      </p>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_1.6fr]">
        <Panel className="p-6 sm:p-7">
          <div
            className={`rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${dragActive ? 'border-accent bg-accent/10' : 'border-line bg-parchment/60'}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files[0];
              if (file) void loadFile(file);
            }}
          >
            <p className="font-display text-xl font-semibold text-ink">
              Drop a CSV here
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              {fileName ? `Loaded: ${fileName}` : 'or choose a file from your device'}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void loadFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-5 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-paper transition hover:bg-accent-deep"
            >
              Choose CSV file
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {columnSelect('Date column', mapping?.dateColumn ?? null, (v) =>
              patchMapping({ dateColumn: v }),
            )}
            {columnSelect('Description column', mapping?.descriptionColumn ?? null, (v) =>
              patchMapping({ descriptionColumn: v }),
            )}

            <div>
              <span className="text-sm font-bold text-ink">Amount columns</span>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setMode('amount')}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition ${mode === 'amount' ? 'bg-ink text-paper' : 'border border-line text-ink-soft hover:bg-parchment'}`}
                >
                  Single amount
                </button>
                <button
                  type="button"
                  onClick={() => setMode('debit-credit')}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition ${mode === 'debit-credit' ? 'bg-ink text-paper' : 'border border-line text-ink-soft hover:bg-parchment'}`}
                >
                  Debit + Credit
                </button>
              </div>
            </div>

            {mode === 'amount' ? (
              columnSelect('Amount column', effectiveMapping?.amountColumn ?? null, (v) =>
                patchMapping({ amountColumn: v }),
              )
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {columnSelect('Debit column', mapping?.debitColumn ?? null, (v) =>
                  patchMapping({ debitColumn: v }),
                )}
                {columnSelect('Credit column', mapping?.creditColumn ?? null, (v) =>
                  patchMapping({ creditColumn: v }),
                )}
              </div>
            )}

            <label className="block">
              <span className="text-sm font-bold text-ink">Date format</span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                Auto tries common formats. If dates look swapped in preview,
                pick the exact one.
              </span>
              <select
                className={`${inputClass} mt-2`}
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value)}
              >
                <option value="auto">Auto-detect</option>
                {DATE_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-bold text-ink">Amount sign convention</span>
              <select
                className={`${inputClass} mt-2`}
                value={signConvention}
                onChange={(e) => setSignConvention(e.target.value as SignConvention)}
              >
                <option value="negative-outflow">Debits are negative (typical)</option>
                <option value="positive-outflow">Debits are positive</option>
              </select>
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-bold text-ink">Anchor balance (₱)</span>
                <span className="mt-0.5 block text-xs text-ink-soft">
                  Required — PH exports rarely carry a running balance.
                </span>
                <input
                  className={`${inputClass} mt-2`}
                  value={anchorText}
                  placeholder="e.g. 75,000"
                  inputMode="decimal"
                  onChange={(e) => setAnchorText(e.target.value)}
                />
              </label>
              <label className="block">
                <span className="text-sm font-bold text-ink">Anchor date</span>
                <span className="mt-0.5 block text-xs text-ink-soft">
                  Date that balance applies to.
                </span>
                <input
                  type="date"
                  className={`${inputClass} mt-2`}
                  value={anchorDateText}
                  onChange={(e) => setAnchorDateText(e.target.value)}
                />
              </label>
            </div>

            <button
              type="button"
              disabled={!canApply}
              onClick={() => {
                if (result && anchorMinor !== null) {
                  onApply({
                    transactions: result.transactions,
                    anchorBalanceMinor: Math.abs(anchorMinor),
                    anchorDate: anchorDateText,
                  });
                }
              }}
              className="w-full rounded-full bg-accent px-5 py-3 text-sm font-bold text-white transition enabled:hover:bg-accent-deep disabled:cursor-not-allowed disabled:bg-parchment disabled:text-ink-soft"
            >
              Use this import in Probably →
            </button>
            {!canApply && (
              <p className="text-center text-xs text-ink-soft">
                Load a CSV and enter an anchor balance to apply.
              </p>
            )}
            {!isDemoActive && (
              <button
                type="button"
                onClick={onResetDemo}
                className="w-full rounded-full border border-line px-5 py-2.5 text-sm font-bold text-ink transition hover:bg-parchment"
              >
                Reset to demo data
              </button>
            )}
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-6 py-4">
            {result ? (
              <>
                <Chip tone="accent">{result.rowCount} rows in file</Chip>
                <Chip tone="accent">{result.transactions.length} kept</Chip>
                <Chip>{result.duplicateCount} duplicates removed</Chip>
                <Chip tone={result.errors.length > 0 ? 'rust' : 'accent'}>
                  {result.errors.length} errors
                </Chip>
                <Chip tone="neutral">Net {formatMinor(netMinor)}</Chip>
              </>
            ) : (
              <>
                <Chip tone="accent">Demo: {demoTransactions.length} rows</Chip>
                <Chip>Load your CSV to preview it here</Chip>
                <Chip tone="neutral">Net {formatMinor(netMinor)}</Chip>
              </>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs tracking-wider text-ink-soft uppercase">
                  <th className="px-6 py-3 font-bold">Date</th>
                  <th className="px-4 py-3 font-bold">Description</th>
                  <th className="px-4 py-3 font-bold">Merchant</th>
                  <th className="px-6 py-3 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id} className="border-b border-line/60 last:border-0">
                    <td className="px-6 py-3 whitespace-nowrap text-ink-soft">{t.date}</td>
                    <td className="max-w-[220px] truncate px-4 py-3 text-ink">
                      {t.rawDescription}
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{t.merchant}</td>
                    <td
                      className={`px-6 py-3 text-right font-semibold whitespace-nowrap tabular-nums ${t.amountMinor < 0 ? 'text-ink' : 'text-accent-deep'}`}
                    >
                      {formatMinor(t.amountMinor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {result && result.errors.length > 0 && (
            <div className="border-t border-line bg-rust/5 px-6 py-4">
              <p className="text-xs font-bold tracking-wider text-rust uppercase">
                Skipped rows
              </p>
              <ul className="mt-2 space-y-1 text-xs text-ink">
                {result.errors.slice(0, 5).map((error) => (
                  <li key={error}>{error}</li>
                ))}
                {result.errors.length > 5 && (
                  <li className="text-ink-soft">
                    …and {result.errors.length - 5} more
                  </li>
                )}
              </ul>
            </div>
          )}
          <p className="border-t border-line px-6 py-4 text-xs text-ink-soft">
            Rows are de-duplicated on account + date + amount + description.
            Applying an import replaces the current dataset and runs recurring
            detection — review and confirm items before they feed the verdict.
          </p>
        </Panel>
      </div>
    </div>
  );
}
