/**
 * Pure, unit-testable Consensus Engine for KrishiMulya's decentralised 4-role model.
 *
 * Rules:
 * - Verifier role OR Farmer/Trader with trust_score >= 80 => weight 2.0 (pending + flagged)
 * - Trader with trust_score >= 65 and < 80 => weight 1.0 (pending queue only)
 * - Self-voting forbidden; already-resolved reports locked (immutable).
 * - Resolution requires:
 *   - |netMargin| >= QUORUM_NET_WEIGHT (4.0)
 *   - >= MIN_WINNING_VOTERS (2) distinct voters on the winning side
 *   - For flagged reports (anomaly_score >= 50): >= 1 trusted validator (weight >= 2.0)
 *     on the winning side (prevents trader collusion from verifying fake outliers).
 */

export const QUORUM_NET_WEIGHT = 4.0;
export const MIN_WINNING_VOTERS = 2;
export const VALIDATOR_TRUST_THRESHOLD = 80;
export const TRADER_VOTE_TRUST_THRESHOLD = 65;

export function isTrustedValidator(user) {
  if (!user || user.is_blocked) return false;
  if (user.role === 'verifier') return true;
  if ((user.role === 'farmer' || user.role === 'trader') && Number(user.trust_score || 0) >= VALIDATOR_TRUST_THRESHOLD) {
    return true;
  }
  return false;
}

export function getVoterEligibility(user, report = null) {
  if (!user || user.is_blocked) {
    return { eligible: false, weight: 0, isValidator: false, reason: 'Account cannot vote.' };
  }
  if (user.role === 'admin') {
    return {
      eligible: false,
      weight: 0,
      isValidator: false,
      reason: 'System Admin cannot verify or vote on market prices.',
    };
  }
  if (report && report.reporter_id && report.reporter_id === user.id) {
    return {
      eligible: false,
      weight: 0,
      isValidator: false,
      reason: 'You cannot vote on your own price report.',
    };
  }
  if (report && (report.status === 'verified' || report.status === 'rejected')) {
    return {
      eligible: false,
      weight: 0,
      isValidator: false,
      reason: 'This report has already been resolved by consensus.',
    };
  }

  const validator = isTrustedValidator(user);
  if (validator) {
    return { eligible: true, weight: 2.0, isValidator: true, reason: null };
  }

  const isFlagged = report ? report.status === 'flagged' || Number(report.anomaly_score || 0) >= 50 : false;
  if (user.role === 'trader' && Number(user.trust_score || 0) >= TRADER_VOTE_TRUST_THRESHOLD) {
    if (isFlagged) {
      return {
        eligible: false,
        weight: 0,
        isValidator: false,
        reason: 'Flagged outlier reports require a Community Verifier or Trust Score >= 80.',
      };
    }
    return { eligible: true, weight: 1.0, isValidator: false, reason: null };
  }

  return {
    eligible: false,
    weight: 0,
    isValidator: false,
    reason: `Requires Verifier role, Trader with Trust >= ${TRADER_VOTE_TRUST_THRESHOLD}, or Trust >= ${VALIDATOR_TRUST_THRESHOLD}.`,
  };
}

/**
 * Recompute totals strictly from current report_votes rows (never incremental +=).
 */
export function evaluateConsensus({ votes = [], anomalyScore = 0, currentStatus = 'pending' }) {
  const isFlagged = currentStatus === 'flagged' || Number(anomalyScore || 0) >= 50;

  let upvotesWeight = 0;
  let downvotesWeight = 0;
  let upVoters = 0;
  let downVoters = 0;
  let upValidators = 0;
  let downValidators = 0;

  for (const v of votes) {
    const w = Number(v.voter_weight || 0);
    if (w <= 0) continue;
    if (v.vote === 'up') {
      upvotesWeight += w;
      upVoters += 1;
      if (w >= 2.0) upValidators += 1;
    } else if (v.vote === 'down') {
      downvotesWeight += w;
      downVoters += 1;
      if (w >= 2.0) downValidators += 1;
    }
  }

  upvotesWeight = Number(upvotesWeight.toFixed(2));
  downvotesWeight = Number(downvotesWeight.toFixed(2));
  const netMargin = Number((upvotesWeight - downvotesWeight).toFixed(2));
  const votesCount = upVoters + downVoters;

  let resolvedStatus = null;
  if (
    netMargin >= QUORUM_NET_WEIGHT &&
    upVoters >= MIN_WINNING_VOTERS &&
    (!isFlagged || upValidators >= 1)
  ) {
    resolvedStatus = 'verified';
  } else if (
    netMargin <= -QUORUM_NET_WEIGHT &&
    downVoters >= MIN_WINNING_VOTERS &&
    (!isFlagged || downValidators >= 1)
  ) {
    resolvedStatus = 'rejected';
  }

  return {
    upvotesWeight,
    downvotesWeight,
    netMargin,
    votesCount,
    upVoters,
    downVoters,
    upValidators,
    downValidators,
    threshold: QUORUM_NET_WEIGHT,
    minVoters: MIN_WINNING_VOTERS,
    needsValidator: isFlagged,
    resolvedStatus,
  };
}

/**
 * Computes profile trust score adjustment for reporter & voters on first-time resolution.
 */
export function computeTrustAdjustments({ resolvedStatus, votes = [], currentReporterTrust = 60, hasReceipt = false }) {
  const clamp = (n) => Math.max(10, Math.min(100, Math.round(n)));

  const reportTrustPoints = resolvedStatus === 'verified' ? (hasReceipt ? 25 : 10) : 0;
  const reporterNextTrust =
    resolvedStatus === 'verified'
      ? clamp(Number(currentReporterTrust) + 5)
      : clamp(Number(currentReporterTrust) - 8);

  const winningVote = resolvedStatus === 'verified' ? 'up' : 'down';
  const voterAdjustments = votes.map((v) => {
    const aligned = v.vote === winningVote;
    return {
      voterId: v.voter_id,
      aligned,
      trustDelta: aligned ? 2 : -2,
    };
  });

  return { reportTrustPoints, reporterNextTrust, voterAdjustments };
}
