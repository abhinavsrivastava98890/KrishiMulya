import { Router } from 'express';
import { env } from '../config/env.js';
import { SUPPORTED_ARBITRAGE_STATES } from '../data/upDistrictCoords.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { fetchAgmarknetRecords, getAgmarknetCacheMeta } from '../services/agmarknetSync.js';
import {
  buildClusterArbitrageResult,
  buildHeatmapMatrix,
  buildLiveArbitrageResult,
  buildScalingCurve,
  DEFAULT_ARBITRAGE_PARAMS,
} from '../services/arbitrageEngine.js';
import { buildMandiComparisons } from '../services/recommendationEngine.js';
import {
  listCrops,
  listMandis,
  listOfficialPrices,
  listOfficialPriceTrends,
  listReports,
  listTraderOffers,
} from '../services/repository.js';
import { httpError } from '../services/validation.js';

const router = Router();

function parseBoundedNum(raw, fallback, { min, max, label }) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw httpError(400, `${label} must be a number between ${min} and ${max}.`);
  }
  return n;
}

function parseStateParam(raw) {
  const value = String(raw || env.agmarknetState || 'Uttar Pradesh').trim();
  const match = SUPPORTED_ARBITRAGE_STATES.find((s) => s.toLowerCase() === value.toLowerCase());
  return match || SUPPORTED_ARBITRAGE_STATES[0];
}

function parseModeParam(raw) {
  return String(raw || 'live').toLowerCase() === 'cluster' ? 'cluster' : 'live';
}

function parseEconomicsParams(query) {
  const qty = Math.round(
    parseBoundedNum(query.qty, DEFAULT_ARBITRAGE_PARAMS.qty, { min: 5, max: 500, label: 'Quantity' })
  );
  const transportRatePerKm = parseBoundedNum(
    query.transportRatePerKm,
    DEFAULT_ARBITRAGE_PARAMS.transportRatePerKm,
    { min: 0, max: 300, label: 'Transport rate per km' }
  );
  const minTruckFee = parseBoundedNum(query.minTruckFee, DEFAULT_ARBITRAGE_PARAMS.minTruckFee, {
    min: 0,
    max: 50000,
    label: 'Minimum truck fee',
  });
  const mandiFeePctRaw = parseBoundedNum(query.mandiFeePct, DEFAULT_ARBITRAGE_PARAMS.mandiFeePct * 100, {
    min: 0,
    max: 15,
    label: 'Mandi fee %',
  });
  const buyFeePctRaw = parseBoundedNum(query.buyFeePct, DEFAULT_ARBITRAGE_PARAMS.buyFeePct * 100, {
    min: 0,
    max: 15,
    label: 'Buy-side fee %',
  });
  const handlingPerQ = parseBoundedNum(query.handlingPerQ, DEFAULT_ARBITRAGE_PARAMS.handlingPerQ, {
    min: 0,
    max: 500,
    label: 'Handling cost per quintal',
  });
  const includeSpoilage = String(query.includeSpoilage ?? 'true').toLowerCase() !== 'false';
  const maxKm = query.maxKm
    ? parseBoundedNum(query.maxKm, 500, { min: 20, max: 2500, label: 'Max distance km' })
    : null;

  return {
    params: {
      qty,
      transportRatePerKm,
      minTruckFee,
      mandiFeePct: mandiFeePctRaw / 100,
      buyFeePct: buyFeePctRaw / 100,
      handlingPerQ,
      includeSpoilage,
    },
    maxKm,
  };
}

async function loadClusterSnapshot() {
  const [crops, mandis, officialPrices, reports, traderOffers] = await Promise.all([
    listCrops(),
    listMandis(),
    listOfficialPrices(),
    listReports(),
    listTraderOffers({ activeOnly: true }),
  ]);
  return { crops, mandis, officialPrices, reports, traderOffers };
}

function buildCoreTrustLookup(cluster) {
  const map = new Map();
  for (const crop of cluster.crops) {
    const comps = buildMandiComparisons({
      mandis: cluster.mandis,
      crop,
      grade: 'A',
      quantityQ: 20,
      officialPrices: cluster.officialPrices,
      reports: cluster.reports,
      traderOffers: cluster.traderOffers,
    });
    for (const c of comps) {
      map.set(`${c.slug}|${crop.name_en.toLowerCase()}`, {
        trustScore: c.trustScore,
        verifiedCount: c.verifiedCount,
        consensusVerifiedCount: c.consensusVerifiedCount || 0,
        bestOffer: c.bestOffer,
      });
    }
  }
  return map;
}

async function resolveLiveSnapshot(state) {
  try {
    const snapshot = await fetchAgmarknetRecords({ state, maxPages: 3 });
    if (snapshot.records.length > 0) {
      return {
        feedStatus: 'live',
        notice: snapshot.truncated
          ? `Showing ${snapshot.records.length} of ${snapshot.totalAvailable} live APMC rows for ${state}.`
          : snapshot.errorMessage,
        snapshot,
      };
    }
    return {
      feedStatus: 'fallback',
      notice:
        snapshot.errorMessage ||
        `No live APMC records returned for ${state} right now. Showing verified cluster snapshot.`,
      snapshot,
    };
  } catch (err) {
    return {
      feedStatus: 'fallback',
      notice:
        err?.name === 'AbortError'
          ? `Agmarknet timed out (10s) for ${state}. Showing verified cluster snapshot.`
          : `Live Agmarknet feed unavailable (${err.message}). Showing verified cluster snapshot.`,
      snapshot: {
        records: [],
        totalAvailable: 0,
        truncated: false,
        fetchedAt: null,
        state,
        source: 'fallback',
        fromCache: false,
      },
    };
  }
}

router.get('/arbitrage/opportunities', async (req, res, next) => {
  try {
    const state = parseStateParam(req.query.state);
    const requestedMode = parseModeParam(req.query.mode);
    const { params, maxKm } = parseEconomicsParams(req.query);
    const sortBy = ['net', 'roi', 'spread'].includes(req.query.sortBy) ? req.query.sortBy : 'net';
    const filters = {
      commodity: req.query.commodity || '',
      maxKm,
      onlyProfitable: String(req.query.onlyProfitable) === 'true',
      includeOutliers: String(req.query.includeOutliers) === 'true',
      search: req.query.search || '',
      sortBy,
    };

    const cluster = await loadClusterSnapshot();

    if (requestedMode === 'cluster') {
      const result = buildClusterArbitrageResult({ ...cluster, params, filters });
      return res.json({
        meta: {
          mode: 'cluster',
          feedStatus: 'cluster',
          state: 'Uttar Pradesh (5-Mandi Core)',
          fetchedAt: new Date().toISOString(),
          fromCache: false,
          truncated: false,
          totalAvailable: cluster.officialPrices.length,
          notice: null,
          availableStates: SUPPORTED_ARBITRAGE_STATES,
          params,
        },
        ...result,
      });
    }

    const { feedStatus, notice, snapshot } = await resolveLiveSnapshot(state);
    if (feedStatus === 'fallback') {
      const result = buildClusterArbitrageResult({ ...cluster, params, filters });
      return res.json({
        meta: {
          mode: 'cluster',
          requestedMode: 'live',
          feedStatus: 'fallback',
          state,
          fetchedAt: snapshot.fetchedAt,
          fromCache: false,
          truncated: false,
          totalAvailable: cluster.officialPrices.length,
          notice,
          availableStates: SUPPORTED_ARBITRAGE_STATES,
          params,
        },
        ...result,
      });
    }

    const trustLookup = buildCoreTrustLookup(cluster);
    const result = buildLiveArbitrageResult({
      rawRecords: snapshot.records,
      params,
      filters,
      coreMandis: cluster.mandis,
      coreTrustLookup: trustLookup,
    });

    return res.json({
      meta: {
        mode: 'live',
        feedStatus: 'live',
        state: snapshot.state,
        source: snapshot.source,
        fetchedAt: snapshot.fetchedAt,
        fromCache: snapshot.fromCache,
        truncated: snapshot.truncated,
        totalAvailable: snapshot.totalAvailable,
        rowsFetched: snapshot.records.length,
        notice,
        availableStates: SUPPORTED_ARBITRAGE_STATES,
        params,
      },
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/arbitrage/heatmap', async (req, res, next) => {
  try {
    const state = parseStateParam(req.query.state);
    const requestedMode = parseModeParam(req.query.mode);
    const cluster = await loadClusterSnapshot();

    if (requestedMode === 'cluster') {
      return res.json({
        meta: { mode: 'cluster', feedStatus: 'cluster', state: 'Uttar Pradesh (5-Mandi Core)' },
        ...buildHeatmapMatrix({ clusterData: cluster, mode: 'cluster' }),
      });
    }

    const { feedStatus, notice, snapshot } = await resolveLiveSnapshot(state);
    if (feedStatus === 'fallback') {
      return res.json({
        meta: { mode: 'cluster', feedStatus: 'fallback', state, notice },
        ...buildHeatmapMatrix({ clusterData: cluster, mode: 'cluster' }),
      });
    }

    return res.json({
      meta: {
        mode: 'live',
        feedStatus: 'live',
        state: snapshot.state,
        fetchedAt: snapshot.fetchedAt,
        truncated: snapshot.truncated,
        totalAvailable: snapshot.totalAvailable,
        notice,
      },
      ...buildHeatmapMatrix({ rawRecords: snapshot.records, mode: 'live' }),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/arbitrage/pair-detail', async (req, res, next) => {
  try {
    const state = parseStateParam(req.query.state);
    const requestedMode = parseModeParam(req.query.mode);
    const { params } = parseEconomicsParams(req.query);
    const id = String(req.query.id || '').trim();
    if (!id) throw httpError(400, 'Opportunity id is required.');

    const cluster = await loadClusterSnapshot();
    let opp = null;
    let sellMandiFeeOverride = null;

    if (requestedMode === 'cluster') {
      const result = buildClusterArbitrageResult({
        ...cluster,
        params,
        filters: { includeOutliers: true, commodity: req.query.commodity || '' },
      });
      opp = result.opportunities.find((o) => o.id === id) || null;
      if (opp?.sellCoreSlug) {
        const mandi = cluster.mandis.find((m) => m.slug === opp.sellCoreSlug);
        if (mandi) {
          sellMandiFeeOverride = {
            mandiFeePct: Number(mandi.mandi_fee_pct),
            handlingPerQ: Number(mandi.labour_per_quintal || 0),
            handlingFeeFlat: Number(mandi.handling_fee_flat || 0),
          };
        }
      }
    } else {
      const { feedStatus, snapshot } = await resolveLiveSnapshot(state);
      if (feedStatus === 'live') {
        const trustLookup = buildCoreTrustLookup(cluster);
        const result = buildLiveArbitrageResult({
          rawRecords: snapshot.records,
          params,
          filters: { includeOutliers: true, commodity: req.query.commodity || '' },
          coreMandis: cluster.mandis,
          coreTrustLookup: trustLookup,
          perGroupCap: 40,
        });
        opp = result.opportunities.find((o) => o.id === id) || null;
      } else {
        const result = buildClusterArbitrageResult({
          ...cluster,
          params,
          filters: { includeOutliers: true, commodity: req.query.commodity || '' },
        });
        opp = result.opportunities.find((o) => o.id === id) || null;
      }
    }

    if (!opp) {
      throw httpError(404, 'Arbitrage route not found in current snapshot. Please refresh.');
    }

    const scalingCurve = buildScalingCurve({
      buyPricePerQ: opp.buyPricePerQ,
      sellPricePerQ: opp.sellPricePerQ,
      distanceKm: opp.distanceKm,
      commodityName: opp.commodity,
      params,
      sellMandiFeeOverride,
    });

    // Load 30D DB trend ONLY when target/source matches a core DB mandi + crop (no fake curves!)
    let trend = null;
    const coreCrop = cluster.crops.find(
      (c) =>
        c.slug === opp.cropSlug ||
        c.name_en.toLowerCase() === String(opp.commodity || '').toLowerCase()
    );
    const sellMandi = opp.sellCoreSlug
      ? cluster.mandis.find((m) => m.slug === opp.sellCoreSlug)
      : null;
    if (coreCrop && sellMandi) {
      const trendRows = await listOfficialPriceTrends({
        mandiId: sellMandi.id,
        cropId: coreCrop.id,
        grade: 'A',
        days: 30,
      });
      if (Array.isArray(trendRows) && trendRows.length > 1) {
        trend = {
          mandiName: sellMandi.name,
          cropName: coreCrop.name_en,
          hasDemoHistory: trendRows.some((r) => r.source === 'demo_history'),
          points: trendRows.map((r) => ({
            date: r.date,
            pricePerQ: r.officialPrice,
            source: r.source,
          })),
        };
      }
    }

    res.json({ opportunity: opp, scalingCurve, trend });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/arbitrage/refresh',
  requireAuth,
  requireRole('trader', 'verifier', 'admin'),
  async (req, res, next) => {
    try {
      const state = parseStateParam(req.body?.state || req.query.state);
      const snapshot = await fetchAgmarknetRecords({
        state,
        maxPages: 3,
        force: true,
        isManual: true,
      });
      res.json({
        ok: true,
        cache: getAgmarknetCacheMeta(state) || {
          state: snapshot.state,
          rowsCached: snapshot.records.length,
          totalAvailable: snapshot.totalAvailable,
          truncated: snapshot.truncated,
          fetchedAt: snapshot.fetchedAt,
        },
      });
    } catch (err) {
      if (err?.retryAfterSec) {
        res.setHeader('Retry-After', String(err.retryAfterSec));
      }
      next(err);
    }
  }
);

export default router;
