import { apiRequest } from '../../api/client';

function formatCrop(crop, lang = 'en') {
  const nameEn = crop?.name_en || crop?.slug || 'Crop';
  const nameHi = crop?.name_hi || nameEn;
  if (lang === 'hi') return `${nameHi} (${nameEn})`;
  if (crop?.slug === 'rice') return 'Paddy (Dhaan)';
  if (crop?.slug === 'wheat') return 'Wheat (Gehu)';
  return nameEn;
}

function normalizeReport(report, crops, mandis, lang = 'en') {
  const crop = crops.find(
    (item) => item.slug === (report.cropSlug || report.crop_slug) || item.id === report.crop_id
  );
  const mandi = mandis.find(
    (item) => item.slug === (report.mandiSlug || report.mandi_slug) || item.id === report.mandi_id
  );
  const status = String(report.status || 'pending').toLowerCase();
  return {
    ...report,
    id: report.id,
    cropSlug: report.cropSlug || report.crop_slug || crop?.slug || '',
    cropName: report.cropName || report.crop_name || (crop ? formatCrop(crop, lang) : 'Crop'),
    mandiName: report.mandiName || report.mandi_name || mandi?.name || 'Mandi',
    traderShop: report.traderShop || report.location_label || '',
    pricePerQ: Number(report.pricePerQ ?? report.price_per_q ?? 0),
    createdAt: report.createdAt || report.created_at || new Date().toISOString(),
    peerVotes: Number(report.votes_count ?? report.peerVotes ?? 0),
    status,
    receiptUrl: report.receiptUrl || report.receipt_url || '',
    receiptAttached: Boolean(report.receiptAttached || report.receipt_name || report.receiptUrl),
    source: 'api',
  };
}

/**
 * Strictly live PostgreSQL loader for Shekhar's redesigned ReportPricePage UI.
 * Zero localStorage faking or hardcoded Lucknow/Barabanki fixtures.
 */
export async function loadReportDashboard(_userId, baseScore = 60, lang = 'en', { canAccessQueue = false } = {}) {
  const [cropsResult, mandisResult, reportsResult, queueResult] = await Promise.allSettled([
    apiRequest('/api/crops'),
    apiRequest('/api/mandis'),
    apiRequest('/api/reports/mine'),
    canAccessQueue
      ? apiRequest('/api/verifier/queue?status=pending')
      : Promise.resolve({ queue: [] }),
  ]);

  const crops = cropsResult.status === 'fulfilled' ? cropsResult.value.crops || [] : [];
  const mandis = mandisResult.status === 'fulfilled' ? mandisResult.value.mandis || [] : [];
  const apiReports = reportsResult.status === 'fulfilled' ? reportsResult.value.reports || [] : [];
  const queueItems = queueResult.status === 'fulfilled' ? queueResult.value.queue || [] : [];

  const reports = apiReports
    .map((report) => normalizeReport(report, crops, mandis, lang))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Nearby peer verification rows come straight from live consensus queue (empty if trust < 80 / ineligible)
  const nearbyReports = queueItems
    .filter((item) => item.canVote && !item.myVote)
    .map((item) => normalizeReport(item, crops, mandis, lang));

  const verifiedCount = reports.filter((r) => r.status === 'verified').length;
  const reviewedCount = reports.filter((r) => ['verified', 'flagged', 'rejected'].includes(r.status)).length;
  const accuracy = reviewedCount
    ? Math.round((verifiedCount / reviewedCount) * 100)
    : 100;

  const warnings = [];
  if (cropsResult.status === 'rejected') warnings.push(`Crop list failed: ${cropsResult.reason?.message}`);
  if (mandisResult.status === 'rejected') warnings.push(`Mandi list failed: ${mandisResult.reason?.message}`);
  if (reportsResult.status === 'rejected') warnings.push(`Recent reports failed: ${reportsResult.reason?.message}`);
  if (queueResult.status === 'rejected' && queueResult.reason?.status !== 403) {
    warnings.push(`Verifier queue failed: ${queueResult.reason?.message || 'Unexpected API error'}`);
  }

  return {
    crops,
    mandis,
    apiCropSlugs: crops.map((c) => c.slug),
    apiMandiSlugs: mandis.map((m) => m.slug),
    reports,
    nearbyReports,
    trustScore: Math.min(100, Math.max(0, Number(baseScore) || 60)),
    verifiedCount,
    accuracy,
    demoNearby: false,
    warnings,
  };
}

export async function loadCropReference(cropSlug) {
  if (!cropSlug) return { average: 0, official: 0, msp: null, source: 'live' };
  const params = new URLSearchParams({ crop: cropSlug, qty: '20', grade: 'A', sort: 'price' });
  const response = await apiRequest(`/api/prices/compare?${params.toString()}`);
  const mandis = response.mandis || [];
  const communityRates = mandis
    .map((mandi) => Number(mandi.communityPrice || mandi.displayPrice))
    .filter((rate) => rate > 0);
  const officialRates = mandis.map((mandi) => Number(mandi.officialPrice)).filter((rate) => rate > 0);
  const mspMap = { wheat: 2425, rice: 2369 };
  return {
    average: communityRates.length
      ? Math.round(communityRates.reduce((sum, rate) => sum + rate, 0) / communityRates.length)
      : 0,
    official: officialRates.length
      ? Math.round(officialRates.reduce((sum, rate) => sum + rate, 0) / officialRates.length)
      : 0,
    msp: mspMap[cropSlug] || null,
    source: 'live',
  };
}

export async function submitPriceReport({
  baseScore,
  crop,
  mandi,
  grade,
  pricePerQ,
  quantityQ,
  traderShop,
  gps,
  receiptFile,
}) {
  if (!crop?.slug || !mandi?.slug) {
    throw new Error('Please select a valid crop and mandi.');
  }

  const points = receiptFile ? 25 : 10;
  const formData = new FormData();
  formData.append('crop', crop.slug);
  formData.append('mandi', mandi.slug);
  formData.append('grade', grade);
  formData.append('pricePerQ', String(pricePerQ));
  formData.append('quantityQ', String(quantityQ));
  formData.append('locationLabel', gps?.label || traderShop || mandi.gate_label || mandi.name);
  if (traderShop) formData.append('traderShop', traderShop);
  if (gps?.lat !== null && gps?.lat !== undefined) formData.append('lat', String(gps.lat));
  if (gps?.lng !== null && gps?.lng !== undefined) formData.append('lng', String(gps.lng));
  if (receiptFile) formData.append('receipt', receiptFile);

  // Surface real server errors honestly (duplicate slip, invalid price, blocked user, etc.)
  const apiResponse = await apiRequest('/api/reports', {
    method: 'POST',
    body: formData,
    isFormData: true,
  });

  const report = normalizeReport(
    {
      ...apiResponse.report,
      cropSlug: crop.slug,
      cropName: formatCrop(crop),
      mandiName: mandi.name,
      traderShop: traderShop || apiResponse.report?.location_label || '',
      receiptAttached: Boolean(receiptFile),
    },
    [crop],
    [mandi]
  );

  // Trust points are only awarded by backend consensus after verification — never fake-bumped locally.
  return {
    report,
    trustScore: Math.min(100, Math.max(0, Number(baseScore) || 60)),
    points,
    mode: 'api',
    message: apiResponse?.message || 'Price report submitted for community consensus verification.',
    fallbackReason: null,
    storageError: '',
  };
}

export async function voteNearbyReport({ reportId, action, currentScore }) {
  const vote = action === 'dispute' || action === 'down' ? 'down' : 'up';
  const res = await apiRequest(`/api/reports/${encodeURIComponent(reportId)}/vote`, {
    method: 'POST',
    body: { vote },
  });
  return {
    trustScore: Number(currentScore) || 60,
    mode: 'api',
    resolved: Boolean(res.resolved),
    message: res.message || 'Vote recorded.',
    fallbackReason: null,
  };
}
