import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { buildMandiComparisons } from '../services/recommendationEngine.js';
import {
  createPriceAlert,
  deletePriceAlert,
  listPriceAlerts,
  listCrops,
  listMandis,
  listOfficialPrices,
  listOfficialPriceTrends,
  listReports,
  listTraderOffers,
  updatePriceAlert,
} from '../services/repository.js';
import { httpError, normalizeGrade, toISTDateString, toNonNegativeNumber, toPositiveNumber } from '../services/validation.js';

const router = Router();

async function loadMarketData(cropSlug) {
  const [crops, mandis, officialPrices, reports, traderOffers] = await Promise.all([
    listCrops(),
    listMandis(),
    listOfficialPrices(),
    listReports(),
    listTraderOffers({ activeOnly: true }),
  ]);
  const crop = crops.find((c) => c.slug === cropSlug) || crops[0];
  if (!crop) throw httpError(404, 'No crops available.');
  return { crop, crops, mandis, officialPrices, reports, traderOffers };
}

router.get('/prices/alerts', requireAuth, async (req, res, next) => {
  try {
    const alerts = await listPriceAlerts(req.user.id);
    res.json({ alerts });
  } catch (err) {
    next(err);
  }
});

router.post('/prices/alerts', requireAuth, async (req, res, next) => {
  try {
    const cropId = String(req.body?.cropId || '');
    const mandiId = String(req.body?.mandiId || '');
    const thresholdPrice = toPositiveNumber(req.body?.thresholdPrice);
    const direction = String(req.body?.direction || 'above').toLowerCase();
    const grade = normalizeGrade(req.body?.grade, 'A');

    if (!cropId || !mandiId || !thresholdPrice) {
      throw httpError(400, 'Crop, mandi, and a valid target price are required.');
    }
    if (!['above', 'below'].includes(direction)) {
      throw httpError(400, 'Alert direction must be above or below.');
    }

    const [crops, mandis] = await Promise.all([listCrops(), listMandis()]);
    if (!crops.some((crop) => crop.id === cropId)) throw httpError(400, 'Selected crop is unavailable.');
    if (!mandis.some((mandi) => mandi.id === mandiId)) throw httpError(400, 'Selected mandi is unavailable.');

    const created = await createPriceAlert({
      user_id: req.user.id,
      crop_id: cropId,
      mandi_id: mandiId,
      grade,
      threshold_price: thresholdPrice,
      direction,
    });
    const alerts = await listPriceAlerts(req.user.id);
    res.status(201).json({ alert: alerts.find((alert) => alert.id === created.id) || created });
  } catch (err) {
    next(err);
  }
});

router.patch('/prices/alerts/:id', requireAuth, async (req, res, next) => {
  try {
    if (typeof req.body?.isActive !== 'boolean') {
      throw httpError(400, 'isActive must be a boolean.');
    }
    const alert = await updatePriceAlert(req.params.id, req.user.id, req.body.isActive);
    if (!alert) throw httpError(404, 'Price alert not found.');
    res.json({ alert });
  } catch (err) {
    next(err);
  }
});

router.delete('/prices/alerts/:id', requireAuth, async (req, res, next) => {
  try {
    const deleted = await deletePriceAlert(req.params.id, req.user.id);
    if (!deleted) throw httpError(404, 'Price alert not found.');
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/prices/watchlist', requireAuth, async (req, res, next) => {
  try {
    const requested = String(req.query.crops || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const grade = normalizeGrade(req.query.grade, 'A');
    const quantityQ = toPositiveNumber(req.query.qty) || 20;

    const [crops, mandis, officialPrices, reports, traderOffers] = await Promise.all([
      listCrops(),
      listMandis(),
      listOfficialPrices(),
      listReports(),
      listTraderOffers({ activeOnly: true }),
    ]);

    const targets = requested.length
      ? crops.filter((c) => requested.includes(c.slug))
      : crops.slice(0, 3);

    const items = {};
    for (const crop of targets) {
      const comparisons = buildMandiComparisons({
        mandis,
        crop,
        grade,
        quantityQ,
        officialPrices,
        reports,
        traderOffers,
        sortBy: 'net_return',
      });
      items[crop.slug] = comparisons[0] || null;
    }

    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.get('/prices/compare', requireAuth, async (req, res, next) => {
  try {
    const cropSlug = String(req.query.crop || 'wheat').toLowerCase();
    const grade = normalizeGrade(req.query.grade, 'A');
    const quantityQ = toPositiveNumber(req.query.qty) || 20;
    const maxKm = toPositiveNumber(req.query.maxKm);
    const sortBy = String(req.query.sort || 'net_return');
    const search = String(req.query.q || '').trim().toLowerCase();

    const { crop, mandis, officialPrices, reports, traderOffers } = await loadMarketData(cropSlug);

    let comparisons = buildMandiComparisons({
      mandis,
      crop,
      grade,
      quantityQ,
      officialPrices,
      reports,
      traderOffers,
      maxKm,
      sortBy,
    });

    if (search) {
      comparisons = comparisons.filter(
        (m) =>
          m.name.toLowerCase().includes(search) ||
          m.district.toLowerCase().includes(search) ||
          crop.name_en.toLowerCase().includes(search) ||
          crop.name_hi.toLowerCase().includes(search)
      );
    }

    res.json({
      crop,
      grade,
      quantityQ,
      bestMandi: comparisons[0] || null,
      mandis: comparisons,
      farmerOrigin: {
        label: req.user.district || 'Kanpur Dehat, UP',
        lat: Number(req.user.lat || 26.407),
        lng: Number(req.user.lng || 80.0256),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/prices/trends', requireAuth, async (req, res, next) => {
  try {
    const cropSlug = String(req.query.crop || 'wheat').toLowerCase();
    const mandiSlug = String(req.query.mandi || '').toLowerCase();
    const grade = normalizeGrade(req.query.grade, 'A');
    const days = Math.max(7, Math.min(180, Number(req.query.days) || 30));

    const [crops, mandis, reports] = await Promise.all([
      listCrops(),
      listMandis(),
      listReports({ status: 'verified' }),
    ]);

    const crop = crops.find((c) => c.slug === cropSlug) || crops[0];
    const mandi = (mandiSlug && mandis.find((m) => m.slug === mandiSlug)) || mandis[0];
    if (!crop || !mandi) throw httpError(404, 'Crop or mandi not found.');

    const officialSeries = await listOfficialPriceTrends({
      mandiId: mandi.id,
      cropId: crop.id,
      grade,
      days,
    });

    // Aggregate verified community report averages per day
    const commMap = new Map();
    for (const r of reports) {
      if (r.mandi_id !== mandi.id || r.crop_id !== crop.id || r.grade !== grade) continue;
      const d = toISTDateString(r.captured_at || r.created_at);
      const entry = commMap.get(d) || { sum: 0, count: 0 };
      entry.sum += Number(r.price_per_q);
      entry.count += 1;
      commMap.set(d, entry);
    }

    const points = officialSeries.map((pt) => {
      const comm = commMap.get(pt.date);
      return {
        date: pt.date,
        officialPrice: pt.officialPrice,
        communityAvg: comm ? Math.round(comm.sum / comm.count) : null,
        source: pt.source,
      };
    });

    const hasDemoHistory = points.some((p) => p.source === 'demo_history');
    res.json({ crop, mandi, grade, days, hasDemoHistory, points });
  } catch (err) {
    next(err);
  }
});

router.post('/calculator/net-profit', requireAuth, async (req, res, next) => {
  try {
    const cropSlug = String(req.body?.crop || 'wheat').toLowerCase();
    const grade = normalizeGrade(req.body?.grade, 'A');
    const quantityQ = toPositiveNumber(req.body?.quantityQ) || 20;
    const selectedMandiSlug = req.body?.selectedMandiSlug ? String(req.body.selectedMandiSlug) : null;
    const transportOverride = toNonNegativeNumber(req.body?.transportOverride);
    const feesOverride = toNonNegativeNumber(req.body?.feesOverride);

    const { crop, mandis, officialPrices, reports, traderOffers } = await loadMarketData(cropSlug);

    const comparisons = buildMandiComparisons({
      mandis,
      crop,
      grade,
      quantityQ,
      officialPrices,
      reports,
      traderOffers,
      sortBy: 'net_return',
      selectedMandiSlug,
      transportOverride,
      feesOverride,
    });

    const selected =
      (selectedMandiSlug && comparisons.find((m) => m.slug === selectedMandiSlug)) ||
      comparisons[0] ||
      null;

    res.json({
      crop,
      grade,
      quantityQ,
      bestMandi: comparisons[0] || null,
      selectedMandi: selected,
      comparisons,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
