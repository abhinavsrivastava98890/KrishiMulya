import { computeBlendedPrice, computeMandiTrustScore } from './trustEngine.js';

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function computeNetEconomics({
  pricePerQ,
  quantityQ,
  distanceKm,
  mandi,
  transportOverride = null,
  feesOverride = null,
}) {
  const grossSale = Math.round(Number(pricePerQ) * Number(quantityQ));

  const autoTransport = Math.max(
    Number(mandi.min_transport_fee || 0),
    Math.round(Number(distanceKm) * Number(mandi.transport_rate_per_km || 50))
  );
  const transportCost =
    transportOverride !== null ? Math.round(Number(transportOverride)) : autoTransport;

  const mandiFee = Math.round(grossSale * Number(mandi.mandi_fee_pct || 0.025));
  const handlingFee = Number(mandi.handling_fee_flat || 0);
  const labourFee = Math.round(Number(mandi.labour_per_quintal || 0) * Number(quantityQ));
  const autoFees = mandiFee + handlingFee + labourFee;
  const mandiFees = feesOverride !== null ? Math.round(Number(feesOverride)) : autoFees;

  const totalCosts = transportCost + mandiFees;
  const netEarnings = grossSale - totalCosts;

  return {
    grossSale,
    transportCost,
    mandiFees,
    mandiFeeBreakdown: { mandiFee, handlingFee, labourFee },
    totalCosts,
    netEarnings,
  };
}

/**
 * Core KrishiMulya Comparison & Recommendation Engine.
 * Combines Official Agmarknet rates, Verified Community Reports, Active Trader/FPO Offers,
 * Trust Scores, and Net Earnings after Transport & Mandi Fees.
 */
export function buildMandiComparisons({
  mandis,
  crop,
  grade = 'A',
  quantityQ = 20,
  officialPrices,
  reports,
  traderOffers,
  maxKm = null,
  sortBy = 'net_return',
  farmerLocation = null,
  selectedMandiSlug = null,
  transportOverride = null,
  feesOverride = null,
}) {
  const gradeFactors = { A: 1.0, B: 0.94, C: 0.87 };

  const items = mandis.map((mandi) => {
    const distanceKm =
      farmerLocation?.lat && farmerLocation?.lng
        ? Math.max(1, haversineKm(farmerLocation.lat, farmerLocation.lng, mandi.lat, mandi.lng))
        : Number(mandi.default_distance_km);

    // Exact grade official price, or derived from Grade A if B/C missing
    let officialRow = officialPrices.find(
      (p) => p.mandi_id === mandi.id && p.crop_id === crop.id && p.grade === grade
    );
    let officialPrice = officialRow ? Number(officialRow.price_per_q) : 0;
    if (!officialPrice) {
      const gradeA = officialPrices.find(
        (p) => p.mandi_id === mandi.id && p.crop_id === crop.id && p.grade === 'A'
      );
      if (gradeA) {
        officialPrice = Math.round(Number(gradeA.price_per_q) * (gradeFactors[grade] || 1));
      }
    }

    const mandiCropReports = reports.filter(
      (r) =>
        r.mandi_id === mandi.id &&
        r.crop_id === crop.id &&
        (r.grade === grade || grade !== 'A')
    );

    // Match exact grade first; fall back to Grade A scaled when demoing B/C
    let verifiedReports = mandiCropReports.filter(
      (r) => r.status === 'verified' && r.grade === grade
    );
    if (verifiedReports.length === 0 && grade !== 'A') {
      verifiedReports = reports
        .filter((r) => r.mandi_id === mandi.id && r.crop_id === crop.id && r.status === 'verified' && r.grade === 'A')
        .map((r) => ({
          ...r,
          price_per_q: Math.round(Number(r.price_per_q) * (gradeFactors[grade] || 1)),
        }));
    }

    const flaggedCount = reports.filter(
      (r) => r.mandi_id === mandi.id && r.crop_id === crop.id && r.status === 'flagged'
    ).length;

    const blend = computeBlendedPrice({ officialPrice, verifiedReports });

    // Best active Trader/FPO offer matching crop, grade, AND quantity bounds
    const qtyNum = Number(quantityQ) || 0;
    const eligibleOffers = traderOffers
      .filter(
        (o) =>
          o.is_active &&
          o.mandi_id === mandi.id &&
          o.crop_id === crop.id &&
          o.grade === grade &&
          qtyNum >= Number(o.min_qty_q || 0) &&
          qtyNum <= Number(o.max_qty_q || Infinity)
      )
      .sort((a, b) => Number(b.offer_price_per_q) - Number(a.offer_price_per_q));

    const bestOffer = eligibleOffers[0] || null;

    // Prefer verified community price for display when available
    const pricingRate =
      blend.communityPrice !== null ? blend.communityPrice : blend.effectivePrice;

    const trustScore = computeMandiTrustScore({
      officialPrice,
      communityPrice: blend.communityPrice,
      verifiedCount: blend.verifiedCount,
      receiptVerifiedCount: blend.receiptVerifiedCount,
      consensusVerifiedCount: blend.consensusVerifiedCount || 0,
      totalVotesCount: blend.totalVotesCount || 0,
      flaggedCount,
      latestUpdatedAt: blend.latestUpdatedAt,
    });

    const isOverriddenMandi = selectedMandiSlug && mandi.slug === selectedMandiSlug;
    const economics = computeNetEconomics({
      pricePerQ: pricingRate,
      quantityQ,
      distanceKm,
      mandi,
      transportOverride: isOverriddenMandi ? transportOverride : null,
      feesOverride: isOverriddenMandi ? feesOverride : null,
    });

    return {
      mandiId: mandi.id,
      slug: mandi.slug,
      name: mandi.name,
      district: mandi.district,
      state: mandi.state,
      gateLabel: mandi.gate_label,
      lat: Number(mandi.lat),
      lng: Number(mandi.lng),
      distanceKm,
      crop: {
        id: crop.id,
        slug: crop.slug,
        nameEn: crop.name_en,
        nameHi: crop.name_hi,
        defaultVariety: crop.default_variety,
        iconUrl: crop.icon_url,
      },
      grade,
      quantityQ: Number(quantityQ),
      officialPrice: Math.round(officialPrice),
      minPrice: blend.minPrice,
      maxPrice: blend.maxPrice,
      communityPrice: blend.communityPrice,
      effectivePrice: blend.effectivePrice,
      displayPrice: Math.round(pricingRate),
      sourceMode: blend.sourceMode,
      verifiedCount: blend.verifiedCount,
      receiptVerifiedCount: blend.receiptVerifiedCount,
      consensusVerifiedCount: blend.consensusVerifiedCount || 0,
      totalVotesCount: blend.totalVotesCount || 0,
      flaggedCount,
      latestUpdatedAt: blend.latestUpdatedAt,
      trustScore,
      highTransport: economics.transportCost >= 3500 || distanceKm >= 75,
      bestOffer: bestOffer
        ? {
            id: bestOffer.id,
            buyerName: bestOffer.buyer_name,
            buyerType: bestOffer.buyer_type,
            offerPricePerQ: Number(bestOffer.offer_price_per_q),
            minQtyQ: Number(bestOffer.min_qty_q),
            maxQtyQ: Number(bestOffer.max_qty_q),
            contactPhone: bestOffer.contact_phone,
            notes: bestOffer.notes,
          }
        : null,
      ...economics,
      feeConfig: {
        transportRatePerKm: Number(mandi.transport_rate_per_km),
        minTransportFee: Number(mandi.min_transport_fee),
        mandiFeePct: Number(mandi.mandi_fee_pct),
        handlingFeeFlat: Number(mandi.handling_fee_flat),
        labourPerQuintal: Number(mandi.labour_per_quintal),
      },
    };
  });

  const filtered = maxKm ? items.filter((item) => item.distanceKm <= Number(maxKm)) : items;

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'trust') return b.trustScore - a.trustScore || b.netEarnings - a.netEarnings;
    if (sortBy === 'distance') return a.distanceKm - b.distanceKm || b.netEarnings - a.netEarnings;
    if (sortBy === 'price') return b.displayPrice - a.displayPrice || b.trustScore - a.trustScore;
    return b.netEarnings - a.netEarnings || b.trustScore - a.trustScore;
  });

  const best = sorted[0] || null;
  return sorted.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    isBest: idx === 0,
    deltaVsBest: best ? item.netEarnings - best.netEarnings : 0,
  }));
}
