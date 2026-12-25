import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { CropChips } from '../../components/features/CropChips';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { TrustBadge } from '../../components/ui/TrustBadge';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR, timeAgo } from '../../utils/format';

export function FarmerHomePage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [crops, setCrops] = useState([]);
  const [selectedCrop, setSelectedCrop] = useState('wheat');
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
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
    setError('');
    const params = new URLSearchParams({ crop: selectedCrop, qty: '20', grade: 'A' });
    if (search.trim()) params.set('q', search.trim());

    apiRequest(`/api/prices/compare?${params.toString()}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedCrop, search]);

  const best = data?.bestMandi || null;
  const nearby = (data?.mandis || []).slice(1, 4);
  const currentCrop = data?.crop || crops.find((c) => c.slug === selectedCrop);

  return (
    <MobileShell>
      <div className="flex flex-col gap-5">
        {/* Greeting & Search */}
        <section className="flex flex-col gap-3">
          <div>
            <h1 className="font-headline text-headline-lg text-on-surface text-balance">
              {t.greetingTitle}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              {t.greetingSub} {user?.district || 'Kanpur Dehat, UP'}
            </p>
          </div>

          <label className="relative flex items-center w-full">
            <span className="sr-only">Search crop or mandi</span>
            <Icon
              name="search"
              className="absolute left-3.5 text-on-surface-variant text-[20px] pointer-events-none"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none"
            />
          </label>
        </section>

        {/* Crop Chips */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-on-surface">{t.selectCrop}</h2>
            <span className="font-label text-label-sm text-on-surface-variant">
              {crops.length || 5} {t.activeCrops}
            </span>
          </div>
          <CropChips crops={crops} selectedSlug={selectedCrop} onSelect={setSelectedCrop} />
        </section>

        {error && (
          <div className="p-3 rounded-md bg-error-container text-on-error-container font-body text-body-md">
            {error}
          </div>
        )}

        {/* Featured Best Verified Nearby Mandi Card */}
        {loading && !best ? (
          <div className="bg-primary/90 rounded-lg p-5 h-[220px] animate-pulse" />
        ) : best ? (
          <article className="bg-primary text-on-primary rounded-lg p-5 shadow-md flex flex-col gap-4">
            <header className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="inline-flex items-center gap-1 self-start px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                  <Icon name="verified" filled className="text-[14px]" />
                  <span>{t.bestVerifiedPrice}</span>
                </span>
                <h2 className="font-headline text-headline-md text-on-primary mt-1 truncate">
                  {best.name}
                </h2>
                <p className="font-body text-body-md text-on-primary-container tabular-nums">
                  {best.distanceKm} km away · Updated {timeAgo(best.latestUpdatedAt)}
                </p>
              </div>
              <TrustBadge score={best.trustScore} variant="hero" />
            </header>

            <div className="flex items-end justify-between gap-3 pt-2 border-t border-on-primary/15">
              <div>
                <span className="font-label text-label-sm text-on-primary-container">
                  {lang === 'hi' ? currentCrop?.name_hi : currentCrop?.name_en} (
                  {currentCrop?.default_variety || 'Grade A'})
                </span>
                <p className="font-display text-display-lg-mobile text-on-primary tabular-nums">
                  {formatINR(best.displayPrice)}
                  <span className="font-body text-body-md text-on-primary-container">/quintal</span>
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="font-label text-label-sm text-on-primary-container">
                  Est. Net (20q)
                </span>
                <p className="font-headline text-title-md text-secondary-container tabular-nums">
                  {formatINR(best.netEarnings)}
                </p>
              </div>
            </div>

            {best.bestOffer && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-primary-container/80 border border-on-primary/15">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Icon name="handshake" className="text-secondary-container text-[17px] shrink-0" />
                  <span className="font-label text-label-sm text-on-primary truncate">
                    {best.bestOffer.buyerName} ({best.bestOffer.buyerType.toUpperCase()})
                  </span>
                </div>
                <span className="font-title text-label-lg text-secondary-container tabular-nums shrink-0">
                  {formatINR(best.bestOffer.offerPricePerQ)}/q
                </span>
              </div>
            )}

            <footer className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                to={`/farmer/calculator?crop=${selectedCrop}&mandi=${best.slug}&qty=20`}
                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-lg text-center hover:brightness-95 transition"
              >
                {t.calculateProfit}
              </Link>
              <Link
                to={`/farmer/compare?crop=${selectedCrop}&qty=20`}
                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-full bg-primary-container text-on-primary border border-on-primary/20 font-label text-label-lg text-center hover:bg-primary-container/80 transition"
              >
                Compare {(data?.mandis || []).length}
              </Link>
            </footer>
          </article>
        ) : (
          <div className="bg-surface-container-lowest rounded-lg p-6 text-center border border-outline-variant/60">
            <p className="font-body text-body-md text-on-surface-variant">
              No mandis matched your search. Try clearing the search box.
            </p>
          </div>
        )}

        {/* Quick Actions */}
        <section className="flex flex-col gap-2.5">
          <h2 className="font-title text-title-md text-on-surface">{t.quickActions}</h2>
          <div className="grid grid-cols-3 gap-2.5 items-stretch">
            <Link
              to={`/farmer/compare?crop=${selectedCrop}`}
              className="bg-surface-container-lowest rounded-lg p-3 border border-outline-variant/60 shadow-sm flex flex-col items-center justify-center text-center gap-2 hover:bg-surface-container-low min-h-[96px] transition-colors"
            >
              <div className="w-10 h-10 rounded-full bg-surface-variant text-primary flex items-center justify-center">
                <Icon name="compare_arrows" className="text-[22px]" />
              </div>
              <span className="font-label text-label-sm text-on-surface text-balance">
                {t.compareMandis}
              </span>
            </Link>

            <Link
              to={`/farmer/calculator?crop=${selectedCrop}`}
              className="bg-surface-container-lowest rounded-lg p-3 border border-outline-variant/60 shadow-sm flex flex-col items-center justify-center text-center gap-2 hover:bg-surface-container-low min-h-[96px] transition-colors"
            >
              <div className="w-10 h-10 rounded-full bg-secondary-container/40 text-secondary flex items-center justify-center">
                <Icon name="calculate" className="text-[22px]" />
              </div>
              <span className="font-label text-label-sm text-on-surface text-balance">
                {t.calculateProfit}
              </span>
            </Link>

            <Link
              to={`/farmer/report?crop=${selectedCrop}`}
              className="bg-surface-container-lowest rounded-lg p-3 border border-outline-variant/60 shadow-sm flex flex-col items-center justify-center text-center gap-2 hover:bg-surface-container-low min-h-[96px] transition-colors"
            >
              <div className="w-10 h-10 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center">
                <Icon name="add_a_photo" className="text-[22px]" />
              </div>
              <span className="font-label text-label-sm text-on-surface text-balance">
                {t.reportPrice}
              </span>
            </Link>
          </div>
        </section>

        {/* Nearby Verified Pulse */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-on-surface">{t.nearbyPulse}</h2>
            <Link
              to={`/farmer/compare?crop=${selectedCrop}`}
              className="font-label text-label-sm text-primary hover:underline"
            >
              {t.viewAll}
            </Link>
          </div>

          <div className="flex flex-col gap-2.5">
            {nearby.map((m) => (
              <Link
                key={m.mandiId}
                to={`/farmer/calculator?crop=${selectedCrop}&mandi=${m.slug}&qty=20`}
                className="bg-surface-container-lowest rounded-lg p-3.5 border border-outline-variant/60 flex items-center justify-between gap-3 hover:border-primary/40 transition-colors"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-title text-title-md text-on-surface">{m.name}</span>
                    {m.highTransport ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-[11px]">
                        {t.highTransport}
                      </span>
                    ) : (
                      <Icon name="verified" filled className="text-[16px] text-secondary" />
                    )}
                  </div>
                  <span className="font-body text-body-md text-on-surface-variant tabular-nums">
                    {m.distanceKm} km · Trust {m.trustScore}/100
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-headline text-title-md text-on-surface tabular-nums">
                    {formatINR(m.displayPrice)}/q
                  </span>
                  <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
                    Net {formatINR(m.netEarnings)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </MobileShell>
  );
}
