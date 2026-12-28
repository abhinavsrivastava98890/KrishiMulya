import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { formatInr } from './arbitrageCopy';

export function FeaturedRouteCard({ opp, t, isLoggedIn, onInspect }) {
  if (!opp) return null;

  const totalBar = Math.max(
    opp.grossSpreadPerQ,
    opp.transportPerQ + opp.feesPerQ + opp.spoilagePerQ,
    1
  );
  const wTransport = Math.max(0, (opp.transportPerQ / totalBar) * 100);
  const wFees = Math.max(0, (opp.feesPerQ / totalBar) * 100);
  const wSpoilage = Math.max(0, (opp.spoilagePerQ / totalBar) * 100);
  const wNet = opp.netSpreadPerQ > 0 ? Math.max(0, (opp.netSpreadPerQ / totalBar) * 100) : 0;

  const isProfit = opp.status === 'profitable';
  const isMarginal = opp.status === 'marginal';

  return (
    <section className="glass-price-card rounded-[24px] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11.5px] font-medium text-primary">
          <Icon name="bolt" className="text-[15px] text-secondary" />
          <span>{t.featuredTag}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              isProfit
                ? 'bg-secondary-container text-on-secondary-container'
                : isMarginal
                  ? 'bg-warning-container text-on-warning-container'
                  : 'bg-error-container text-on-error-container'
            }`}
          >
            <Icon
              name={isProfit ? 'trending_up' : isMarginal ? 'horizontal_rule' : 'trending_down'}
              className="text-[14px]"
            />
            {isProfit ? t.statusProfitable : isMarginal ? t.statusMarginal : t.statusLoss}
          </span>
          {opp.distanceEstimated && (
            <span className="rounded-full bg-warning-container px-2.5 py-0.5 text-[11px] font-medium text-on-warning-container">
              {t.badgeEstDist}
            </span>
          )}
        </div>
      </div>

      {/* Main Route Visual */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="font-headline text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] text-primary">
              {opp.commodity}
            </h2>
            <span className="text-[13px] font-normal text-on-surface-variant">
              {opp.variety} · {opp.grade}
            </span>
          </div>

          <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
            {/* Buy Node */}
            <div className="flex-1 rounded-2xl border border-primary/10 bg-white/90 px-3.5 py-2.5">
              <div className="text-[10.5px] font-medium uppercase tracking-wide text-on-surface-variant">
                {t.buyAt}
              </div>
              <div className="mt-0.5 truncate text-[14px] font-medium text-primary">
                {opp.buyMarket}
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[11.5px] text-on-surface-variant">
                  {opp.buyDistrict}
                </span>
                <span className="font-mono text-[15px] font-medium tabular-nums text-primary">
                  {formatInr(opp.buyPricePerQ)}/q
                </span>
              </div>
            </div>

            {/* Distance Connector */}
            <div className="flex items-center justify-center gap-1.5 sm:flex-col sm:gap-1 sm:px-1 shrink-0">
              <div className="hidden h-px w-10 border-t border-dashed border-primary/35 sm:block" />
              <div className="inline-flex items-center gap-1 rounded-full border border-primary/10 bg-sprout px-2.5 py-1 text-[11px] font-medium text-primary">
                <Icon name="local_shipping" className="text-[14px] text-secondary" />
                <span className="font-mono tabular-nums">~{opp.distanceKm} km</span>
              </div>
              <span className="text-[10px] text-on-surface-variant">
                {opp.trucksNeeded} {opp.trucksNeeded === 1 ? t.truck : t.trucks}
              </span>
            </div>

            {/* Sell Node */}
            <div className="flex-1 rounded-2xl border border-secondary/25 bg-sprout/55 px-3.5 py-2.5">
              <div className="text-[10.5px] font-medium uppercase tracking-wide text-secondary">
                {t.sellAt}
              </div>
              <div className="mt-0.5 truncate text-[14px] font-medium text-primary">
                {opp.sellMarket}
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[11.5px] text-on-surface-variant">
                  {opp.sellDistrict}
                </span>
                <span className="font-mono text-[15px] font-medium tabular-nums text-secondary">
                  {formatInr(opp.sellPricePerQ)}/q
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Economics Summary & CTAs */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-primary/10 bg-white/85 p-4 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11.5px] font-medium text-on-surface-variant">
                {t.netProfit} / {t.quintals}
              </div>
              <div
                className={`font-mono text-[28px] sm:text-[32px] font-semibold leading-tight tabular-nums tracking-tight ${
                  opp.netSpreadPerQ > 0
                    ? 'text-secondary'
                    : opp.netSpreadPerQ < 0
                      ? 'text-error'
                      : 'text-primary'
                }`}
              >
                {formatInr(opp.netSpreadPerQ, { signed: true })}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11.5px] font-medium text-on-surface-variant">
                {t.totalProfit} ({opp.qty}q)
              </div>
              <div
                className={`font-mono text-[17px] font-semibold tabular-nums ${
                  opp.netProfitTotal >= 0 ? 'text-primary' : 'text-error'
                }`}
              >
                {formatInr(opp.netProfitTotal, { signed: true })}
              </div>
              <div className="mt-0.5 font-mono text-[11.5px] text-on-surface-variant tabular-nums">
                {t.tripRoi}: <span className="font-medium text-primary">{opp.tripRoiPct}%</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onInspect(opp)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-[13px] font-medium text-white transition hover:bg-primary-container active:scale-[0.98]"
            >
              <Icon name="analytics" className="text-[17px]" />
              <span>{t.inspectBtn}</span>
            </button>
            {isLoggedIn && opp.cropSlug && (
              <Link
                to={`/farmer/calculator?crop=${encodeURIComponent(opp.cropSlug)}&qty=${opp.qty}`}
                className="inline-flex items-center justify-center gap-1 rounded-full border border-primary/15 bg-white px-3.5 py-2 text-[13px] font-medium text-primary transition hover:bg-surface-container-low"
              >
                <span>{t.calcBtn}</span>
                <Icon name="arrow_forward" className="text-[16px]" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Inline Cost Waterfall Bar */}
      <div className="mt-4 pt-3.5 border-t border-primary/10">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-on-surface-variant">
          <span className="font-mono tabular-nums">
            {t.grossSpread}: <strong className="font-medium text-primary">{formatInr(opp.grossSpreadPerQ)}/q</strong>
          </span>
          <span>
            {t.breakEven}:{' '}
            <strong className="font-mono font-medium text-primary tabular-nums">
              {opp.breakEvenQtyQ ? `≥ ${opp.breakEvenQtyQ}q` : t.breakEvenUnachievable}
            </strong>
          </span>
        </div>

        <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-surface-container">
          {wNet > 0 && (
            <div style={{ width: `${wNet}%` }} className="bg-secondary transition-all" title={`${t.netProfit}: ${formatInr(opp.netSpreadPerQ)}/q`} />
          )}
          <div style={{ width: `${wTransport}%` }} className="bg-[#D97706] transition-all" title={`${t.transport}: ${formatInr(opp.transportPerQ)}/q`} />
          <div style={{ width: `${wFees}%` }} className="bg-[#4B6356] transition-all" title={`${t.fees}: ${formatInr(opp.feesPerQ)}/q`} />
          <div style={{ width: `${wSpoilage}%` }} className="bg-[#B42318] transition-all" title={`${t.spoilage}: ${formatInr(opp.spoilagePerQ)}/q`} />
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-on-surface-variant font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-secondary" />
            {t.netProfit} {formatInr(opp.netSpreadPerQ, { signed: true })}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#D97706]" />
            {t.transport} {formatInr(opp.transportPerQ)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#4B6356]" />
            {t.fees} {formatInr(opp.feesPerQ)}
          </span>
          {opp.spoilagePerQ > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#B42318]" />
              {t.spoilage} {formatInr(opp.spoilagePerQ)}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
