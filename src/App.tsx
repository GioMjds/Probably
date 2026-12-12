import { useMemo, useState } from 'react';
import {
  demoAccount,
  demoAccountId,
  demoRecurringItems,
  demoTransactions,
} from './demo/demoData';
import { runPreviewSimulation } from './demo/preview';
import { diffDays } from './domain/dates';
import { formatMinor, parseAmount } from './domain/money';
import { detectRecurring } from './domain/recurring/detect';
import type {
  Account,
  RecurringItem,
  Scenario,
  Transaction,
} from './domain/types';
import { ImportPreview, type ImportApplyPayload } from './ui/import/ImportPreview';
import { RecurringReview } from './ui/recurring/RecurringReview';
import { FanChart } from './ui/results/FanChart';
import { Verdict } from './ui/results/Verdict';
import {
  ScenarioPanel,
  type ScenarioFormState,
} from './ui/scenario/ScenarioPanel';
import { Chip, Eyebrow, Panel } from './ui/shared/primitives';
import { useView, type View } from './ui/shared/useView';

// Demo "today": the fixture's anchor (2026-06-30) rolls forward to here.
const PREVIEW_ANCHOR_DATE = '2026-12-12';

function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function pesosToMinor(text: string): number {
  try {
    return parseAmount(text);
  } catch {
    return 0;
  }
}

const NAV: Array<{ id: View; label: string }> = [
  { id: 'verdict', label: 'Verdict' },
  { id: 'import', label: 'Import' },
  { id: 'recurring', label: 'Recurring' },
];

export default function App() {
  const { view, setView } = useView();
  const [form, setForm] = useState<ScenarioFormState>({
    label: 'A second-hand car',
    purchaseText: '84000',
    purchaseDate: '2027-03-15',
    bufferText: '20000',
    paths: 1200,
    seed: 42,
    spendingScale: 1,
    jitterDays: 2,
    lookbackMonths: 6,
  });
  const [items, setItems] = useState<RecurringItem[]>(demoRecurringItems);
  const [account, setAccount] = useState<Account>(demoAccount);
  const [transactions, setTransactions] = useState<Transaction[]>(demoTransactions);
  const [previewStartDate, setPreviewStartDate] = useState(PREVIEW_ANCHOR_DATE);

  const purchaseMinor = Math.abs(pesosToMinor(form.purchaseText));
  const bufferMinor = Math.abs(pesosToMinor(form.bufferText));

  const scenario: Scenario = {
    id: 'preview-scenario',
    label: form.label,
    purchases: [{ date: form.purchaseDate, amountMinor: purchaseMinor }],
    bufferMinor,
    horizonDays: 180,
    paths: form.paths,
    seed: form.seed,
    assumptions: {
      lookbackMonths: form.lookbackMonths,
      excludeOutliers: true,
      outlierThresholdMinor: 500000,
      incomeJitterDays: form.jitterDays,
      spendingScale: form.spendingScale,
    },
  };

  const confirmedItems = items.filter((i) => i.status === 'confirmed');

  const rolledAnchorMinor = useMemo(
    () =>
      transactions
        .filter(
          (txn) => txn.date > account.anchorDate && txn.date <= previewStartDate,
        )
        .reduce(
          (balance, txn) => balance + txn.amountMinor,
          account.anchorBalanceMinor,
        ),
    [account, transactions, previewStartDate],
  );

  const meanDailySpendMinor = useMemo(() => {
    if (transactions.length === 0) return 80500;
    const confirmedMerchants = new Set(confirmedItems.map((i) => i.merchant));
    const variableOutflow = transactions
      .filter((t) => t.amountMinor < 0 && !confirmedMerchants.has(t.merchant))
      .reduce((sum, t) => sum + Math.abs(t.amountMinor), 0);
    let firstDate = transactions[0]?.date ?? previewStartDate;
    let lastDate = firstDate;
    for (const txn of transactions) {
      if (txn.date < firstDate) firstDate = txn.date;
      if (txn.date > lastDate) lastDate = txn.date;
    }
    const spanDays = Math.max(1, diffDays(lastDate, firstDate) + 1);
    return Math.round(variableOutflow / spanDays);
  }, [transactions, confirmedItems, previewStartDate]);

  const result = useMemo(
    () =>
      runPreviewSimulation({
        scenario,
        recurring: confirmedItems,
        anchorBalanceMinor: rolledAnchorMinor,
        anchorDate: previewStartDate,
        meanDailySpendMinor,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      purchaseMinor,
      bufferMinor,
      form.purchaseDate,
      form.paths,
      form.seed,
      form.spendingScale,
      form.jitterDays,
      form.lookbackMonths,
      items,
      rolledAnchorMinor,
      previewStartDate,
      meanDailySpendMinor,
    ],
  );

  const patchForm = (patch: Partial<ScenarioFormState>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const setItemStatus = (id: string, status: RecurringItem['status']) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));

  const handleApplyImport = (payload: ImportApplyPayload) => {
    setTransactions(payload.transactions);
    setAccount({
      id: 'main-account',
      name: 'Main Account',
      currency: 'PHP',
      anchorBalanceMinor: payload.anchorBalanceMinor,
      anchorDate: payload.anchorDate,
    });
    setItems(detectRecurring(payload.transactions));
    setPreviewStartDate(todayIso());
    setView('recurring');
  };

  const handleResetDemo = () => {
    setTransactions(demoTransactions);
    setAccount(demoAccount);
    setItems(demoRecurringItems);
    setPreviewStartDate(PREVIEW_ANCHOR_DATE);
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-baseline gap-3">
            <span className="font-display text-2xl font-bold tracking-tight text-ink italic">
              Probably.
            </span>
            <span className="hidden text-sm text-ink-soft md:inline">
              Know the odds before you buy.
            </span>
          </div>
          <nav className="flex items-center gap-1" aria-label="Views">
            {NAV.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={view === tab.id}
                onClick={() => setView(tab.id)}
                className={`rounded-full px-4 py-2 text-sm font-bold transition ${view === tab.id ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-parchment hover:text-ink'}`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
          <span className="hidden rounded-full border border-amber-brand/40 bg-amber-brand/10 px-3 py-1.5 text-xs font-bold text-amber-brand lg:inline">
            Visual preview · demo data
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-10 pb-20 sm:px-6">
        {view === 'verdict' && (
          <>
            <Verdict
              result={result}
              purchaseMinor={purchaseMinor}
              purchaseDate={form.purchaseDate}
              bufferMinor={bufferMinor}
            />

            <Panel className="rise-in mt-10 p-6 sm:p-7" >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <Eyebrow>The fan chart reveal</Eyebrow>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-ink">
                    Where your balance could wander
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Chip tone="accent">Shaded: P10–P90</Chip>
                  <Chip>Dark line: median</Chip>
                  <Chip tone="rust">● Tightest point</Chip>
                  <Chip>● Purchase day</Chip>
                </div>
              </div>
              <div className="mt-5">
                <FanChart
                  result={result}
                  bufferMinor={bufferMinor}
                  purchaseDate={form.purchaseDate}
                />
              </div>
              <p className="mt-4 text-xs text-ink-soft">
                Illustrative preview simulation over the current dataset (seeded,
                {result.pathsRun.toLocaleString()} paths × 180 days). The production
                engine in <code className="font-semibold text-ink">domain/sim</code> lands in
                Step 3.
              </p>
            </Panel>

            <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
              <ScenarioPanel
                state={form}
                purchasePesos={purchaseMinor / 100}
                bufferPesos={bufferMinor / 100}
                onChange={patchForm}
              />
              <Panel className="rise-in p-6 sm:p-7" >
                <Eyebrow>Snapshot</Eyebrow>
                <h2 className="mt-2 font-display text-2xl font-semibold text-ink">
                  In the simulation
                </h2>
                <dl className="mt-5 space-y-3.5 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-soft">Anchor, rolled to today</dt>
                    <dd className="font-bold text-ink tabular-nums">
                      {formatMinor(rolledAnchorMinor)}
                      <span className="ml-1.5 text-xs font-medium text-ink-soft">
                        · {previewStartDate}
                      </span>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-soft">Transactions</dt>
                    <dd className="font-bold text-ink tabular-nums">
                      {transactions.length} rows
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-soft">Variable spend (avg/day)</dt>
                    <dd className="font-bold text-ink tabular-nums">
                      {formatMinor(meanDailySpendMinor)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-soft">Confirmed recurring</dt>
                    <dd className="font-bold text-ink tabular-nums">
                      {confirmedItems.length} of {items.length}
                    </dd>
                  </div>
                </dl>
                <ul className="mt-5 space-y-2 border-t border-dashed border-line pt-5">
                  {confirmedItems.map((item) => (
                    <li key={item.id} className="flex justify-between gap-3 text-sm">
                      <span className="text-ink">{item.merchant}</span>
                      <span
                        className={`font-semibold tabular-nums ${item.kind === 'income' ? 'text-accent-deep' : 'text-ink-soft'}`}
                      >
                        {formatMinor(item.typicalAmountMinor)}
                      </span>
                    </li>
                  ))}
                  {confirmedItems.length === 0 && (
                    <li className="text-sm text-rust">
                      Nothing confirmed — the chart is running on variable spending only.
                    </li>
                  )}
                </ul>
                <button
                  type="button"
                  onClick={() => setView('recurring')}
                  className="mt-6 w-full rounded-full border border-ink px-5 py-2.5 text-sm font-bold text-ink transition hover:bg-ink hover:text-paper"
                >
                  Review recurring items →
                </button>
              </Panel>
            </div>
          </>
        )}

        {view === 'import' && (
          <ImportPreview
            onApply={handleApplyImport}
            onResetDemo={handleResetDemo}
            isDemoActive={account.id === demoAccountId}
          />
        )}
        {view === 'recurring' && (
          <RecurringReview items={items} onStatusChange={setItemStatus} />
        )}
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-ink-soft sm:px-6">
          <p>
            Probably is a decision aid, not financial advice. Data never leaves
            your device.
          </p>
          <p className="font-display text-sm text-ink italic">
            Know the odds before you buy.
          </p>
        </div>
      </footer>
    </div>
  );
}
