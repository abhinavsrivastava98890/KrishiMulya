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
import { localizeMandiName } from '../../utils/i18n';

export function NetProfitCalculatorPage() {
  const [searchParams] = useSearchParams();
  const { lang, t } = useLanguage();
  const tx = t.profitPage;

  const [crops, setCrops] = useState([]);
  const [cropSlug, setCropSlug] = useState(searchParams.get('crop') || 'wheat');
  const [selectedSlug, setSelectedSlug] = useState(searchParams.get('mandi') || '');
  const [grade, setGrade] = useState('A');
  const [qty, setQty] = useState(Number(searchParams.get('qty')) || 20);
  const [transportOverride, setTransportOverride] = useState('');
  const [feesOverride, setFeesOverride] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
          if (!active) return;
          setResult(res);
          setError('');
          // Ensure selectedSlug is always bound to a real mandi so expense overrides apply immediately
          if (!selectedSlug && res?.selectedMandi?.slug) {
            setSelectedSlug(res.selectedMandi.slug);
          }
        })
        .catch((err) => {
        if (active) setError(err.message || tx.couldNotCalculate);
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
    name: localizeMandiName(m, lang).replace(/(?: Mandi| मंडी)$/i, ''),
    [tx.net]: m.netEarnings,
    [tx.costs]: m.totalCosts,
  }));

  return (
    <MobileShell>
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2 xl:gap-6">
        <div className="xl:col-span-2">
          <h1 className="font-headline text-headline-md text-primary">{t.calcTitle}</h1>
          <p className="font-body text-[13.5px] text-on-surface-variant text-pretty">{t.calcSub}</p>
        </div>

        {error && (
          <div role="alert" className="rounded-[14px] bg-error-container p-3 font-body text-[13.5px] text-on-error-container xl:col-span-2">
            {error}
          </div>
        )}

        {/* Hero Recommendation Card */}
        {best ? (
          <article className="glass-price-card flex flex-col gap-2 rounded-[24px] p-5 xl:col-span-2 xl:p-7">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sprout border border-leaf/20 text-primary font-label text-[11.5px] font-medium">
                <Icon name="verified" filled className="text-[14px] text-leaf" />
                <span>{t.bestMandiAfterExp}</span>
              </span>
              <span className="font-label text-[11.5px] text-on-surface-variant tabular-nums">
                {tx.trust} {best.trustScore}/100
              </span>
            </div>

            <div className="mt-1">
              <h2 className="font-headline text-[19px] font-medium text-primary">
                {localizeMandiName(best, lang)}
              </h2>
              <p className="font-display text-[36px] leading-tight font-semibold tracking-[-0.03em] text-primary tabular-nums mt-0.5">
                {formatINR(best.netEarnings)}
              </p>
              {otherTwo.length > 0 && (
                <p className="font-body text-[12.5px] text-leaf font-semibold tabular-nums mt-1">
                  {otherTwo
                    .map(
                      (o) =>
                        `+${formatINR(best.netEarnings - o.netEarnings)} ${tx.moreThan} ${localizeMandiName(
                          o,
                          lang
                        ).replace(/(?: Mandi| मंडी)$/i, '')}`
                    )
                    .join(' · ')}
                </p>
              )}
            </div>
          </article>
        ) : (
          <div className="glass-price-card h-36 animate-pulse rounded-[24px] xl:col-span-2" />
        )}

        {/* Interactive Inputs Card */}
        <section className="soft-surface-card flex flex-col gap-3.5 rounded-[20px] p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">{tx.crop}</span>
              <select
                value={cropSlug}
                onChange={(e) => {
                  setCropSlug(e.target.value);
                  setTransportOverride('');
                  setFeesOverride('');
                }}
                className="min-h-[44px] px-3 py-2 rounded-[14px] bg-surface-container-low border border-outline-variant text-primary font-body text-[14px] focus:border-leaf focus:ring-2 focus:ring-leaf/25"
              >
                {crops.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {lang === 'hi' ? `${c.name_hi} (${c.name_en})` : `${c.name_en} (${c.name_hi})`}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">
                {tx.quantityQuintals}
              </span>
              <div className="flex items-center min-h-[44px] rounded-[14px] bg-surface-container-low border border-outline-variant overflow-hidden">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => {
                    setQty((q) => Math.max(1, Number(q) - 5));
                    setFeesOverride('');
                  }}
                  className="w-10 h-11 flex items-center justify-center text-primary font-headline text-title-md hover:bg-sprout transition-colors"
                >
                  -
                </button>
                <input
                  type="number"
                  aria-label={tx.quantityQuintals}
                  min={1}
                  max={500}
                  value={qty}
                  onChange={(e) => {
                    setQty(Math.max(1, Number(e.target.value) || 1));
                    setFeesOverride('');
                  }}
                  className="w-full text-center bg-transparent border-0 font-title text-title-md text-primary tabular-nums focus:ring-0"
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => {
                    setQty((q) => Math.min(500, Number(q) + 5));
                    setFeesOverride('');
                  }}
                  className="w-10 h-11 flex items-center justify-center text-primary font-headline text-title-md hover:bg-sprout transition-colors"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">
                {tx.breakdownMandi}
              </span>
              <select
                value={selectedSlug}
                onChange={(e) => {
                  setSelectedSlug(e.target.value);
                  setTransportOverride('');
                  setFeesOverride('');
                }}
                className="min-h-[44px] px-3 py-2 rounded-[14px] bg-surface-container-low border border-outline-variant text-primary font-body text-[14px] focus:border-leaf focus:ring-2 focus:ring-leaf/25"
              >
                {comparisons.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {localizeMandiName(m, lang)} ({m.distanceKm} km)
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">{tx.grade}</span>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="min-h-[44px] px-3 py-2 rounded-[14px] bg-surface-container-low border border-outline-variant text-primary font-body text-[14px] focus:border-leaf focus:ring-2 focus:ring-leaf/25"
              >
                <option value="A">{tx.gradeTop}</option>
                <option value="B">{tx.gradeStandard}</option>
                <option value="C">{tx.gradeFair}</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">
                {tx.transport} ({selected?.name?.replace(' Mandi', '') || tx.auto})
              </span>
              <input
                type="number"
                min={0}
                placeholder={selected ? String(selected.transportCost) : '600'}
                value={transportOverride}
                onChange={(e) => setTransportOverride(e.target.value)}
                className="min-h-[44px] px-3 py-2 rounded-[14px] bg-surface-container-low border border-outline-variant text-primary font-body text-[14px] tabular-nums focus:border-leaf focus:ring-2 focus:ring-leaf/25"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-on-surface-variant">
                {tx.mandiFeesLabour}
              </span>
              <input
                type="number"
                min={0}
                placeholder={selected ? String(selected.mandiFees) : '690'}
                value={feesOverride}
                onChange={(e) => setFeesOverride(e.target.value)}
                className="min-h-[44px] px-3 py-2 rounded-[14px] bg-surface-container-low border border-outline-variant text-primary font-body text-[14px] tabular-nums focus:border-leaf focus:ring-2 focus:ring-leaf/25"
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
              className="self-end font-label text-[12px] text-leaf hover:underline"
            >
              {tx.resetExpenses}
            </button>
          )}
        </section>

        {/* Breakdown Card */}
        {selected && (
          <section className="soft-surface-card flex flex-col gap-2.5 rounded-[20px] p-4 xl:col-span-1">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-md text-primary">
                {localizeMandiName(selected, lang)} {tx.breakdown}
              </h2>
              {loading && <span className="font-mono text-[11px] text-outline">{tx.updating}</span>}
            </div>
            <div className="flex flex-col gap-1 text-body-md sm:flex-row sm:items-center sm:justify-between">
              <span className="min-w-0 text-on-surface-variant">
                {tx.grossSale} ({qty}q × {formatINR(selected.displayPrice)})
              </span>
              <span className="font-headline text-title-md text-primary tabular-nums">
                {formatINR(selected.grossSale)}
              </span>
            </div>
            <div className="flex flex-col gap-1 text-body-md sm:flex-row sm:items-center sm:justify-between">
              <span className="min-w-0 text-on-surface-variant">
                {tx.transportCost} ({selected.distanceKm} km)
              </span>
              <span className="font-semibold text-error tabular-nums">
                -{formatINR(selected.transportCost)}
              </span>
            </div>
            <div className="flex flex-col gap-1 text-body-md sm:flex-row sm:items-center sm:justify-between">
              <span className="min-w-0 text-on-surface-variant">{tx.mandiFeesHandling}</span>
              <span className="font-semibold text-error tabular-nums">
                -{formatINR(selected.mandiFees)}
              </span>
            </div>
            <div className="flex flex-col gap-1 border-t border-outline-variant/60 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
              <span className="font-headline text-title-md text-primary">
                {tx.estimatedNetEarnings}
              </span>
              <span className="font-headline text-headline-md text-leaf tabular-nums">
                {formatINR(selected.netEarnings)}
              </span>
            </div>
          </section>
        )}

        {/* Recharts Net vs Costs Visual */}
        {chartData.length > 0 && (
          <section className="soft-surface-card flex flex-col gap-2 rounded-[20px] p-4">
            <h2 className="font-headline text-title-md text-primary">{tx.netEarningsChart}</h2>
            <div className="h-[190px] w-full lg:h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E0E6DA" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#536559' }} />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#536559' }}
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  />
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Bar dataKey={tx.net} fill="#183928" radius={[6, 6, 0, 0]} />
                  <Bar dataKey={tx.costs} fill="#6DA345" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Mandi Comparison List */}
        <section className="flex flex-col gap-2.5">
          <h2 className="font-headline text-title-md text-primary">
            {tx.comparisonTitle.replace('{count}', String(comparisons.length))}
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
              className={`w-full text-left rounded-[18px] p-3.5 flex items-center justify-between gap-2 transition-all ${
                m.isBest
                  ? 'glass-price-card ring-1 ring-leaf/35'
                  : selected?.slug === m.slug
                  ? 'soft-surface-card ring-1 ring-primary/30'
                  : 'soft-surface-card hover:shadow-card-hover'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-headline text-[15px] font-medium text-primary">
                    {localizeMandiName(m, lang)}
                  </span>
                  {m.isBest && (
                    <span className="px-2 py-0.5 rounded-full bg-sprout border border-leaf/20 text-primary font-label text-[10.5px] font-medium">
                      {tx.best}
                    </span>
                  )}
                  {m.highTransport && !m.isBest && (
                    <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-[10.5px]">
                      {t.highCost}
                    </span>
                  )}
                </div>
                <p className="font-body text-[12px] text-on-surface-variant tabular-nums">
                  {formatINR(m.displayPrice)}/q · {m.distanceKm} km · -{formatINR(m.totalCosts)} {tx.costs}
                </p>
              </div>
              <span
                className={`font-headline text-[16px] font-medium tabular-nums shrink-0 ${
                  m.isBest ? 'text-leaf' : 'text-primary'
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
