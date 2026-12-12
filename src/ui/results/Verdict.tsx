import {
  formatLongDate,
  formatTightSpot,
} from '../../demo/preview';
import { formatMinor } from '../../domain/money';
import type { IsoDate, SimResult } from '../../domain/types';
import { Chip, Eyebrow } from '../shared/primitives';

function probabilityTone(p: number): string {
  if (p >= 0.75) return 'text-accent-deep';
  if (p >= 0.45) return 'text-amber-brand';
  return 'text-rust';
}

export function Verdict({
  result,
  purchaseMinor,
  purchaseDate,
  bufferMinor,
}: {
  result: SimResult;
  purchaseMinor: number;
  purchaseDate: IsoDate;
  bufferMinor: number;
}) {
  const pct = Math.round(result.probabilityStayAboveBuffer * 100);
  return (
    <div className="rise-in">
      <Eyebrow>The verdict</Eyebrow>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
        <h1 className="max-w-3xl font-display text-4xl leading-[1.12] font-medium text-ink sm:text-5xl">
          {formatMinor(purchaseMinor)} on {formatLongDate(purchaseDate)} —{' '}
          <span className={`font-semibold ${probabilityTone(result.probabilityStayAboveBuffer)}`}>
            {pct}% likely
          </span>{' '}
          you stay above {formatMinor(bufferMinor)}.
          {result.tightSpotDate && (
            <>
              {' '}
              Tightest:{' '}
              <span className="whitespace-nowrap text-rust">
                {formatTightSpot(result.tightSpotDate)}.
              </span>
            </>
          )}
        </h1>
        <div className="text-right">
          <p className={`font-display text-7xl leading-none font-semibold sm:text-8xl ${probabilityTone(result.probabilityStayAboveBuffer)}`}>
            {pct}%
          </p>
          <p className="mt-2 text-xs font-bold tracking-[0.18em] text-ink-soft uppercase">
            stays above buffer
          </p>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <Chip tone="accent">
          ● In the chart: P10–P90 range, 180 days
        </Chip>
        <Chip>
          If it misses: ~{formatMinor(result.expectedShortfallMinor)} below buffer on average
        </Chip>
        <Chip>{result.pathsRun.toLocaleString()} preview paths · seed {result.seed}</Chip>
        {result.lowConfidence && (
          <Chip tone="rust">Low confidence — history under 3 months</Chip>
        )}
      </div>
    </div>
  );
}
