import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { buildMandiComparisons } from '../services/recommendationEngine.js';
import {
  listCrops,
  listMandis,
  listOfficialPrices,
  listReports,
  listTraderOffers,
} from '../services/repository.js';
import { httpError, normalizeGrade, toNonNegativeNumber, toPositiveNumber } from '../services/validation.js';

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
