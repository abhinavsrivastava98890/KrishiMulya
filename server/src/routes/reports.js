import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { evaluateReportAnomaly } from '../services/anomalyDetector.js';
import { haversineKm } from '../services/recommendationEngine.js';
import {
  countMatchingReceiptHashes,
  countRecentReportsByReporter,
  createNotification,
  createReport,
  hydrateReports,
  listCrops,
  listMandis,
  listOfficialPrices,
  listReports,
  listValidatorUserIds,
} from '../services/repository.js';
import { saveReceiptFile } from '../services/storageService.js';
import { computeReportTrustPoints } from '../services/trustEngine.js';
import {
  cleanText,
  httpError,
  normalizeGrade,
  toPositiveNumber,
} from '../services/validation.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(httpError(400, 'Only JPG, PNG, WebP images or PDF slips are allowed.'));
  },
});

router.get('/reports/mine', requireAuth, async (req, res, next) => {
  try {
    const mine = await listReports({ reporterId: req.user.id });
    const hydrated = await hydrateReports(mine);
    res.json({ reports: hydrated });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/reports',
  requireAuth,
  requireRole('farmer', 'verifier'),
  upload.single('receipt'),
  async (req, res, next) => {
    try {
      const cropInput = String(req.body?.crop || '').trim();
      const mandiInput = String(req.body?.mandi || '').trim();
      const grade = normalizeGrade(req.body?.grade, 'A');
      const pricePerQ = toPositiveNumber(req.body?.pricePerQ);
      const quantityQ = toPositiveNumber(req.body?.quantityQ);

      if (!cropInput || !mandiInput) throw httpError(400, 'Crop and mandi are required.');
      if (!pricePerQ || pricePerQ > 500000) throw httpError(400, 'Enter a valid price per quintal (₹1 – ₹5,00,000).');
      if (!quantityQ || quantityQ > 50000) throw httpError(400, 'Enter a valid quantity in quintals (up to 50,000q).');

      const [crops, mandis, officialPrices] = await Promise.all([
        listCrops(),
        listMandis(),
        listOfficialPrices(),
      ]);

      const crop = crops.find((c) => c.id === cropInput || c.slug === cropInput);
      const mandi = mandis.find((m) => m.id === mandiInput || m.slug === mandiInput);
      if (!crop) throw httpError(400, 'Selected crop was not found.');
      if (!mandi) throw httpError(400, 'Selected mandi was not found.');

      const officialRow = officialPrices.find(
        (p) => p.mandi_id === mandi.id && p.crop_id === crop.id && p.grade === grade
      );
      const officialPrice = officialRow ? Number(officialRow.price_per_q) : null;

      let receiptMeta = null;
      if (req.file) {
        receiptMeta = await saveReceiptFile(req.file);
      }

      const [matchingHashes, recentCount] = await Promise.all([
        receiptMeta?.receiptHash ? countMatchingReceiptHashes(receiptMeta.receiptHash) : 0,
        countRecentReportsByReporter(req.user.id, 15),
      ]);

      const suppliedLat = req.body?.lat !== undefined && req.body?.lat !== '' ? Number(req.body.lat) : null;
      const suppliedLng = req.body?.lng !== undefined && req.body?.lng !== '' ? Number(req.body.lng) : null;
      const hasSuppliedGps =
        suppliedLat !== null &&
        suppliedLng !== null &&
        Number.isFinite(suppliedLat) &&
        Number.isFinite(suppliedLng) &&
        suppliedLat >= -90 &&
        suppliedLat <= 90 &&
        suppliedLng >= -180 &&
        suppliedLng <= 180;
      const distanceFromMandiKm = hasSuppliedGps
        ? haversineKm(suppliedLat, suppliedLng, Number(mandi.lat), Number(mandi.lng))
        : null;

      const anomaly = evaluateReportAnomaly({
        pricePerQ,
        quantityQ,
        hasReceipt: Boolean(receiptMeta),
        receiptHash: receiptMeta?.receiptHash || null,
        officialPrice,
        recentMatchingHashesCount: matchingHashes,
        reporterRecentCount: recentCount,
        distanceFromMandiKm,
      });

      const potentialTrustPoints = computeReportTrustPoints({
        hasReceipt: Boolean(receiptMeta),
      });

      const lat = hasSuppliedGps ? suppliedLat : Number(mandi.lat);
      const lng = hasSuppliedGps ? suppliedLng : Number(mandi.lng);
      const locationLabel = cleanText(req.body?.locationLabel, 120) || mandi.gate_label || mandi.name;

      const created = await createReport({
        reporter_id: req.user.id,
        reporter_name: req.user.full_name,
        mandi_id: mandi.id,
        crop_id: crop.id,
        grade,
        price_per_q: pricePerQ,
        quantity_q: quantityQ,
        receipt_path: receiptMeta?.receiptPath || null,
        receipt_name: receiptMeta?.receiptName || null,
        receipt_hash: receiptMeta?.receiptHash || null,
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
        location_label: locationLabel,
        captured_at: new Date().toISOString(),
        trust_points_awarded: 0,
        anomaly_score: anomaly.anomalyScore,
        flag_reason: anomaly.flagReason,
        status: anomaly.status,
      });

      // Alert Community Verifiers (+ high-trust validators) when auto-flagged as suspicious
      if (anomaly.status === 'flagged') {
        const validatorIds = await listValidatorUserIds();
        const targets = validatorIds.filter((uid) => uid !== req.user.id);
        await Promise.all(
          targets.map((uid) =>
            createNotification({
              user_id: uid,
              title: `Outlier Report Needs Verification (${mandi.name})`,
              body: `${crop.name_en} ₹${pricePerQ}/q flagged (${anomaly.anomalyScore}/100): ${anomaly.flagReason}`,
              type: 'alert',
            })
          )
        );
      }

      const [hydrated] = await hydrateReports([created]);
      res.status(201).json({
        report: hydrated,
        potentialTrustPoints,
        message:
          anomaly.status === 'flagged'
            ? 'Report submitted and queued for extra verification due to unusual price/receipt check.'
            : `Price submitted for verification. You will earn +${potentialTrustPoints} Trust Points once approved.`,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
