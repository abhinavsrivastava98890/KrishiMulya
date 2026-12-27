import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../api/client';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR } from '../../utils/format';

export function PriceTrendChart({ cropSlug, mandiSlug, grade = 'A', mandis = [] }) {
  const { t } = useLanguage();
  const [days, setDays] = useState(30);
  const [selectedMandi, setSelectedMandi] = useState(mandiSlug || '');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!mandis.length) return;
    if (!selectedMandi || !mandis.some((m) => m.slug === selectedMandi)) {
      setSelectedMandi(mandis[0].slug);
    }
  }, [mandis, selectedMandi]);

  useEffect(() => {
    if (!cropSlug || !selectedMandi) return undefined;
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      crop: cropSlug,
      mandi: selectedMandi,
      grade,
      days: String(days),
    });
    apiRequest(`/api/prices/trends?${params.toString()}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cropSlug, selectedMandi, grade, days]);

  const points = (data?.points || []).map((p) => ({
    ...p,
    label: p.date.slice(5),
  }));

  return (
    <section className="soft-surface-card rounded-[22px] p-4 flex flex-col gap-3 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="font-headline text-title-md text-primary">
            {t.priceTrends || 'Price Trends'}
          </h2>
          {data?.hasDemoHistory && (
            <span
              title="Includes seeded past-date demo trend values; live sync replaces dates automatically."
              className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-[10.5px]"
            >
              {t.demoHistoryLabel || 'Demo History'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {mandis.length > 0 && (
            <select
              aria-label="Trend mandi"
              value={selectedMandi}
              onChange={(e) => setSelectedMandi(e.target.value)}
              className="min-h-[34px] px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-[12px] text-primary"
            >
              {mandis.map((m) => (
                <option key={m.slug} value={m.slug}>
                  {m.name}
                </option>
              ))}
            </select>
          )}
          <div className="inline-flex p-0.5 rounded-full bg-surface-container-low border border-outline-variant">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-2.5 py-1 rounded-full font-label text-[11px] transition ${
                  days === d ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="h-[190px] rounded-[14px] bg-surface-container-low animate-pulse" />
      ) : points.length < 2 ? (
        <div className="h-[120px] flex items-center justify-center text-[12.5px] font-body text-on-surface-variant">
          Not enough historical data yet. Run Gov API sync daily or backfill trend history via{' '}
          <code className="ml-1">db:setup -- --backfill-history</code>.
        </div>
      ) : (
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 10, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="kmTrendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4A8C3C" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#4A8C3C" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E0E6DA" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#536559' }} minTickGap={18} />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 11, fill: '#536559' }}
                tickFormatter={(v) => `₹${v}`}
              />
              <Tooltip formatter={(val) => formatINR(val)} />
              <Legend wrapperStyle={{ fontSize: 11.5 }} />
              <Area
                type="monotone"
                dataKey="officialPrice"
                name="Official Baseline"
                stroke="#183928"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#kmTrendFill)"
              />
              <Area
                type="monotone"
                dataKey="communityAvg"
                name="Community Verified"
                stroke="#4A8C3C"
                strokeWidth={2}
                fill="none"
                connectNulls
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
