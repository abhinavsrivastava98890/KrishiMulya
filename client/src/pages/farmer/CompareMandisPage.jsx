import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MandiMapView } from '../../components/features/MandiMapView';
import { MobileShell } from '../../components/layout/MobileShell';
import { Icon } from '../../components/ui/Icon';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR, formatSignedINR } from '../../utils/format';
import { localizeMandiName } from '../../utils/i18n';
import { cropMspReferences, getPeerVoteCount } from './prices/PricesData';
import { PriceTrendChart } from './prices/PriceTrendChart';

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
    <article className="soft-surface-card min-w-0 rounded-[18px] p-2 sm:p-4">
      <div className="flex flex-col items-start gap-1 sm:flex-row sm:gap-2.5">
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-xl sm:h-9 sm:w-9 ${gold ? 'bg-[#D49B35]/15 text-[#A87519]' : 'bg-sprout text-leaf'}`}>
          <Icon name={icon} className="text-[16px] sm:text-[19px]" />
        </span>
        <div className="min-w-0">
          <p className="font-label text-[10px] font-semibold leading-tight text-primary sm:text-[12px] md:text-sm md:font-bold">{title}</p>
          <p className="mt-1 break-words font-display text-[14px] font-semibold leading-tight text-primary tabular-nums sm:text-[25px]">
            {value}
          </p>
        </div>
      </div>
      {pill && (
        <span className={`mt-2 inline-flex max-w-full rounded-full px-2 py-1 text-[9px] font-semibold sm:px-2.5 sm:text-[10px] ${gold ? 'bg-[#D49B35]/15 text-[#895D12]' : 'bg-sprout text-leaf'}`}>
          {pill}
        </span>
      )}
      {detail && <p className="mt-1.5 text-[10px] leading-4 text-on-surface-variant sm:text-[11px]">{detail}</p>}
    </article>
  );
}

function HeaderBreadcrumb({ translations }) {
  return (
    <div className="mb-2 inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-primary/10 bg-white/80 px-3 py-1.5 text-[11px] text-on-surface-variant shadow-card-soft">
      <Icon name="eco" className="text-[14px] text-leaf" />
      <span>{translations.breadcrumbHome}</span>
      <Icon name="chevron_right" className="text-[14px]" />
      <span className="font-medium text-primary">{translations.breadcrumbPrices}</span>
    </div>
  );
}

export function CompareMandisPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { lang, t } = useLanguage();
  const tx = t.pricesPage;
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
  const [demands, setDemands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cropsError, setCropsError] = useState('');
  const [marketError, setMarketError] = useState('');
  const [mapVisible, setMapVisible] = useState(false);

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

    apiRequest(`/api/demands?crop=${encodeURIComponent(activeFilters.crop)}`)
      .then((response) => {
        if (active) setDemands(response.demands || []);
      })
      .catch(() => {
        if (active) setDemands([]);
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
  const fixedMsp = cropMspReferences[activeFilters.crop]?.rate || 0;
  const benchmarkRate = fixedMsp || (
    filteredMandis.length
      ? Math.round(filteredMandis.reduce((sum, mandi) => sum + Number(mandi.officialPrice || 0), 0) / filteredMandis.length)
      : 0
  );
  const benchmarkTitle = fixedMsp ? tx.officialGovMsp : tx.officialAgmarknetAvg;
  const benchmarkPill = fixedMsp ? tx.govGuaranteedPrice : tx.marketBenchmark;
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
    const mandiId = mandi.mandiId || mandi.id;
    navigate(`/prices/${encodeURIComponent(mandiId)}?crop=${encodeURIComponent(activeFilters.crop)}`, {
      state: { mandi },
    });
  };

  return (
    <MobileShell wide>
      <div className="flex flex-col gap-4 lg:gap-5">
        <header>
          <HeaderBreadcrumb translations={tx} />
          <h1 className="font-headline text-[25px] font-semibold leading-tight text-primary sm:text-[30px]">
            {tx.title}
          </h1>
          <p className="mt-1 font-body text-[13px] text-on-surface-variant">
            {tx.subtitle}
          </p>
        </header>

        {cropsError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{cropsError}</p>}
        {marketError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{marketError}</p>}

        <>
            <section className="soft-surface-card rounded-[18px] p-3 sm:p-4 lg:px-7 lg:py-5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(210px,1.8fr)_repeat(3,minmax(145px,1fr))_auto] lg:items-center lg:gap-3">
                <label className="flex min-h-12 min-w-0 items-center gap-2 rounded-[11px] border border-primary/15 bg-white px-3 transition focus-within:border-leaf focus-within:ring-2 focus-within:ring-leaf/15 sm:col-span-2 lg:col-span-1">
                  <Icon name="search" className="shrink-0 text-[18px] text-on-surface-variant" />
                  <input
                    type="search"
                    aria-label={tx.searchLabel}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={tx.search}
                    className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[14px] text-primary placeholder:text-on-surface-variant focus:ring-0"
                  />
                </label>

                <label className="flex min-h-12 min-w-0 items-center gap-2 rounded-[11px] border border-primary/15 bg-white px-3 transition focus-within:border-leaf focus-within:ring-2 focus-within:ring-leaf/15">
                  <span className="shrink-0 text-[13px] text-on-surface-variant">{tx.crop}:</span>
                  <span className="relative min-w-0 flex-1">
                    <select
                      aria-label={tx.crop}
                      value={cropSlug}
                      onChange={(event) => updateCrop(event.target.value)}
                      className="w-full appearance-none border-0 bg-transparent p-0 pr-6 text-[13px] font-medium text-primary focus:ring-0"
                    >
                      {crops.map((item) => (
                        <option key={item.slug} value={item.slug}>
                          {cropName(item, lang)}
                          {item.slug === 'rice'
                            ? ''
                            : ` (${lang === 'hi' ? item.name_en : item.name_hi})`}
                        </option>
                      ))}
                    </select>
                    <Icon name="expand_more" className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant" />
                  </span>
                </label>

                <label className="flex min-h-12 min-w-0 items-center gap-2 rounded-[11px] border border-primary/15 bg-white px-3 transition focus-within:border-leaf focus-within:ring-2 focus-within:ring-leaf/15">
                  <Icon name="location_on" className="shrink-0 text-[17px] text-on-surface-variant" />
                  <span className="shrink-0 text-[13px] text-on-surface-variant">{tx.state}:</span>
                  <span className="relative min-w-0 flex-1">
                    <select
                      aria-label={tx.state}
                      value={draftState}
                      onChange={(event) => {
                        setDraftState(event.target.value);
                        setDraftDistrict('all');
                      }}
                      className="w-full appearance-none border-0 bg-transparent p-0 pr-6 text-[13px] font-medium text-primary focus:ring-0"
                    >
                      <option value="all">{tx.allStates}</option>
                      {(availableStates.length ? availableStates : ['Uttar Pradesh']).map((state) => (
                        <option key={state} value={state}>{state}</option>
                      ))}
                    </select>
                    <Icon name="expand_more" className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant" />
                  </span>
                </label>

                <label className="flex min-h-12 min-w-0 items-center gap-2 rounded-[11px] border border-primary/15 bg-white px-3 transition focus-within:border-leaf focus-within:ring-2 focus-within:ring-leaf/15">
                  <Icon name="location_on" className="shrink-0 text-[17px] text-on-surface-variant" />
                  <span className="shrink-0 text-[13px] text-on-surface-variant">{tx.district}:</span>
                  <span className="relative min-w-0 flex-1">
                    <select
                      aria-label={tx.district}
                      value={draftDistrict}
                      onChange={(event) => setDraftDistrict(event.target.value)}
                      className="w-full appearance-none border-0 bg-transparent p-0 pr-6 text-[13px] font-medium text-primary focus:ring-0"
                    >
                      <option value="all">{tx.allNearby}</option>
                      {availableDistricts.map((district) => <option key={district} value={district}>{district}</option>)}
                    </select>
                    <Icon name="expand_more" className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant" />
                  </span>
                </label>

                <button
                  type="button"
                  onClick={applyFilters}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[11px] bg-primary px-5 text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf sm:col-span-2 lg:col-span-1"
                >
                  <Icon name="search" className="text-[17px]" />
                  {tx.compare}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                <span className="mr-1 text-on-surface-variant">{tx.popular}:</span>
                {popularCropSlugs.filter((slug) => crops.some((item) => item.slug === slug)).map((slug, index, availableSlugs) => {
                  const item = crops.find((candidate) => candidate.slug === slug);
                  return (
                    <span key={slug} className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={cropSlug === slug}
                        onClick={() => {
                          updateCrop(slug, true);
                          setActiveFilters((previous) => ({ ...previous, crop: slug }));
                        }}
                        className={`rounded px-0.5 py-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf ${cropSlug === slug ? 'font-semibold text-primary' : 'text-on-surface-variant hover:text-primary'}`}
                      >
                        {cropName(item, lang)}
                      </button>
                      {index < availableSlugs.length - 1 && <span aria-hidden="true" className="text-on-surface-variant/70">•</span>}
                    </span>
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
                <section className="grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
                  <SummaryCard
                    title={tx.highestRate}
                    icon="trending_up"
                    value={`${formatINR(highestMandi?.displayPrice || 0)} /q`}
                    detail={highestMandi ? localizeMandiName(highestMandi, lang) : tx.noMatchingMandis}
                    pill={benchmarkRate ? `${formatSignedINR((highestMandi?.displayPrice || 0) - benchmarkRate)} ${tx.vs} ${fixedMsp ? 'MSP' : tx.benchmark}` : null}
                  />
                  <SummaryCard
                    title={tx.avgCommunityRate}
                    icon="grass"
                    value={`${formatINR(averageRate)} /q`}
                    detail={tx.basedOnReports.replace('{count}', String(reportCount))}
                    pill={benchmarkRate ? `${formatSignedINR(averageRate - benchmarkRate)} ${tx.vs} ${fixedMsp ? 'MSP' : tx.benchmark}` : null}
                  />
                  <SummaryCard
                    title={benchmarkTitle}
                    icon="workspace_premium"
                    value={`${formatINR(benchmarkRate)} /q`}
                    detail={`${fixedMsp ? tx.govtMsp : tx.agmarknet} • ${selectedCropName} (${mspSeason})`}
                    pill={benchmarkPill}
                    gold
                  />
                </section>

                <section className="soft-surface-card overflow-hidden rounded-[20px]">
                  <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between md:p-5">
                    <div>
                      <h2 className="font-headline text-[17px] font-semibold text-primary md:text-2xl">{tx.liveComparison}</h2>
                      <p className="text-[11px] text-on-surface-variant md:mt-1 md:text-base">
                        {tx.mandisFound.replace('{count}', String(filteredMandis.length)).replace('{crop}', selectedCropName)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => downloadMandiCsv(filteredMandis, selectedCropName, benchmarkRate)}
                        disabled={!filteredMandis.length}
                        className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-primary/15 px-3 text-[11px] font-medium text-primary disabled:cursor-not-allowed disabled:opacity-50 md:min-h-[46px] md:gap-2 md:px-5 md:text-base"
                      >
                        <Icon name="download" className="text-[15px] md:text-base" />
                        {tx.exportCsv}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapVisible((previous) => !previous)}
                        className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border px-3 text-[11px] font-medium md:min-h-[46px] md:gap-2 md:px-5 md:text-base ${mapVisible ? 'border-primary bg-primary text-on-primary' : 'border-primary/15 text-primary'}`}
                      >
                        <Icon name="map" className="text-[15px] md:text-base" />
                        {mapVisible ? tx.hideMap : tx.viewMap}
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
                    <>
                      <div className="space-y-2 px-4 pb-2 sm:hidden">
                        {filteredMandis.map((mandi) => {
                          const rate = mandi.communityPrice || mandi.displayPrice;
                          const difference = rate - benchmarkRate;
                          return (
                            <article key={mandi.mandiId} className="rounded-xl border border-primary/10 bg-white p-3">
                              <div className="flex items-start justify-between gap-2">
                                <p className="min-w-0 flex-1 text-[12px] font-semibold text-primary">
                                  {localizeMandiName(mandi, lang)}
                                  <span className="px-1.5 font-normal text-on-surface-variant">· {mandi.distanceKm} km</span>
                                </p>
                                <span className="shrink-0 rounded-full bg-[#D7F2E8] px-2.5 py-1 text-[10px] font-semibold leading-none text-[#16845D]">
                                  {mandi.distanceKm} km
                                </span>
                              </div>
                              <p className="mt-1 font-display text-[20px] font-bold leading-tight text-on-surface tabular-nums">
                                {formatINR(rate)} <span className="text-[13px] font-medium">/ q</span>
                              </p>
                              <p className={`mt-0.5 text-[10px] font-semibold ${difference >= 0 ? 'text-leaf' : 'text-red-700'}`}>
                                {difference >= 0 ? '▲' : '▼'} {formatSignedINR(difference)} {tx.vs} {fixedMsp ? 'MSP' : tx.benchmark}
                              </p>
                              <div className="mt-1.5 flex items-center justify-between gap-2">
                                <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-sprout px-2 py-1 text-[9px] font-medium text-primary">
                                  <Icon name="check_circle" className="shrink-0 text-[12px] text-leaf" />
                                  <span className="truncate">{tx.verified} · {getPeerVoteCount(mandi)} {tx.votes}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openTraderDetail(mandi)}
                                  className="shrink-0 whitespace-nowrap text-[10px] font-semibold text-primary hover:text-leaf"
                                >
                                  {tx.viewDetails} →
                                </button>
                              </div>
                            </article>
                          );
                        })}
                        {!filteredMandis.length && (
                          <p className="rounded-xl border border-primary/10 bg-white px-3 py-8 text-center text-sm text-on-surface-variant">
                            {tx.noMandisMatch}
                          </p>
                        )}
                      </div>
                      <div className="hidden overflow-x-auto px-4 pb-2 sm:block">
                        <table className="w-full min-w-[790px] border-collapse text-left">
                          <thead>
                            <tr className="border-y border-primary/[0.08] bg-surface-container-low text-[10px] font-medium text-on-surface-variant md:text-sm md:font-semibold">
                              {[tx.mandiName, tx.distance, tx.communityRate, tx.differenceVs.replace('{reference}', fixedMsp ? 'MSP' : tx.benchmark), tx.verificationStatus, tx.action].map((heading) => (
                                <th key={heading} className="px-3 py-2.5 md:px-5 md:py-4">{heading}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {filteredMandis.map((mandi) => {
                              const rate = mandi.communityPrice || mandi.displayPrice;
                              const difference = rate - benchmarkRate;
                              return (
                                <tr key={mandi.mandiId} className="border-b border-primary/[0.06] text-[11px] text-on-surface md:text-base">
                                  <td className="px-3 py-3 font-semibold text-primary md:px-5 md:py-5">{localizeMandiName(mandi, lang)}</td>
                                  <td className="px-3 py-3 md:px-5 md:py-5">{mandi.distanceKm} km</td>
                                  <td className="px-3 py-3 font-semibold tabular-nums md:px-5 md:py-5">{formatINR(rate)} /q</td>
                                  <td className={`px-3 py-3 font-semibold tabular-nums md:px-5 md:py-5 ${difference >= 0 ? 'text-leaf' : 'text-red-700'}`}>
                                    {difference >= 0 ? '▲' : '▼'} {formatSignedINR(difference)} {tx.vs} {fixedMsp ? 'MSP' : tx.benchmark}
                                  </td>
                                  <td className="px-3 py-3 md:px-5 md:py-5">
                                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-sprout px-2.5 py-1 text-[10px] text-primary md:gap-1.5 md:px-3 md:py-2 md:text-sm">
                                      <Icon name="check_circle" className="text-[13px] text-leaf md:text-base" />
                                      {tx.verified} · {getPeerVoteCount(mandi)} {tx.votes}
                                    </span>
                                  </td>
                                  <td className="px-3 py-3 md:px-5 md:py-5">
                                    <button type="button" onClick={() => openTraderDetail(mandi)} className="whitespace-nowrap font-semibold text-primary hover:text-leaf md:text-base">
                                      {tx.viewDetails} →
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                            {!filteredMandis.length && (
                              <tr><td colSpan="6" className="px-3 py-8 text-center text-sm text-on-surface-variant">{tx.noMandisMatch}</td></tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}

                  <div className="m-4 mt-2 rounded-lg border border-leaf/15 bg-sprout/60 px-3 py-2 text-[11px] leading-4 text-primary md:m-5 md:mt-2 md:px-5 md:py-4 md:text-base md:leading-7">
                    <Icon name="lock" className="mr-1 align-middle text-[14px] text-leaf md:mr-1.5 md:text-base" />
                    <strong>{tx.decentralizedConsensus}</strong> {tx.consensusDescription} {reportCount.toLocaleString('en-IN')} {tx.verifiedReportsAcrossMandis}
                  </div>
                </section>

                {/* Active Trader Demand Strip (from 4-Role Trader Desk) */}
                {demands.length > 0 && (
                  <section className="soft-surface-card rounded-[20px] p-4 sm:p-5">
                    <div className="mb-2.5 flex items-center gap-2">
                      <Icon name="campaign" className="text-[19px] text-leaf" />
                      <h2 className="font-headline text-[16px] font-semibold text-primary">
                        {tx.activeTraderDemand} — {selectedCropName}
                      </h2>
                    </div>
                    <div className="flex items-center gap-2.5 overflow-x-auto pb-0.5 no-scrollbar">
                      {demands.map((d) => (
                        <div
                          key={d.id}
                          className="shrink-0 rounded-xl border border-primary/10 bg-surface-container-low px-3.5 py-2.5 text-[12px]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-primary">{localizeMandiName(d.mandiName, lang)}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                d.urgency === 'high'
                                  ? 'bg-error-container text-on-error-container'
                                  : d.urgency === 'medium'
                                  ? 'bg-warning-container text-on-warning-container'
                                  : 'bg-sprout text-leaf'
                              }`}
                            >
                              {d.urgency}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11.5px] text-on-surface-variant tabular-nums">
                            {tx.need} {d.needed_qty_q}q · {tx.grade} {d.grade}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Shekhar's PriceTrendChart UI connected to live /api/prices/trends */}
                {filteredMandis.length > 0 && (
                  <PriceTrendChart
                    cropSlug={activeFilters.crop}
                    cropName={selectedCropName}
                    mandiSlug={highestMandi?.slug || filteredMandis[0]?.slug}
                    mandis={filteredMandis}
                    referenceRate={benchmarkRate}
                    referenceLabel={fixedMsp ? tx.govtMsp : tx.agmarknet}
                  />
                )}
              </>
            )}
        </>
      </div>
    </MobileShell>
  );
}
