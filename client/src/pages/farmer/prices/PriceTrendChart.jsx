import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../../api/client';
import { useLanguage } from '../../../context/LanguageContext';
import { formatINR } from '../../../utils/format';
import { localizeMandiName } from '../../../utils/i18n';

const timeframes = [
  { id: '7D', days: 7, title: '7-Day' },
  { id: '1M', days: 30, title: '1-Month' },
  { id: '3M', days: 90, title: '3-Month' },
  { id: '6M', days: 180, title: '6-Month' },
];

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-primary/10 bg-white px-3 py-2 shadow-card-soft">
      <p className="font-label text-[11px] text-on-surface-variant">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="font-headline text-[13px] font-semibold text-primary tabular-nums">
          {entry.name}: {formatINR(entry.value)}/q
        </p>
      ))}
    </div>
  );
}

export function PriceTrendChart({
  cropSlug,
  cropName,
  mandiSlug,
  mandis = [],
  referenceRate = 0,
  referenceLabel = 'Gov MSP',
}) {
  const { lang, t } = useLanguage();
  const tx = t.pricesPage;
  const [timeframe, setTimeframe] = useState('1M');
  const [compareMsp, setCompareMsp] = useState(true);
  const [selectedMandi, setSelectedMandi] = useState(mandiSlug || '');
  const [trendRes, setTrendRes] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!mandis.length) return;
    if (!selectedMandi || !mandis.some((m) => m.slug === selectedMandi)) {
      setSelectedMandi(mandiSlug && mandis.some((m) => m.slug === mandiSlug) ? mandiSlug : mandis[0].slug);
    }
  }, [mandis, mandiSlug, selectedMandi]);

  const activeTf = timeframes.find((t) => t.id === timeframe) || timeframes[1];

  useEffect(() => {
    if (!cropSlug || !selectedMandi) return undefined;
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      crop: cropSlug,
      mandi: selectedMandi,
      grade: 'A',
      days: String(activeTf.days),
    });
    apiRequest(`/api/prices/trends?${params.toString()}`)
      .then((res) => {
        if (active) setTrendRes(res);
      })
      .catch(() => {
        if (active) setTrendRes(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cropSlug, selectedMandi, activeTf.days]);

  const data = (trendRes?.points || []).map((pt) => ({
    label: pt.date.slice(5),
    officialPrice: pt.officialPrice,
    communityAvg: pt.communityAvg,
  }));

  const numericRates = data.flatMap((p) => [p.officialPrice, p.communityAvg].filter((v) => Number(v) > 0));
  const domainMin = Math.min(...(numericRates.length ? numericRates : [0]), compareMsp && referenceRate ? referenceRate : Infinity);
  const domainMax = Math.max(...(numericRates.length ? numericRates : [100]), compareMsp && referenceRate ? referenceRate : -Infinity);
  const padding = Math.max(50, Math.round((domainMax - domainMin) * 0.25));

  return (
    <section className="soft-surface-card rounded-[20px] p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-[17px] font-semibold text-primary">
              {tx.chartTitle
                .replace(
                  '{period}',
                  tx[`period${activeTf.id.toLowerCase()}`]
                )
                .replace('{crop}', cropName)}
            </h2>
            {trendRes?.hasDemoHistory && (
              <span className="rounded-full bg-warning-container px-2 py-0.5 font-label text-[10px] font-semibold text-on-warning-container">
                {tx.demoHistory}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-on-surface-variant">
            {data.length > 0
              ? tx.showingAvailableDays
                  .replace('{count}', String(data.length))
                  .replace(
                    '{historyNote}',
                    timeframe === '3M' || timeframe === '6M' ? tx.historyNote : ''
                  )
              : tx.liveTrendBuilds}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {mandis.length > 0 && (
            <select
              aria-label={tx.trendMandi}
              value={selectedMandi}
              onChange={(e) => setSelectedMandi(e.target.value)}
              className="min-h-[34px] rounded-full border border-primary/15 bg-white px-3 text-[11.5px] font-medium text-primary focus:border-leaf focus:ring-leaf"
            >
              {mandis.map((m) => (
                <option key={m.slug} value={m.slug}>
                  {localizeMandiName(m, lang)}
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex rounded-full bg-surface-container-low p-1">
            {timeframes.map((period) => (
              <button
                key={period.id}
                type="button"
                aria-pressed={timeframe === period.id}
                onClick={() => setTimeframe(period.id)}
                className={`min-h-[32px] rounded-full px-3 text-[11px] font-semibold transition-colors ${
                  timeframe === period.id ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant'
                }`}
              >
                {period.id}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-on-surface">
            <input
              type="checkbox"
              checked={compareMsp}
              onChange={(event) => setCompareMsp(event.target.checked)}
              className="h-4 w-4 rounded border-primary/30 text-primary focus:ring-leaf"
            />
            {tx.compareWith} {referenceLabel}
          </label>
        </div>
      </div>

      {loading ? (
        <div className="mt-4 h-[230px] animate-pulse rounded-xl bg-surface-container-low sm:h-[260px]" />
      ) : data.length < 2 ? (
        <div className="mt-4 flex h-[150px] items-center justify-center rounded-xl bg-surface-container-low px-4 text-center text-[12.5px] text-on-surface-variant">
          {tx.notEnoughHistory}
        </div>
      ) : (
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
              <Legend wrapperStyle={{ fontSize: 11 }} />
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
                dataKey="officialPrice"
                name={tx.officialBaseline}
                stroke="#0E4D34"
                strokeWidth={2.5}
                fill="url(#pricesTrendFill)"
                activeDot={{ r: 4, fill: '#0E4D34', stroke: '#FFFFFF', strokeWidth: 2 }}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="communityAvg"
                name={tx.communityVerified}
                stroke="#4A8C3C"
                strokeWidth={2}
                fill="none"
                connectNulls
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      {compareMsp && referenceRate > 0 && (
        <div className="mt-1 flex items-center gap-2 text-[11px] text-on-surface-variant">
          <span className="h-0 w-5 border-t-2 border-dashed border-[#D49B35]" />
          {referenceLabel}: {formatINR(referenceRate)}/q
        </div>
      )}
    </section>
  );
}
