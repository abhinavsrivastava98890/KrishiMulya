import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { ArbitrageDetailDrawer } from '../../components/arbitrage/ArbitrageDetailDrawer';
import {
  ARBITRAGE_COPY,
  formatInr,
  formatRelativeTime,
  STATE_LABELS,
} from '../../components/arbitrage/arbitrageCopy';
import { ArbitrageFilters } from '../../components/arbitrage/ArbitrageFilters';
import { FeaturedRouteCard } from '../../components/arbitrage/FeaturedRouteCard';
import { PriceSpreadHeatmap } from '../../components/arbitrage/PriceSpreadHeatmap';
import { SpreadVsCostChart } from '../../components/arbitrage/SpreadVsCostChart';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const DEFAULT_FILTERS = {
  qty: 20,
  commodity: '',
  search: '',
  sortBy: 'net',
  onlyProfitable: false,
  includeOutliers: false,
  transportRatePerKm: 45,
  minTruckFee: 1200,
  mandiFeePct: 2,
  buyFeePct: 0,
  handlingPerQ: 15,
  maxKm: '',
  includeSpoilage: true,
};

const STATES = ['Uttar Pradesh', 'Punjab', 'Maharashtra', 'Madhya Pradesh'];

function buildQuery(state, mode, filters) {
  const sp = new URLSearchParams({
    state,
    mode,
    qty: String(filters.qty),
    sortBy: filters.sortBy,
    transportRatePerKm: String(filters.transportRatePerKm),
    minTruckFee: String(filters.minTruckFee),
    mandiFeePct: String(filters.mandiFeePct),
    buyFeePct: String(filters.buyFeePct),
    handlingPerQ: String(filters.handlingPerQ),
    includeSpoilage: String(filters.includeSpoilage),
    onlyProfitable: String(filters.onlyProfitable),
    includeOutliers: String(filters.includeOutliers),
  });
  if (filters.commodity) sp.set('commodity', filters.commodity);
  if (filters.search.trim()) sp.set('search', filters.search.trim());
  if (filters.maxKm) sp.set('maxKm', String(filters.maxKm));
  return sp.toString();
}

function PublicHeader({ lang, toggleLanguage, t }) {
  const selectLang = (target) => {
    if (lang !== target) toggleLanguage();
  };

  return (
    <header className="sticky top-0 z-30 px-3.5 pt-4 pointer-events-none sm:px-6 lg:px-8 lg:pt-5">
      <div className="glass-header-pill pointer-events-auto mx-auto flex min-h-[54px] w-full max-w-[1504px] items-center justify-between gap-3 rounded-full px-4 py-1.5 sm:px-5 lg:min-h-[60px] lg:px-6">
        <Link to="/" className="flex items-baseline gap-2 min-w-0">
          <span className="font-headline text-[18px] tracking-[-0.02em] leading-none">
            <span className="font-semibold text-[#183928]">Krishi</span>
            <span className="font-normal text-[#4A8C3C]">Mulya</span>
          </span>
          <span className="hidden rounded-full bg-sprout px-2.5 py-0.5 text-[11px] font-medium text-primary sm:inline-block">
            {t.deskLabel}
          </span>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex items-center p-[3px] rounded-full bg-[#183928]/[0.055] border border-[#183928]/[0.05]"
          >
            <button
              type="button"
              onClick={() => selectLang('en')}
              aria-pressed={lang === 'en'}
              className={`h-[26px] px-2.5 rounded-full text-[11px] leading-none transition-all ${
                lang === 'en'
                  ? 'bg-white text-[#183928] font-medium shadow-[0_1px_4px_rgba(24,57,40,0.14)]'
                  : 'text-[#536559] hover:text-[#183928]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => selectLang('hi')}
              aria-pressed={lang === 'hi'}
              className={`h-[26px] px-2.5 rounded-full text-[11px] leading-none transition-all ${
                lang === 'hi'
                  ? 'bg-white text-[#183928] font-medium shadow-[0_1px_4px_rgba(24,57,40,0.14)]'
                  : 'text-[#536559] hover:text-[#183928]'
              }`}
            >
              हिं
            </button>
          </div>

          <Link
            to="/login"
            className="inline-flex items-center gap-1 rounded-full bg-primary px-3.5 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-primary-container"
          >
            <span>{t.signIn}</span>
            <Icon name="arrow_forward" className="text-[15px]" />
          </Link>
        </div>
      </div>
    </header>
  );
}

function StatusPill({ status, t }) {
  const cls =
    status === 'profitable'
      ? 'bg-secondary-container text-on-secondary-container'
      : status === 'marginal'
        ? 'bg-warning-container text-on-warning-container'
        : 'bg-error-container text-on-error-container';
  const label =
    status === 'profitable'
      ? t.statusProfitable
      : status === 'marginal'
        ? t.statusMarginal
        : t.statusLoss;
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cls}`}>
      {label}
    </span>
  );
}

function PerishDot({ perishability, t }) {
  const level = perishability?.level || 'low';
  const color = level === 'high' ? 'bg-error' : level === 'medium' ? 'bg-warning' : 'bg-secondary';
  const label = level === 'high' ? t.perishHigh : level === 'medium' ? t.perishMed : t.perishLow;
  return (
    <span className="inline-flex items-center gap-1 text-[10.5px] text-on-surface-variant">
      <span className={`h-1.5 w-1.5 rounded-full ${color}`} />
      <span>{label}</span>
    </span>
  );
}

export function ArbitrageDashboardPage() {
  const { user } = useAuth();
  const { lang, toggleLanguage } = useLanguage();
  const t = ARBITRAGE_COPY[lang] || ARBITRAGE_COPY.en;

  const [stateName, setStateName] = useState('Uttar Pradesh');
  const [mode, setMode] = useState('live');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [debouncedFilters, setDebouncedFilters] = useState(DEFAULT_FILTERS);

  const [data, setData] = useState(null);
  const [heatmap, setHeatmap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [refreshMsg, setRefreshMsg] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedOpp, setSelectedOpp] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const abortRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedFilters(filters), 220);
    return () => clearTimeout(timer);
  }, [filters]);

  const loadOpportunities = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading((prev) => prev || !data);
    setError('');
    try {
      const qs = buildQuery(stateName, mode, debouncedFilters);
      const res = await apiRequest(`/api/arbitrage/opportunities?${qs}`, { token: '' });
      if (!controller.signal.aborted) {
        setData(res);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err.message || t.errorLoad);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateName, mode, debouncedFilters, t.errorLoad]);

  const loadHeatmap = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ state: stateName, mode }).toString();
      const res = await apiRequest(`/api/arbitrage/heatmap?${qs}`, { token: '' });
      setHeatmap(res);
    } catch {
      // Heatmap is secondary; keep dashboard functional if it fails
    }
  }, [stateName, mode]);

  useEffect(() => {
    loadOpportunities();
  }, [loadOpportunities]);

  useEffect(() => {
    loadHeatmap();
  }, [loadHeatmap]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setRefreshMsg('');
    try {
      if (user && ['trader', 'verifier', 'admin'].includes(user.role) && mode === 'live') {
        await apiRequest(`/api/arbitrage/refresh?state=${encodeURIComponent(stateName)}`, {
          method: 'POST',
        });
      }
      await Promise.all([loadOpportunities(), loadHeatmap()]);
    } catch (err) {
      setRefreshMsg(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const handleInspect = async (opp) => {
    setSelectedOpp(opp);
    setDetail(null);
    setDetailError('');
    setDrawerOpen(true);
    setDetailLoading(true);
    try {
      const qs = new URLSearchParams({
        id: opp.id,
        state: stateName,
        mode: data?.meta?.mode || mode,
        commodity: opp.commodity,
        qty: String(filters.qty),
        transportRatePerKm: String(filters.transportRatePerKm),
        minTruckFee: String(filters.minTruckFee),
        mandiFeePct: String(filters.mandiFeePct),
        buyFeePct: String(filters.buyFeePct),
        handlingPerQ: String(filters.handlingPerQ),
        includeSpoilage: String(filters.includeSpoilage),
      }).toString();
      const res = await apiRequest(`/api/arbitrage/pair-detail?${qs}`, { token: '' });
      setDetail(res);
    } catch (err) {
      setDetailError(err.message || t.errorLoad);
    } finally {
      setDetailLoading(false);
    }
  };

  const opportunities = useMemo(() => data?.opportunities || [], [data]);
  const summary = data?.summary || {};
  const meta = data?.meta || {};
  const featured = opportunities[0] || null;
  const feedBadge =
    meta.feedStatus === 'fallback'
      ? { label: t.fallbackMode, dot: 'bg-warning', cls: 'bg-warning-container text-on-warning-container' }
      : meta.mode === 'cluster'
        ? { label: t.clusterMode, dot: 'bg-secondary', cls: 'bg-sprout text-primary' }
        : { label: t.liveApmc, dot: 'bg-secondary animate-pulse', cls: 'bg-secondary-container text-on-secondary-container' };

  const body = (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 py-4 sm:py-5">
      {/* Header & Live Status Strip */}
      <section className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${feedBadge.cls}`}>
              <span className={`h-2 w-2 rounded-full ${feedBadge.dot}`} />
              <span>{feedBadge.label}</span>
            </span>
            {meta.fetchedAt && (
              <span className="text-[12px] text-on-surface-variant font-mono tabular-nums">
                {t.synced} {formatRelativeTime(meta.fetchedAt, t)}
                {meta.rowsFetched ? ` · ${meta.rowsFetched} ${t.rows}` : ''}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-headline text-[26px] sm:text-[32px] font-semibold tracking-[-0.025em] text-primary leading-tight">
            {t.title}
          </h1>
          <p className="mt-1 max-w-[680px] text-[13.5px] sm:text-[14px] text-on-surface-variant">
            {t.subtitle}
          </p>
        </div>

        {/* Mode Toggle + State Pills + Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-full border border-primary/10 bg-white p-1 shadow-card-soft">
            <button
              type="button"
              onClick={() => setMode('live')}
              className={`rounded-full px-3 py-1.5 text-[12px] transition ${
                mode === 'live' ? 'bg-primary text-white font-medium' : 'text-on-surface-variant hover:text-primary'
              }`}
            >
              {t.modeLive}
            </button>
            <button
              type="button"
              onClick={() => setMode('cluster')}
              className={`rounded-full px-3 py-1.5 text-[12px] transition ${
                mode === 'cluster' ? 'bg-primary text-white font-medium' : 'text-on-surface-variant hover:text-primary'
              }`}
            >
              {t.modeCluster}
            </button>
          </div>

          {mode === 'live' && (
            <div className="inline-flex items-center gap-0.5 rounded-full border border-primary/10 bg-white p-1 shadow-card-soft">
              {STATES.map((st) => (
                <button
                  key={st}
                  type="button"
                  title={st}
                  onClick={() => {
                    setStateName(st);
                    setFilters((prev) => ({ ...prev, commodity: '' }));
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11.5px] transition ${
                    stateName === st
                      ? 'bg-sprout font-medium text-primary'
                      : 'text-on-surface-variant hover:text-primary'
                  }`}
                >
                  {STATE_LABELS[st] || st}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-white px-3.5 py-2 text-[12px] font-medium text-primary shadow-card-soft transition hover:bg-surface-container-low disabled:opacity-60"
          >
            <Icon name="refresh" className={`text-[16px] ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? t.refreshing : t.refresh}</span>
          </button>
        </div>
      </section>

      {/* Honest Notice Banners (fallback / truncation / cooldown) */}
      {(meta.notice || refreshMsg) && (
        <div className="flex items-start gap-2 rounded-2xl border border-warning/25 bg-warning-container px-4 py-2.5 text-[12.5px] text-on-warning-container">
          <Icon name="info" className="mt-0.5 text-[17px] shrink-0" />
          <span>{refreshMsg || meta.notice}</span>
        </div>
      )}

      {/* Error State */}
      {error && !data && (
        <div className="dashboard-card flex flex-col items-center gap-3 p-8 text-center">
          <Icon name="cloud_off" className="text-[36px] text-error" />
          <p className="text-[14px] text-primary">{error}</p>
          <button
            type="button"
            onClick={loadOpportunities}
            className="rounded-full bg-primary px-5 py-2 text-[13px] font-medium text-white"
          >
            {t.retry}
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !data && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[96px] animate-pulse rounded-2xl bg-white/80" />
            ))}
          </div>
          <div className="h-[240px] animate-pulse rounded-[24px] bg-white/80" />
          <div className="h-[300px] animate-pulse rounded-[24px] bg-white/80" />
        </div>
      )}

      {data && (
        <>
          {/* 4 KPI Summary Cards */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard
              icon="trending_up"
              label={t.kpiBestNet}
              value={formatInr(summary.bestNetSpreadPerQ || 0, { signed: true })}
              unit="/q"
              sub={
                summary.bestNetRoute
                  ? `${summary.bestNetRoute.commodity} · ${summary.bestNetRoute.tripRoiPct}% ROI`
                  : '—'
              }
              tone={summary.bestNetSpreadPerQ > 0 ? 'good' : 'neutral'}
            />
            <KpiCard
              icon="route"
              label={t.kpiProfitable}
              value={`${summary.profitableRoutes || 0}`}
              unit={`/ ${summary.totalRoutes || 0}`}
              sub={`${filters.qty}q lot size`}
              tone={(summary.profitableRoutes || 0) > 0 ? 'good' : 'warn'}
            />
            <KpiCard
              icon="swap_horiz"
              label={t.kpiWidestGap}
              value={
                summary.widestRawRoute
                  ? formatInr(summary.widestRawRoute.grossSpreadPerQ)
                  : '—'
              }
              unit="/q"
              sub={
                summary.widestRawRoute
                  ? `${summary.widestRawRoute.commodity} (${formatInr(summary.widestRawRoute.buyPricePerQ)}→${formatInr(summary.widestRawRoute.sellPricePerQ)})`
                  : '—'
              }
            />
            <KpiCard
              icon="storefront"
              label={t.kpiCoverage}
              value={`${summary.marketsCount || 0}`}
              unit={t.markets}
              sub={`${summary.commoditiesCount || 0} ${t.crops} · ${summary.rowsAnalyzed || 0} ${t.rows}`}
            />
          </section>

          {/* Featured #1 Route Hero */}
          <FeaturedRouteCard
            opp={featured}
            t={t}
            isLoggedIn={Boolean(user)}
            onInspect={handleInspect}
          />

          {/* Interactive Filters & Cost Assumptions */}
          <ArbitrageFilters
            values={filters}
            onChange={setFilters}
            onReset={() => setFilters(DEFAULT_FILTERS)}
            commodities={data.availableCommodities || []}
            outlierCount={summary.outlierCount || 0}
            t={t}
          />

          {/* 2-Column Analytics Row */}
          {(opportunities.length > 0 || heatmap?.rows?.length > 0) && (
            <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <div className="xl:col-span-7">
                <SpreadVsCostChart opportunities={opportunities} t={t} />
              </div>
              <div className="xl:col-span-5">
                <PriceSpreadHeatmap
                  heatmap={heatmap}
                  selectedCommodity={filters.commodity}
                  onSelectCommodity={(crop) => setFilters((prev) => ({ ...prev, commodity: crop }))}
                  t={t}
                />
              </div>
            </section>
          )}

          {/* Ranked Opportunities Table (Desktop) & Card Stack (Mobile) */}
          <section className="dashboard-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/[0.06] px-5 py-4">
              <div className="flex items-center gap-2">
                <h3 className="font-headline text-[16px] font-semibold text-primary">
                  {t.routesHeading}
                </h3>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-surface-container-low px-2.5 py-0.5 font-mono text-[11px] text-on-surface-variant tabular-nums">
                  {opportunities.length < (summary.totalRoutes || 0)
                    ? `${opportunities.length} / ${summary.totalRoutes}`
                    : opportunities.length}
                </span>
              </div>
              {loading && (
                <span className="inline-flex items-center gap-1.5 text-[11.5px] text-secondary">
                  <Icon name="progress_activity" className="text-[15px] animate-spin" />
                  {t.refreshing}
                </span>
              )}
            </div>

            {opportunities.length === 0 ? (
              <div className="flex flex-col items-center gap-2.5 px-6 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant">
                  <Icon name="search_off" className="text-[24px]" />
                </div>
                <p className="font-headline text-[15px] font-medium text-primary">{t.emptyTitle}</p>
                <p className="max-w-[440px] text-[12.5px] text-on-surface-variant">{t.emptyHint}</p>
                <button
                  type="button"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                  className="mt-1 rounded-full bg-primary px-4 py-1.5 text-[12.5px] font-medium text-white"
                >
                  {t.clearFilters}
                </button>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-[13px]">
                    <thead className="bg-surface-container-low/80 text-[11.5px] font-medium text-on-surface-variant">
                      <tr>
                        <th className="px-5 py-3">{t.colCrop}</th>
                        <th className="px-3 py-3">{t.colRoute}</th>
                        <th className="px-3 py-3 text-right">{t.colGross}</th>
                        <th className="px-3 py-3 text-right">{t.colCosts}</th>
                        <th className="px-3 py-3 text-right">{t.colNetQ}</th>
                        <th className="px-3 py-3 text-right">{t.colLotProfit}</th>
                        <th className="px-3 py-3 text-right">{t.colRoi}</th>
                        <th className="px-5 py-3 text-right">{t.colSignal}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-primary/[0.055]">
                      {opportunities.map((opp) => (
                        <tr
                          key={opp.id}
                          onClick={() => handleInspect(opp)}
                          className="cursor-pointer transition hover:bg-surface-container-low/70"
                        >
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-primary">{opp.commodity}</div>
                            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-on-surface-variant">
                              <span>{opp.variety}</span>
                              <span>·</span>
                              <PerishDot perishability={opp.perishability} t={t} />
                            </div>
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="flex items-center gap-1.5 text-[12.5px] text-primary">
                              <span className="max-w-[165px] truncate">{opp.buyMarket}</span>
                              <Icon name="arrow_forward" className="text-[14px] text-secondary shrink-0" />
                              <span className="max-w-[165px] truncate font-medium">{opp.sellMarket}</span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] text-on-surface-variant tabular-nums">
                              <span>
                                {formatInr(opp.buyPricePerQ)} → {formatInr(opp.sellPricePerQ)}
                              </span>
                              <span>· ~{opp.distanceKm} km</span>
                              {opp.distanceEstimated && (
                                <span className="rounded bg-warning-container px-1.5 text-[9.5px] text-on-warning-container">
                                  {t.badgeEstDist}
                                </span>
                              )}
                              {opp.isOutlier && (
                                <span className="rounded bg-error-container px-1.5 text-[9.5px] text-on-error-container">
                                  {t.badgeOutlier}
                                </span>
                              )}
                              {opp.sellTrust?.trustScore ? (
                                <span className="rounded bg-sprout px-1.5 text-[9.5px] text-primary">
                                  Trust {opp.sellTrust.trustScore}
                                </span>
                              ) : opp.sourceBadge === 'demo_seed' ? (
                                <span className="rounded bg-surface-container px-1.5 text-[9.5px] text-on-surface-variant">
                                  {t.badgeSeed}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono tabular-nums text-primary">
                            {formatInr(opp.grossSpreadPerQ)}
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono tabular-nums text-on-surface-variant">
                            -{formatInr(opp.totalCostPerQ)}
                          </td>
                          <td
                            className={`px-3 py-3.5 text-right font-mono font-semibold tabular-nums ${
                              opp.netSpreadPerQ > 0
                                ? 'text-secondary'
                                : opp.netSpreadPerQ < 0
                                  ? 'text-error'
                                  : 'text-primary'
                            }`}
                          >
                            {formatInr(opp.netSpreadPerQ, { signed: true })}
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono tabular-nums text-primary">
                            {formatInr(opp.netProfitTotal, { signed: true })}
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono tabular-nums text-primary">
                            {opp.tripRoiPct}%
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <StatusPill status={opp.status} t={t} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card Stack */}
                <div className="divide-y divide-primary/[0.06] lg:hidden">
                  {opportunities.map((opp) => (
                    <button
                      key={opp.id}
                      type="button"
                      onClick={() => handleInspect(opp)}
                      className="flex w-full flex-col gap-2 px-4 py-3.5 text-left transition active:bg-surface-container-low"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-[14.5px] font-medium text-primary">
                            {opp.commodity}{' '}
                            <span className="text-[11.5px] font-normal text-on-surface-variant">
                              · {opp.variety}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-[12px] text-on-surface-variant">
                            <span className="truncate">{opp.buyMarket}</span>
                            <Icon name="arrow_forward" className="text-[13px] text-secondary shrink-0" />
                            <span className="truncate text-primary">{opp.sellMarket}</span>
                          </div>
                        </div>
                        <StatusPill status={opp.status} t={t} />
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-container-low/80 px-3 py-2 font-mono text-[12px] tabular-nums">
                        <span className="text-on-surface-variant">
                          {formatInr(opp.buyPricePerQ)}→{formatInr(opp.sellPricePerQ)} · ~{opp.distanceKm}km
                        </span>
                        <span
                          className={`font-semibold ${
                            opp.netSpreadPerQ > 0 ? 'text-secondary' : opp.netSpreadPerQ < 0 ? 'text-error' : 'text-primary'
                          }`}
                        >
                          {formatInr(opp.netSpreadPerQ, { signed: true })}/q
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
                        <PerishDot perishability={opp.perishability} t={t} />
                        <span className="font-mono tabular-nums">
                          {t.totalProfit}: {formatInr(opp.netProfitTotal, { signed: true })} · {opp.tripRoiPct}% ROI
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        </>
      )}

      <ArbitrageDetailDrawer
        open={drawerOpen}
        loading={detailLoading}
        detail={detail}
        fallbackOpp={selectedOpp}
        error={detailError}
        onClose={() => setDrawerOpen(false)}
        t={t}
      />
    </div>
  );

  if (user) {
    return (
      <MobileShell wide subtitle={t.deskLabel}>
        {body}
      </MobileShell>
    );
  }

  return (
    <div className="min-h-dvh bg-surface-container">
      <div className="mx-auto flex min-h-dvh w-full max-w-[1600px] flex-col bg-surface shadow-[0_20px_60px_-20px_rgba(24,57,40,0.22)]">
        <PublicHeader lang={lang} toggleLanguage={toggleLanguage} t={t} />
        <main className="flex-1 px-4 pb-10 sm:px-6 lg:px-8">{body}</main>
      </div>
    </div>
  );
}

function KpiCard({ icon, label, value, unit = '', sub = '', tone = 'neutral' }) {
  const valueTone =
    tone === 'good' ? 'text-secondary' : tone === 'warn' ? 'text-warning' : 'text-primary';

  return (
    <div className="dashboard-card flex flex-col justify-between p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-on-surface-variant">{label}</span>
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sprout text-primary">
          <Icon name={icon} className="text-[16px]" />
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className={`font-mono text-[22px] sm:text-[24px] font-semibold leading-none tabular-nums ${valueTone}`}>
          {value}
        </span>
        {unit && <span className="text-[12px] text-on-surface-variant">{unit}</span>}
      </div>
      {sub && (
        <div className="mt-1.5 truncate text-[11px] text-on-surface-variant">{sub}</div>
      )}
    </div>
  );
}
