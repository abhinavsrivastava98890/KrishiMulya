import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  createNotification,
  getProfileById,
  getReportById,
  hydrateReports,
  listCrops,
  listMandis,
  listOfficialPrices,
  listReports,
  listTraderOffers,
  logAdminAction,
  updateProfile,
  updateReport,
  upsertOfficialPrice,
} from '../services/repository.js';
import { computeReportTrustPoints } from '../services/trustEngine.js';
import {
  cleanText,
  httpError,
  normalizeGrade,
  normalizeReviewStatus,
  toPositiveNumber,
} from '../services/validation.js';

const router = Router();

router.use('/admin', requireAuth, requireRole('admin'));

router.get('/admin/overview', async (_req, res, next) => {
  try {
    const [reports, offers, mandis, crops] = await Promise.all([
      listReports(),
      listTraderOffers({ activeOnly: true }),
      listMandis(),
      listCrops(),
    ]);

    const counts = {
      total: reports.length,
      pending: reports.filter((r) => r.status === 'pending').length,
      verified: reports.filter((r) => r.status === 'verified').length,
      flagged: reports.filter((r) => r.status === 'flagged').length,
      rejected: reports.filter((r) => r.status === 'rejected').length,
      activeOffers: offers.length,
      mandis: mandis.length,
      crops: crops.length,
    };

    // Breakdown by mandi for Recharts bar chart
    const mandiChart = mandis.map((m) => {
      const mReports = reports.filter((r) => r.mandi_id === m.id);
      return {
        name: m.name.replace(' Mandi', ''),
        verified: mReports.filter((r) => r.status === 'verified').length,
        pending: mReports.filter((r) => r.status === 'pending').length,
        flagged: mReports.filter((r) => r.status === 'flagged').length,
      };
    });

    res.json({ counts, mandiChart });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/reports', async (req, res, next) => {
  try {
    const status = String(req.query.status || 'all').toLowerCase();
    const reports = await listReports({ status });
    const hydrated = await hydrateReports(reports);
    res.json({ reports: hydrated });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/reports/:id/review', async (req, res, next) => {
  try {
    const existing = await getReportById(req.params.id);
    if (!existing) throw httpError(404, 'Report not found.');

    const nextStatus = normalizeReviewStatus(req.body?.status);
    if (!nextStatus || !['verified', 'flagged', 'rejected'].includes(nextStatus)) {
      throw httpError(400, 'Review status must be verified, flagged, or rejected.');
    }

    const adminNotes = cleanText(req.body?.adminNotes, 240) || null;
    const hasReceipt = Boolean(existing.receipt_path || existing.receipt_name);

    let trustPointsAwarded = Number(existing.trust_points_awarded || 0);
    let trustDelta = 0;

    if (nextStatus === 'verified' && existing.status !== 'verified') {
      const targetPts = computeReportTrustPoints({ hasReceipt });
      trustDelta = targetPts - trustPointsAwarded;
      trustPointsAwarded = targetPts;
    } else if (nextStatus === 'rejected' && existing.status === 'verified') {
      trustDelta = -trustPointsAwarded;
      trustPointsAwarded = 0;
    }

    const updated = await updateReport(existing.id, {
      status: nextStatus,
      admin_notes: adminNotes,
      reviewed_by: req.user.id,
      reviewed_at: new Date().toISOString(),
      trust_points_awarded: trustPointsAwarded,
    });

    // Adjust farmer trust score safely when verified/rejected
    if (existing.reporter_id && trustDelta !== 0) {
      const reporter = await getProfileById(existing.reporter_id);
      if (reporter) {
        const nextScore = Math.max(10, Math.min(100, Number(reporter.trust_score || 60) + (trustDelta > 0 ? 5 : -8)));
        await updateProfile(reporter.id, { trust_score: nextScore });
      }
    }

    const [hydrated] = await hydrateReports([updated]);

    if (existing.reporter_id) {
      const titleMap = {
        verified: `Report Verified (+${trustPointsAwarded} Trust Points)`,
        rejected: 'Report Rejected',
        flagged: 'Report Needs Additional Review',
      };
      await createNotification({
        user_id: existing.reporter_id,
        title: titleMap[nextStatus],
        body: `${hydrated.mandiName} · ${hydrated.cropName} (₹${hydrated.price_per_q}/q)${adminNotes ? ` — ${adminNotes}` : ''}`,
        type: nextStatus === 'verified' ? 'verified' : 'warning',
      });
    }

    await logAdminAction({
      adminId: req.user.id,
      entityType: 'price_report',
      entityId: existing.id,
      action: nextStatus,
      reason: adminNotes,
    });

    res.json({ report: hydrated });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/official-prices', async (_req, res, next) => {
  try {
    const [prices, mandis, crops] = await Promise.all([
      listOfficialPrices(),
      listMandis(),
      listCrops(),
    ]);
    const mandiMap = new Map(mandis.map((m) => [m.id, m]));
    const cropMap = new Map(crops.map((c) => [c.id, c]));
    const hydrated = prices.map((p) => ({
      ...p,
      mandiName: mandiMap.get(p.mandi_id)?.name || '',
      mandiSlug: mandiMap.get(p.mandi_id)?.slug || '',
      cropName: cropMap.get(p.crop_id)?.name_en || '',
      cropSlug: cropMap.get(p.crop_id)?.slug || '',
    }));
    res.json({ prices: hydrated });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/official-prices', async (req, res, next) => {
  try {
    const mandiInput = String(req.body?.mandi || '').trim();
    const cropInput = String(req.body?.crop || '').trim();
    const grade = normalizeGrade(req.body?.grade, 'A');
    const pricePerQ = toPositiveNumber(req.body?.pricePerQ);
    if (!mandiInput || !cropInput || !pricePerQ) {
      throw httpError(400, 'Mandi, crop, and valid official price are required.');
    }

    const [mandis, crops] = await Promise.all([listMandis(), listCrops()]);
    const mandi = mandis.find((m) => m.id === mandiInput || m.slug === mandiInput);
    const crop = crops.find((c) => c.id === cropInput || c.slug === cropInput);
    if (!mandi || !crop) throw httpError(400, 'Invalid mandi or crop.');

    const saved = await upsertOfficialPrice({
      mandiId: mandi.id,
      cropId: crop.id,
      grade,
      pricePerQ,
    });

    await logAdminAction({
      adminId: req.user.id,
      entityType: 'official_price',
      entityId: saved.id,
      action: 'upsert',
      reason: `${mandi.name} ${crop.name_en} Grade ${grade} -> ₹${pricePerQ}/q`,
    });

    res.status(201).json({
      price: {
        ...saved,
        mandiName: mandi.name,
        mandiSlug: mandi.slug,
        cropName: crop.name_en,
        cropSlug: crop.slug,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
