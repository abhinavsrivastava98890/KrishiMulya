import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { CropChips } from '../../components/features/CropChips';
import { MandiMapView } from '../../components/features/MandiMapView';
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
  const [grade, setGrade] = useState('A');
  const [maxKm, setMaxKm] = useState(null);
  const [sortBy, setSortBy] = useState('net_return');
  const [view, setView] = useState('list');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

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
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cropSlug, qty, grade, maxKm, sortBy]);

  const handleCropChange = (slug) => {
    setCropSlug(slug);
    setSearchParams({ crop: slug, qty: String(qty) });
  };

  const mandis = data?.mandis || [];
  const cropLabel = data?.crop ? (lang === 'hi' ? data.crop.name_hi : data.crop.name_en) : cropSlug;

  return (
    <MobileShell>
      <div className="flex flex-col gap-4">
        {/* Title & List/Map Toggle */}
        <section className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-headline text-headline-md text-on-surface">{t.compareMandis}</h1>
            <p className="font-body text-body-md text-on-surface-variant tabular-nums">
              {cropLabel} · Grade {grade} · {qty} quintals
            </p>
          </div>

          <div className="inline-flex p-1 rounded-full bg-surface-container-low border border-outline-variant shrink-0">
            <button
              type="button"
              onClick={() => setView('list')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-label text-label-sm transition-colors ${
                view === 'list' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              <Icon name="view_list" className="text-[16px]" />
              <span>{t.list}</span>
            </button>
            <button
              type="button"
              onClick={() => setView('map')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-label text-label-sm transition-colors ${
                view === 'map' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              <Icon name="map" className="text-[16px]" />
              <span>{t.map}</span>
            </button>
          </div>
        </section>

        {/* Crop Chips */}
        <CropChips crops={crops} selectedSlug={cropSlug} onSelect={handleCropChange} />

        {/* Filter Chips */}
        <section className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 no-scrollbar">
          <button
            type="button"
            onClick={() => setSortBy('net_return')}
            className={`inline-flex items-center gap-1.5 shrink-0 min-h-[36px] px-3 py-1.5 rounded-full font-label text-label-sm transition-colors ${
              sortBy === 'net_return'
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container-lowest text-on-surface border border-outline-variant'
            }`}
          >
            <Icon name="trending_up" className="text-[15px]" />
            <span>{t.bestNetReturn}</span>
          </button>

          <button
            type="button"
            onClick={() => setSortBy('trust')}
            className={`inline-flex items-center gap-1.5 shrink-0 min-h-[36px] px-3 py-1.5 rounded-full font-label text-label-sm transition-colors ${
              sortBy === 'trust'
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container-lowest text-on-surface border border-outline-variant'
            }`}
          >
            <Icon name="shield" className="text-[15px]" />
            <span>Highest Trust</span>
          </button>

          <button
            type="button"
            onClick={() => setMaxKm((prev) => (prev === 100 ? null : 100))}
            className={`inline-flex items-center gap-1.5 shrink-0 min-h-[36px] px-3 py-1.5 rounded-full font-label text-label-sm transition-colors ${
              maxKm === 100
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest text-on-surface border border-outline-variant'
            }`}
          >
            <Icon name="distance" className="text-[15px]" />
            <span>Distance ≤ 100 km</span>
          </button>

          <button
            type="button"
            onClick={() => setGrade((g) => (g === 'A' ? 'B' : g === 'B' ? 'C' : 'A'))}
            className="inline-flex items-center gap-1.5 shrink-0 min-h-[36px] px-3 py-1.5 rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-label-sm"
          >
            <Icon name="workspace_premium" className="text-[15px] text-primary" />
            <span>Grade {grade}</span>
          </button>
        </section>

        {/* Qty Inline Control */}
        <div className="flex items-center justify-between bg-surface-container-lowest rounded-md px-3 py-2 border border-outline-variant/60">
          <span className="font-label text-label-sm text-on-surface-variant">Quantity (quintals)</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 5))}
              className="w-8 h-8 rounded-full bg-surface-container-low border border-outline-variant text-primary font-bold"
            >
              -
            </button>
            <span className="font-title text-title-md tabular-nums w-10 text-center">{qty}q</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(500, q + 5))}
              className="w-8 h-8 rounded-full bg-surface-container-low border border-outline-variant text-primary font-bold"
            >
              +
            </button>
          </div>
        </div>

        {/* LIST vs MAP */}
        {loading && mandis.length === 0 ? (
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-lg bg-surface-container-lowest animate-pulse border border-outline-variant/50" />
            ))}
          </div>
        ) : view === 'map' ? (
          <MandiMapView
            mandis={mandis}
            origin={data?.farmerOrigin}
            cropSlug={cropSlug}
            quantityQ={qty}
          />
        ) : (
          <section className="flex flex-col gap-3">
            {mandis.map((m) => (
              <article
                key={m.mandiId}
                className={`bg-surface-container-lowest rounded-lg p-4 shadow-sm flex flex-col gap-3 ${
                  m.isBest ? 'border-2 border-primary' : 'border border-outline-variant/70'
                }`}
              >
                <header className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-1 min-w-0">
                    {m.isBest && (
                      <span className="inline-flex items-center gap-1 self-start px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                        <Icon name="verified" filled className="text-[14px]" />
                        <span>{t.bestNetReturn}</span>
                      </span>
                    )}
                    <h2 className="font-headline text-headline-md text-on-surface truncate">
                      {m.name}
                    </h2>
                    <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                      {m.distanceKm} km away · Updated {timeAgo(m.latestUpdatedAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`font-display text-headline-lg tabular-nums ${
                        m.isBest ? 'text-primary' : 'text-on-surface'
                      }`}
                    >
                      {formatINR(m.displayPrice)}
                    </span>
                    <p className="font-label text-label-sm text-on-surface-variant">per quintal</p>
                  </div>
                </header>

                {/* Official vs Community */}
                <div className="grid grid-cols-2 gap-2 bg-surface-container-low rounded-md p-2.5">
                  <div>
                    <span className="font-label text-label-sm text-on-surface-variant">
                      {t.officialAgmarknet}
                    </span>
                    <p className="font-title text-title-md text-on-surface tabular-nums">
                      {formatINR(m.officialPrice)}/q
                    </p>
                  </div>
                  <div className="border-l border-outline-variant pl-2.5">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      {m.communityPrice ? t.communityVerified : t.communityReported}
                    </span>
                    <p
                      className={`font-title text-title-md tabular-nums ${
                        m.isBest ? 'text-primary' : 'text-on-surface'
                      }`}
                    >
                      {formatINR(m.communityPrice || m.officialPrice)}/q
                    </p>
                  </div>
                </div>

                {/* Live Trader / FPO Offer Strip */}
                {m.bestOffer && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md bg-secondary-container/25 border border-secondary/20">
                    <div className="min-w-0">
                      <span className="font-label text-[11px] text-secondary uppercase font-bold">
                        {t.traderOffer}
                      </span>
                      <p className="font-label text-label-sm text-on-surface truncate">
                        {m.bestOffer.buyerName} · {m.bestOffer.minQtyQ}–{m.bestOffer.maxQtyQ}q
                      </p>
                    </div>
                    <span className="font-title text-title-md text-primary tabular-nums shrink-0">
                      {formatINR(m.bestOffer.offerPricePerQ)}/q
                    </span>
                  </div>
                )}

                {/* Trust & Receipt Badges */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <TrustBadge score={m.trustScore} />
                  {m.receiptVerifiedCount > 0 ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface font-label text-label-sm">
                      <Icon name="receipt_long" filled className="text-[15px] text-secondary" />
                      <span>Receipt Verified ({m.receiptVerifiedCount})</span>
                    </span>
                  ) : m.highTransport ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                      <Icon name="local_shipping" className="text-[15px]" />
                      <span>High Transport Cost</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant font-label text-label-sm">
                      <Icon name="verified" className="text-[15px]" />
                      <span>Official Baseline</span>
                    </span>
                  )}
                </div>

                {/* Net Return Footer */}
                <footer className="flex items-center justify-between gap-2 pt-2.5 border-t border-outline-variant/60">
                  <div>
                    <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                      Net Return (after {formatINR(m.transportCost)} transport)
                    </span>
                    <p
                      className={`font-headline tabular-nums ${
                        m.isBest ? 'text-headline-md text-primary' : 'text-title-md text-on-surface'
                      }`}
                    >
                      {formatINR(m.netEarnings)}
                    </p>
                  </div>
                  <Link
                    to={`/farmer/calculator?crop=${cropSlug}&mandi=${m.slug}&qty=${qty}`}
                    className={`inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-full font-label text-label-lg transition ${
                      m.isBest
                        ? 'bg-primary text-on-primary hover:bg-primary-container'
                        : 'bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container'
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
