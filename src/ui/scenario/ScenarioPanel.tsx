import type { ReactNode } from 'react';
import { Eyebrow, Panel } from '../shared/primitives';

export type ScenarioFormState = {
  label: string;
  purchaseText: string;
  purchaseDate: string;
  bufferText: string;
  paths: number;
  seed: number;
  spendingScale: number;
  jitterDays: number;
  lookbackMonths: number;
};

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-bold text-ink">{label}</span>
      {hint && <span className="mt-0.5 block text-xs text-ink-soft">{hint}</span>}
      <span className="mt-2 block">{children}</span>
    </label>
  );
}

const inputClass =
  'w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/25';

export function ScenarioPanel({
  state,
  purchasePesos,
  bufferPesos,
  onChange,
}: {
  state: ScenarioFormState;
  purchasePesos: number;
  bufferPesos: number;
  onChange: (patch: Partial<ScenarioFormState>) => void;
}) {
  return (
    <Panel className="rise-in p-6 sm:p-7" >
      <Eyebrow>Ask the question</Eyebrow>
      <h2 className="mt-2 font-display text-2xl font-semibold text-ink">
        The purchase
      </h2>

      <div className="mt-6 space-y-5">
        <Field label="What are you buying?">
          <input
            className={inputClass}
            value={state.label}
            onChange={(e) => onChange({ label: e.target.value })}
            placeholder="e.g. A gaming laptop"
          />
        </Field>

        <Field
          label="Purchase amount (₱)"
          hint="Type an amount or drag — the verdict updates instantly."
        >
          <input
            className={inputClass}
            inputMode="decimal"
            value={state.purchaseText}
            onChange={(e) => onChange({ purchaseText: e.target.value })}
          />
          <input
            type="range"
            min={5000}
            max={150000}
            step={1000}
            value={Math.min(150000, Math.max(5000, purchasePesos || 5000))}
            onChange={(e) => onChange({ purchaseText: e.target.value })}
            className="mt-3 w-full"
            aria-label="Purchase amount slider"
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Purchase date">
            <input
              type="date"
              className={inputClass}
              value={state.purchaseDate}
              onChange={(e) => onChange({ purchaseDate: e.target.value })}
            />
          </Field>
          <Field label="Safety buffer (₱)" hint="Balance you refuse to dip below.">
            <input
              className={inputClass}
              inputMode="decimal"
              value={state.bufferText}
              onChange={(e) => onChange({ bufferText: e.target.value })}
            />
            <input
              type="range"
              min={0}
              max={80000}
              step={1000}
              value={Math.min(80000, bufferPesos || 0)}
              onChange={(e) => onChange({ bufferText: e.target.value })}
              className="mt-3 w-full"
              aria-label="Safety buffer slider"
            />
          </Field>
        </div>
      </div>

      <div className="mt-8 border-t border-dashed border-line pt-6">
        <Eyebrow>Assumptions — every number, adjustable</Eyebrow>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field label="Simulation paths">
            <select
              className={inputClass}
              value={state.paths}
              onChange={(e) => onChange({ paths: Number(e.target.value) })}
            >
              <option value={500}>500 — quick</option>
              <option value={1200}>1,200</option>
              <option value={2000}>2,000</option>
              <option value={5000}>5,000 — full (preview caps at 2,000)</option>
            </select>
          </Field>
          <Field label="Seed" hint="Same seed, same answer. Always.">
            <input
              className={inputClass}
              inputMode="numeric"
              value={state.seed}
              onChange={(e) => onChange({ seed: Number(e.target.value) || 0 })}
            />
          </Field>
          <Field
            label={`Spending scale — ${Math.round(state.spendingScale * 100)}%`}
            hint="Assume you spend 10% more (or less) than history says."
          >
            <input
              type="range"
              min={0.8}
              max={1.3}
              step={0.05}
              value={state.spendingScale}
              onChange={(e) => onChange({ spendingScale: Number(e.target.value) })}
              className="w-full"
              aria-label="Spending scale"
            />
          </Field>
          <Field
            label={`Payday jitter — ±${state.jitterDays} day${state.jitterDays === 1 ? '' : 's'}`}
            hint="Payroll sometimes lands late. Model it."
          >
            <input
              type="range"
              min={0}
              max={5}
              step={1}
              value={state.jitterDays}
              onChange={(e) => onChange({ jitterDays: Number(e.target.value) })}
              className="w-full"
              aria-label="Income timing jitter"
            />
          </Field>
          <Field label="History lookback">
            <select
              className={inputClass}
              value={state.lookbackMonths}
              onChange={(e) => onChange({ lookbackMonths: Number(e.target.value) })}
            >
              <option value={3}>3 months</option>
              <option value={6}>6 months</option>
              <option value={12}>12 months</option>
            </select>
          </Field>
        </div>
      </div>
    </Panel>
  );
}
