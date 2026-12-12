import { formatMinor } from '../../domain/money';
import type { RecurringCadence, RecurringItem } from '../../domain/types';
import { Chip, Eyebrow } from '../shared/primitives';

function dayLabel(day: number | 'last'): string {
  if (day === 'last') return 'last day';
  if (day === 1) return '1st';
  if (day === 2) return '2nd';
  if (day === 3) return '3rd';
  return `${day}th`;
}

function cadenceLabel(cadence: RecurringCadence): string {
  if (cadence.kind === 'interval') {
    if (cadence.days === 365) return 'Yearly';
    if (cadence.days === 30) return 'Monthly-ish · every 30 days';
    return `Every ${cadence.days} days`;
  }
  if (cadence.kind === 'monthly') return `Monthly · ${dayLabel(cadence.day)}`;
  return `Semi-monthly · ${cadence.days.map(dayLabel).join(' + ')}`;
}

const statusChip: Record<RecurringItem['status'], { text: string; tone: 'accent' | 'amber' | 'rust' }> = {
  confirmed: { text: 'Confirmed — in the simulation', tone: 'accent' },
  detected: { text: 'Detected — not simulated yet', tone: 'amber' },
  dismissed: { text: 'Dismissed', tone: 'rust' },
};

export function RecurringReview({
  items,
  onStatusChange,
}: {
  items: RecurringItem[];
  onStatusChange: (id: string, status: RecurringItem['status']) => void;
}) {
  const confirmed = items.filter((i) => i.status === 'confirmed').length;
  return (
    <div className="rise-in">
      <Eyebrow>Step 2 · Leak review preview</Eyebrow>
      <h1 className="mt-3 font-display text-4xl font-semibold text-ink">
        What repeats in your money
      </h1>
      <p className="mt-3 max-w-2xl text-ink-soft">
        Only <strong className="text-ink">confirmed</strong> items feed the verdict ({confirmed} of{' '}
        {items.length} confirmed). Try dismissing payroll and watch the fan chart react.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {items.map((item) => {
          const chip = statusChip[item.status];
          const dismissed = item.status === 'dismissed';
          return (
            <article
              key={item.id}
              className={`rounded-3xl border border-line bg-white/80 p-6 shadow-[0_2px_24px_rgba(28,25,23,0.06)] transition ${dismissed ? 'opacity-55' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-ink">{item.merchant}</h2>
                  <p className="mt-1 text-sm text-ink-soft">
                    {item.kind === 'income' ? 'Income' : 'Expense'} · {cadenceLabel(item.cadence)}
                  </p>
                </div>
                <p
                  className={`font-display text-2xl font-semibold whitespace-nowrap ${item.kind === 'income' ? 'text-accent-deep' : 'text-ink'}`}
                >
                  {item.typicalAmountMinor > 0 ? '+' : '−'}
                  {formatMinor(Math.abs(item.typicalAmountMinor))}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Chip tone={chip.tone}>{chip.text}</Chip>
                <Chip>Confidence {Math.round(item.confidence * 100)}%</Chip>
                {item.priceCreepPct !== null && item.priceCreepPct > 5 && (
                  <Chip tone="rust">
                    Price creep +{item.priceCreepPct.toFixed(0)}% — was {formatMinor(Math.abs(Math.round(item.typicalAmountMinor / (1 + item.priceCreepPct / 100))))}
                  </Chip>
                )}
              </div>

              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-parchment">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${Math.round(item.confidence * 100)}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-ink-soft">
                Next expected {item.nextExpectedDate} · median gap {item.cadenceDays} days
              </p>

              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => onStatusChange(item.id, 'confirmed')}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition ${item.status === 'confirmed' ? 'bg-accent text-white' : 'border border-accent/40 text-accent-deep hover:bg-accent/10'}`}
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => onStatusChange(item.id, 'dismissed')}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition ${item.status === 'dismissed' ? 'bg-rust text-white' : 'border border-rust/40 text-rust hover:bg-rust/10'}`}
                >
                  Dismiss
                </button>
                {dismissed && (
                  <button
                    type="button"
                    onClick={() => onStatusChange(item.id, 'detected')}
                    className="rounded-full border border-line px-4 py-2 text-sm font-bold text-ink-soft transition hover:bg-parchment"
                  >
                    Restore
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
