import { apiRequest } from '../../../api/client';

const seasonalMsp = {
  wheat: { rate: 2425, season: '2025-26' },
  rice: { rate: 2369, season: '2025-26' },
  mustard: { rate: 5950, season: '2025-26' },
};

const cropAliases = { paddy: 'rice', dhaan: 'rice' };

const mandiFixtures = {
  lucknow: {
    name: 'Lucknow Mandi',
    district: 'Lucknow',
    rates: { wheat: 2480, rice: 3900, mustard: 5820, potato: 1450, onion: 2220 },
    reports: 420,
  },
  unnao: {
    name: 'Unnao Mandi',
    district: 'Unnao',
    rates: { wheat: 2550, rice: 3860, mustard: 5760, potato: 1490, onion: 2180 },
    reports: 98,
  },
  barabanki: {
    name: 'Barabanki Mandi',
    district: 'Barabanki',
    rates: { wheat: 2490, rice: 3930, mustard: 5880, potato: 1420, onion: 2250 },
    reports: 76,
  },
  kanpur: {
    name: 'Kanpur Mandi',
    district: 'Kanpur Nagar',
    rates: { wheat: 2480, rice: 3850, mustard: 5790, potato: 1400, onion: 2150 },
    reports: 124,
  },
  etawah: {
    name: 'Etawah Mandi',
    district: 'Etawah',
    rates: { wheat: 2600, rice: 3910, mustard: 5860, potato: 1420, onion: 2240 },
    reports: 65,
  },
  kannauj: {
    name: 'Kannauj Mandi',
    district: 'Kannauj',
    rates: { wheat: 2495, rice: 3740, mustard: 5810, potato: 1520, onion: 2080 },
    reports: 58,
  },
  fatehpur: {
    name: 'Fatehpur Mandi',
    district: 'Fatehpur',
    rates: { wheat: 2475, rice: 3800, mustard: 5740, potato: 1360, onion: 2150 },
    reports: 49,
  },
};

const traderTemplates = [
  {
    id: 'sharma-agro',
    name: 'Sharma Agro Traders',
    shopNumber: '14',
    rating: 4.8,
    reviewCount: 42,
    grade: 'Grade A • Dry',
    gradeCode: 'A',
    trustTag: 'Sahi Taul (Accurate Weight)',
    payment: 'Same-Day / UPI',
    offset: 50,
    confirmationsToday: 4,
    isVerified: true,
  },
  {
    id: 'verma-kendra',
    name: 'Verma Krishi Kendra',
    shopNumber: '08',
    rating: 4.6,
    reviewCount: 31,
    grade: 'FAQ / Standard',
    gradeCode: 'FAQ',
    trustTag: 'Accurate Weighing',
    payment: 'Bank / Cash',
    offset: 0,
    confirmationsToday: 6,
    isVerified: true,
  },
  {
    id: 'kisan-mart',
    name: 'Kisan Mart Trading',
    shopNumber: '22',
    rating: 3.9,
    reviewCount: 9,
    grade: 'Unverified Grade',
    gradeCode: 'FAQ',
    trustTag: 'Payment After Delivery',
    payment: 'After Delivery',
    multiplier: 1.2,
    confirmationsToday: 0,
    isVerified: false,
  },
];

function normalizedCrop(crop) {
  const slug = String(crop || 'wheat').toLowerCase();
  return cropAliases[slug] || slug;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

function identifyMandi(mandiId, fallbackMandi, apiMandi) {
  const slug = fallbackMandi?.slug || apiMandi?.slug || String(mandiId).replace(/^mandi-/, '').toLowerCase();
  const key = Object.keys(mandiFixtures).find((candidate) => slug.includes(candidate));
  if (!key && !fallbackMandi && !apiMandi) {
    throw new Error('This mandi needs a live connection before its detail page can load.');
  }
  const fixture = mandiFixtures[key || 'kanpur'];
  return {
    id: fallbackMandi?.mandiId || fallbackMandi?.id || apiMandi?.id || mandiId,
    slug: key,
    name: fallbackMandi?.name || apiMandi?.name || fixture.name,
    district: fallbackMandi?.district || apiMandi?.district || fixture.district,
    lat: fallbackMandi?.lat || apiMandi?.lat,
    lng: fallbackMandi?.lng || apiMandi?.lng,
    reports: fixture.reports,
    rates: fixture.rates,
  };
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

function createMockDetail(mandiId, cropInput, filters, fallbackMandi, apiMandi) {
  const crop = normalizedCrop(cropInput);
  const mandi = identifyMandi(mandiId, fallbackMandi, apiMandi);
  const fallbackRate =
    fallbackMandi?.crop?.slug === crop ? Number(fallbackMandi.displayPrice) : 0;
  const baseRate = fallbackRate || mandi.rates[crop] || mandi.rates.wheat;
  const traders = traderTemplates.map((template) => ({
    ...template,
    id: `${mandi.slug}-${crop}-${template.id}`,
    traderId: null,
    phone: '',
    rate: template.multiplier
      ? Math.round(baseRate * template.multiplier)
      : baseRate + template.offset,
    isDemo: true,
    confirmationsKnown: true,
  }));
  const modalRate = median(traders.map((trader) => trader.rate));
  const decoratedTraders = traders.map((trader) => {
    const diffPercent = modalRate ? ((trader.rate - modalRate) / modalRate) * 100 : 0;
    return {
      ...trader,
      diffPercent,
      isBaitWarning: diffPercent > 10 && trader.confirmationsToday === 0,
    };
  });
  const msp = seasonalMsp[crop] || null;

  return {
    source: 'mock',
    sourceMessage: 'Demo trader listings are shown because live trader data is empty or currently unavailable for this mandi and crop.',
    mandi,
    crop: { slug: crop, nameEn: crop === 'rice' ? 'Paddy (Dhaan)' : crop[0].toUpperCase() + crop.slice(1) },
    traders: applyFiltersAndSort(decoratedTraders, filters),
    summary: {
      modalRate,
      minRate: Math.min(...traders.map((trader) => trader.rate)),
      maxRate: Math.max(...traders.map((trader) => trader.rate)),
      msp,
      officialAverage:
        (fallbackMandi?.crop?.slug === crop ? Number(fallbackMandi.officialPrice) : 0) ||
        baseRate - 100,
      totalReportsToday: mandi.reports,
      activeCount: traders.length,
      latestUpdatedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    },
  };
}

export async function getMandiTraders({
  mandiId,
  crop,
  grade = 'all',
  payment = 'all',
  verifiedOnly = false,
  sort = 'highestRate',
  fallbackMandi = null,
}) {
  const filters = { grade, payment, verifiedOnly, sort };
  const params = new URLSearchParams({
    crop: normalizedCrop(crop),
    grade,
    payment,
    verifiedOnly: String(verifiedOnly),
    sort,
  });

  try {
    const result = await apiRequest(`/api/mandis/${encodeURIComponent(mandiId)}/traders?${params}`);
    if (
      Array.isArray(result?.traders) &&
      (result.traders.length > 0 || Number(result.summary?.activeCount || 0) > 0)
    ) {
      return {
        ...result,
        traders: applyFiltersAndSort(result.traders, filters),
        source: 'api',
      };
    }
    return createMockDetail(mandiId, crop, filters, fallbackMandi, result?.mandi);
  } catch (error) {
    if (error.status === 401 || error.status === 403) throw error;
    return createMockDetail(mandiId, crop, filters, fallbackMandi);
  }
}

export async function submitTraderReport({ trader, mandiId, reason, details }) {
  if (trader.isDemo || !trader.traderId) {
    return {
      source: 'mock',
      message: 'Demo report confirmed locally. It was not sent to the server.',
    };
  }

  try {
    const result = await apiRequest(`/api/traders/${encodeURIComponent(trader.traderId)}/report`, {
      method: 'POST',
      body: { reason, details, mandiId },
    });
    return { source: 'api', message: result.message || 'Trader report submitted for review.' };
  } catch (error) {
    if (error.status === 400 || error.status === 401 || error.status === 403) throw error;
    return {
      source: 'mock',
      message: 'Report could not reach the server. It was not submitted; please try again later.',
    };
  }
}
