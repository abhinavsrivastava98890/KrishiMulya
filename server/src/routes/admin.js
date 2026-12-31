import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { isSyncRunning, runAgmarknetSync } from '../services/agmarknetSync.js';
import {
  createCrop,
  createMandi,
  createNotification,
  deactivateUserCommercialEntries,
  getProfileById,
  getTraderOfferById,
  invalidateProfileCache,
  listAllCrops,
  listAllMandis,
  listAuditLogs,
  listOfficialPrices,
  listReports,
  listSyncLogs,
  listTraderOffers,
  listTraderReports,
  listUsers,
  logAdminAction,
  updateCrop,
  updateMandi,
  updateProfile,
  updateTraderOffer,
} from '../services/repository.js';
import { uploadImageBuffer } from '../services/storageService.js';
import { cleanText, httpError, isSafeUrl, toNonNegativeNumber, toPositiveNumber } from '../services/validation.js';

const router = Router();
const iconUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(httpError(400, 'Crop icon must be JPG, PNG, or WebP.'));
  },
});

router.use('/admin', requireAuth, requireRole('admin'));

// ---------------------------------------------------------------------------
// Explicit Decentralisation Lockouts (Admin cannot edit rates or approve reports)
// ---------------------------------------------------------------------------
router.post('/admin/official-prices', (_req, res) => {
  res.status(403).json({
    error: 'Official prices are read-only and managed solely via automated Agmarknet sync.',
    code: 'DECENTRALISED_POLICY_LOCK',
  });
});

router.patch('/admin/reports/:id/review', (_req, res) => {
  res.status(403).json({
    error: 'Price report verification is decentralised and handled solely by community consensus.',
    code: 'DECENTRALISED_POLICY_LOCK',
  });
});

// ---------------------------------------------------------------------------
// Governance Overview
// ---------------------------------------------------------------------------
router.get('/admin/overview', async (_req, res, next) => {
  try {
    const [reports, offers, mandis, crops, users, syncLogs] = await Promise.all([
      listReports(),
      listTraderOffers({ activeOnly: true }),
      listAllMandis(),
      listAllCrops(),
      listUsers(),
      listSyncLogs({ limit: 5 }),
    ]);

    const counts = {
      mandisActive: mandis.filter((m) => m.is_active).length,
      mandisTotal: mandis.length,
      cropsActive: crops.filter((c) => c.is_active).length,
      cropsTotal: crops.length,
      usersTotal: users.length,
      verifiersCount: users.filter((u) => !u.is_blocked && u.role === 'verifier').length,
      blockedUsers: users.filter((u) => u.is_blocked).length,
      pendingReports: reports.filter((r) => r.status === 'pending').length,
      flaggedReports: reports.filter((r) => r.status === 'flagged').length,
      consensusResolved: reports.filter((r) => r.verified_by_consensus).length,
      activeOffers: offers.length,
    };

    const mandiChart = mandis
      .filter((m) => m.is_active)
      .map((m) => {
        const mReports = reports.filter((r) => r.mandi_id === m.id);
        return {
          name: m.name.replace(' Mandi', ''),
          verified: mReports.filter((r) => r.status === 'verified').length,
          pending: mReports.filter((r) => r.status === 'pending').length,
          flagged: mReports.filter((r) => r.status === 'flagged').length,
        };
      });

    res.json({
      counts,
      mandiChart,
      lastSync: syncLogs[0] || null,
      syncRunning: isSyncRunning(),
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Gov Agmarknet Sync Monitoring & Read-Only Official Prices
// ---------------------------------------------------------------------------
router.get('/admin/sync/logs', async (_req, res, next) => {
  try {
    const logs = await listSyncLogs({ limit: 30 });
    res.json({ logs, syncRunning: isSyncRunning() });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/sync/agmarknet', async (req, res, next) => {
  try {
    const log = await runAgmarknetSync({ triggeredBy: req.user.id });
    await logAdminAction({
      adminId: req.user.id,
      entityType: 'sync_log',
      entityId: log.id,
      action: `sync_${log.status}`,
      reason: log.error_message || `Fetched ${log.records_fetched}, upserted ${log.records_upserted}`,
    });
    res.json({ log });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/official-prices', async (_req, res, next) => {
  try {
    const [prices, mandis, crops] = await Promise.all([
      listOfficialPrices(),
      listAllMandis(),
      listAllCrops(),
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
    res.json({ prices: hydrated, readOnly: true });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Catalog Management (Mandis & Crops — add/toggle, incl. inactive rows)
// ---------------------------------------------------------------------------
function toSlug(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

router.get('/admin/catalog', async (_req, res, next) => {
  try {
    const [mandis, crops] = await Promise.all([listAllMandis(), listAllCrops()]);
    res.json({ mandis, crops });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/mandis', async (req, res, next) => {
  try {
    const name = cleanText(req.body?.name, 80);
    const district = cleanText(req.body?.district, 80);
    const state = cleanText(req.body?.state, 60) || 'Uttar Pradesh';
    const slug = toSlug(req.body?.slug || name.replace(/\s+mandi$/i, ''));
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const defaultDistanceKm = toPositiveNumber(req.body?.defaultDistanceKm);

    if (!name || !district || !slug) throw httpError(400, 'Name, district, and slug are required.');
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw httpError(400, 'Latitude must be -90..90 and longitude must be -180..180.');
    }
    if (!defaultDistanceKm || defaultDistanceKm > 2500) {
      throw httpError(400, 'Default distance must be between 1 and 2,500 km.');
    }

    const transportRatePerKm = toNonNegativeNumber(req.body?.transportRatePerKm) ?? 50;
    const minTransportFee = toNonNegativeNumber(req.body?.minTransportFee) ?? 500;
    const mandiFeePct = toNonNegativeNumber(req.body?.mandiFeePct) ?? 0.02;
    const handlingFeeFlat = toNonNegativeNumber(req.body?.handlingFeeFlat) ?? 300;
    const labourPerQuintal = toNonNegativeNumber(req.body?.labourPerQuintal) ?? 5;

    if (mandiFeePct > 0.25) {
      throw httpError(400, 'Mandi fee must be a decimal <= 0.25 (e.g. 0.02 for 2%).');
    }
    if (transportRatePerKm > 1000 || minTransportFee > 50000 || handlingFeeFlat > 50000 || labourPerQuintal > 500) {
      throw httpError(400, 'Mandi fee or transport configuration exceeds allowed bounds.');
    }

    const created = await createMandi({
      slug,
      name,
      district,
      state,
      lat,
      lng,
      default_distance_km: Math.round(defaultDistanceKm),
      gate_label: cleanText(req.body?.gateLabel, 120) || `${name} Gate #1`,
      transport_rate_per_km: transportRatePerKm,
      min_transport_fee: minTransportFee,
      mandi_fee_pct: mandiFeePct,
      handling_fee_flat: handlingFeeFlat,
      labour_per_quintal: labourPerQuintal,
    });

    await logAdminAction({
      adminId: req.user.id,
      entityType: 'mandi',
      entityId: created.id,
      action: 'create',
      reason: `Added ${created.name} (${created.district})`,
    });
    res.status(201).json({ mandi: created });
  } catch (err) {
    if (err.code === '23505') return next(httpError(409, 'A mandi with that slug already exists.'));
    next(err);
  }
});

router.patch('/admin/mandis/:id', async (req, res, next) => {
  try {
    const patch = {};
    if (req.body?.name !== undefined) {
      const name = cleanText(req.body.name, 80);
      if (!name) throw httpError(400, 'Mandi name cannot be empty.');
      patch.name = name;
    }
    if (req.body?.district !== undefined) {
      const district = cleanText(req.body.district, 80);
      if (!district) throw httpError(400, 'District cannot be empty.');
      patch.district = district;
    }
    if (typeof req.body?.isActive === 'boolean') patch.is_active = req.body.isActive;
    if (req.body?.defaultDistanceKm !== undefined) {
      const d = toPositiveNumber(req.body.defaultDistanceKm);
      if (!d || d > 2500) throw httpError(400, 'Default distance must be between 1 and 2,500 km.');
      patch.default_distance_km = Math.round(d);
    }
    if (req.body?.transportRatePerKm !== undefined) {
      const v = toNonNegativeNumber(req.body.transportRatePerKm);
      if (v === null || v > 1000) throw httpError(400, 'Transport rate must be between 0 and 1,000 per km.');
      patch.transport_rate_per_km = v;
    }

    const updated = await updateMandi(req.params.id, patch);
    if (!updated) throw httpError(404, 'Mandi not found.');

    await logAdminAction({
      adminId: req.user.id,
      entityType: 'mandi',
      entityId: updated.id,
      action: patch.is_active === false ? 'disable' : patch.is_active === true ? 'enable' : 'update',
      reason: updated.name,
    });
    res.json({ mandi: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/admin/crops', iconUpload.single('icon'), async (req, res, next) => {
  try {
    const nameEn = cleanText(req.body?.nameEn, 60);
    const nameHi = cleanText(req.body?.nameHi, 60) || nameEn;
    const slug = toSlug(req.body?.slug || nameEn);
    const defaultVariety = cleanText(req.body?.defaultVariety, 80) || 'Grade A';
    const sortOrder = Number(req.body?.sortOrder) || 99;

    if (!nameEn || !slug) throw httpError(400, 'Crop name (EN) and slug are required.');

    let iconUrl = cleanText(req.body?.iconUrl, 400);
    if (iconUrl && !isSafeUrl(iconUrl)) {
      throw httpError(400, 'Crop icon URL must be an https/http URL or a local /uploads/ or /assets/ path.');
    }
    if (req.file) {
      iconUrl = await uploadImageBuffer(req.file, { folder: 'krishimulya/crops', prefix: slug });
    }
    if (!iconUrl) {
      iconUrl =
        'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306484/krishimulya/crops/wheat.webp';
    }

    const created = await createCrop({
      slug,
      name_en: nameEn,
      name_hi: nameHi,
      default_variety: defaultVariety,
      icon_url: iconUrl,
      sort_order: sortOrder,
    });

    await logAdminAction({
      adminId: req.user.id,
      entityType: 'crop',
      entityId: created.id,
      action: 'create',
      reason: `Added ${created.name_en} (${created.name_hi})`,
    });
    res.status(201).json({ crop: created });
  } catch (err) {
    if (err.code === '23505') return next(httpError(409, 'A crop with that slug already exists.'));
    next(err);
  }
});

router.patch('/admin/crops/:id', iconUpload.single('icon'), async (req, res, next) => {
  try {
    const patch = {};
    if (req.body?.nameEn !== undefined) {
      const nameEn = cleanText(req.body.nameEn, 60);
      if (!nameEn) throw httpError(400, 'Crop name (EN) cannot be empty.');
      patch.name_en = nameEn;
    }
    if (req.body?.nameHi !== undefined) {
      const nameHi = cleanText(req.body.nameHi, 60);
      if (!nameHi) throw httpError(400, 'Crop name (HI) cannot be empty.');
      patch.name_hi = nameHi;
    }
    if (req.body?.defaultVariety !== undefined) patch.default_variety = cleanText(req.body.defaultVariety, 80);
    if (typeof req.body?.isActive === 'boolean') patch.is_active = req.body.isActive;
    if (req.body?.isActive === 'true') patch.is_active = true;
    if (req.body?.isActive === 'false') patch.is_active = false;
    if (req.file) {
      patch.icon_url = await uploadImageBuffer(req.file, {
        folder: 'krishimulya/crops',
        prefix: req.body?.slug || 'crop',
      });
    }

    const updated = await updateCrop(req.params.id, patch);
    if (!updated) throw httpError(404, 'Crop not found.');

    await logAdminAction({
      adminId: req.user.id,
      entityType: 'crop',
      entityId: updated.id,
      action: patch.is_active === false ? 'disable' : patch.is_active === true ? 'enable' : 'update',
      reason: updated.name_en,
    });
    res.json({ crop: updated });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Users, Spam Blocking & Verifier Role Promotion
// ---------------------------------------------------------------------------
router.get('/admin/users', async (req, res, next) => {
  try {
    const users = await listUsers({
      role: req.query.role ? String(req.query.role) : null,
      blocked: req.query.blocked ?? null,
      q: req.query.q ? String(req.query.q) : '',
    });
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/users/:id/block', async (req, res, next) => {
  try {
    const target = await getProfileById(req.params.id);
    if (!target) throw httpError(404, 'User not found.');
    if (target.id === req.user.id) throw httpError(400, 'You cannot block your own admin account.');
    if (target.role === 'admin') throw httpError(403, 'Cannot block another System Admin account.');

    const reason = cleanText(req.body?.reason, 200) || 'Flagged spam or abusive activity';
    const updated = await updateProfile(target.id, {
      is_blocked: true,
      blocked_reason: reason,
      blocked_at: new Date().toISOString(),
    });
    invalidateProfileCache(target.id);
    // Pause any active commercial offers/demands from a blocked trader immediately
    const paused = await deactivateUserCommercialEntries(target.id);

    await logAdminAction({
      adminId: req.user.id,
      entityType: 'profile',
      entityId: target.id,
      action: 'block',
      reason:
        paused.offersPaused || paused.demandsPaused
          ? `${reason} (paused ${paused.offersPaused} offers, ${paused.demandsPaused} demands)`
          : reason,
    });
    res.json({ user: updated, paused });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/users/:id/unblock', async (req, res, next) => {
  try {
    const target = await getProfileById(req.params.id);
    if (!target) throw httpError(404, 'User not found.');

    const updated = await updateProfile(target.id, {
      is_blocked: false,
      blocked_reason: null,
      blocked_at: null,
    });
    invalidateProfileCache(target.id);

    await logAdminAction({
      adminId: req.user.id,
      entityType: 'profile',
      entityId: target.id,
      action: 'unblock',
      reason: cleanText(req.body?.reason, 200) || 'Account reinstated',
    });
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/users/:id/role', async (req, res, next) => {
  try {
    const nextRole = String(req.body?.role || '').trim().toLowerCase();
    if (!['farmer', 'trader', 'verifier'].includes(nextRole)) {
      throw httpError(400, 'Role can only be changed to farmer, trader, or verifier.');
    }

    const target = await getProfileById(req.params.id);
    if (!target) throw httpError(404, 'User not found.');
    if (target.id === req.user.id) throw httpError(400, 'You cannot change your own role.');
    if (target.role === 'admin') {
      throw httpError(403, 'System Admin accounts cannot be reassigned via this endpoint.');
    }

    const updated = await updateProfile(target.id, { role: nextRole });
    invalidateProfileCache(target.id);
    let paused = { offersPaused: 0, demandsPaused: 0 };
    if (target.role === 'trader' && nextRole !== 'trader') {
      paused = await deactivateUserCommercialEntries(target.id);
    }

    await createNotification({
      user_id: target.id,
      title: nextRole === 'verifier' ? 'Promoted to Community Verifier' : 'Account Role Updated',
      body:
        nextRole === 'verifier'
          ? 'You can now verify pending and outlier mandi price reports in the Verifier Queue.'
          : `Your account role is now set to ${nextRole}.`,
      type: 'info',
    });

    await logAdminAction({
      adminId: req.user.id,
      entityType: 'profile',
      entityId: target.id,
      action: `role_${nextRole}`,
      reason: `Changed ${target.role} -> ${nextRole}`,
    });
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

// Audited spam-offer deactivation only (Admin cannot create/edit offers)
router.patch('/admin/offers/:id/hide', async (req, res, next) => {
  try {
    const existing = await getTraderOfferById(req.params.id);
    if (!existing) throw httpError(404, 'Offer not found.');
    const updated = await updateTraderOffer(existing.id, { is_active: false });
    await logAdminAction({
      adminId: req.user.id,
      entityType: 'trader_offer',
      entityId: existing.id,
      action: 'hide_spam',
      reason: cleanText(req.body?.reason, 200) || 'Deactivated by governance desk',
    });
    res.json({ offer: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/audit-logs', async (req, res, next) => {
  try {
    const logs = await listAuditLogs({ limit: Number(req.query.limit) || 100 });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/trader-reports', async (req, res, next) => {
  try {
    const reports = await listTraderReports({ limit: Number(req.query.limit) || 100 });
    res.json({ reports });
  } catch (err) {
    next(err);
  }
});

export default router;
