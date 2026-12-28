const MS_PER_HOUR = 1000 * 60 * 60;

/**
 * Trust points awarded when a community price report is verified.
 */
export function computeReportTrustPoints({ hasReceipt }) {
  return hasReceipt ? 25 : 10;
}

/**
 * Combine Official Agmarknet baseline + verified recent community reports
 * into a single reliable effective price using recency & receipt weighting.
 */
export function computeBlendedPrice({ officialPrice, verifiedReports }) {
  const now = Date.now();
  const official = Number(officialPrice || 0);
  const recent = (verifiedReports || []).filter((r) => {
    const ageHours = (now - new Date(r.captured_at || r.created_at).getTime()) / MS_PER_HOUR;
    return ageHours <= 72;
  });
  const observedPrices = [
    ...(official > 0 ? [official] : []),
    ...recent
      .map((report) => Number(report.price_per_q))
      .filter((price) => Number.isFinite(price) && price > 0),
  ];
  const minPrice = observedPrices.length ? Math.round(Math.min(...observedPrices)) : null;
  const maxPrice = observedPrices.length ? Math.round(Math.max(...observedPrices)) : null;

  if (recent.length === 0) {
    return {
      effectivePrice: Math.round(Number(officialPrice || 0)),
      communityPrice: null,
      minPrice,
      maxPrice,
      verifiedCount: 0,
      receiptVerifiedCount: 0,
      consensusVerifiedCount: 0,
      totalVotesCount: 0,
      latestUpdatedAt: null,
      sourceMode: 'official_only',
    };
  }

  let weightedSum = 0;
  let weightTotal = 0;
  let receiptVerifiedCount = 0;
  let consensusVerifiedCount = 0;
  let totalVotesCount = 0;
  let latestTs = 0;

  for (const r of recent) {
    const ts = new Date(r.captured_at || r.created_at).getTime();
    if (ts > latestTs) latestTs = ts;
    const ageHours = Math.max(0, (now - ts) / MS_PER_HOUR);
    const hasReceipt = Boolean(r.receipt_path || r.receipt_name);
    if (hasReceipt) receiptVerifiedCount += 1;
    if (r.verified_by_consensus) consensusVerifiedCount += 1;
    totalVotesCount += Number(r.votes_count || 0);

    // Recency decay + receipt proof bonus weight
    const recencyWeight = ageHours <= 6 ? 1.0 : ageHours <= 24 ? 0.75 : 0.45;
    const proofWeight = hasReceipt ? 1.5 : 0.8;
    const w = recencyWeight * proofWeight;

    weightedSum += Number(r.price_per_q) * w;
    weightTotal += w;
  }

  const communityPrice = Math.round(weightedSum / weightTotal);

  // Blend 35% official Agmarknet anchor + 65% verified community pulse
  const effectivePrice =
    official > 0 ? Math.round(official * 0.35 + communityPrice * 0.65) : communityPrice;

  return {
    effectivePrice,
    communityPrice,
    minPrice,
    maxPrice,
    verifiedCount: recent.length,
    receiptVerifiedCount,
    consensusVerifiedCount,
    totalVotesCount,
    latestUpdatedAt: latestTs ? new Date(latestTs).toISOString() : null,
    sourceMode: 'blended',
  };
}

/**
 * Mandi Trust Score (0–100) reflecting data freshness, receipt verification,
 * official baseline agreement, and absence of flagged anomalies.
 */
export function computeMandiTrustScore({
  officialPrice,
  communityPrice,
  verifiedCount,
  receiptVerifiedCount,
  flaggedCount = 0,
  latestUpdatedAt,
}) {
  let score = officialPrice > 0 ? 55 : 30;

  // Receipt-backed proof gives strong confidence
  score += Math.min(24, receiptVerifiedCount * 8);
  score += Math.min(6, Math.max(0, verifiedCount - receiptVerifiedCount) * 3);

  // Freshness bonus
  if (latestUpdatedAt) {
    const ageHours = (Date.now() - new Date(latestUpdatedAt).getTime()) / MS_PER_HOUR;
    if (ageHours <= 1) score += 10;
    else if (ageHours <= 6) score += 6;
    else if (ageHours <= 24) score += 3;
  }

  // Consistency check vs Agmarknet baseline
  if (officialPrice > 0 && communityPrice !== null) {
    const devPct = Math.abs(communityPrice - officialPrice) / officialPrice;
    if (devPct <= 0.05) score += 7;
    else if (devPct <= 0.1) score += 3;
    else if (devPct > 0.2) score -= 14;
    else if (devPct > 0.15) score -= 7;
  }

  // Minor penalty for unresolved suspicious reports at this mandi
  score -= Math.min(12, flaggedCount * 4);

  return Math.max(15, Math.min(100, Math.round(score)));
}
