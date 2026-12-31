import { useEffect } from 'react';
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
import { Icon } from '../ui/Icon';
import { formatInr } from './arbitrageCopy';

function RangeBar({ label, dateLabel, range }) {
  if (!range || !range.modal) return null;
  const min = Number(range.min) || Number(range.modal);
  const max = Number(range.max) || Number(range.modal);
  const modal = Number(range.modal);
  const span = Math.max(1, max - min);
  const pos = max > min ? Math.max(4, Math.min(96, ((modal - min) / span) * 100)) : 50;

  return (
    <div className="rounded-xl border border-primary/[0.08] bg-surface-container-low/70 p-3">
      <div className="flex items-start justify-between gap-2 text-[11.5px]">
        <div className="min-w-0">
          <div className="font-medium text-primary truncate">{label}</div>
          <div className="font-mono text-[10px] text-on-surface-variant tabular-nums">
            {dateLabel || 'Today'}
          </div>
        </div>
        <span className="shrink-0 whitespace-nowrap font-mono font-medium tabular-nums text-secondary">
          {formatInr(modal)}/q
        </span>
      </div>
      <div className="relative mt-2.5 h-2 rounded-full bg-surface-container-high">
        <div
          style={{ left: `${pos}%` }}
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary shadow-sm"
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between font-mono text-[10.5px] text-on-surface-variant tabular-nums">
        <span>Min {formatInr(min)}</span>
        <span>Max {formatInr(max)}</span>
      </div>
    </div>
  );
}

export function ArbitrageDetailDrawer({
  open,
  loading,
  detail,
  fallbackOpp,
  error,
  onClose,
  t,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const opp = detail?.opportunity || fallbackOpp;
  const scalingCurve = detail?.scalingCurve || [];
  const trend = detail?.trend || null;

  return (
    <div
      className="km-backdrop fixed inset-0 z-50 flex justify-end bg-[#0E2218]/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.drawerTitle}
    >
      <div
        className="km-drawer-panel flex h-full w-full max-w-[540px] flex-col overflow-y-auto bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-primary/[0.08] bg-white/95 px-5 py-4 backdrop-blur-md">
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-wide text-secondary">
              {t.drawerTitle}
            </div>
            <h3 className="truncate font-headline text-[19px] font-semibold text-primary">
              {opp ? `${opp.commodity} · ${opp.variety}` : '—'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/10 bg-surface-container-low text-primary transition hover:bg-surface-container-high"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-5 p-5">
          {error && (
            <div className="rounded-xl border border-error/25 bg-error-container px-3.5 py-2.5 text-[12.5px] text-on-error-container">
              {error}
            </div>
          )}

          {opp && (
            <>
              {/* Route Headline */}
              <div className="rounded-2xl border border-primary/10 bg-white p-4 shadow-card-soft">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <div className="min-w-0">
                    <div className="text-[10.5px] uppercase text-on-surface-variant">{t.buyAt}</div>
                    <div className="truncate font-medium text-primary">{opp.buyMarket}</div>
                    <div className="text-[11.5px] text-on-surface-variant">{opp.buyDistrict}</div>
                  </div>
                  <div className="flex flex-col items-center px-2 text-secondary shrink-0">
                    <Icon name="arrow_forward" className="text-[18px]" />
                    <span className="font-mono text-[10.5px] tabular-nums">~{opp.distanceKm} km</span>
                    {opp.distanceEstimated && (
                      <span className="text-[9.5px] text-warning">{t.badgeEstDist}</span>
                    )}
                  </div>
                  <div className="min-w-0 text-right">
                    <div className="text-[10.5px] uppercase text-secondary">{t.sellAt}</div>
                    <div className="truncate font-medium text-primary">{opp.sellMarket}</div>
                    <div className="text-[11.5px] text-on-surface-variant">{opp.sellDistrict}</div>
                  </div>
                </div>

                <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-primary/[0.06] pt-3 text-center">
                  <div>
                    <div className="text-[10.5px] text-on-surface-variant">{t.netProfit}/q</div>
                    <div
                      className={`font-mono text-[15px] font-semibold tabular-nums ${
                        opp.netSpreadPerQ >= 0 ? 'text-secondary' : 'text-error'
                      }`}
                    >
                      {formatInr(opp.netSpreadPerQ, { signed: true })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] text-on-surface-variant">{t.tripRoi}</div>
                    <div className="font-mono text-[15px] font-semibold tabular-nums text-primary">
                      {opp.tripRoiPct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] text-on-surface-variant">{t.breakEven}</div>
                    <div className="font-mono text-[14px] font-medium tabular-nums text-primary">
                      {opp.breakEvenQtyQ ? `≥ ${opp.breakEvenQtyQ}q` : '—'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Per-Quintal Waterfall Table */}
              <div className="rounded-2xl border border-primary/10 bg-white p-4 shadow-card-soft">
                <h4 className="font-headline text-[14px] font-semibold text-primary">
                  {t.waterfallTitle} ({opp.qty}q · {opp.trucksNeeded}{' '}
                  {opp.trucksNeeded === 1 ? t.truck : t.trucks})
                </h4>
                <div className="mt-3 divide-y divide-primary/[0.06] text-[13px]">
                  <Row label={t.buyAt + ' ' + opp.buyMarket} value={formatInr(opp.buyPricePerQ)} />
                  <Row label={t.sellAt + ' ' + opp.sellMarket} value={formatInr(opp.sellPricePerQ)} accent="text-secondary" />
                  <Row label={t.grossSpread} value={formatInr(opp.grossSpreadPerQ, { signed: true })} strong />
                  <Row
                    label={`${t.transport} (${formatInr(opp.transportTotal)} total)`}
                    value={`-${formatInr(opp.transportPerQ)}`}
                    accent="text-[#B25E00]"
                  />
                  <Row
                    label={`${t.fees} (Buy/Sell + Handling)`}
                    value={`-${formatInr(opp.feesPerQ)}`}
                    accent="text-[#4B6356]"
                  />
                  <Row
                    label={`${t.spoilage} (${Math.round((opp.perishability?.spoilagePct || 0) * 1000) / 10}%)`}
                    value={`-${formatInr(opp.spoilagePerQ)}`}
                    accent="text-error"
                  />
                  <Row
                    label={`${t.netProfit} / q`}
                    value={formatInr(opp.netSpreadPerQ, { signed: true })}
                    accent={opp.netSpreadPerQ >= 0 ? 'text-secondary' : 'text-error'}
                    strong
                  />
                  <Row
                    label={`${t.totalProfit} (${opp.qty}q)`}
                    value={formatInr(opp.netProfitTotal, { signed: true })}
                    accent={opp.netProfitTotal >= 0 ? 'text-primary' : 'text-error'}
                    strong
                  />
                  <Row label={t.capitalNeeded} value={formatInr(opp.capitalRequired)} />
                </div>
              </div>

              {/* Intraday Min / Modal / Max Range */}
              <div className="rounded-2xl border border-primary/10 bg-white p-4 shadow-card-soft">
                <h4 className="font-headline text-[14px] font-semibold text-primary">
                  {t.intradayTitle}
                </h4>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <RangeBar label={t.buyRange} dateLabel={opp.buyArrivalDate} range={opp.buyRange} />
                  <RangeBar label={t.sellRange} dateLabel={opp.sellArrivalDate} range={opp.sellRange} />
                </div>
              </div>

              {/* Lot-Size Scaling Curve */}
              <div className="rounded-2xl border border-primary/10 bg-white p-4 shadow-card-soft">
                <h4 className="font-headline text-[14px] font-semibold text-primary">
                  {t.scalingTitle}
                </h4>
                <p className="mt-0.5 text-[11.5px] text-on-surface-variant">{t.scalingSub}</p>
                {loading && !scalingCurve.length ? (
                  <div className="mt-3 h-[190px] animate-pulse rounded-xl bg-surface-container-low" />
                ) : (
                  <div className="mt-3 h-[200px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={scalingCurve} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="arbScaleFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4A8C3C" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#4A8C3C" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E1E7DA" />
                        <XAxis
                          dataKey="qty"
                          tickFormatter={(v) => `${v}q`}
                          tick={{ fill: '#536559', fontSize: 11, fontFamily: 'Source Code Pro, monospace' }}
                        />
                        <YAxis
                          tickFormatter={(v) => `₹${v}`}
                          tick={{ fill: '#536559', fontSize: 11, fontFamily: 'Source Code Pro, monospace' }}
                          width={54}
                        />
                        <ReferenceLine y={0} stroke="#B42318" strokeDasharray="3 3" />
                        <Tooltip
                          formatter={(val, name) => [
                            name === 'netSpreadPerQ' ? `${formatInr(val, { signed: true })}/q` : `${val}`,
                            name === 'netSpreadPerQ' ? `${t.netProfit}/q` : name,
                          ]}
                          labelFormatter={(l, p) =>
                            `${l}q (${p?.[0]?.payload?.trucksNeeded || 1} truck${(p?.[0]?.payload?.trucksNeeded || 1) > 1 ? 's' : ''})`
                          }
                        />
                        <Area
                          type="monotone"
                          dataKey="netSpreadPerQ"
                          stroke="#183928"
                          strokeWidth={2}
                          fill="url(#arbScaleFill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Optional 30D Core Trend (ONLY shown when real DB history exists) */}
              {trend?.points?.length > 1 && (
                <div className="rounded-2xl border border-primary/10 bg-white p-4 shadow-card-soft">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-headline text-[14px] font-semibold text-primary">
                      {t.trendTitle} · {trend.mandiName}
                    </h4>
                    {trend.hasDemoHistory && (
                      <span className="rounded-full bg-warning-container px-2 py-0.5 text-[10px] font-medium text-on-warning-container">
                        {t.demoHistoryNote}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 h-[170px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trend.points} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E1E7DA" />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(d) => String(d).slice(5)}
                          tick={{ fill: '#536559', fontSize: 10 }}
                        />
                        <YAxis
                          domain={['dataMin - 80', 'dataMax + 80']}
                          tickFormatter={(v) => `₹${v}`}
                          tick={{ fill: '#536559', fontSize: 10, fontFamily: 'Source Code Pro, monospace' }}
                          width={52}
                        />
                        <Tooltip formatter={(v) => [`${formatInr(v)}/q`, trend.cropName]} />
                        <Area
                          type="monotone"
                          dataKey="pricePerQ"
                          stroke="#4A8C3C"
                          strokeWidth={2}
                          fill="#E7F0DF"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* KrishiMulya Trust Layer (when core mandi matched) */}
              {(opp.buyTrust || opp.sellTrust) && (
                <div className="rounded-2xl border border-secondary/20 bg-sprout/45 p-4">
                  <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-primary">
                    <Icon name="verified_user" className="text-[17px] text-secondary" />
                    <span>{t.trustNote}</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 text-[12px]">
                    {opp.buyTrust && (
                      <div className="rounded-xl bg-white/85 px-3 py-2">
                        <div className="text-on-surface-variant">{opp.buyMarket}</div>
                        <div className="font-mono font-medium text-primary tabular-nums">
                          Trust {opp.buyTrust.trustScore}/100 · {opp.buyTrust.verifiedCount || 0} verified
                        </div>
                      </div>
                    )}
                    {opp.sellTrust && (
                      <div className="rounded-xl bg-white/85 px-3 py-2">
                        <div className="text-on-surface-variant">{opp.sellMarket}</div>
                        <div className="font-mono font-medium text-primary tabular-nums">
                          Trust {opp.sellTrust.trustScore}/100 · {opp.sellTrust.verifiedCount || 0} verified
                        </div>
                        {opp.sellTrust.bestOffer && (
                          <div className="mt-0.5 text-[11px] text-secondary">
                            Active buyer bid: {formatInr(opp.sellTrust.bestOffer.offerPricePerQ)}/q
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, accent = 'text-primary', strong = false }) {
  return (
    <div className="flex items-center justify-between gap-2 py-2">
      <span className={strong ? 'font-medium text-primary' : 'text-on-surface-variant'}>{label}</span>
      <span className={`font-mono tabular-nums ${strong ? 'font-semibold' : 'font-medium'} ${accent}`}>
        {value}
      </span>
    </div>
  );
}
