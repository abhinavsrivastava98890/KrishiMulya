import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatINR } from '../../../utils/format';
import { makeIllustrativeTrend } from './PricesData';

const timeframes = ['7D', '1M', '3M', '6M'];

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-primary/10 bg-white px-3 py-2 shadow-card-soft">
      <p className="font-label text-[11px] text-on-surface-variant">{label}</p>
      <p className="font-headline text-sm font-semibold text-primary">
        {formatINR(payload[0].value)}/q
      </p>
    </div>
  );
}

export function PriceTrendChart({
  cropName,
  averageRate,
  referenceRate,
  referenceLabel,
  timeframe,
  onTimeframeChange,
  compareMsp,
  onCompareMspChange,
}) {
  const data = makeIllustrativeTrend(averageRate, timeframe);
  const domainMin = Math.min(
    ...data.map((point) => point.rate),
    compareMsp && referenceRate ? referenceRate : Infinity
  );
  const domainMax = Math.max(
    ...data.map((point) => point.rate),
    compareMsp && referenceRate ? referenceRate : -Infinity
  );
  const padding = Math.max(50, Math.round((domainMax - domainMin) * 0.25));

  return (
    <section className="soft-surface-card rounded-[20px] p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-headline text-[17px] font-semibold text-primary">
            {timeframe === '7D' ? '7-Day' : timeframe === '1M' ? '1-Month' : timeframe === '3M' ? '3-Month' : '6-Month'} Price Trend — {cropName}
          </h2>
          <p className="mt-1 text-[11px] text-on-surface-variant">
            Illustrative trend preview; historical rates are not available from the current API.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-full bg-surface-container-low p-1">
            {timeframes.map((period) => (
              <button
                key={period}
                type="button"
                aria-pressed={timeframe === period}
                onClick={() => onTimeframeChange(period)}
                className={`min-h-[32px] rounded-full px-3 text-[11px] font-semibold transition-colors ${
                  timeframe === period ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant'
                }`}
              >
                {period}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-on-surface">
            <input
              type="checkbox"
              checked={compareMsp}
              onChange={(event) => onCompareMspChange(event.target.checked)}
              className="h-4 w-4 rounded border-primary/30 text-primary focus:ring-leaf"
            />
            Compare with {referenceLabel}
          </label>
        </div>
      </div>

      <div className="mt-4 h-[230px] w-full sm:h-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="pricesTrendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0E4D34" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#0E4D34" stopOpacity={0.015} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#E8E9E0" strokeDasharray="3 4" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#777D73', fontSize: 10 }}
              minTickGap={18}
            />
            <YAxis
              domain={[Math.max(0, domainMin - padding), domainMax + padding]}
              axisLine={false}
              tickLine={false}
              width={54}
              tick={{ fill: '#777D73', fontSize: 10 }}
              tickFormatter={(value) => `₹${Number(value).toLocaleString('en-IN')}`}
            />
            <Tooltip content={<TrendTooltip />} />
            {compareMsp && referenceRate > 0 && (
              <ReferenceLine
                y={referenceRate}
                stroke="#D49B35"
                strokeDasharray="5 5"
                label={{
                  value: `${referenceLabel}: ${formatINR(referenceRate)}`,
                  fill: '#A87519',
                  fontSize: 10,
                  position: 'insideBottomRight',
                }}
              />
            )}
            <Area
              type="monotone"
              dataKey="rate"
              name="Community Rate"
              stroke="#0E4D34"
              strokeWidth={2.5}
              fill="url(#pricesTrendFill)"
              activeDot={{ r: 4, fill: '#0E4D34', stroke: '#FFFFFF', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {compareMsp && referenceRate > 0 && (
        <div className="mt-1 flex items-center gap-2 text-[11px] text-on-surface-variant">
          <span className="h-0 w-5 border-t-2 border-dashed border-[#D49B35]" />
          {referenceLabel}: {formatINR(referenceRate)}/q
        </div>
      )}
    </section>
  );
}
