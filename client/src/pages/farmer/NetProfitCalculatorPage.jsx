import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR } from '../../utils/format';

export function NetProfitCalculatorPage() {
  const [searchParams] = useSearchParams();
  const { lang, t } = useLanguage();

  const [crops, setCrops] = useState([]);
  const [cropSlug, setCropSlug] = useState(searchParams.get('crop') || 'wheat');
  const [selectedSlug, setSelectedSlug] = useState(searchParams.get('mandi') || 'kanpur');
  const [grade, setGrade] = useState('A');
  const [qty, setQty] = useState(Number(searchParams.get('qty')) || 20);
  const [transportOverride, setTransportOverride] = useState('');
  const [feesOverride, setFeesOverride] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/crops')
      .then((res) => setCrops(res.crops || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      apiRequest('/api/calculator/net-profit', {
        method: 'POST',
        body: {
          crop: cropSlug,
          grade,
          quantityQ: Math.max(1, Number(qty) || 1),
          selectedMandiSlug: selectedSlug,
          transportOverride: transportOverride === '' ? null : Number(transportOverride),
          feesOverride: feesOverride === '' ? null : Number(feesOverride),
        },
      })
        .then((res) => {
          if (active) setResult(res);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cropSlug, grade, qty, selectedSlug, transportOverride, feesOverride]);

  const best = result?.bestMandi || null;
  const selected = result?.selectedMandi || best;
  const comparisons = result?.comparisons || [];
  const otherTwo = comparisons.filter((m) => best && m.mandiId !== best.mandiId).slice(0, 2);

  const chartData = comparisons.map((m) => ({
    name: m.name.replace(' Mandi', ''),
    Net: m.netEarnings,
    Costs: m.totalCosts,
  }));

  return (
    <MobileShell>
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">{t.calcTitle}</h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">{t.calcSub}</p>
        </div>

        {/* Hero Recommendation Card */}
        {best ? (
          <article className="bg-primary text-on-primary rounded-lg p-5 shadow-md flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                <Icon name="verified" filled className="text-[14px]" />
                <span>{t.bestMandiAfterExp}</span>
              </span>
              <span className="font-label text-label-sm text-on-primary-container tabular-nums">
                Trust {best.trustScore}/100
              </span>
            </div>

            <div className="mt-1">
              <h2 className="font-headline text-headline-md text-on-primary">{best.name}</h2>
              <p className="font-display text-display-lg-mobile text-secondary-container tabular-nums mt-0.5">
                {formatINR(best.netEarnings)}
              </p>
              {otherTwo.length > 0 && (
                <p className="font-body text-body-md text-on-primary-container tabular-nums mt-1">
                  {otherTwo
                    .map(
                      (o) =>
                        `+${formatINR(best.netEarnings - o.netEarnings)} more than ${o.name.replace(
                          ' Mandi',
                          ''
                        )}`
                    )
                    .join(' · ')}
                </p>
              )}
            </div>
          </article>
        ) : (
          <div className="h-36 rounded-lg bg-primary/85 animate-pulse" />
        )}

        {/* Interactive Inputs Card */}
        <section className="bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 shadow-sm flex flex-col gap-3.5">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Crop</span>
              <select
                value={cropSlug}
                onChange={(e) => {
                  setCropSlug(e.target.value);
                  setTransportOverride('');
                  setFeesOverride('');
                }}
                className="min-h-[44px] px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/30"
              >
                {crops.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {lang === 'hi' ? `${c.name_hi} (${c.name_en})` : `${c.name_en} (${c.name_hi})`}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Quantity (Quintals)
              </span>
              <div className="flex items-center min-h-[44px] rounded-md bg-surface-container-low border border-outline-variant overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setQty((q) => Math.max(1, Number(q) - 5));
                    setFeesOverride('');
                  }}
                  className="w-10 h-11 flex items-center justify-center text-primary font-headline text-title-md hover:bg-surface-container"
                >
                  -
                </button>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={qty}
                  onChange={(e) => {
                    setQty(Math.max(1, Number(e.target.value) || 1));
                    setFeesOverride('');
                  }}
                  className="w-full text-center bg-transparent border-0 font-title text-title-md text-on-surface tabular-nums focus:ring-0"
                />
                <button
                  type="button"
                  onClick={() => {
                    setQty((q) => Math.min(500, Number(q) + 5));
                    setFeesOverride('');
                  }}
                  className="w-10 h-11 flex items-center justify-center text-primary font-headline text-title-md hover:bg-surface-container"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Breakdown Mandi
              </span>
              <select
                value={selectedSlug}
                onChange={(e) => {
                  setSelectedSlug(e.target.value);
                  setTransportOverride('');
                  setFeesOverride('');
                }}
                className="min-h-[44px] px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/30"
              >
                {comparisons.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {m.name} ({m.distanceKm} km)
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Grade</span>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="min-h-[44px] px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/30"
              >
                <option value="A">Grade A (Top)</option>
                <option value="B">Grade B (Standard)</option>
                <option value="C">Grade C (Fair)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Transport ({selected?.name?.replace(' Mandi', '') || 'Auto'})
              </span>
              <input
                type="number"
                min={0}
                placeholder={selected ? String(selected.transportCost) : '600'}
                value={transportOverride}
                onChange={(e) => setTransportOverride(e.target.value)}
                className="min-h-[44px] px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-body text-body-md tabular-nums focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Mandi Fees &amp; Labour
              </span>
              <input
                type="number"
                min={0}
                placeholder={selected ? String(selected.mandiFees) : '690'}
                value={feesOverride}
                onChange={(e) => setFeesOverride(e.target.value)}
                className="min-h-[44px] px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-body text-body-md tabular-nums focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
            </label>
          </div>
          {(transportOverride !== '' || feesOverride !== '') && (
            <button
              type="button"
              onClick={() => {
                setTransportOverride('');
                setFeesOverride('');
              }}
              className="self-end font-label text-label-sm text-primary hover:underline"
            >
              Reset to auto-calculated expenses
            </button>
          )}
        </section>

        {/* Breakdown Card */}
        {selected && (
          <section className="bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 shadow-sm flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-on-surface">
                {selected.name} Breakdown
              </h2>
              {loading && <span className="font-mono text-[11px] text-outline">Updating…</span>}
            </div>
            <div className="flex items-center justify-between text-body-md">
              <span className="text-on-surface-variant">
                Gross Sale ({qty}q × {formatINR(selected.displayPrice)})
              </span>
              <span className="font-title text-title-md text-on-surface tabular-nums">
                {formatINR(selected.grossSale)}
              </span>
            </div>
            <div className="flex items-center justify-between text-body-md">
              <span className="text-on-surface-variant">
                Transport Cost ({selected.distanceKm} km)
              </span>
              <span className="font-body text-error tabular-nums">
                -{formatINR(selected.transportCost)}
              </span>
            </div>
            <div className="flex items-center justify-between text-body-md">
              <span className="text-on-surface-variant">Mandi Fees &amp; Handling</span>
              <span className="font-body text-error tabular-nums">
                -{formatINR(selected.mandiFees)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2.5 border-t border-outline-variant/60">
              <span className="font-title text-title-md text-on-surface">
                Estimated Net Earnings
              </span>
              <span className="font-headline text-headline-md text-primary tabular-nums">
                {formatINR(selected.netEarnings)}
              </span>
            </div>
          </section>
        )}

        {/* Recharts Net vs Costs Visual */}
        {chartData.length > 0 && (
          <section className="bg-surface-container-lowest rounded-lg p-4 border border-outline-variant/70 shadow-sm flex flex-col gap-2">
            <h2 className="font-title text-title-md text-on-surface">Net Earnings Chart</h2>
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E0DDD6" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#404941' }} />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#404941' }}
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  />
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Bar dataKey="Net" fill="#003B1B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Costs" fill="#B56100" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Mandi Comparison List */}
        <section className="flex flex-col gap-2.5">
          <h2 className="font-title text-title-md text-on-surface">
            {comparisons.length}-Mandi Net Comparison
          </h2>

          {comparisons.map((m) => (
            <button
              key={m.mandiId}
              type="button"
              onClick={() => {
                setSelectedSlug(m.slug);
                setTransportOverride('');
                setFeesOverride('');
              }}
              className={`w-full text-left bg-surface-container-lowest rounded-lg p-3.5 flex items-center justify-between gap-2 transition ${
                m.isBest
                  ? 'border-2 border-primary'
                  : selected?.slug === m.slug
                  ? 'border-2 border-secondary/60'
                  : 'border border-outline-variant/70'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-title text-title-md text-on-surface">{m.name}</span>
                  {m.isBest && (
                    <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px]">
                      #1 Best
                    </span>
                  )}
                  {m.highTransport && !m.isBest && (
                    <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-[11px]">
                      {t.highCost}
                    </span>
                  )}
                </div>
                <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  {formatINR(m.displayPrice)}/q · {m.distanceKm} km · -{formatINR(m.totalCosts)} costs
                </p>
              </div>
              <span
                className={`font-headline text-title-md tabular-nums shrink-0 ${
                  m.isBest ? 'text-primary' : 'text-on-surface'
                }`}
              >
                {formatINR(m.netEarnings)}
              </span>
            </button>
          ))}
        </section>
      </div>
    </MobileShell>
  );
}
