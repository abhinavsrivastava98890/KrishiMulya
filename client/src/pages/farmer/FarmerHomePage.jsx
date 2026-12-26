import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { BrushUnderline, WheatBadgeIcon } from '../../components/ui/BrandMark';
import { HeroFieldArtwork } from '../../components/ui/HeroFieldArtwork';
import { Icon } from '../../components/ui/Icon';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatFreshnessTimestamp, formatINR } from '../../utils/format';

function getStateCode(stateOrDistrict = '') {
  const s = stateOrDistrict.toLowerCase();
  if (s.includes('uttar pradesh') || s.includes(', up') || s.endsWith(' up')) return 'UP';
  if (s.includes('madhya pradesh') || s.includes(', mp')) return 'MP';
  if (s.includes('punjab')) return 'PB';
  if (s.includes('haryana')) return 'HR';
  if (s.includes('rajasthan')) return 'RJ';
  if (s.includes('maharashtra')) return 'MH';
  if (s.includes('bihar')) return 'BR';
  if (s.includes('gujarat')) return 'GJ';
  return 'UP';
}

function PriceDelta({ delta, suffix = null, compact = false }) {
  const n = Math.round(Number(delta) || 0);
  const isUp = n > 0;
  const isDown = n < 0;
  const color = isUp ? '#4A8C3C' : isDown ? '#B42318' : '#536559';
  const symbol = isUp ? '▲' : isDown ? '▼' : '•';
  const formatted = n === 0 ? '0' : `${n > 0 ? '+' : '-'}${Math.abs(n).toLocaleString('en-IN')}`;

  if (compact) {
    return (
      <span
        className="inline-flex items-center gap-1 font-medium text-[12.5px] tabular-nums"
        style={{ color }}
      >
        <span className="text-[9px] leading-none">{symbol}</span>
        <span>{formatted}</span>
      </span>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center shrink-0 min-w-[82px]">
      <span
        className="inline-flex items-center gap-1 font-semibold text-[16.5px] leading-tight tabular-nums"
        style={{ color }}
      >
        <span className="text-[10.5px] leading-none">{symbol}</span>
        <span>{formatted}</span>
      </span>
      {suffix && (
        <span className="text-[11.5px] font-normal text-[#536559] mt-0.5 whitespace-nowrap">
          {suffix}
        </span>
      )}
    </div>
  );
}

export function FarmerHomePage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [crops, setCrops] = useState([]);
  const [selectedCrop, setSelectedCrop] = useState('wheat');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const pickerRef = useRef(null);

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
    if (!pickerOpen) return;
    const handleOutside = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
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
  const nearby = (data?.mandis || []).slice(1, 3);
  const currentCrop = data?.crop || crops.find((c) => c.slug === selectedCrop);
  const cropName = currentCrop
    ? lang === 'hi'
      ? currentCrop.name_hi
      : currentCrop.name_en
    : 'Wheat';
  const regionCode = getStateCode(best?.state || user?.district || 'UP');
  const featuredDelta = best ? best.displayPrice - best.officialPrice : 0;

  const heroContent = (
    <section className="relative h-[348px] w-full overflow-hidden bg-[#E5F1F5] sm:h-[390px] lg:h-[420px]">
      <div className="absolute inset-0">
        <HeroFieldArtwork />
      </div>
      <div className="absolute inset-0 hero-sky-scrim pointer-events-none" />

      <div className="relative z-10 max-w-[1504px] px-5 pt-[92px] sm:px-8 sm:pt-[112px] lg:mx-auto lg:px-12 lg:pt-[132px]">
        <h1 className="max-w-[620px] font-headline text-[clamp(1.75rem,4vw,3rem)] leading-[1.08] font-semibold tracking-[-0.025em] text-[#183928]">
          {t.greetingTitle}
        </h1>
        <p className="mt-2 max-w-[360px] font-body text-[15.5px] leading-[1.4] font-normal text-[#2D4A3A] sm:text-[17px]">
          {t.greetingSub}
        </p>
        <BrushUnderline className="mt-1.5 h-[11px] w-[116px]" />
      </div>

      {/* Double-layered organic wave transition matching reference */}
      <svg
        viewBox="0 0 430 68"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 right-0 w-full h-[66px] pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M0 16C62 10 112 24 166 42C228 62 308 50 378 16C400 6 416 2 430 2V68H0V16Z"
          fill="#CEDBC4"
          fillOpacity="0.62"
        />
        <path
          d="M0 14C64 8 118 28 176 46C240 66 322 54 394 22C408 16 420 12 430 10V68H0V14Z"
          fill="#F6F7F1"
        />
      </svg>
    </section>
  );

  return (
    <MobileShell heroMode heroContent={heroContent}>
      <div className="grid grid-cols-1 gap-4 pb-2 lg:grid-cols-2 lg:gap-5 xl:gap-6">
        {/* Overlapping Crop & Region Selector Pill */}
        <div className="relative z-20 -mt-[54px] self-start lg:col-span-2 lg:-mt-[62px]" ref={pickerRef}>
          <button
            type="button"
            onClick={() => setPickerOpen((o) => !o)}
            aria-expanded={pickerOpen}
            aria-haspopup="listbox"
            className="inline-flex items-center gap-3 pl-2 pr-4 py-1.5 rounded-full bg-white border border-[#183928]/[0.05] hover:bg-[#FCFDF9] active:scale-[0.985] transition-all"
            style={{
              boxShadow:
                '0 10px 24px -10px rgba(24, 57, 40, 0.18), 0 2px 4px rgba(24, 57, 40, 0.04)',
            }}
          >
            <span className="bg-oat-safe w-10 h-10 rounded-full flex items-center justify-center overflow-hidden shrink-0">
              {selectedCrop === 'wheat' || !currentCrop?.icon_url ? (
                <WheatBadgeIcon className="w-[22px] h-[22px]" />
              ) : (
                <img
                  src={currentCrop.icon_url}
                  alt={cropName}
                  className="w-full h-full object-cover"
                />
              )}
            </span>
            <span className="font-headline text-[15px] font-medium text-[#183928] tracking-[-0.005em] whitespace-nowrap flex items-center gap-1.5">
              <span>{cropName}</span>
              <span className="text-[8px] text-[#183928]/80 leading-none">▾</span>
              <span>{regionCode}</span>
            </span>
            <Icon
              name="expand_more"
              className={`text-[21px] text-[#183928] transition-transform ${
                pickerOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {pickerOpen && (
            <div
              role="listbox"
              aria-label={t.selectCrop}
              className="absolute left-0 mt-2 w-56 bg-white/95 backdrop-blur-xl rounded-[20px] border border-[#183928]/10 p-1.5 flex flex-col gap-0.5 z-40"
              style={{
                boxShadow: '0 14px 36px -10px rgba(24, 57, 40, 0.22)',
              }}
            >
              {crops.map((crop) => {
                const isActive = crop.slug === selectedCrop;
                return (
                  <button
                    key={crop.slug}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => {
                      setSelectedCrop(crop.slug);
                      setPickerOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[14px] text-left transition-colors ${
                      isActive ? 'bg-sprout-safe text-[#183928] font-medium' : 'hover:bg-[#F1F4EA] text-[#183928] font-normal'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={crop.icon_url}
                        alt={crop.name_en}
                        className="w-7 h-7 rounded-full object-cover bg-oat-safe shrink-0"
                      />
                      <span className="text-[14px] truncate">
                        {lang === 'hi' ? crop.name_hi : crop.name_en}
                      </span>
                    </div>
                    {isActive && <Icon name="check" className="text-[18px] text-leaf-safe shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Mandi Location & Freshness Meta Row */}
        <div className="mt-1 flex items-center gap-3 px-1 lg:col-span-2 lg:mt-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <Icon name="location_on" filled className="text-[19px] text-[#183928] shrink-0" />
            <span className="font-headline text-[14.5px] font-medium text-[#183928] truncate">
              {best?.name || (loading ? 'Loading mandi…' : 'Nearby Mandi')}
            </span>
          </div>
          <span className="h-4 w-px bg-[#D4DCD0] shrink-0" />
          <div className="flex items-center gap-1.5 text-[#536559] shrink-0">
            <Icon name="schedule" className="text-[16px]" />
            <span className="font-body text-[12.5px] font-normal tabular-nums whitespace-nowrap">
              {formatFreshnessTimestamp(best?.latestUpdatedAt, t.todayLabel)}
            </span>
          </div>
        </div>

        {error && (
          <div className="rounded-[14px] bg-[#FEE8E6] p-3 font-body text-body-md text-[#841C13] lg:col-span-2">
            {error}
          </div>
        )}

        {/* Featured Luminous Glass Price Card (clean 1-row focus matching reference) */}
        {loading && !best ? (
          <div className="glass-price-card rounded-[26px] h-[104px] animate-pulse" />
        ) : best ? (
          <Link
            to={`/farmer/calculator?crop=${selectedCrop}&mandi=${best.slug}&qty=20`}
            className="glass-price-card flex items-center justify-between gap-3 rounded-[26px] px-5 py-6 transition-all hover:shadow-card-hover active:scale-[0.995] lg:min-h-[150px] lg:px-7"
          >
            <div className="flex items-baseline gap-1 min-w-0">
              <span className="font-display text-[39px] leading-none font-semibold tracking-[-0.025em] text-[#183928] tabular-nums">
                {formatINR(best.displayPrice)}
              </span>
              <span className="font-body text-[14px] font-normal text-[#536559] whitespace-nowrap">
                {t.perQuintalShort}
              </span>
            </div>

            <span className="h-11 w-px bg-[#183928]/10 shrink-0" />

            <PriceDelta delta={featuredDelta} suffix={t.vsOfficial} />
          </Link>
        ) : (
          <div className="soft-surface-card rounded-[22px] p-5 text-center text-[#536559] text-body-md">
            No mandi rates available yet for this crop.
          </div>
        )}

        {/* Two Side-by-Side Quick Action Cards */}
        <section className="grid grid-cols-2 gap-3 mt-0.5">
          <Link
            to={`/farmer/compare?crop=${selectedCrop}&qty=20`}
            className="soft-surface-card rounded-[20px] px-4 py-4 flex items-center justify-between gap-2 hover:shadow-card-hover active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon name="balance" className="text-[27px] text-[#183928] shrink-0" />
              <span className="font-headline text-[14px] leading-[1.24] font-medium text-[#183928]">
                {t.compareMandis}
              </span>
            </div>
            <Icon name="chevron_right" className="text-[19px] text-[#183928]/60 shrink-0" />
          </Link>

          <Link
            to={`/farmer/calculator?crop=${selectedCrop}&mandi=${best?.slug || 'kanpur'}&qty=20`}
            className="soft-surface-card rounded-[20px] px-4 py-4 flex items-center justify-between gap-2 hover:shadow-card-hover active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon name="calculate" className="text-[27px] text-[#183928] shrink-0" />
              <span className="font-headline text-[14px] leading-[1.24] font-medium text-[#183928]">
                {t.calculateProfit}
              </span>
            </div>
            <Icon name="chevron_right" className="text-[19px] text-[#183928]/60 shrink-0" />
          </Link>
        </section>

        {/* Nearby Mandi Prices (sleek single-row cards like reference) */}
        <section className="mt-2 flex flex-col gap-2.5 lg:col-span-2 lg:mt-1">
          <div className="flex items-center justify-between px-0.5">
            <div className="flex items-center gap-2">
              <Icon name="bar_chart" className="text-[19px] text-[#183928]" />
              <h2 className="font-headline text-[15px] font-medium text-[#183928] tracking-[-0.005em]">
                {t.nearbyPulse}
              </h2>
            </div>
            <Link
              to={`/farmer/compare?crop=${selectedCrop}&qty=20`}
              className="inline-flex items-center gap-1 font-label text-[13px] font-medium text-leaf-safe hover:underline"
            >
              <span>{t.viewAll}</span>
              <Icon name="arrow_forward" className="text-[15px]" />
            </Link>
          </div>

          <div className="flex flex-col gap-2.5">
            {nearby.map((m) => {
              const mDelta = m.displayPrice - m.officialPrice;
              return (
                <Link
                  key={m.mandiId}
                  to={`/farmer/calculator?crop=${selectedCrop}&mandi=${m.slug}&qty=20`}
                  className="soft-surface-card rounded-[18px] px-4 py-3.5 flex items-center justify-between gap-3 hover:shadow-card-hover active:scale-[0.995] transition-all"
                >
                  <span className="font-headline text-[14.5px] font-medium text-[#183928] truncate">
                    {m.name}
                  </span>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-headline text-[15.5px] font-semibold text-[#183928] tabular-nums">
                      {formatINR(m.displayPrice)}
                    </span>
                    <PriceDelta delta={mDelta} compact />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </MobileShell>
  );
}
