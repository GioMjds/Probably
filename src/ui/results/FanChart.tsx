import { format, parseISO } from 'date-fns';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMinor } from '../../domain/money';
import type { IsoDate, SimResult } from '../../domain/types';

type ChartPoint = {
  date: IsoDate;
  label: string;
  p10: number;
  p50: number;
  band: number;
};

const pesoTick = (value: number) => `₱${Math.round(value / 1000)}k`;

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-xl border border-line bg-white px-3.5 py-2.5 shadow-lg">
      <p className="text-xs font-bold tracking-wide text-ink uppercase">
        {format(parseISO(point.date), 'd MMMM')}
      </p>
      <p className="mt-1 text-sm text-ink">
        Median{' '}
        <strong>{formatMinor(Math.round(point.p50 * 100))}</strong>
      </p>
      <p className="text-xs text-ink-soft">
        Range {formatMinor(Math.round(point.p10 * 100))} –{' '}
        {formatMinor(Math.round((point.p10 + point.band) * 100))}
      </p>
    </div>
  );
}

export function FanChart({
  result,
  bufferMinor,
  purchaseDate,
}: {
  result: SimResult;
  bufferMinor: number;
  purchaseDate: IsoDate;
}) {
  const data: ChartPoint[] = result.dailyBands.map((band) => ({
    date: band.date,
    label: format(parseISO(band.date), 'd MMM'),
    p10: band.p10Minor / 100,
    p50: band.p50Minor / 100,
    band: (band.p90Minor - band.p10Minor) / 100,
  }));
  const purchasePoint = data.find((d) => d.date === purchaseDate);
  const tightPoint = result.tightSpotDate
    ? data.find((d) => d.date === result.tightSpotDate)
    : undefined;

  return (
    <div className="h-80 w-full sm:h-96">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 4 }}>
          <CartesianGrid stroke="#e3d9c6" strokeDasharray="3 6" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: '#57534e', fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: '#e3d9c6' }}
            minTickGap={40}
          />
          <YAxis
            tickFormatter={pesoTick}
            tick={{ fill: '#57534e', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={56}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#1c1917', strokeOpacity: 0.2 }} />
          <Area dataKey="p10" stackId="1" stroke="none" fill="transparent" isAnimationActive={false} />
          <Area
            dataKey="band"
            stackId="1"
            stroke="none"
            fill="#0e7c5b"
            fillOpacity={0.16}
            isAnimationActive={false}
          />
          <Line
            dataKey="p50"
            stroke="#0a5c44"
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={false}
          />
          <ReferenceLine
            y={bufferMinor / 100}
            stroke="#bc3f26"
            strokeDasharray="6 4"
            strokeWidth={1.5}
            label={{
              value: `Buffer ${formatMinor(bufferMinor)}`,
              position: 'insideTopLeft',
              fill: '#bc3f26',
              fontSize: 11,
              fontWeight: 700,
            }}
          />
          {purchasePoint && (
            <ReferenceDot
              x={purchasePoint.label}
              y={purchasePoint.p50}
              r={6}
              fill="#1c1917"
              stroke="#faf6ef"
              strokeWidth={2}
            />
          )}
          {tightPoint && (
            <ReferenceDot
              x={tightPoint.label}
              y={tightPoint.p50}
              r={6}
              fill="#bc3f26"
              stroke="#faf6ef"
              strokeWidth={2}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
