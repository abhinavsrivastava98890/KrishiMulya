import { apiRequest } from '../../../api/client';

const cropAliases = { paddy: 'rice', dhaan: 'rice' };

function normalizedCrop(crop) {
  const slug = String(crop || 'wheat').toLowerCase();
  return cropAliases[slug] || slug;
}

function applyFiltersAndSort(traders, filters) {
  let visible = traders;
  if (filters.grade && filters.grade !== 'all') {
    visible = visible.filter((trader) =>
      filters.grade === 'FAQ' ? trader.gradeCode !== 'A' : trader.gradeCode === filters.grade
    );
  }
  if (filters.payment && filters.payment !== 'all') {
    visible = visible.filter((trader) => {
      if (filters.payment === 'upi') return /upi|same-day/i.test(trader.payment);
      return /bank|cash/i.test(trader.payment);
    });
  }
  if (filters.verifiedOnly) visible = visible.filter((trader) => trader.isVerified);

  return [...visible].sort((a, b) => {
    if (filters.sort === 'highestRated') return (b.rating || b.trustScore || 0) - (a.rating || a.trustScore || 0);
    if (filters.sort === 'mostConfirmed') return b.confirmationsToday - a.confirmationsToday;
    return b.rate - a.rate;
  });
}

export async function getMandiTraders({
  mandiId,
  crop,
  grade = 'all',
  payment = 'all',
  verifiedOnly = false,
  sort = 'highestRate',
}) {
  const filters = { grade, payment, verifiedOnly, sort };
  const params = new URLSearchParams({
    crop: normalizedCrop(crop),
    grade,
    payment,
    verifiedOnly: String(verifiedOnly),
    sort,
  });

  const result = await apiRequest(`/api/mandis/${encodeURIComponent(mandiId)}/traders?${params}`);
  return {
    ...result,
    traders: applyFiltersAndSort(result?.traders || [], filters),
    source: 'api',
  };
}

export async function submitTraderReport({ trader, mandiId, reason, details }) {
  if (!trader?.traderId) {
    throw new Error('This buyer offer is not linked to a registered trader account.');
  }
  const result = await apiRequest(`/api/traders/${encodeURIComponent(trader.traderId)}/report`, {
    method: 'POST',
    body: { reason, details, mandiId },
  });
  return { source: 'api', message: result.message || 'Trader report submitted for review.' };
}
