import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  createCropDemand,
  deleteCropDemand,
  getCropDemandById,
  hydrateDemands,
  listCropDemands,
  listCrops,
  listMandis,
  updateCropDemand,
} from '../services/repository.js';
import { cleanText, httpError, normalizeGrade, toPositiveNumber } from '../services/validation.js';

const router = Router();
const ALLOWED_URGENCY = new Set(['low', 'medium', 'high']);

router.get('/demands', requireAuth, async (req, res, next) => {
  try {
    const scope = String(req.query.scope || 'active');
    const isMine = scope === 'mine' && req.user.role === 'trader';
    const cropSlug = req.query.crop ? String(req.query.crop).trim().toLowerCase() : null;
    const mandiSlug = req.query.mandi ? String(req.query.mandi).trim().toLowerCase() : null;

    const demands = await listCropDemands({
      activeOnly: !isMine,
      traderId: isMine ? req.user.id : null,
      cropSlug,
      mandiSlug,
    });
    const hydrated = await hydrateDemands(demands);
    res.json({ demands: hydrated });
  } catch (err) {
    next(err);
  }
});

router.post('/demands', requireAuth, requireRole('trader'), async (req, res, next) => {
  try {
    const cropInput = String(req.body?.crop || '').trim();
    const mandiInput = String(req.body?.mandi || '').trim();
    const grade = normalizeGrade(req.body?.grade, 'A');
    const neededQtyQ = toPositiveNumber(req.body?.neededQtyQ);
    const urgencyRaw = String(req.body?.urgency || 'medium').trim().toLowerCase();
    const urgency = ALLOWED_URGENCY.has(urgencyRaw) ? urgencyRaw : 'medium';
    const notes = cleanText(req.body?.notes, 240) || null;

    if (!cropInput || !mandiInput) throw httpError(400, 'Crop and mandi are required.');
    if (!neededQtyQ || neededQtyQ > 50000) {
      throw httpError(400, 'Enter a valid required quantity (up to 50,000q).');
    }

    const [crops, mandis] = await Promise.all([listCrops(), listMandis()]);
    const crop = crops.find((c) => c.id === cropInput || c.slug === cropInput);
    const mandi = mandis.find((m) => m.id === mandiInput || m.slug === mandiInput);
    if (!crop || !mandi) throw httpError(400, 'Invalid crop or mandi selected.');

    const created = await createCropDemand({
      trader_id: req.user.id,
      mandi_id: mandi.id,
      crop_id: crop.id,
      grade,
      needed_qty_q: neededQtyQ,
      urgency,
      notes,
    });
    const [hydrated] = await hydrateDemands([created]);
    res.status(201).json({ demand: hydrated });
  } catch (err) {
    next(err);
  }
});

router.patch('/demands/:id', requireAuth, requireRole('trader'), async (req, res, next) => {
  try {
    const existing = await getCropDemandById(req.params.id);
    if (!existing) throw httpError(404, 'Crop demand not found.');
    if (existing.trader_id !== req.user.id) {
      throw httpError(403, 'You can only update your own crop demands.');
    }

    const patch = {};
    if (req.body?.neededQtyQ !== undefined) {
      const qty = toPositiveNumber(req.body.neededQtyQ);
      if (!qty || qty > 50000) throw httpError(400, 'Quantity must be between 1 and 50,000q.');
      patch.needed_qty_q = qty;
    }
    if (req.body?.grade !== undefined) patch.grade = normalizeGrade(req.body.grade, existing.grade);
    if (req.body?.urgency !== undefined) {
      const u = String(req.body.urgency).trim().toLowerCase();
      if (ALLOWED_URGENCY.has(u)) patch.urgency = u;
    }
    if (req.body?.notes !== undefined) patch.notes = cleanText(req.body.notes, 240) || null;
    if (typeof req.body?.isActive === 'boolean') patch.is_active = req.body.isActive;

    const updated = await updateCropDemand(existing.id, patch);
    const [hydrated] = await hydrateDemands([updated]);
    res.json({ demand: hydrated });
  } catch (err) {
    next(err);
  }
});

router.delete('/demands/:id', requireAuth, requireRole('trader'), async (req, res, next) => {
  try {
    const existing = await getCropDemandById(req.params.id);
    if (!existing) throw httpError(404, 'Crop demand not found.');
    if (existing.trader_id !== req.user.id) {
      throw httpError(403, 'You can only delete your own crop demands.');
    }
    await deleteCropDemand(existing.id);
    res.json({ deleted: true, id: existing.id });
  } catch (err) {
    next(err);
  }
});

export default router;
