import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { CropChips } from '../../components/features/CropChips';
import { MandiMapView } from '../../components/features/MandiMapView';
import { PriceTrendChart } from '../../components/features/PriceTrendChart';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { TrustBadge } from '../../components/ui/TrustBadge';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR, timeAgo } from '../../utils/format';

export function CompareMandisPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { lang, t } = useLanguage();

  const [crops, setCrops] = useState([]);
  const [cropSlug, setCropSlug] = useState(searchParams.get('crop') || 'wheat');
  const [qty, setQty] = useState(Number(searchParams.get('qty')) || 20);
  const [grade, setGrade] = useState(
    ['A', 'B', 'C'].includes((searchParams.get('grade') || '').toUpperCase())
      ? searchParams.get('grade').toUpperCase()
      : 'A'
  );
  const [maxKm, setMaxKm] = useState(searchParams.get('maxKm') === '100' ? 100 : null);
  const [sortBy, setSortBy] = useState(
    ['net_return', 'trust', 'distance', 'price'].includes(searchParams.get('sort'))
      ? searchParams.get('sort')
      : 'net_return'
  );
  const [view, setView] = useState('list');
  const [data, setData] = useState(null);
  const [demands, setDemands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/crops')
      .then((res) => setCrops(res.crops || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      crop: cropSlug,
      qty: String(qty),
      grade,
      sort: sortBy,
    });
    if (maxKm) params.set('maxKm', String(maxKm));

    apiRequest(`/api/prices/compare?${params.toString()}`)
      .then((res) => {
        if (active) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load mandi rates.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    apiRequest(`/api/demands?crop=${encodeURIComponent(cropSlug)}`)
      .then((res) => {
        if (active) setDemands(res.demands || []);
      })
      .catch(() => {
        if (active) setDemands([]);
      });

    return () => {
      active = false;
    };
  }, [cropSlug, qty, grade, maxKm, sortBy]);

  useEffect(() => {
    const next = new URLSearchParams();
    next.set('crop', cropSlug);
    next.set('qty', String(qty));
    next.set('grade', grade);
    next.set('sort', sortBy);
    if (maxKm) next.set('maxKm', String(maxKm));
    setSearchParams(next, { replace: true });
  }, [cropSlug, qty, grade, sortBy, maxKm, setSearchParams]);

  const handleCropChange = (slug) => {
    setCropSlug(slug);
  };

  const mandis = data?.mandis || [];
  const cropLabel = data?.crop ? (lang === 'hi' ? data.crop.name_hi : data.crop.name_en) : cropSlug;

  return (
    <MobileShell>
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 xl:gap-6">
        {/* Title & List/Map Toggle */}
        <section className="flex items-center justify-between gap-2 lg:col-span-2">
          <div className="min-w-0">
            <h1 className="font-headline text-headline-md text-primary">{t.compareMandis}</h1>
            <p className="font-body text-[13px] text-on-surface-variant tabular-nums">
              {cropLabel} · Grade {grade} · {qty} quintals
            </p>
          </div>

          <div className="inline-flex p-1 rounded-full bg-white border border-primary/10 shadow-card-soft shrink-0">
            <button
              type="button"
              onClick={() => setView('list')}
              className={`inline-flex min-h-[40px] items-center gap-1 px-3 py-1.5 rounded-full font-label text-[12px] transition-colors ${
                view === 'list' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant'
              }`}
            >
              <Icon name="view_list" className="text-[16px]" />
              <span>{t.list}</span>
            </button>
            <button
              type="button"
              onClick={() => setView('map')}
              className={`inline-flex min-h-[40px] items-center gap-1 px-3 py-1.5 rounded-full font-label text-[12px] transition-colors ${
                view === 'map' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant'
              }`}
            >
              <Icon name="map" className="text-[16px]" />
              <span>{t.map}</span>
            </button>
          </div>
        </section>

        {/* Crop Chips */}
        <div className="min-w-0 lg:col-span-2">
          <CropChips crops={crops} selectedSlug={cropSlug} onSelect={handleCropChange} />
        </div>

        {/* Filter Chips */}
        <section className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 no-scrollbar lg:col-span-2 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
          <button
            type="button"
            onClick={() => setSortBy('net_return')}
            className={`inline-flex items-center gap-1.5 shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-full font-label text-[12px] transition-all ${
              sortBy === 'net_return'
                ? 'bg-secondary-container text-on-secondary-container border border-secondary/20'
                : 'bg-white text-on-surface border border-primary/10 shadow-card-soft'
            }`}
          >
            <Icon name="trending_up" className="text-[15px]" />
            <span>{t.bestNetReturn}</span>
          </button>

          <button
            type="button"
            onClick={() => setSortBy('trust')}
            className={`inline-flex items-center gap-1.5 shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-full font-label text-[12px] transition-all ${
              sortBy === 'trust'
                ? 'bg-secondary-container text-on-secondary-container border border-secondary/20'
                : 'bg-white text-on-surface border border-primary/10 shadow-card-soft'
            }`}
          >
            <Icon name="shield" className="text-[15px]" />
            <span>Highest Trust</span>
          </button>

          <button
            type="button"
            onClick={() => setMaxKm((prev) => (prev === 100 ? null : 100))}
            className={`inline-flex items-center gap-1.5 shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-full font-label text-[12px] transition-all ${
              maxKm === 100
                ? 'bg-primary text-on-primary shadow-sm'
                : 'bg-white text-on-surface border border-primary/10 shadow-card-soft'
            }`}
          >
            <Icon name="distance" className="text-[15px]" />
            <span>≤ 100 km</span>
          </button>

          <button
            type="button"
            onClick={() => setGrade((g) => (g === 'A' ? 'B' : g === 'B' ? 'C' : 'A'))}
            className="inline-flex items-center gap-1.5 shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-full bg-white text-on-surface border border-primary/10 shadow-card-soft font-label text-[12px]"
          >
            <Icon name="workspace_premium" className="text-[15px] text-leaf" />
            <span>Grade {grade}</span>
          </button>
        </section>

        {/* Qty Inline Control */}
        <div className="soft-surface-card flex items-center justify-between rounded-[18px] px-4 py-2.5 lg:col-span-2">
          <span className="font-label text-label-sm text-on-surface-variant">Quantity (quintals)</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 5))}
              className="h-10 w-10 rounded-full bg-surface-container-low border border-primary/10 text-primary font-medium transition-colors hover:bg-sprout"
            >
              -
            </button>
            <span className="font-headline text-title-md text-primary tabular-nums w-11 text-center">
              {qty}q
            </span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(500, q + 5))}
              className="h-10 w-10 rounded-full bg-surface-container-low border border-primary/10 text-primary font-medium transition-colors hover:bg-sprout"
            >
              +
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-[14px] bg-error-container p-3 font-body text-[13.5px] text-on-error-container lg:col-span-2">
            {error}
          </div>
        )}

        {/* Active Trader Demand Strip */}
        {demands.length > 0 && (
          <section className="rounded-[18px] border border-leaf/20 bg-sprout/55 px-4 py-3 flex flex-col gap-2 lg:col-span-2">
            <div className="flex items-center gap-1.5 font-label text-[12px] font-medium text-primary">
              <Icon name="campaign" className="text-[17px] text-leaf" />
              <span>{t.activeDemand || 'Active Trader Demand'}</span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
              {demands.slice(0, 4).map((d) => (
                <div
                  key={d.id}
                  className="shrink-0 rounded-[14px] bg-white/90 border border-primary/[0.07] px-3 py-2 flex items-center gap-2.5 text-[12px]"
                >
                  <span className="font-medium text-primary">{d.mandiName}</span>
                  <span className="text-on-surface-variant tabular-nums">{d.needed_qty_q}q</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full font-label text-[10px] uppercase ${
                      d.urgency === 'high'
                        ? 'bg-error-container text-on-error-container'
                        : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {d.urgency}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Multi-day Price Trend Chart */}
        {mandis.length > 0 && (
          <PriceTrendChart
            cropSlug={cropSlug}
            mandiSlug={mandis[0]?.slug}
            grade={grade}
            mandis={mandis}
          />
        )}

        {/* LIST vs MAP */}
        {loading && mandis.length === 0 ? (
          <div className="grid grid-cols-1 gap-3 lg:col-span-2 lg:grid-cols-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-[20px] bg-white animate-pulse shadow-card-soft" />
            ))}
          </div>
        ) : view === 'map' ? (
          <MandiMapView
            className="lg:col-span-2"
            mandis={mandis}
            origin={data?.farmerOrigin}
            cropSlug={cropSlug}
            quantityQ={qty}
          />
        ) : (
          <section className="grid grid-cols-1 gap-3.5 lg:col-span-2 lg:grid-cols-2">
            {mandis.map((m) => (
              <article
                key={m.mandiId}
                className={`rounded-[22px] p-4 flex flex-col gap-3 transition-shadow ${
                  m.isBest
                    ? 'glass-price-card ring-1 ring-leaf/30'
                    : 'soft-surface-card hover:shadow-card-hover'
                }`}
              >
                <header className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-1 min-w-0">
                    {m.isBest && (
                      <span className="inline-flex items-center gap-1 self-start px-2.5 py-0.5 rounded-full bg-sprout border border-leaf/20 text-primary font-label text-[11px] font-medium">
                        <Icon name="verified" filled className="text-[13px] text-leaf" />
                        <span>{t.bestNetReturn}</span>
                      </span>
                    )}
                    <h2 className="font-headline text-[19px] font-medium text-primary truncate">
                      {m.name}
                    </h2>
                    <p className="font-body text-[12.5px] text-on-surface-variant tabular-nums">
                      {m.distanceKm} km away · Updated {timeAgo(m.latestUpdatedAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-display text-[24px] leading-tight font-semibold text-primary tabular-nums">
                      {formatINR(m.displayPrice)}
                    </span>
                    <p className="font-label text-[11px] text-on-surface-variant">per quintal</p>
                  </div>
                </header>

                {/* Official vs Community */}
                <div className="grid grid-cols-2 gap-2 bg-white/80 border border-primary/[0.06] rounded-[14px] p-2.5">
                  <div>
                    <span className="font-label text-[11px] text-on-surface-variant">
                      {t.officialAgmarknet}
                    </span>
                    <p className="font-headline text-[15px] font-medium text-primary tabular-nums">
                      {formatINR(m.officialPrice)}/q
                    </p>
                  </div>
                  <div className="border-l border-outline-variant pl-2.5">
                    <span className="font-label text-[11px] text-on-surface-variant">
                      {m.communityPrice ? t.communityVerified : t.communityReported}
                    </span>
                    <p className="font-headline text-[15px] font-medium text-leaf tabular-nums">
                      {formatINR(m.communityPrice || m.officialPrice)}/q
                    </p>
                  </div>
                </div>

                {/* Live Trader / FPO Offer Strip */}
                {m.bestOffer && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[14px] bg-sprout/70 border border-leaf/15">
                    <div className="min-w-0">
                      <span className="font-label text-[10px] text-leaf uppercase font-medium tracking-wide">
                        {t.traderOffer}
                      </span>
                      <p className="font-label text-[12.5px] text-primary font-semibold truncate">
                        {m.bestOffer.buyerName} · {m.bestOffer.minQtyQ}–{m.bestOffer.maxQtyQ}q
                      </p>
                    </div>
                    <span className="font-headline text-[15px] font-medium text-primary tabular-nums shrink-0">
                      {formatINR(m.bestOffer.offerPricePerQ)}/q
                    </span>
                  </div>
                )}

                {/* Trust & Receipt Badges */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <TrustBadge score={m.trustScore} />
                  {m.consensusVerifiedCount > 0 ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sprout text-primary font-label text-[11.5px] border border-leaf/20">
                      <Icon name="how_to_vote" filled className="text-[14px] text-leaf" />
                      <span>
                        {t.consensusVerified || 'Consensus Verified'}
                        {m.totalVotesCount > 0 ? ` (${m.totalVotesCount})` : ''}
                      </span>
                    </span>
                  ) : m.receiptVerifiedCount > 0 ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low text-primary font-label text-[11.5px] border border-primary/[0.06]">
                      <Icon name="receipt_long" filled className="text-[14px] text-leaf" />
                      <span>Receipt Verified ({m.receiptVerifiedCount})</span>
                    </span>
                  ) : m.highTransport ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-[11.5px] border border-warning/15">
                      <Icon name="local_shipping" className="text-[14px]" />
                      <span>High Transport</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant font-label text-[11.5px]">
                      <Icon name="verified" className="text-[14px]" />
                      <span>Official Baseline</span>
                    </span>
                  )}
                </div>

                {/* Net Return Footer */}
                <footer className="flex items-center justify-between gap-2 pt-2.5 border-t border-primary/[0.08]">
                  <div>
                    <span className="font-label text-[11.5px] text-on-surface-variant tabular-nums">
                      Net Return (after {formatINR(m.transportCost)} transport)
                    </span>
                    <p className="font-headline text-[18px] font-medium text-primary tabular-nums">
                      {formatINR(m.netEarnings)}
                    </p>
                  </div>
                  <Link
                    to={`/farmer/calculator?crop=${cropSlug}&mandi=${m.slug}&qty=${qty}`}
                    className={`inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-full font-label text-[13px] transition-all ${
                      m.isBest
                        ? 'bg-primary text-on-primary shadow-sm hover:bg-primary-container'
                        : 'bg-surface-container-low text-primary border border-primary/10 hover:bg-sprout'
                    }`}
                  >
                    {m.isBest ? t.breakdown : t.compare}
                  </Link>
                </footer>
              </article>
            ))}
          </section>
        )}
      </div>
    </MobileShell>
  );
}
