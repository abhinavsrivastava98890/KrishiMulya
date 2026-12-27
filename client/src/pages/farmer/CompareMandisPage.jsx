import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MandiMapView } from '../../components/features/MandiMapView';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR, formatSignedINR, timeAgo } from '../../utils/format';
import { PriceTrendChart } from './prices/PriceTrendChart';
import { cropMspReferences, getPeerVoteCount, getTraderListings } from './prices/PricesData';

const initialCrop = 'wheat';
const popularCropSlugs = ['wheat', 'rice', 'potato', 'onion'];

function cropName(crop, lang) {
  if (!crop) return 'Crop';
  if (crop.slug === 'rice') return lang === 'hi' ? 'धान (चावल)' : 'Paddy (Dhaan)';
  return lang === 'hi' ? crop.name_hi : crop.name_en;
}

function csvCell(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

function downloadMandiCsv(mandis, cropLabel, benchmark) {
  const rows = [
    ['Mandi Name', 'District', 'State', 'Distance (km)', 'Community Rate (₹/q)', 'Difference vs reference (₹/q)', 'Verification votes'],
    ...mandis.map((mandi) => [
      mandi.name,
      mandi.district,
      mandi.state,
      mandi.distanceKm,
      mandi.communityPrice || mandi.displayPrice,
      (mandi.communityPrice || mandi.displayPrice) - benchmark,
      mandi.verifiedCount,
    ]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `mandi-prices-${cropLabel.toLowerCase().replaceAll(/\s+/g, '-')}.csv`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function SummaryCard({ title, icon, value, detail, pill, gold = false }) {
  return (
    <article className="soft-surface-card min-w-0 rounded-[18px] p-4">
      <div className="flex items-start gap-2.5">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${gold ? 'bg-[#D49B35]/15 text-[#A87519]' : 'bg-sprout text-leaf'}`}>
          <Icon name={icon} className="text-[19px]" />
        </span>
        <div className="min-w-0">
          <p className="font-label text-[12px] font-medium text-on-surface-variant">{title}</p>
          <p className="mt-1 break-words font-display text-[25px] font-semibold leading-tight text-primary tabular-nums">
            {value}
          </p>
        </div>
      </div>
      {pill && (
        <span className={`mt-2 inline-flex max-w-full rounded-full px-2.5 py-1 text-[10px] font-semibold ${gold ? 'bg-[#D49B35]/15 text-[#895D12]' : 'bg-sprout text-leaf'}`}>
          {pill}
        </span>
      )}
      {detail && <p className="mt-1.5 text-[11px] leading-4 text-on-surface-variant">{detail}</p>}
    </article>
  );
}

function HeaderBreadcrumb({ selectedMandi, selectedCrop, onBack }) {
  return (
    <div className="mb-2 inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-primary/10 bg-white/80 px-3 py-1.5 text-[11px] text-on-surface-variant shadow-card-soft">
      {selectedMandi ? (
        <>
          <button type="button" onClick={onBack} className="font-medium text-leaf hover:underline">
            Prices
          </button>
          <Icon name="chevron_right" className="text-[14px]" />
          <span>{selectedMandi.name}</span>
          <Icon name="chevron_right" className="text-[14px]" />
          <span className="truncate">{selectedCrop}</span>
        </>
      ) : (
        <>
          <Icon name="eco" className="text-[14px] text-leaf" />
          <span>Farmer Dashboard</span>
          <Icon name="chevron_right" className="text-[14px]" />
          <span className="font-medium text-primary">Mandi Prices &amp; Explorer</span>
        </>
      )}
    </div>
  );
}

function TraderCard({ trader, mandi, mandiAverage, benchmark, benchmarkLabel, onReport }) {
  const flagged =
    (trader.rate > mandiAverage * 1.1 && trader.confirmationsKnown && trader.confirmationsToday === 0) ||
    (trader.verificationKnown && !trader.isVerified);
  const aboveBenchmark = trader.rate - benchmark;
  const aboveAveragePercent = mandiAverage
    ? Math.round(((trader.rate - mandiAverage) / mandiAverage) * 100)
    : 0;
  const directionsUrl =
    mandi.lat && mandi.lng
      ? `https://www.google.com/maps/dir/?api=1&destination=${mandi.lat},${mandi.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${mandi.name} ${mandi.district}`)}`;

  return (
    <article className={`rounded-[18px] border p-4 sm:p-5 ${flagged ? 'border-[#D49B35]/50 bg-[#FFF9ED]' : 'border-leaf/30 bg-white/90 shadow-card-soft'}`}>
      {trader.isDemo && (
        <p className="mb-2 text-[10px] font-medium text-on-surface-variant">
          Example trader listing · demo data (not a live buyer offer)
        </p>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="font-headline text-[16px] font-semibold text-primary">
              {trader.name} · Shop #{trader.shopNumber}
            </h3>
            {trader.isVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sprout px-2 py-0.5 text-[10px] font-semibold text-leaf">
                <Icon name="verified" className="text-[13px]" />
                Verified
              </span>
            ) : !trader.isDemo ? (
              <span className="rounded-full bg-surface-container-low px-2 py-0.5 text-[10px] text-on-surface-variant">
                Verification not provided
              </span>
            ) : null}
            <span className="text-[11px] font-medium text-[#B47C16]">
              {trader.rating.toFixed(1)} ★ <span className="text-on-surface-variant">({trader.ratingCount} farmers)</span>
            </span>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {[trader.grade, trader.trustTag, trader.payment].map((tag) => (
              <span key={tag} className={`rounded-full px-2.5 py-1 text-[10px] ${flagged ? 'bg-[#F3E7CE] text-[#78531A]' : 'bg-sprout/70 text-primary'}`}>
                {tag}
              </span>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={`font-display text-[27px] font-bold leading-tight tabular-nums ${flagged ? 'text-[#B96A13]' : 'text-primary'}`}>
              {formatINR(trader.rate)}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${aboveBenchmark >= 0 ? 'bg-sprout text-leaf' : 'bg-red-50 text-red-700'}`}>
              {formatSignedINR(aboveBenchmark)} vs {benchmarkLabel}
            </span>
            <span className="text-[11px] text-on-surface-variant">/q</span>
          </div>

          {!trader.confirmationsKnown ? (
            <div className="mt-2 rounded-lg border border-primary/10 bg-surface-container-low px-3 py-2 text-[11px] leading-4 text-on-surface-variant">
              Trader-specific transaction confirmations are not available in the current API.
            </div>
          ) : flagged ? (
            <div className="mt-2 rounded-lg border border-[#D49B35]/30 bg-[#FCEBCB] px-3 py-2 text-[11px] leading-4 text-[#8D4B0C]">
              <Icon name="warning" className="mr-1 align-middle text-[14px]" />
              Unverified High Rate · +{Math.max(0, aboveAveragePercent)}% above mandi average ({trader.confirmationsToday} farmer confirmations yet) · Bait rate warning
            </div>
          ) : (
            <div className="mt-2 rounded-lg border border-leaf/15 bg-sprout/70 px-3 py-2 text-[11px] leading-4 text-primary">
              <Icon name="check_circle" className="mr-1 align-middle text-[14px] text-leaf" />
              {trader.confirmationsToday} farmers confirmed this rate today (verified transaction receipts)
            </div>
          )}
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2 sm:w-[150px] sm:grid-cols-1">
          {trader.phone ? (
            <a
              href={`tel:${trader.phone}`}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-3 text-[12px] font-semibold ${flagged ? 'border border-[#D49B35]/60 text-[#8D4B0C]' : 'bg-primary text-on-primary'}`}
            >
              <Icon name="call" className="text-[15px]" />
              {flagged ? 'Call' : 'Call Trader'}
            </a>
          ) : (
            <button type="button" disabled title="Contact details are not available for this demo listing" className="inline-flex min-h-[40px] cursor-not-allowed items-center justify-center gap-1 rounded-lg border border-primary/15 px-3 text-[12px] text-on-surface-variant opacity-70">
              <Icon name="call" className="text-[15px]" />
              {flagged ? 'Call' : 'Call Trader'}
            </button>
          )}
          {flagged ? (
            <button
              type="button"
              onClick={() => onReport(trader)}
              className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-[#D49B35]/60 px-3 text-[12px] font-semibold text-[#8D4B0C]"
            >
              <Icon name="flag" className="text-[15px]" />
              Report Trader
            </button>
          ) : (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-primary/15 px-3 text-[12px] font-medium text-primary"
            >
              <Icon name="location_on" className="text-[15px]" />
              Directions (Shop #{trader.shopNumber})
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export function CompareMandisPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { lang } = useLanguage();
  const [crops, setCrops] = useState([]);
  const [cropSlug, setCropSlug] = useState(searchParams.get('crop') || initialCrop);
  const [activeFilters, setActiveFilters] = useState({
    crop: searchParams.get('crop') || initialCrop,
    state: 'Uttar Pradesh',
    district: 'all',
  });
  const [draftState, setDraftState] = useState('Uttar Pradesh');
  const [draftDistrict, setDraftDistrict] = useState('all');
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cropsError, setCropsError] = useState('');
  const [marketError, setMarketError] = useState('');
  const [selectedMandi, setSelectedMandi] = useState(null);
  const [mapVisible, setMapVisible] = useState(false);
  const [timeframe, setTimeframe] = useState('7D');
  const [compareMsp, setCompareMsp] = useState(true);
  const [sortOrder, setSortOrder] = useState('rate');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const [reportedTraderIds, setReportedTraderIds] = useState([]);
  const [toast, setToast] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/api/crops')
      .then((response) => {
        if (active) {
          setCrops(response.crops || []);
          setCropsError('');
        }
      })
      .catch((error) => {
        if (active) setCropsError(`Crop list could not be loaded: ${error.message}`);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setMarketError('');
    const params = new URLSearchParams({
      crop: activeFilters.crop,
      qty: '20',
      grade: 'A',
      sort: 'price',
    });

    apiRequest(`/api/prices/compare?${params.toString()}`)
      .then((response) => {
        if (active) setData(response);
      })
      .catch((error) => {
        if (active) setMarketError(`Mandi prices could not be loaded: ${error.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeFilters.crop]);

  const crop = crops.find((item) => item.slug === activeFilters.crop) || data?.crop || null;
  const selectedCropName = cropName(crop, lang);
  const allMandis = data?.mandis || [];
  const availableStates = [...new Set(allMandis.map((mandi) => mandi.state).filter(Boolean))];
  const availableDistricts = [...new Set(
    allMandis.filter((mandi) => draftState === 'all' || mandi.state === draftState).map((mandi) => mandi.district).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b));

  const filteredMandis = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return allMandis.filter((mandi) => {
      if (activeFilters.state !== 'all' && mandi.state !== activeFilters.state) return false;
      if (activeFilters.district !== 'all' && mandi.district !== activeFilters.district) return false;
      if (!normalizedSearch) return true;
      const searchable = `${mandi.name} ${mandi.district} ${mandi.state} ${crop?.name_en || ''} ${crop?.name_hi || ''}`.toLocaleLowerCase();
      return searchable.includes(normalizedSearch);
    });
  }, [allMandis, activeFilters, search, crop]);

  const rates = filteredMandis.map((mandi) => Number(mandi.communityPrice || mandi.displayPrice)).filter((rate) => rate > 0);
  const averageRate = rates.length ? Math.round(rates.reduce((sum, rate) => sum + rate, 0) / rates.length) : 0;
  const highestMandi = filteredMandis.reduce(
    (best, mandi) => (!best || mandi.displayPrice > best.displayPrice ? mandi : best),
    null
  );
  const reportCount = filteredMandis.reduce((sum, mandi) => sum + Number(mandi.verifiedCount || 0), 0);
  const peerVoteCount = filteredMandis.reduce((sum, mandi) => sum + getPeerVoteCount(mandi), 0);
  const fixedMsp = cropMspReferences[activeFilters.crop]?.rate || 0;
  const benchmarkRate = fixedMsp || (
    filteredMandis.length
      ? Math.round(filteredMandis.reduce((sum, mandi) => sum + Number(mandi.officialPrice || 0), 0) / filteredMandis.length)
      : 0
  );
  const benchmarkTitle = fixedMsp ? 'Official Gov MSP' : 'Official Agmarknet Avg';
  const benchmarkPill = fixedMsp ? 'Gov Guaranteed Price' : 'Market Benchmark';
  const benchmarkShortLabel = fixedMsp ? 'MSP' : 'benchmark';
  const mspSeason = cropMspReferences[activeFilters.crop]?.season || 'Daily rates';

  const updateCrop = (nextCrop, applyImmediately = false) => {
    setCropSlug(nextCrop);
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);
      params.set('crop', nextCrop);
      return params;
    });
    if (applyImmediately) setActiveFilters((previous) => ({ ...previous, crop: nextCrop }));
  };

  const applyFilters = () => {
    setActiveFilters({
      crop: cropSlug,
      state: draftState,
      district: draftDistrict,
    });
  };

  const openTraderDetail = (mandi) => {
    setSelectedMandi(mandi);
    setMapVisible(false);
  };

  const traderListings = selectedMandi
    ? getTraderListings(
        selectedMandi,
        activeFilters.crop,
        selectedMandi.displayPrice,
        selectedMandi.bestOffer
      )
    : [];
  const selectedMandiAverage = traderListings.length
    ? Math.round(traderListings.reduce((sum, trader) => sum + trader.rate, 0) / traderListings.length)
    : selectedMandi?.displayPrice || 0;

  const visibleTraders = traderListings
    .filter((trader) => !verifiedOnly || trader.isVerified)
    .filter((trader) => gradeFilter === 'all' || trader.grade.includes(gradeFilter))
    .filter((trader) => paymentFilter === 'all' || (
      paymentFilter === 'upi'
        ? trader.payment.toLowerCase().includes('upi') || trader.payment.toLowerCase().includes('same-day')
        : /bank|cash/i.test(trader.payment)
    ))
    .sort((a, b) => {
      if (sortOrder === 'rating') return b.rating - a.rating;
      if (sortOrder === 'confirmed') return b.confirmationsToday - a.confirmationsToday;
      return b.rate - a.rate;
    });

  const confirmTraderReport = () => {
    if (reportTarget) {
      setReportedTraderIds((previous) => [...previous, reportTarget.id]);
      setToast('Demo report recorded locally. No report was sent to the server.');
      setReportTarget(null);
    }
  };

  const dismissToast = () => setToast('');

  return (
    <MobileShell wide>
      <div className="flex flex-col gap-4 lg:gap-5">
        <header>
          <HeaderBreadcrumb
            selectedMandi={selectedMandi}
            selectedCrop={selectedCropName}
            onBack={() => setSelectedMandi(null)}
          />
          <h1 className="font-headline text-[25px] font-semibold leading-tight text-primary sm:text-[30px]">
            {selectedMandi ? `${selectedMandi.name} — Active Traders` : 'Mandi Prices & Explorer'}
          </h1>
          <p className="mt-1 font-body text-[13px] text-on-surface-variant">
            {selectedMandi
              ? `${traderListings.length} active buyer listings for ${selectedCropName} • Updated ${timeAgo(selectedMandi.latestUpdatedAt)}`
              : 'Compare live community-verified rates against official MSP'}
          </p>
        </header>

        {cropsError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{cropsError}</p>}
        {marketError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{marketError}</p>}

        {!selectedMandi ? (
          <>
            <section className="soft-surface-card rounded-[18px] p-3 sm:p-4">
              <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(190px,1fr)_minmax(150px,0.65fr)_minmax(150px,0.65fr)_auto]">
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="sr-only">Search crop or mandi</span>
                  <span className="flex min-h-[42px] items-center gap-2 rounded-[12px] border border-primary/15 bg-white px-3">
                    <Icon name="search" className="text-[18px] text-on-surface-variant" />
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search crop or mandi..."
                      className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[13px] text-primary placeholder:text-on-surface-variant focus:ring-0"
                    />
                  </span>
                </label>

                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-[11px] text-on-surface-variant">Crop</span>
                  <select
                    value={cropSlug}
                    onChange={(event) => updateCrop(event.target.value)}
                    className="min-h-[42px] rounded-[12px] border border-primary/15 bg-white px-3 py-2 text-[13px] text-primary focus:border-leaf focus:ring-leaf/25"
                  >
                    {crops.map((item) => (
                      <option key={item.slug} value={item.slug}>
                        {cropName(item, lang)}{item.slug === 'rice' ? '' : ` (${item.name_hi})`}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-[11px] text-on-surface-variant">State</span>
                  <select
                    value={draftState}
                    onChange={(event) => {
                      setDraftState(event.target.value);
                      setDraftDistrict('all');
                    }}
                    className="min-h-[42px] rounded-[12px] border border-primary/15 bg-white px-3 py-2 text-[13px] text-primary focus:border-leaf focus:ring-leaf/25"
                  >
                    <option value="all">All States</option>
                    {(availableStates.length ? availableStates : ['Uttar Pradesh']).map((state) => (
                      <option key={state} value={state}>{state}</option>
                    ))}
                  </select>
                </label>

                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-[11px] text-on-surface-variant">District</span>
                  <select
                    value={draftDistrict}
                    onChange={(event) => setDraftDistrict(event.target.value)}
                    className="min-h-[42px] rounded-[12px] border border-primary/15 bg-white px-3 py-2 text-[13px] text-primary focus:border-leaf focus:ring-leaf/25"
                  >
                    <option value="all">All Nearby</option>
                    {availableDistricts.map((district) => <option key={district} value={district}>{district}</option>)}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={applyFilters}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[12px] bg-primary px-4 py-2 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-container sm:col-span-2 sm:justify-self-end lg:col-span-1"
                >
                  <Icon name="search" className="text-[16px]" />
                  Compare
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="mr-1 text-on-surface-variant">Popular:</span>
                {popularCropSlugs.filter((slug) => crops.some((item) => item.slug === slug)).map((slug) => {
                  const item = crops.find((candidate) => candidate.slug === slug);
                  return (
                    <button
                      key={slug}
                      type="button"
                      onClick={() => {
                        updateCrop(slug, true);
                        setActiveFilters((previous) => ({ ...previous, crop: slug }));
                      }}
                      className={`rounded-full px-2.5 py-1 transition-colors ${cropSlug === slug ? 'bg-sprout font-semibold text-primary' : 'text-on-surface-variant hover:bg-sprout/60 hover:text-primary'}`}
                    >
                      {slug === 'rice' ? 'Paddy' : item?.name_en}
                    </button>
                  );
                })}
              </div>
            </section>

            {loading && allMandis.length === 0 ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {[1, 2, 3].map((item) => <div key={item} className="h-36 animate-pulse rounded-[18px] bg-white shadow-card-soft" />)}
              </div>
            ) : (
              <>
                <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <SummaryCard
                    title="Highest Rate"
                    icon="trending_up"
                    value={`${formatINR(highestMandi?.displayPrice || 0)} /q`}
                    detail={highestMandi?.name || 'No matching mandis'}
                    pill={benchmarkRate ? `${formatSignedINR((highestMandi?.displayPrice || 0) - benchmarkRate)} vs ${fixedMsp ? 'MSP' : 'benchmark'}` : null}
                  />
                  <SummaryCard
                    title="Avg Community Rate"
                    icon="grass"
                    value={`${formatINR(averageRate)} /q`}
                    detail={`Based on ${reportCount} verified reports`}
                    pill={benchmarkRate ? `${formatSignedINR(averageRate - benchmarkRate)} over ${fixedMsp ? 'MSP' : 'benchmark'}` : null}
                  />
                  <SummaryCard
                    title={benchmarkTitle}
                    icon="workspace_premium"
                    value={`${formatINR(benchmarkRate)} /q`}
                    detail={`${fixedMsp ? 'Govt. MSP' : 'AGMARKNET'} • ${crop?.name_en || selectedCropName} (${mspSeason})`}
                    pill={benchmarkPill}
                    gold
                  />
                </section>

                <PriceTrendChart
                  cropName={selectedCropName}
                  averageRate={averageRate}
                  referenceRate={benchmarkRate}
                  referenceLabel={fixedMsp ? 'Official MSP' : 'Agmarknet Avg'}
                  timeframe={timeframe}
                  onTimeframeChange={setTimeframe}
                  compareMsp={compareMsp}
                  onCompareMspChange={setCompareMsp}
                />

                <section className="soft-surface-card overflow-hidden rounded-[20px]">
                  <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="font-headline text-[17px] font-semibold text-primary">Live Mandi Comparison</h2>
                      <p className="text-[11px] text-on-surface-variant">
                        {filteredMandis.length} Mandis found nearby matching {selectedCropName}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => downloadMandiCsv(filteredMandis, selectedCropName, benchmarkRate)}
                        disabled={!filteredMandis.length}
                        className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-primary/15 px-3 text-[11px] font-medium text-primary disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Icon name="download" className="text-[15px]" />
                        Export CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapVisible((previous) => !previous)}
                        className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border px-3 text-[11px] font-medium ${mapVisible ? 'border-primary bg-primary text-on-primary' : 'border-primary/15 text-primary'}`}
                      >
                        <Icon name="map" className="text-[15px]" />
                        {mapVisible ? 'Hide Map' : 'View on Map'}
                      </button>
                    </div>
                  </div>

                  {mapVisible ? (
                    <div className="px-4 pb-4">
                      <MandiMapView
                        mandis={filteredMandis}
                        origin={data?.farmerOrigin}
                        cropSlug={activeFilters.crop}
                        quantityQ={20}
                      />
                    </div>
                  ) : (
                    <div className="overflow-x-auto px-4 pb-2">
                      <table className="w-full min-w-[790px] border-collapse text-left">
                        <thead>
                          <tr className="border-y border-primary/[0.08] bg-surface-container-low text-[10px] font-medium text-on-surface-variant">
                            {['Mandi Name', 'Distance', 'Community Rate', `Difference vs ${fixedMsp ? 'MSP' : 'Benchmark'}`, 'Verification Status', 'Action'].map((heading) => (
                              <th key={heading} className="px-3 py-2.5">{heading}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {filteredMandis.map((mandi) => {
                            const rate = mandi.communityPrice || mandi.displayPrice;
                            const difference = rate - benchmarkRate;
                            return (
                              <tr key={mandi.mandiId} className="border-b border-primary/[0.06] text-[11px] text-on-surface">
                                <td className="px-3 py-3 font-semibold text-primary">{mandi.name}</td>
                                <td className="px-3 py-3">{mandi.distanceKm} km</td>
                                <td className="px-3 py-3 font-semibold tabular-nums">{formatINR(rate)} /q</td>
                                <td className={`px-3 py-3 font-semibold tabular-nums ${difference >= 0 ? 'text-leaf' : 'text-red-700'}`}>
                                  {difference >= 0 ? '▲' : '▼'} {formatSignedINR(difference)} vs {fixedMsp ? 'MSP' : 'benchmark'}
                                </td>
                                <td className="px-3 py-3">
                                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-sprout px-2.5 py-1 text-[10px] text-primary">
                                    <Icon name="check_circle" className="text-[13px] text-leaf" />
                                    Verified · {getPeerVoteCount(mandi)} votes
                                  </span>
                                </td>
                                <td className="px-3 py-3">
                                  <button type="button" onClick={() => openTraderDetail(mandi)} className="whitespace-nowrap font-semibold text-primary hover:text-leaf">
                                    View Details →
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                          {!filteredMandis.length && (
                            <tr><td colSpan="6" className="px-3 py-8 text-center text-sm text-on-surface-variant">No mandis match these filters.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="m-4 mt-2 rounded-lg border border-leaf/15 bg-sprout/60 px-3 py-2 text-[11px] leading-4 text-primary">
                    <Icon name="lock" className="mr-1 align-middle text-[14px] text-leaf" />
                    <strong>Decentralized Consensus:</strong> Rates verified via peer-to-peer farmer reporting and receipt checks. {reportCount.toLocaleString('en-IN')} verified reports across matching mandis. Peer-vote counts are local demo examples because the current API does not provide them.
                  </div>
                </section>
              </>
            )}
          </>
        ) : (
          <>
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <SummaryCard
                title="Modal / Avg Rate"
                icon="trending_up"
                value={`${formatINR(selectedMandi.displayPrice)} /q`}
                detail={`${selectedMandi.name} · Based on ${selectedMandi.verifiedCount || 0} reports today`}
                pill={`${formatSignedINR(selectedMandi.displayPrice - benchmarkRate)} vs ${benchmarkShortLabel}`}
              />
              <SummaryCard
                title="Today's Price Range"
                icon="show_chart"
                value={`${formatINR(Math.min(...traderListings.map((trader) => trader.rate)))} – ${formatINR(Math.max(...traderListings.map((trader) => trader.rate)))}/q`}
                detail={`Variation across ${traderListings.length} active buyer${traderListings.length === 1 ? '' : 's'}`}
                pill={`Min: ${formatINR(Math.min(...traderListings.map((trader) => trader.rate)))} • Max: ${formatINR(Math.max(...traderListings.map((trader) => trader.rate)))}`}
              />
              <SummaryCard
                title={benchmarkTitle}
                icon="workspace_premium"
                value={`${formatINR(benchmarkRate)} /q`}
                detail={`${fixedMsp ? 'Govt. MSP' : 'AGMARKNET'} • ${crop?.name_en || selectedCropName} (${mspSeason})`}
                pill={benchmarkPill}
                gold
              />
            </section>

            <section className="soft-surface-card flex flex-col gap-3 rounded-[16px] p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4">
              <div className="flex flex-wrap gap-2">
                <label className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-primary/15 bg-white px-2.5 text-[11px] text-on-surface-variant">
                  Sort
                  <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} className="border-0 bg-transparent py-1 pl-0 pr-5 text-[11px] text-primary focus:ring-0">
                    <option value="rate">Highest Rate</option>
                    <option value="rating">Highest Rated</option>
                    <option value="confirmed">Most Confirmed</option>
                  </select>
                </label>
                <label className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-primary/15 bg-white px-2.5 text-[11px] text-on-surface-variant">
                  Grade
                  <select value={gradeFilter} onChange={(event) => setGradeFilter(event.target.value)} className="border-0 bg-transparent py-1 pl-0 pr-5 text-[11px] text-primary focus:ring-0">
                    <option value="all">All Qualities</option>
                    <option value="Grade A">Grade A</option>
                    <option value="FAQ">FAQ / Standard</option>
                  </select>
                </label>
                <label className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-primary/15 bg-white px-2.5 text-[11px] text-on-surface-variant">
                  Payment
                  <select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)} className="border-0 bg-transparent py-1 pl-0 pr-5 text-[11px] text-primary focus:ring-0">
                    <option value="all">All</option>
                    <option value="upi">Same-Day / UPI</option>
                    <option value="bank">Bank / Cash</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-medium text-primary">
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(event) => setVerifiedOnly(event.target.checked)}
                    className="h-4 w-4 rounded border-primary/30 text-primary focus:ring-leaf"
                  />
                  Verified Traders Only
                </label>
                <span className="text-[11px] text-on-surface-variant">Showing {visibleTraders.length} active buyers</span>
              </div>
            </section>

            <section className="flex flex-col gap-3">
              {visibleTraders.map((trader) => (
                <TraderCard
                  key={trader.id}
                  trader={trader}
                  mandi={selectedMandi}
                  mandiAverage={selectedMandiAverage}
                  benchmark={benchmarkRate}
                  benchmarkLabel={benchmarkShortLabel}
                  onReport={(target) => setReportTarget(target)}
                />
              ))}
              {!visibleTraders.length && (
                <div className="soft-surface-card rounded-[18px] p-6 text-center text-sm text-on-surface-variant">
                  No active traders match these filters.
                </div>
              )}
            </section>
            {traderListings.some((trader) => trader.isDemo) && (
              <p className="text-[11px] text-on-surface-variant">
                Trader listings shown here are local demo examples because individual trader data is not provided by the current API.
              </p>
            )}
          </>
        )}
      </div>

      {reportTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setReportTarget(null);
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="report-trader-title" className="w-full max-w-[420px] rounded-[20px] border border-[#D49B35]/30 bg-white p-5 shadow-xl">
            <h2 id="report-trader-title" className="font-headline text-lg font-semibold text-primary">Report this trader listing?</h2>
            <p className="mt-2 text-sm leading-5 text-on-surface-variant">
              Flag {reportTarget.name} · Shop #{reportTarget.shopNumber} for review. This demo report is saved only in this page and is not submitted to the server.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setReportTarget(null)} className="min-h-[40px] rounded-lg border border-primary/15 px-4 text-sm text-primary">Cancel</button>
              <button type="button" onClick={confirmTraderReport} disabled={reportedTraderIds.includes(reportTarget.id)} className="min-h-[40px] rounded-lg bg-[#8D4B0C] px-4 text-sm font-semibold text-white disabled:opacity-60">
                {reportedTraderIds.includes(reportTarget.id) ? 'Already reported' : 'Confirm report'}
              </button>
            </div>
          </section>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-[70] flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl bg-primary px-4 py-3 text-sm text-on-primary shadow-lg" role="status">
          <span>{toast}</span>
          <button type="button" onClick={dismissToast} aria-label="Dismiss" className="text-lg leading-none">×</button>
        </div>
      )}
    </MobileShell>
  );
}
