/**
 * Rule-based anomaly scoring for incoming community price reports.
 * Scores 0-100 and auto-flags reports at >= 50 for admin review.
 */
export function evaluateReportAnomaly({
  pricePerQ,
  quantityQ,
  hasReceipt,
  receiptHash,
  officialPrice,
  recentMatchingHashesCount = 0,
  reporterRecentCount = 0,
  distanceFromMandiKm = null,
}) {
  let score = 0;
  const reasons = [];

  // 1. Price deviation vs Official Agmarknet baseline
  if (officialPrice && officialPrice > 0) {
    const diff = pricePerQ - officialPrice;
    const pct = (diff / officialPrice) * 100;
    const absPct = Math.abs(pct);

    if (absPct > 20) {
      score += 55;
      reasons.push(
        `Price ${pct > 0 ? '+' : ''}${pct.toFixed(1)}% vs Agmarknet baseline (₹${Math.round(officialPrice).toLocaleString('en-IN')}/q)`
      );
    } else if (absPct > 12 && !hasReceipt) {
      score += 35;
      reasons.push(
        `Price ${pct > 0 ? '+' : ''}${pct.toFixed(1)}% from official rate without receipt proof`
      );
    } else if (absPct > 15) {
      score += 20;
      reasons.push(`Moderate variance (${pct > 0 ? '+' : ''}${pct.toFixed(1)}%) vs official rate`);
    }
  }

  // 2. Duplicate receipt SHA-256 hash check
  if (receiptHash && recentMatchingHashesCount > 0) {
    score += 60;
    reasons.push('Duplicate receipt slip hash detected (already submitted earlier)');
  }

  // 3. No receipt proof penalty (mild alone, high when combined with variance)
  if (!hasReceipt) {
    score += 15;
    reasons.push('No receipt slip attached');
  }

  // 4. Rapid submission spam check (last 15 minutes)
  if (reporterRecentCount >= 4) {
    score += 30;
    reasons.push(`High submission frequency (${reporterRecentCount} reports in 15 min)`);
  }

  // 5. Extreme quantity outlier
  if (quantityQ > 500) {
    score += 20;
    reasons.push(`Unusually large quantity (${quantityQ} quintals)`);
  }

  // 6. Soft GPS distance anomaly when real browser coordinates were supplied
  if (distanceFromMandiKm !== null && Number.isFinite(distanceFromMandiKm) && distanceFromMandiKm > 100) {
    score += 12;
    reasons.push(`Submitted ${Math.round(distanceFromMandiKm)} km away from selected mandi`);
  }

  const clampedScore = Math.max(0, Math.min(100, score));
  const autoFlagged = clampedScore >= 50;

  return {
    anomalyScore: clampedScore,
    status: autoFlagged ? 'flagged' : 'pending',
    flagReason: reasons.length > 0 ? reasons.join('; ') + '.' : null,
  };
}
