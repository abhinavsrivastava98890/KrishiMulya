import { apiRequest } from '../../api/client';

const STORAGE_PREFIX = 'krishimulya_report_page_v1';

const cropReferences = {
  wheat: { average: 2480, official: 2425, msp: 2425 },
  rice: { average: 3820, official: 3780, msp: 2369 },
  mustard: { average: 5650, official: 5680, msp: 5950 },
  potato: { average: 1450, official: 1440, msp: null },
  onion: { average: 2180, official: 2164, msp: null },
  tomato: { average: 1880, official: 1880, msp: null },
};

const fallbackCrops = [
  { id: 'crop-wheat', slug: 'wheat', name_en: 'Wheat', name_hi: 'गेहूँ' },
  { id: 'crop-rice', slug: 'rice', name_en: 'Rice', name_hi: 'चावल' },
  { id: 'crop-mustard', slug: 'mustard', name_en: 'Mustard', name_hi: 'सरसों' },
  { id: 'crop-potato', slug: 'potato', name_en: 'Potato', name_hi: 'आलू' },
  { id: 'crop-onion', slug: 'onion', name_en: 'Onion', name_hi: 'प्याज' },
  { id: 'crop-tomato', slug: 'tomato', name_en: 'Tomato', name_hi: 'टमाटर' },
];

const fallbackMandis = [
  { id: 'mandi-lucknow', slug: 'lucknow', name: 'Lucknow Mandi', district: 'Lucknow', state: 'Uttar Pradesh', lat: 26.8467, lng: 80.9462, gate_label: 'Lucknow Mandi' },
  { id: 'mandi-unnao', slug: 'unnao', name: 'Unnao Mandi', district: 'Unnao', state: 'Uttar Pradesh', lat: 26.5393, lng: 80.4878, gate_label: 'Unnao Naveen Mandi' },
  { id: 'mandi-barabanki', slug: 'barabanki', name: 'Barabanki Mandi', district: 'Barabanki', state: 'Uttar Pradesh', lat: 26.9262, lng: 81.1834, gate_label: 'Barabanki Mandi' },
  { id: 'mandi-kanpur', slug: 'kanpur', name: 'Kanpur Mandi', district: 'Kanpur Nagar', state: 'Uttar Pradesh', lat: 26.4499, lng: 80.3319, gate_label: 'Kanpur Mandi' },
];

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

const fallbackReports = [
  {
    id: 'demo-report-wheat',
    cropSlug: 'wheat',
    cropName: 'Wheat',
    mandiName: 'Lucknow Mandi',
    traderShop: 'Sharma Agro #14',
    pricePerQ: 2480,
    createdAt: daysAgo(0),
    peerVotes: 8,
    status: 'verified',
    source: 'demo',
  },
  {
    id: 'demo-report-rice',
    cropSlug: 'rice',
    cropName: 'Paddy',
    mandiName: 'Lucknow Mandi',
    traderShop: 'Verma Krishi #08',
    pricePerQ: 2210,
    createdAt: daysAgo(2),
    peerVotes: 2,
    status: 'pending',
    source: 'demo',
  },
  {
    id: 'demo-report-mustard',
    cropSlug: 'mustard',
    cropName: 'Mustard',
    mandiName: 'Lucknow Mandi',
    traderShop: 'Gupta & Sons #02',
    pricePerQ: 5620,
    createdAt: daysAgo(7),
    peerVotes: 12,
    status: 'verified',
    source: 'demo',
  },
];

const fallbackNearbyReports = [
  {
    id: 'nearby-paddy-lucknow',
    cropSlug: 'rice',
    cropName: 'Paddy (Dhaan)',
    mandiName: 'Lucknow Mandi',
    pricePerQ: 2210,
    status: 'pending',
    receiptAttached: true,
    source: 'demo',
  },
  {
    id: 'nearby-mustard-lucknow',
    cropSlug: 'mustard',
    cropName: 'Mustard (Sarso)',
    mandiName: 'Lucknow Mandi',
    pricePerQ: 5650,
    status: 'pending',
    receiptAttached: true,
    source: 'demo',
  },
];

function emptyLocalState() {
  return { trustScore: null, submissions: [], votes: [], storageError: '' };
}

function storageKey(userId) {
  return `${STORAGE_PREFIX}:${userId || 'farmer'}`;
}

function readLocalState(userId) {
  let stored;
  try {
    stored = localStorage.getItem(storageKey(userId));
  } catch {
    return { ...emptyLocalState(), storageError: 'Browser storage is unavailable; report progress may not persist after refresh.' };
  }
  if (!stored) return emptyLocalState();
  try {
    const parsed = JSON.parse(stored);
    return {
      trustScore: Number.isFinite(Number(parsed.trustScore)) ? Number(parsed.trustScore) : null,
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      votes: Array.isArray(parsed.votes) ? parsed.votes : [],
      storageError: '',
    };
  } catch {
    return { ...emptyLocalState(), storageError: 'Saved report data could not be read; using a fresh local report state.' };
  }
}

function writeLocalState(userId, state) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(state));
  } catch {
    throw new Error('Could not save report progress in browser storage.');
  }
}

function formatCrop(crop, lang = 'en') {
  const fallback = fallbackCrops.find((item) => item.slug === crop?.slug);
  const nameEn = crop?.name_en || fallback?.name_en || crop?.slug || 'Crop';
  const nameHi = crop?.name_hi || fallback?.name_hi || nameEn;
  if (lang === 'hi') return `${nameHi} (${nameEn})`;
  if (crop?.slug === 'rice') return 'Paddy (Dhaan)';
  if (crop?.slug === 'wheat') return 'Wheat (Gehu)';
  if (crop?.slug === 'mustard') return 'Mustard (Sarso)';
  return nameEn;
}

function normalizeReport(report, crops, mandis, lang = 'en') {
  const crop = crops.find((item) => item.slug === (report.cropSlug || report.crop_slug) || item.id === report.crop_id);
  const mandi = mandis.find((item) => item.slug === (report.mandiSlug || report.mandi_slug) || item.id === report.mandi_id);
  const status = String(report.status || 'pending').toLowerCase();
  return {
    ...report,
    id: report.id || `local-report-${Date.now()}`,
    cropSlug: report.cropSlug || report.crop_slug || crop?.slug || '',
    cropName: report.cropName || report.crop_name || (crop ? formatCrop(crop, lang) : 'Crop'),
    mandiName: report.mandiName || report.mandi_name || mandi?.name || 'Mandi',
    traderShop: report.traderShop || report.trader_shop || '',
    pricePerQ: Number(report.pricePerQ ?? report.price_per_q ?? 0),
    createdAt: report.createdAt || report.created_at || new Date().toISOString(),
    peerVotes: Number(report.peerVotes ?? report.peer_votes ?? (status === 'pending' ? 1 : 0)),
    status,
    receiptUrl: report.receiptUrl || report.receipt_url || '',
    receiptAttached: Boolean(report.receiptAttached || report.receipt_name || report.receiptUrl),
  };
}

function getScore(local, baseScore = 92) {
  return Math.min(100, Math.max(0, Number(baseScore) || 0, Number(local.trustScore) || 0));
}

export async function loadReportDashboard(userId, baseScore = 92, lang = 'en') {
  const local = readLocalState(userId);
  const results = await Promise.allSettled([
    apiRequest('/api/crops'),
    apiRequest('/api/mandis'),
    apiRequest('/api/reports/mine'),
  ]);
  const [cropsResult, mandisResult, reportsResult] = results;
  const cropsFromApi = cropsResult.status === 'fulfilled' ? cropsResult.value.crops || [] : [];
  const mandisFromApi = mandisResult.status === 'fulfilled' ? mandisResult.value.mandis || [] : [];
  const cropList = cropsFromApi.length
    ? [...cropsFromApi, ...fallbackCrops.filter((fallback) => !cropsFromApi.some((crop) => crop.slug === fallback.slug))]
    : fallbackCrops;
  const crops = [...cropList].sort((first, second) => {
    const firstPriority = fallbackCrops.findIndex((crop) => crop.slug === first.slug);
    const secondPriority = fallbackCrops.findIndex((crop) => crop.slug === second.slug);
    return (firstPriority < 0 ? fallbackCrops.length : firstPriority) -
      (secondPriority < 0 ? fallbackCrops.length : secondPriority);
  });
  const mandiList = mandisFromApi.length
    ? [...mandisFromApi, ...fallbackMandis.filter((fallback) => !mandisFromApi.some((mandi) => mandi.slug === fallback.slug))]
    : fallbackMandis;
  const mandiPriority = ['lucknow', 'unnao', 'barabanki', 'kanpur'];
  const mandis = [...mandiList].sort((first, second) => {
    const firstPriority = mandiPriority.indexOf(first.slug);
    const secondPriority = mandiPriority.indexOf(second.slug);
    return (firstPriority < 0 ? mandiPriority.length : firstPriority) -
      (secondPriority < 0 ? mandiPriority.length : secondPriority);
  });
  const apiReports = reportsResult.status === 'fulfilled' ? reportsResult.value.reports || [] : [];
  const localReports = local.submissions.map((report) => normalizeReport(report, crops, mandis, lang));
  const normalizedApiReports = apiReports.map((report) => normalizeReport(report, crops, mandis, lang));
  const reportsById = new Map();
  [...(normalizedApiReports.length ? normalizedApiReports : fallbackReports), ...localReports].forEach((report) => {
    reportsById.set(String(report.id), report);
  });
  const reports = [...reportsById.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const nearbyReports = fallbackNearbyReports
    .map((report) => normalizeReport(report, crops, mandis, lang))
    .filter((report) => !local.votes.some((vote) => vote.reportId === report.id));
  const verifiedCount = normalizedApiReports.length
    ? normalizedApiReports.filter((report) => report.status === 'verified').length
    : 18;
  const reviewedCount = normalizedApiReports.filter((report) => ['verified', 'flagged', 'rejected'].includes(report.status)).length;
  const accuracy = reviewedCount
    ? Math.round((normalizedApiReports.filter((report) => report.status === 'verified').length / reviewedCount) * 100)
    : 100;
  const warnings = [];
  if (cropsResult.status === 'rejected') warnings.push('Crop list is using sample data.');
  if (mandisResult.status === 'rejected') warnings.push('Mandi list is using sample data.');
  if (reportsResult.status === 'rejected') warnings.push('Recent reports are using saved/sample data.');
  if (local.storageError) warnings.push(local.storageError);

  return {
    crops,
    mandis,
    apiCropSlugs: cropsFromApi.map((crop) => crop.slug),
    apiMandiSlugs: mandisFromApi.map((mandi) => mandi.slug),
    reports,
    nearbyReports,
    trustScore: getScore(local, baseScore),
    verifiedCount,
    accuracy,
    demoNearby: true,
    warnings,
  };
}

export async function loadCropReference(cropSlug) {
  const fallback = cropReferences[cropSlug] || cropReferences.wheat;
  try {
    const params = new URLSearchParams({ crop: cropSlug, qty: '20', grade: 'A', sort: 'price' });
    const response = await apiRequest(`/api/prices/compare?${params.toString()}`);
    if (response.crop?.slug !== cropSlug) throw new Error('No live rates for this crop.');
    const mandis = response.mandis || [];
    const communityRates = mandis
      .map((mandi) => Number(mandi.communityPrice || mandi.displayPrice))
      .filter((rate) => rate > 0);
    const officialRates = mandis.map((mandi) => Number(mandi.officialPrice)).filter((rate) => rate > 0);
    return {
      average: communityRates.length
        ? Math.round(communityRates.reduce((sum, rate) => sum + rate, 0) / communityRates.length)
        : fallback.average,
      official: officialRates.length
        ? Math.round(officialRates.reduce((sum, rate) => sum + rate, 0) / officialRates.length)
        : fallback.official,
      msp: fallback.msp,
      source: 'live',
    };
  } catch {
    return { ...fallback, source: 'sample' };
  }
}

export async function submitPriceReport({
  userId,
  baseScore,
  currentScore,
  crop,
  mandi,
  grade,
  pricePerQ,
  quantityQ,
  traderShop,
  gps,
  receiptFile,
  apiCropSlugs,
  apiMandiSlugs,
}) {
  const local = readLocalState(userId);
  const points = receiptFile ? 25 : 10;
  const formData = new FormData();
  formData.append('crop', crop.slug);
  formData.append('mandi', mandi.slug);
  formData.append('grade', grade);
  formData.append('pricePerQ', String(pricePerQ));
  formData.append('quantityQ', String(quantityQ));
  formData.append('locationLabel', gps.label || mandi.gate_label || mandi.name);
  formData.append('traderShop', traderShop);
  if (gps.lat !== null) formData.append('lat', String(gps.lat));
  if (gps.lng !== null) formData.append('lng', String(gps.lng));
  if (receiptFile) formData.append('receipt', receiptFile);

  let apiResponse = null;
  let apiError = null;
  const supportedByApi = apiCropSlugs.includes(crop.slug) && apiMandiSlugs.includes(mandi.slug);
  if (supportedByApi) {
    try {
      apiResponse = await apiRequest('/api/reports', { method: 'POST', body: formData, isFormData: true });
    } catch (error) {
      apiError = error;
    }
  } else {
    apiError = new Error('The selected crop or mandi is not in the live catalog.');
  }

  const report = normalizeReport(
    apiResponse?.report
      ? {
          ...apiResponse.report,
          cropSlug: crop.slug,
          cropName: formatCrop(crop),
          mandiName: mandi.name,
          traderShop,
          peerVotes: 1,
          receiptAttached: Boolean(receiptFile),
        }
      : {
          id: `local-${Date.now()}`,
          cropSlug: crop.slug,
          cropName: formatCrop(crop),
          mandiName: mandi.name,
          traderShop,
          pricePerQ,
          quantityQ,
          grade,
          createdAt: new Date().toISOString(),
          peerVotes: 1,
          status: 'pending',
          receiptAttached: Boolean(receiptFile),
          source: 'local',
        },
    [crop],
    [mandi]
  );

  const nextScore = Math.min(100, Math.max(Number(baseScore) || 0, Number(currentScore) || 0) + points);
  const nextLocal = {
    trustScore: nextScore,
    submissions: [report, ...local.submissions.filter((item) => item.id !== report.id)].slice(0, 100),
    votes: local.votes,
    storageError: '',
  };
  let storageError = '';
  try {
    writeLocalState(userId, nextLocal);
  } catch (error) {
    if (!apiResponse) throw error;
    storageError = error.message;
  }

  return {
    report,
    trustScore: nextScore,
    points,
    mode: apiResponse ? 'api' : 'local',
    message: apiResponse?.message || null,
    fallbackReason: apiError?.message || null,
    storageError,
  };
}

export async function voteNearbyReport({ userId, reportId, action, currentScore }) {
  const local = readLocalState(userId);
  const nextScore = Math.min(100, Math.max(Number(currentScore) || 0, Number(local.trustScore) || 0) + 5);
  const nextLocal = {
    trustScore: nextScore,
    submissions: local.submissions,
    votes: [...local.votes.filter((vote) => vote.reportId !== reportId), { reportId, action, votedAt: new Date().toISOString() }],
    storageError: '',
  };
  writeLocalState(userId, nextLocal);
  return {
    trustScore: nextScore,
    mode: 'local',
    fallbackReason: 'Peer verification API is not available yet.',
  };
}
