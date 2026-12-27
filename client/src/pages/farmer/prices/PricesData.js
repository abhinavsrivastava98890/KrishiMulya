export const cropMspReferences = {
  wheat: { rate: 2425, season: '2025-26' },
  rice: { rate: 2369, season: '2025-26' },
};

const demoPeerVoteCounts = {
  kanpur: 124,
  unnao: 98,
  etawah: 76,
  kannauj: 112,
  fatehpur: 85,
};

export function getPeerVoteCount(mandi) {
  return demoPeerVoteCounts[mandi.slug] || Math.max(12, Number(mandi.verifiedCount || 0) * 12);
}

const demoTraderProfiles = [
  {
    name: 'Sharma Agro Traders',
    shopNumber: '14',
    rating: 4.8,
    ratingCount: 42,
    grade: 'Grade A • Dry',
    trustTag: 'Sahi Taul',
    payment: 'Same-Day UPI/Cash',
    priceOffset: 50,
    confirmationsToday: 4,
    confirmationsKnown: true,
    isVerified: true,
    verificationKnown: true,
  },
  {
    name: 'Verma Krishi Kendra',
    shopNumber: '08',
    rating: 4.6,
    ratingCount: 31,
    grade: 'FAQ / Standard',
    trustTag: 'Accurate Weighing',
    payment: 'Bank / Cash',
    priceOffset: 0,
    confirmationsToday: 6,
    confirmationsKnown: true,
    isVerified: true,
    verificationKnown: true,
  },
  {
    name: 'Kisan Mart Trading',
    shopNumber: '22',
    rating: 3.9,
    ratingCount: 9,
    grade: 'Unverified Grade',
    trustTag: 'Payment After Delivery',
    payment: 'After Delivery',
    priceOffset: 0,
    confirmationsToday: 0,
    confirmationsKnown: true,
    isVerified: false,
    verificationKnown: true,
    baitRateMultiplier: 1.2,
  },
];

export function getTraderListings(mandi, cropSlug, baseRate, bestOffer) {
  if (bestOffer) {
    return [
      {
        id: `offer-${bestOffer.id}`,
        name: bestOffer.buyerName,
        shopNumber: String(mandi.mandiId).replace(/\D/g, '').slice(-2).padStart(2, '0'),
        rating: 4.8,
        ratingCount: Math.max(1, mandi.verifiedCount || 1),
        grade: 'Grade A • Dry',
        trustTag: 'Sahi Taul',
        payment: bestOffer.notes?.toLowerCase().includes('upi') ? 'Same-Day UPI/Cash' : 'Bank / Cash',
        rate: Math.round(bestOffer.offerPricePerQ),
        confirmationsToday: 0,
        confirmationsKnown: false,
        isVerified: false,
        verificationKnown: false,
        phone: bestOffer.contactPhone || '',
        isDemo: false,
      },
    ];
  }

  const average = Math.round(baseRate);

  return demoTraderProfiles.map((profile, index) => {
    const rate = profile.baitRateMultiplier
      ? Math.round(average * profile.baitRateMultiplier)
      : average + profile.priceOffset;
    return {
      ...profile,
      id: `demo-${mandi.mandiId}-${cropSlug}-${index}`,
      rate,
      phone: '',
      isDemo: true,
    };
  });
}

export function makeIllustrativeTrend(baseRate, timeframe) {
  const pointCounts = { '7D': 7, '1M': 10, '3M': 12, '6M': 12 };
  const pointCount = pointCounts[timeframe] || 7;
  const end = new Date();
  const monthFormat = new Intl.DateTimeFormat('en-IN', { month: 'short' });

  return Array.from({ length: pointCount }, (_, index) => {
    const progress = pointCount <= 1 ? 1 : index / (pointCount - 1);
    const date = new Date(end);
    if (timeframe === '7D') {
      date.setDate(end.getDate() - (pointCount - 1 - index));
    } else {
      date.setMonth(end.getMonth() - Math.round((pointCount - 1 - index) * (timeframe === '1M' ? 0.1 : timeframe === '3M' ? 0.25 : 0.5)));
    }

    const wave = Math.sin((index / Math.max(pointCount - 1, 1)) * Math.PI * 2) * 0.018;
    const drift = (progress - 0.5) * 0.012;
    const rate = Math.round(baseRate * (1 + wave + drift));
    const label =
      timeframe === '7D'
        ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(date)
        : monthFormat.format(date);
    return { label, rate };
  });
}
