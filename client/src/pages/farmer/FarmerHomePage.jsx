import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { BrandMark } from '../../components/ui/BrandMark';
import { HeroFieldArtwork } from '../../components/ui/HeroFieldArtwork';
import { Icon } from '../../components/ui/Icon';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR } from '../../utils/format';
import { localizeMandiName } from '../../utils/i18n';

function PriceDelta({ delta, suffix = null, compact = false }) {
  const amount = Math.round(Number(delta) || 0);
  const isUp = amount > 0;
  const isDown = amount < 0;
  const color = isUp ? '#4A8C3C' : isDown ? '#B42318' : '#536559';
  const symbol = isUp ? '▲' : isDown ? '▼' : '=';
  const formatted = amount === 0 ? '₹0' : `${amount > 0 ? '+' : '-'}${Math.abs(amount).toLocaleString('en-IN')}`;

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-medium tabular-nums" style={{ color }}>
        <span className="text-[9px] leading-none">{symbol}</span>
        <span>{formatted}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 font-semibold leading-tight tabular-nums" style={{ color }}>
      <span className="text-[10px] leading-none">{symbol}</span>
      <span>{formatted}</span>
      {suffix && <span className="ml-0.5 text-[11px] font-normal text-[#536559]">{suffix}</span>}
    </span>
  );
}

function SectionHeading({ icon, title, to, action }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        {icon && <Icon name={icon} className="shrink-0 text-[20px] text-[#315C3D]" />}
        <h2 className="truncate font-headline text-[16px] font-semibold tracking-[-0.015em] text-[#183928]">
          {title}
        </h2>
      </div>
      {to && (
        <Link
          to={to}
          className="inline-flex shrink-0 items-center gap-1 font-label text-[12px] font-semibold text-[#397A36] hover:underline"
        >
          {action}
          <Icon name="arrow_forward" className="text-[15px]" />
        </Link>
      )}
    </div>
  );
}

export function FarmerHomePage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [crops, setCrops] = useState([]);
  const [cropsLoading, setCropsLoading] = useState(true);
  const [cropsError, setCropsError] = useState('');
  const [selectedCrop, setSelectedCrop] = useState('wheat');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [watchlistData, setWatchlistData] = useState({});
  const [watchlistLoading, setWatchlistLoading] = useState(true);
  const [watchlistError, setWatchlistError] = useState('');
  const [reports, setReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [reportsError, setReportsError] = useState('');
  const pickerRef = useRef(null);

  useEffect(() => {
    apiRequest('/api/crops')
      .then((res) => setCrops(res.crops || []))
      .catch((err) => setCropsError(err.message))
      .finally(() => setCropsLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ crop: selectedCrop, qty: '20', grade: 'A' });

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
  }, [selectedCrop]);

  useEffect(() => {
    const watchlistCrops = crops.slice(0, 3);
    if (!watchlistCrops.length) return undefined;

    let active = true;
    setWatchlistLoading(true);
    setWatchlistError('');
    const slugs = watchlistCrops.map((crop) => crop.slug).join(',');
    apiRequest(`/api/prices/watchlist?crops=${encodeURIComponent(slugs)}&qty=20&grade=A`)
      .then((res) => {
        if (active) setWatchlistData(res.items || {});
      })
      .catch((err) => {
        if (active) setWatchlistError(err.message);
      })
      .finally(() => {
        if (active) setWatchlistLoading(false);
      });

    return () => {
      active = false;
    };
  }, [crops]);

  useEffect(() => {
    let active = true;
    apiRequest('/api/reports/mine')
      .then((res) => {
        if (active) setReports(res.reports || []);
      })
      .catch((err) => {
        if (active) setReportsError(err.message);
      })
      .finally(() => {
        if (active) setReportsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!pickerOpen) return undefined;
    const handleOutside = (event) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [pickerOpen]);

  const best = data?.bestMandi || null;
  const watchlistCrops = crops.slice(0, 3);
  const currentCrop = data?.crop || crops.find((crop) => crop.slug === selectedCrop);
  const effectiveCropSlug = currentCrop?.slug || selectedCrop;
  const cropName = currentCrop
    ? lang === 'hi'
      ? currentCrop.name_hi
      : currentCrop.name_en
    : 'Wheat';
  const featuredDelta = best ? best.displayPrice - best.officialPrice : 0;
  const nearbyMandis = [...(data?.mandis || [])]
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 3);
  const nearestMandi = nearbyMandis[0] || null;
  const visibleReports = reports.slice(0, 4);
  const actionCards = [
    {
      to: `/farmer/compare?crop=${effectiveCropSlug}&qty=20`,
      icon: 'balance',
      title: t.compareMandis,
    },
    {
      to: `/farmer/calculator?crop=${effectiveCropSlug}&mandi=${best?.slug || ''}&qty=20`,
      icon: 'calculate',
      title: t.calculateProfit,
    },
    {
      to: `/farmer/report?crop=${effectiveCropSlug}`,
      icon: 'post_add',
      title: t.reportPrice,
    },
    {
      to: `/farmer/compare?crop=${effectiveCropSlug}&qty=20&sort=distance&maxKm=100`,
      icon: 'location_on',
      title: t.nearbyMandis,
    },
  ];

  const heroContent = (
    <section className="relative h-[300px] w-full overflow-hidden bg-[#E5F1F5] sm:h-[340px] lg:h-[364px]">
      <div className="absolute inset-0">
        <img
          src="https://res.cloudinary.com/u9srh0kb/image/upload/v1798306502/krishimulya/heroes/hero-golden-sunrise.webp"
          alt=""
          aria-hidden="true"
          className="h-full w-full select-none object-cover object-[center_38%] pointer-events-none"
        />
      </div>
      <div className="hero-sky-scrim pointer-events-none absolute inset-0" />

      <div className="relative z-10 mx-auto flex h-full max-w-[1504px] items-center justify-between gap-6 px-5 pt-[68px] sm:px-8 lg:px-12 lg:pt-[42px]">
        <div className="max-w-[620px]">
          <div className="relative mb-3 inline-block" ref={pickerRef}>
            <button
              type="button"
              onClick={() => setPickerOpen((open) => !open)}
              aria-expanded={pickerOpen}
              aria-haspopup="listbox"
              className="inline-flex items-center gap-2 rounded-full border border-white/75 bg-white/75 px-3 py-1.5 font-label text-[12px] font-semibold text-[#183928] shadow-sm backdrop-blur-md transition hover:bg-white"
            >
              <BrandMark className="h-[18px] w-[18px]" />
              <span>{t.dashboardLabel}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-[#58A84A]" />
              <span className="hidden text-[#536559] sm:inline">{cropName}</span>
              <Icon name="expand_more" className={`text-[17px] transition-transform ${pickerOpen ? 'rotate-180' : ''}`} />
            </button>

            {pickerOpen && (
              <div
                role="listbox"
                aria-label={t.selectCrop}
                className="absolute left-0 z-40 mt-2 flex max-h-64 w-56 flex-col gap-0.5 overflow-y-auto rounded-[18px] border border-[#183928]/10 bg-white/95 p-1.5 shadow-[0_14px_36px_-10px_rgba(24,57,40,0.22)] backdrop-blur-xl"
              >
                {crops.map((crop) => {
                  const activeCrop = crop.slug === selectedCrop;
                  const name = lang === 'hi' ? crop.name_hi : crop.name_en;
                  return (
                    <button
                      key={crop.slug}
                      type="button"
                      role="option"
                      aria-selected={activeCrop}
                      onClick={() => {
                        setSelectedCrop(crop.slug);
                        setPickerOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2.5 rounded-[13px] px-2.5 py-2 text-left transition-colors ${
                        activeCrop
                          ? 'bg-[#E7F0DF] font-medium text-[#183928]'
                          : 'text-[#183928] hover:bg-[#F1F4EA]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <img src={crop.icon_url} alt="" className="h-7 w-7 shrink-0 rounded-full bg-[#ECEED5] object-cover" />
                        <span className="truncate text-[14px]">{name}</span>
                      </span>
                      {activeCrop && <Icon name="check" className="shrink-0 text-[18px] text-[#4A8C3C]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <h1 className="font-headline text-[clamp(1.8rem,4vw,2.65rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-[#10271A] drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)] sm:text-[#183928] sm:drop-shadow-none">
            {t.dashboardWelcome}
          </h1>
          <p className="mt-2 font-body text-[15px] font-semibold text-[#10271A] drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)] sm:text-[17px] sm:font-medium sm:text-[#2D4A3A] sm:drop-shadow-none">
            {t.dashboardSubheading}
          </p>
        </div>

      </div>

      <svg
        viewBox="0 0 430 68"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 right-0 h-[48px] w-full lg:h-[42px]"
        aria-hidden="true"
      >
        <path d="M0 16C62 10 112 24 166 42C228 62 308 50 378 16C400 6 416 2 430 2V68H0V16Z" fill="#CEDBC4" fillOpacity="0.62" />
        <path d="M0 14C64 8 118 28 176 46C240 66 322 54 394 22C408 16 420 12 430 10V68H0V14Z" fill="#F6F7F1" />
      </svg>
    </section>
  );

  return (
    <MobileShell
      heroMode
      heroContent={heroContent}
      wide
      dashboardHeader
    >
      <div className="mx-auto grid w-full max-w-[1504px] grid-cols-1 gap-4 pb-3 lg:gap-5">
        {error && (
          <div className="rounded-[14px] bg-[#FEE8E6] p-3 font-body text-[14px] text-[#841C13]" role="alert">
            {error}
          </div>
        )}

        {/* Live APMC Arbitrage Scanner Shortcut (visible on both mobile & desktop) */}
        <Link
          to="/arbitrage"
          className="flex items-center justify-between gap-3 rounded-[18px] border border-[#183928]/10 bg-white/95 px-4 py-3 text-[#183928] shadow-card-soft transition hover:border-[#4A8C3C]/35 hover:bg-[#F7FBF3]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E7F0DF] text-[#183928]">
              <Icon name="swap_horiz" className="text-[20px]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate font-headline text-[14px] font-medium">
                  {lang === 'hi' ? 'लाइव APMC आर्बिट्राज स्कैनर' : 'Live APMC Arbitrage Scanner'}
                </p>
                <span className="shrink-0 rounded-full bg-[#E1EED6] px-2 py-0.5 text-[10px] font-medium text-[#1A3B1E]">
                  LIVE
                </span>
              </div>
              <p className="font-body text-[12px] leading-[1.35] text-[#536559] sm:truncate">
                {lang === 'hi'
                  ? '300+ मंडियों के सस्ते बनाम महँगे भाव और असली मुनाफे का अंतर देखें'
                  : 'Compare buy-low vs sell-high spreads across 300+ live APMC markets'}
              </p>
            </div>
          </div>
          <Icon name="arrow_forward" className="shrink-0 text-[18px] text-[#397A36]" />
        </Link>

        {/* Contextual Validator CTA (keeps BottomNav strictly at 5 items) */}
        {(user?.role === 'verifier' || (user?.role === 'farmer' && Number(user?.trust_score || 0) >= 80)) && (
          <Link
            to="/verifier"
            className="flex items-center justify-between gap-3 rounded-[18px] border border-[#4A8C3C]/25 bg-[#E7F0DF]/75 px-4 py-3 text-[#183928] transition hover:bg-[#E7F0DF]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#4A8C3C] shadow-sm">
                <Icon name="verified_user" filled className="text-[20px]" />
              </div>
              <div className="min-w-0">
                <p className="font-headline text-[14px] font-medium truncate">
                  {t.verifierQueueTitle || 'Community Verification Queue'}
                </p>
                <p className="font-body text-[12px] text-[#3B5446] truncate">
                  Trust {user?.trust_score}/100 · Help verify outlier mandi rates (weight 2.0)
                </p>
              </div>
            </div>
            <Icon name="arrow_forward" className="shrink-0 text-[18px] text-[#397A36]" />
          </Link>
        )}

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1fr]">
          <section id="market-rates" className="dashboard-card min-w-0 p-4">
            <SectionHeading
              icon="location_on"
              title={t.nearestMandi}
              to={`/farmer/compare?crop=${selectedCrop}&qty=20&sort=distance&maxKm=100`}
              action={t.viewAll}
            />
            <div aria-busy={loading} className="min-h-[112px]">
              {loading && !nearestMandi ? (
                <div className="flex min-h-[112px] items-center gap-3" aria-hidden="true">
                  <div className="h-12 w-12 shrink-0 animate-pulse rounded-[12px] bg-[#E9EDD9] sm:h-16 sm:w-16" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-28 animate-pulse rounded bg-[#E9EDD9]" />
                    <div className="h-2.5 w-16 animate-pulse rounded bg-[#F0F1E8]" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-3 w-20 animate-pulse rounded bg-[#E9EDD9]" />
                    <div className="ml-auto h-2.5 w-12 animate-pulse rounded bg-[#F0F1E8]" />
                  </div>
                </div>
              ) : nearestMandi ? (
                <Link
                  to={`/farmer/calculator?crop=${selectedCrop}&mandi=${nearestMandi.slug}&qty=20`}
                  className="group flex min-h-[112px] min-w-0 items-center gap-2 rounded-[12px] px-1 py-2 transition-colors hover:bg-[#F8F9F3] sm:gap-3"
                >
                  <img
                    src={nearestMandi.crop?.iconUrl}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-[12px] bg-[#E9EDD9] object-cover sm:h-16 sm:w-16"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-headline text-[14px] font-semibold text-[#202C24] sm:text-[15px]">
                      {localizeMandiName(nearestMandi, lang)}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#536559] tabular-nums">
                      {nearestMandi.distanceKm} km
                    </p>
                    <div className="mt-2 flex flex-wrap gap-x-2 text-[10px] leading-tight text-[#48564B]">
                      <span>
                        {t.minRate}{' '}
                        <span className="whitespace-nowrap text-[11px] font-semibold text-[#183928] tabular-nums">
                          {nearestMandi.minPrice != null ? formatINR(nearestMandi.minPrice) : '—'}
                        </span>
                      </span>
                      <span>
                        {t.maxRate}{' '}
                        <span className="whitespace-nowrap text-[11px] font-semibold text-[#183928] tabular-nums">
                          {nearestMandi.maxPrice != null ? formatINR(nearestMandi.maxPrice) : '—'}
                        </span>
                      </span>
                    </div>
                  </div>
                  <div className="min-w-0 shrink-0 text-right">
                    <p className="whitespace-nowrap font-display text-[15px] font-semibold leading-tight text-[#183928] tabular-nums sm:text-[18px]">
                      {formatINR(nearestMandi.displayPrice)}
                      <span className="ml-1 text-[10px] font-normal text-[#536559]">/q</span>
                    </p>
                    {nearestMandi.officialPrice > 0 && (
                      <div className="mt-1 flex justify-end">
                        <PriceDelta
                          delta={nearestMandi.displayPrice - nearestMandi.officialPrice}
                          compact
                        />
                      </div>
                    )}
                  </div>
                </Link>
              ) : (
                <p className="flex min-h-[112px] items-center rounded-xl bg-[#F8F9F3] p-4 text-[13px] text-[#536559]">
                  {t.noRates}
                </p>
              )}
            </div>
          </section>

          <section className="dashboard-card min-w-0 p-4">
            <SectionHeading
              title={t.watchlist}
              to="/farmer/compare"
              action={t.viewAll}
            />
            {watchlistError && (
              <p className="mb-2 text-[12px] text-[#841C13]" role="alert">
                {t.rateLoadError}: {watchlistError}
              </p>
            )}
            {watchlistCrops.length ? (
              <div className="grid grid-cols-3 gap-2">
                {watchlistCrops.map((crop) => {
                  const market = watchlistData[crop.slug];
                  const cropTitle = lang === 'hi' ? crop.name_hi : crop.name_en;
                  return (
                    <Link
                      key={crop.slug}
                      to={`/farmer/compare?crop=${crop.slug}&qty=20`}
                      className="flex min-w-0 flex-col items-center rounded-[17px] border border-[#183928]/[0.045] bg-[#F8F9F3] px-1.5 py-1.5 text-center transition hover:bg-[#EFF4E7]"
                    >
                      <img
                        src={crop.icon_url}
                        alt=""
                        className="mb-1 h-8 w-8 rounded-full bg-[#E9EDD9] object-cover"
                      />
                      <span className="max-w-full truncate text-[11px] font-medium text-[#314839]">
                        {cropTitle}
                      </span>
                      <span className="mt-1 inline-flex max-w-full items-baseline gap-0.5 font-headline text-[14px] font-semibold leading-none text-[#183928] tabular-nums">
                        <span className="truncate">{market ? formatINR(market.displayPrice) : watchlistLoading ? '…' : '—'}</span>
                        <span className="shrink-0 text-[9px] font-normal text-[#536559]">/q</span>
                      </span>
                      {market && <span className="mt-1"><PriceDelta delta={market.displayPrice - market.officialPrice} compact /></span>}
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl bg-[#F8F9F3] p-4 text-[13px] text-[#536559]">
                {cropsLoading || watchlistLoading ? t.loadingMarket : cropsError || t.noCrops}
              </p>
            )}
          </section>

        </div>

        <div
          role="group"
          aria-label={t.quickActions}
          className="grid w-full min-w-0 grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4"
        >
          {actionCards.map((action) => (
            <Link
              key={action.title}
              to={action.to}
              className="dashboard-action-card group flex min-h-[78px] min-w-0 flex-col items-center justify-center rounded-[16px] px-2.5 py-2 text-center transition duration-200 hover:-translate-y-0.5 hover:shadow-card-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A8C3C] sm:min-h-[112px] sm:px-3 sm:py-1.5 lg:min-h-[120px]"
            >
              <Icon
                name={action.icon}
                filled={action.icon === 'location_on'}
                className="text-[26px] text-[#183928] transition-transform duration-200 group-hover:scale-105 sm:text-[32px] lg:text-[34px]"
              />
              <span className="mt-1 inline-flex max-w-full items-center justify-center gap-0.5 font-headline text-[12px] font-semibold leading-tight text-[#183928] sm:mt-1.5 sm:gap-1 sm:text-[13px]">
                <span className="truncate">{action.title}</span>
                <Icon name="chevron_right" className="hidden shrink-0 text-[14px] sm:inline-block" />
              </span>
            </Link>
          ))}
        </div>

        <section className="dashboard-card min-w-0 p-4 sm:p-5">
          <SectionHeading
            icon="location_on"
            title={t.nearbyMandis}
            to={`/farmer/compare?crop=${selectedCrop}&qty=20&sort=distance&maxKm=100`}
            action={t.viewAll}
          />
          <div aria-busy={loading} className="divide-y divide-[#183928]/[0.06]">
            {loading && nearbyMandis.length === 0 ? (
              [1, 2, 3].map((row) => (
                <div key={row} className="flex items-center gap-3 py-2.5 sm:gap-4">
                  <div className="h-12 w-12 shrink-0 animate-pulse rounded-[12px] bg-[#E9EDD9] sm:h-[60px] sm:w-[72px]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-28 animate-pulse rounded bg-[#E9EDD9]" />
                    <div className="h-2.5 w-16 animate-pulse rounded bg-[#F0F1E8]" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-3 w-20 animate-pulse rounded bg-[#E9EDD9]" />
                    <div className="ml-auto h-2.5 w-12 animate-pulse rounded bg-[#F0F1E8]" />
                  </div>
                </div>
              ))
            ) : nearbyMandis.length ? (
              nearbyMandis.map((mandi) => (
                <Link
                  key={mandi.mandiId}
                  to={`/farmer/calculator?crop=${selectedCrop}&mandi=${mandi.slug}&qty=20`}
                  className="group flex min-w-0 items-center gap-2 rounded-[12px] py-2.5 transition-colors hover:bg-[#F8F9F3] sm:gap-4 sm:px-2"
                >
                  <img
                    src={mandi.crop?.iconUrl}
                    alt=""
                    className="h-10 w-10 shrink-0 rounded-[12px] bg-[#E9EDD9] object-cover sm:h-[60px] sm:w-[72px]"
                  />
                  <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-4 sm:gap-y-1">
                    <div className="min-w-0">
                      <p className="truncate font-headline text-[13px] font-semibold text-[#202C24] sm:text-[15px]">
                        {localizeMandiName(mandi, lang)}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#536559] tabular-nums">
                        {mandi.distanceKm} km
                      </p>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-2 text-[10px] leading-tight text-[#48564B] sm:mx-auto sm:mt-0 sm:shrink-0 sm:gap-x-4 sm:text-[12px]">
                      <span>
                        {t.minRate}{' '}
                        <span className="whitespace-nowrap font-semibold tabular-nums text-[#183928] text-[11px] sm:text-[14px]">
                          {mandi.minPrice != null ? formatINR(mandi.minPrice) : '—'}
                        </span>
                      </span>
                      <span>
                        {t.maxRate}{' '}
                        <span className="whitespace-nowrap font-semibold tabular-nums text-[#183928] text-[11px] sm:text-[14px]">
                          {mandi.maxPrice != null ? formatINR(mandi.maxPrice) : '—'}
                        </span>
                      </span>
                    </div>
                  </div>
                  <div className="min-w-0 shrink-0 text-right">
                    <p className="whitespace-nowrap font-display text-[14px] font-semibold leading-tight text-[#183928] tabular-nums sm:text-[18px]">
                      {formatINR(mandi.displayPrice)}
                      <span className="ml-1 text-[10px] font-normal text-[#536559] sm:text-[11px]">/q</span>
                    </p>
                    {mandi.officialPrice > 0 && (
                      <div className="mt-0.5 flex flex-wrap items-center justify-end gap-x-1">
                        <PriceDelta
                          delta={mandi.displayPrice - mandi.officialPrice}
                          compact
                        />
                        <span className="sr-only">{t.vsOfficial}</span>
                        <span aria-hidden="true" className="hidden text-[10px] text-[#536559] sm:inline">
                          {t.vsOfficial}
                        </span>
                      </div>
                    )}
                  </div>
                  <Icon
                    name="chevron_right"
                    className="shrink-0 text-[16px] text-[#536559] transition-transform group-hover:translate-x-0.5 sm:text-[20px]"
                  />
                </Link>
              ))
            ) : (
              <p className="py-5 text-center text-[13px] text-[#536559]">
                {loading ? t.loadingMarket : t.noRates}
              </p>
            )}
          </div>
        </section>

        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1fr_1.04fr]">
          <section className="dashboard-card min-w-0 p-4">
            <SectionHeading icon="account_balance" title={t.govtSchemes} />
            <div className="flex items-center gap-4">
              <div className="hidden h-[104px] w-[132px] shrink-0 items-center justify-center rounded-[15px] border border-[#DCE5CC] bg-[#E9EEDC] text-[#234F37] sm:flex">
                <Icon name="account_balance" className="text-[48px]" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-headline text-[14px] font-semibold text-[#202C24]">
                  {t.pmKisanTitle}
                </h3>
                <p className="mt-1 text-[12.5px] leading-[1.55] text-[#48564B]">
                  {t.pmKisanDescription}
                </p>
                <Link
                  to="/farmer/compare"
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#91B77E]/60 bg-[#F2F7EC] px-3 py-1.5 text-[11px] font-semibold text-[#397A36] transition hover:bg-[#E7F0DF]"
                >
                  {t.compareMandis}
                  <Icon name="arrow_forward" className="text-[14px]" />
                </Link>
              </div>
              <div className="hidden min-w-[118px] shrink-0 border-l border-[#183928]/10 pl-4 sm:block">
                <p className="text-[11px] text-[#536559]">{t.officialRate}</p>
                <p className="mt-1 font-display text-[22px] font-semibold leading-none text-[#183928] tabular-nums">
                  {best ? formatINR(best.officialPrice) : '—'}
                </p>
                <p className="mt-1 text-[10px] text-[#536559]">{cropName} · {t.perQuintalShort}</p>
              </div>
            </div>
          </section>

          <section className="dashboard-card min-w-0 p-4">
            <SectionHeading icon="fact_check" title={t.myReports} to="/farmer/report" action={t.viewAll} />
            {reportsError && (
              <p className="mb-2 text-[12px] text-[#841C13]" role="alert">
                {t.reportLoadError}: {reportsError}
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] border-separate border-spacing-0 text-left">
                <thead>
                  <tr className="bg-[#F3F4E9] text-[11px] font-semibold text-[#48564B]">
                    <th className="rounded-l-[10px] px-2.5 py-1.5">{t.date}</th>
                    <th className="px-2.5 py-1.5">{t.crop}</th>
                    <th className="px-2.5 py-1.5">{t.quantity}</th>
                    <th className="px-2.5 py-1.5">{t.mandi}</th>
                    <th className="px-2.5 py-1.5">{t.rate}</th>
                    <th className="rounded-r-[10px] px-2.5 py-1.5">{t.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleReports.map((report) => {
                    const reportCrop =
                      lang === 'hi'
                        ? crops.find((crop) => crop.slug === report.cropSlug)?.name_hi || report.cropName
                        : report.cropName;
                    const reportDate = new Date(report.created_at).toLocaleDateString(
                      lang === 'hi' ? 'hi-IN' : 'en-IN',
                      { day: 'numeric', month: 'short' }
                    );
                    return (
                      <tr key={report.id} className="text-[11.5px] text-[#26332A]">
                        <td className="whitespace-nowrap border-b border-[#183928]/[0.055] px-2.5 py-1.5">{reportDate}</td>
                        <td className="whitespace-nowrap border-b border-[#183928]/[0.055] px-2.5 py-1.5 font-medium">{reportCrop}</td>
                        <td className="whitespace-nowrap border-b border-[#183928]/[0.055] px-2.5 py-1.5 tabular-nums">{report.quantity_q} q</td>
                        <td className="max-w-[125px] truncate border-b border-[#183928]/[0.055] px-2.5 py-1.5">
                          {localizeMandiName(report.mandiName, lang)}
                        </td>
                        <td className="whitespace-nowrap border-b border-[#183928]/[0.055] px-2.5 py-1.5 font-medium tabular-nums">{formatINR(report.price_per_q)}</td>
                        <td className="border-b border-[#183928]/[0.055] px-2.5 py-1.5">
                          <StatusBadge status={report.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!reportsLoading && !reportsError && reports.length === 0 && (
              <div className="py-5 text-center">
                <p className="text-[13px] text-[#536559]">{t.noReports}</p>
                <Link to="/farmer/report" className="mt-1 inline-block text-[12px] font-semibold text-[#397A36] hover:underline">
                  {t.submitFirstReport}
                </Link>
              </div>
            )}
            {reportsLoading && <p className="py-4 text-center text-[12px] text-[#536559]">{t.loadingReports}</p>}
          </section>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:mt-1.5 lg:grid-cols-2">
          <section className="relative flex min-h-[190px] items-center overflow-hidden rounded-[22px] border border-[#DCE5CC] bg-[#E9EEDC] px-5 py-5 sm:px-6 lg:min-h-[220px]">
            <div className="pointer-events-none absolute inset-0 opacity-35">
              <HeroFieldArtwork className="object-[center_72%] opacity-40" />
            </div>
            <div className="relative z-10 flex min-w-0 items-start gap-3">
              <BrandMark className="mt-1 h-8 w-8 shrink-0" />
              <div className="min-w-0">
                <p className="font-headline text-[15px] font-semibold text-[#315C3D] sm:text-[16px]">
                  {t.communityBanner}
                </p>
                <Link
                  to="/farmer/report"
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#234F37] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#183928]"
                >
                  {t.exploreMore}
                  <Icon name="arrow_forward" className="text-[15px]" />
                </Link>
              </div>
            </div>
          </section>

          <section className="relative isolate flex min-h-[190px] items-center overflow-hidden rounded-[22px] border border-[#DCE5CC] bg-[#E9EEDC] lg:min-h-[220px]">
            <img
              src="https://res.cloudinary.com/u9srh0kb/image/upload/v1798306510/krishimulya/heroes/hero-wheat.jpg"
              alt=""
              className="absolute inset-0 h-full w-full object-cover object-[center_72%]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#EEF1D9]/95 via-[#E9EEDC]/80 to-[#E9EEDC]/15" />
            <Icon
              name="eco"
              className="absolute right-12 top-2 text-[42px] text-[#6E9B54]/60 sm:right-20 sm:text-[54px]"
            />
            <Icon
              name="agriculture"
              className="absolute bottom-0 right-3 text-[76px] text-[#234F37]/90 sm:right-5 sm:text-[100px] lg:right-7 lg:text-[116px]"
            />
            <div className="relative z-10 max-w-[340px] px-5 py-5 sm:px-6 sm:py-6 lg:max-w-[390px]">
              <h2 className="font-headline text-[18px] font-semibold leading-tight tracking-[-0.02em] text-[#183928] sm:text-[20px]">
                {t.empoweringFarmersTitle}
              </h2>
              <p className="mt-2 font-body text-[13px] font-medium text-[#314839] sm:text-[14px]">
                {t.empoweringFarmersSubtitle}
              </p>
              <Link
                to={`/farmer/compare?crop=${selectedCrop}&qty=20`}
                className="mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#183928] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#234F37]"
              >
                {t.knowMore}
                <Icon name="arrow_forward" className="text-[15px]" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </MobileShell>
  );
}
