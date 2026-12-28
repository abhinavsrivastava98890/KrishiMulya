import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  cleanText,
  httpError,
  normalizeGrade,
  toISTDateString,
} from '../services/validation.js';
import {
  createTraderReport,
  getProfileById,
  getTraderProfileSummary,
  listCrops,
  listMandis,
  listOfficialPrices,
  listReports,
  listConfirmedTraderReceiptCounts,
  listTraderOffers,
} from '../services/repository.js';

const router = Router();

const seasonalMsp = {
  wheat: { rate: 2425, season: '2025-26' },
  rice: { rate: 2369, season: '2025-26' },
  mustard: { rate: 5950, season: '2025-26' },
};

const reportReasons = new Set(['fake_bait_rate', 'inaccurate_weight', 'payment_delay']);

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

function paymentMode(offer) {
  return /upi/i.test(offer.notes || '') ? 'Same-Day / UPI' : 'Bank / Cash';
}

function mapTraderOffer(offer, profile, mandi) {
  return {
    id: offer.id,
    traderId: offer.trader_id || null,
    name: offer.buyer_name,
    shopNumber: null,
    phone: offer.contact_phone || profile?.phone || '',
    rate: Math.round(Number(offer.offer_price_per_q)),
    minQtyQ: Number(offer.min_qty_q),
    maxQtyQ: Number(offer.max_qty_q),
    grade: offer.grade === 'A' ? 'Grade A • Dry' : 'FAQ / Standard',
    gradeCode: offer.grade,
    payment: paymentMode(offer),
    rating: null,
    reviewCount: 0,
    trustScore: Number(profile?.trust_score || 0),
    isVerified: profile?.role === 'trader',
    confirmationsToday: 0,
    confirmationsKnown: true,
    trustTag: /weighbridge|weighing/i.test(offer.notes || '') ? 'Sahi Taul (Accurate Weight)' : 'Active buyer offer',
    offerUpdatedAt: offer.updated_at || offer.created_at,
    mandiName: mandi.name,
    isDemo: false,
  };
}

function matchesPayment(trader, payment) {
  if (payment === 'upi') return trader.payment.toLowerCase().includes('upi');
  if (payment === 'bank') return /bank|cash/i.test(trader.payment);
  return true;
}

router.get('/mandis/:mandiId/traders', requireAuth, async (req, res, next) => {
  try {
    const cropSlug = String(req.query.crop || 'wheat').trim().toLowerCase();
    const cropLookup = cropSlug === 'paddy' || cropSlug === 'dhaan' ? 'rice' : cropSlug;
    const gradeQuery = String(req.query.grade || 'all').trim().toLowerCase();
    const paymentQuery = String(req.query.payment || 'all').trim().toLowerCase();
    const verifiedOnly = String(req.query.verifiedOnly || '').toLowerCase() === 'true';
    const sort = String(req.query.sort || 'highestRate');

    if (!['all', 'a', 'b', 'c', 'faq'].includes(gradeQuery)) {
      throw httpError(400, 'Unsupported trader grade filter.');
    }
    if (!['all', 'upi', 'bank'].includes(paymentQuery)) {
      throw httpError(400, 'Unsupported trader payment filter.');
    }

    const [mandis, crops, offers, reports, officialPrices] = await Promise.all([
      listMandis(),
      listCrops(),
      listTraderOffers({ activeOnly: true }),
      listReports(),
      listOfficialPrices(),
    ]);

    const mandi = mandis.find((item) => item.id === req.params.mandiId || item.slug === req.params.mandiId);
    if (!mandi) throw httpError(404, 'Mandi not found.');
    const crop = crops.find((item) => item.slug === cropLookup);
    if (!crop) throw httpError(404, 'Crop not found in the current market catalog.');

    const matchingOffers = offers.filter(
      (offer) => offer.mandi_id === mandi.id && offer.crop_id === crop.id
    );
    const confirmationsByTrader = await listConfirmedTraderReceiptCounts({
      traderIds: [...new Set(matchingOffers.map((offer) => offer.trader_id).filter(Boolean))],
      cropId: crop.id,
      mandiId: mandi.id,
      since: new Date(`${toISTDateString()}T00:00:00+05:30`).toISOString(),
    });
    const profiles = await Promise.all(
      [...new Set(matchingOffers.map((offer) => offer.trader_id).filter(Boolean))]
        .map((traderId) => getProfileById(traderId))
    );
    const profilesById = new Map(
      profiles.filter(Boolean).map((profile) => [profile.id, profile])
    );
    const allTraders = matchingOffers.map((offer) => ({
      ...mapTraderOffer(offer, profilesById.get(offer.trader_id), mandi),
      confirmationsToday: confirmationsByTrader.get(offer.trader_id) || 0,
    }));
    const rates = allTraders.map((trader) => trader.rate);
    const modalRate = median(rates);
    const officialRows = officialPrices.filter(
      (price) => price.mandi_id === mandi.id && price.crop_id === crop.id
    );
    const officialAverage = officialRows.length
      ? Math.round(officialRows.reduce((sum, price) => sum + Number(price.price_per_q), 0) / officialRows.length)
      : 0;
    const msp = seasonalMsp[crop.slug] || null;
    const today = toISTDateString();
    const totalReportsToday = reports.filter(
      (report) =>
        report.mandi_id === mandi.id &&
        report.crop_id === crop.id &&
        report.status === 'verified' &&
        report.created_at &&
        toISTDateString(report.created_at) === today
    ).length;

    let traders = allTraders.map((trader) => {
      const diffPercent = modalRate
        ? ((trader.rate - modalRate) / modalRate) * 100
        : 0;
      return {
        ...trader,
        diffPercent,
        isBaitWarning:
          trader.confirmationsKnown && diffPercent > 10 && trader.confirmationsToday === 0,
      };
    });

    if (gradeQuery !== 'all') {
      traders = traders.filter((trader) =>
        gradeQuery === 'faq'
          ? trader.gradeCode !== 'A'
          : trader.gradeCode === normalizeGrade(gradeQuery)
      );
    }
    traders = traders.filter((trader) => matchesPayment(trader, paymentQuery));
    if (verifiedOnly) traders = traders.filter((trader) => trader.isVerified);

    if (sort === 'highestRated' || sort === 'rating') {
      traders.sort((a, b) => b.trustScore - a.trustScore || b.rate - a.rate);
    } else if (sort === 'mostConfirmed' || sort === 'confirmed') {
      traders.sort((a, b) => b.confirmationsToday - a.confirmationsToday || b.rate - a.rate);
    } else {
      traders.sort((a, b) => b.rate - a.rate);
    }

    const latestUpdatedAt = allTraders
      .map((trader) => trader.offerUpdatedAt)
      .filter(Boolean)
      .sort((a, b) => new Date(b) - new Date(a))[0] || new Date().toISOString();

    res.json({
      source: 'api',
      mandi: {
        id: mandi.id,
        slug: mandi.slug,
        name: mandi.name,
        district: mandi.district,
        lat: Number(mandi.lat),
        lng: Number(mandi.lng),
      },
      crop: { slug: crop.slug, nameEn: crop.name_en, nameHi: crop.name_hi },
      traders,
      summary: {
        modalRate,
        minRate: rates.length ? Math.min(...rates) : 0,
        maxRate: rates.length ? Math.max(...rates) : 0,
        msp,
        officialAverage,
        totalReportsToday,
        activeCount: allTraders.length,
        latestUpdatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/traders/:traderId/profile', requireAuth, async (req, res, next) => {
  try {
    const trader = await getProfileById(req.params.traderId);
    if (!trader || trader.role !== 'trader') {
      throw httpError(404, 'Trader not found.');
    }
    const summary = await getTraderProfileSummary(trader.id);
    res.json({
      trader: {
        id: trader.id,
        fullName: trader.full_name,
        organizationName: trader.organization_name,
        registeredBusinessName: trader.registered_business_name,
        avatarUrl: trader.avatar_url,
        district: trader.district,
        phone: trader.phone,
        shopPhone: trader.shop_phone,
        shopAddress: trader.shop_address,
        mandiLicenseNumber: trader.mandi_license_number,
        mandiLicenseExpiry: trader.mandi_license_expiry,
        mandiLicenseVerified: trader.mandi_license_verified,
        gstin: trader.gstin,
        gstVerified: trader.gst_verified,
        ownerName: trader.shop_owner_name,
        weighbridgeName: trader.weighbridge_name,
        operatingHours: trader.operating_hours,
        acceptingLotsAfter: trader.accepting_lots_after,
        moistureTestingAvailable: trader.moisture_testing_available,
        paymentImmediateCash: trader.payment_immediate_cash,
        paymentUpi: trader.payment_upi,
        paymentRtgsNeft: trader.payment_rtgs_neft,
        trustScore: trader.trust_score,
      },
      summary,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/traders/:traderId/report', requireAuth, requireRole('farmer', 'verifier'), async (req, res, next) => {
  try {
    const reason = String(req.body?.reason || '');
    const details = cleanText(req.body?.details, 500);
    const mandiId = String(req.body?.mandiId || '').trim();
    if (!reportReasons.has(reason)) throw httpError(400, 'Select a valid report reason.');
    if (!mandiId) throw httpError(400, 'Mandi is required for a trader report.');

    const trader = await getProfileById(req.params.traderId);
    if (!trader || trader.role !== 'trader') throw httpError(404, 'Trader not found.');
    const [mandis, activeOffers] = await Promise.all([
      listMandis(),
      listTraderOffers({ activeOnly: true, traderId: trader.id }),
    ]);
    const mandi = mandis.find((item) => item.id === mandiId || item.slug === mandiId);
    if (!mandi) throw httpError(400, 'Mandi was not found.');
    if (!activeOffers.some((offer) => offer.mandi_id === mandi.id)) {
      throw httpError(400, 'This trader has no active offer at the selected mandi.');
    }

    const report = await createTraderReport({
      reporter_id: req.user.id,
      trader_id: trader.id,
      mandi_id: mandi.id,
      reason,
      details,
    });
    res.status(201).json({ report, message: 'Trader report submitted for review.' });
  } catch (error) {
    next(error);
  }
});

export default router;
