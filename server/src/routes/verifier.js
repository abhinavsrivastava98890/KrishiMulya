import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  evaluateConsensus,
  getVoterEligibility,
  isTrustedValidator,
  TRADER_VOTE_TRUST_THRESHOLD,
} from '../services/consensusEngine.js';
import {
  castReportVoteTransactional,
  hydrateReports,
  listReports,
  listReportVotesByReportIds,
  listVotesByVoter,
} from '../services/repository.js';
import { cleanText, httpError } from '../services/validation.js';

const router = Router();

function ensureQueueAccess(req, _res, next) {
  const user = req.user;
  if (!user) return next(httpError(401, 'Authentication required.'));
  if (isTrustedValidator(user)) return next();
  if (user.role === 'trader' && Number(user.trust_score || 0) >= TRADER_VOTE_TRUST_THRESHOLD) {
    return next();
  }
  return next(
    httpError(
      403,
      `Validator queue requires Verifier role, Trader with Trust >= ${TRADER_VOTE_TRUST_THRESHOLD}, or Trust Score >= 80.`
    )
  );
}

router.get('/verifier/queue', requireAuth, ensureQueueAccess, async (req, res, next) => {
  try {
    const validator = isTrustedValidator(req.user);
    const requestedStatus = String(req.query.status || (validator ? 'flagged' : 'pending')).toLowerCase();
    const allowedStatuses = validator ? ['pending', 'flagged', 'verified', 'rejected', 'resolved'] : ['pending', 'resolved'];
    const statusKey = allowedStatuses.includes(requestedStatus) ? requestedStatus : 'pending';

    let reports = await listReports();
    // Exclude caller's own submissions from actionable queues
    reports = reports.filter((r) => r.reporter_id !== req.user.id);

    if (statusKey === 'resolved') {
      reports = reports.filter((r) => r.status === 'verified' || r.status === 'rejected');
    } else if (statusKey === 'flagged') {
      reports = reports.filter((r) => r.status === 'flagged');
    } else if (statusKey === 'pending') {
      reports = reports.filter((r) => r.status === 'pending' && Number(r.anomaly_score || 0) < 50);
    } else {
      reports = reports.filter((r) => r.status === statusKey);
    }

    const hydrated = await hydrateReports(reports);
    const votes = await listReportVotesByReportIds(hydrated.map((r) => r.id));
    const votesByReport = new Map();
    for (const v of votes) {
      const list = votesByReport.get(v.report_id) || [];
      list.push(v);
      votesByReport.set(v.report_id, list);
    }

    const queue = hydrated.map((r) => {
      const rVotes = votesByReport.get(r.id) || [];
      const consensus = evaluateConsensus({
        votes: rVotes,
        anomalyScore: r.anomaly_score,
        currentStatus: r.status,
      });
      const myVote = rVotes.find((v) => v.voter_id === req.user.id) || null;
      const eligibility = getVoterEligibility(req.user, r);
      return {
        ...r,
        consensus,
        myVote: myVote
          ? { vote: myVote.vote, weight: myVote.voter_weight, reason: myVote.reason, created_at: myVote.created_at }
          : null,
        canVote: eligibility.eligible,
        cannotVoteReason: eligibility.reason,
        voterWeight: eligibility.weight,
      };
    });

    res.json({
      queue,
      validatorStatus: {
        isValidator: validator,
        weight: validator ? 2.0 : 1.0,
        role: req.user.role,
        trustScore: req.user.trust_score,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reports/:id/vote', requireAuth, async (req, res, next) => {
  try {
    const vote = String(req.body?.vote || '').trim().toLowerCase();
    if (!['up', 'down'].includes(vote)) {
      throw httpError(400, 'Vote must be either "up" or "down".');
    }
    const reason = cleanText(req.body?.reason, 240) || null;

    const result = await castReportVoteTransactional({
      reportId: req.params.id,
      voter: req.user,
      vote,
      reason,
    });

    const [hydrated] = await hydrateReports([result.report]);
    res.json({
      report: { ...hydrated, consensus: result.consensus },
      consensus: result.consensus,
      voterWeight: result.voterWeight,
      resolved: Boolean(result.consensus.resolvedStatus),
      message: result.consensus.resolvedStatus
        ? `Quorum reached — report marked ${result.consensus.resolvedStatus}.`
        : 'Vote recorded. Waiting for consensus quorum.',
    });
  } catch (err) {
    next(err);
  }
});

router.get('/verifier/history', requireAuth, async (req, res, next) => {
  try {
    const votes = await listVotesByVoter(req.user.id);
    const votesCast = Number(req.user.votes_cast || 0);
    const accurateVotes = Number(req.user.accurate_votes || 0);
    const accuracyPct = votesCast > 0 ? Math.round((accurateVotes / votesCast) * 100) : null;

    res.json({
      votes,
      stats: {
        votesCast,
        accurateVotes,
        accuracyPct,
        trustScore: Number(req.user.trust_score || 60),
        isValidator: isTrustedValidator(req.user),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
