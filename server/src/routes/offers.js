import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  createTraderOffer,
  deleteTraderOffer,
  getTraderOfferById,
  hydrateOffers,
  listCrops,
  listMandis,
  listTraderOffers,
  updateTraderOffer,
} from '../services/repository.js';
import {
  cleanText,
  httpError,
  normalizeGrade,
  toPositiveNumber,
} from '../services/validation.js';

const router = Router();

router.get('/offers', requireAuth, async (req, res, next) => {
  try {
    const scope = String(req.query.scope || 'active');
    const isMine = scope === 'mine' && req.user.role === 'trader';
    const isAll = scope === 'all' && req.user.role === 'admin';

    const offers = await listTraderOffers({
      activeOnly: !isMine && !isAll,
      traderId: isMine ? req.user.id : null,
    });
    const hydrated = await hydrateOffers(offers);
    res.json({ offers: hydrated });
  } catch (err) {
    next(err);
  }
});

router.post('/offers', requireAuth, requireRole('trader'), async (req, res, next) => {
  try {
    const cropInput = String(req.body?.crop || '').trim();
    const mandiInput = String(req.body?.mandi || '').trim();
    const grade = normalizeGrade(req.body?.grade, 'A');
    const offerPricePerQ = toPositiveNumber(req.body?.offerPricePerQ);
    const minQtyQ = toPositiveNumber(req.body?.minQtyQ) || 5;
    const maxQtyQ = toPositiveNumber(req.body?.maxQtyQ);
    const buyerName =
      cleanText(req.body?.buyerName, 100) ||
      req.user.organization_name ||
      req.user.full_name;
    const buyerType = req.body?.buyerType === 'trader' ? 'trader' : 'fpo';
    const contactPhone = cleanText(req.body?.contactPhone, 24) || req.user.phone || null;
    const notes = cleanText(req.body?.notes, 240) || null;

    if (!cropInput || !mandiInput) throw httpError(400, 'Crop and mandi are required.');
    if (!offerPricePerQ || offerPricePerQ > 500000) {
      throw httpError(400, 'Enter a valid offer price per quintal (₹1 – ₹5,00,000).');
    }
    if (!maxQtyQ || maxQtyQ > 50000 || minQtyQ > 50000 || maxQtyQ < minQtyQ) {
      throw httpError(400, 'Enter valid quantities (max >= min, up to 50,000q).');
    }

    const [crops, mandis] = await Promise.all([listCrops(), listMandis()]);
    const crop = crops.find((c) => c.id === cropInput || c.slug === cropInput);
    const mandi = mandis.find((m) => m.id === mandiInput || m.slug === mandiInput);
    if (!crop || !mandi) throw httpError(400, 'Invalid crop or mandi selected.');

    const created = await createTraderOffer({
      trader_id: req.user.id,
      mandi_id: mandi.id,
      crop_id: crop.id,
      grade,
      offer_price_per_q: offerPricePerQ,
      min_qty_q: minQtyQ,
      max_qty_q: maxQtyQ,
      buyer_name: buyerName,
      buyer_type: buyerType,
      contact_phone: contactPhone,
      notes,
      is_active: true,
    });

    const [hydrated] = await hydrateOffers([created]);
    res.status(201).json({ offer: hydrated });
  } catch (err) {
    next(err);
  }
});

router.patch('/offers/:id', requireAuth, requireRole('trader'), async (req, res, next) => {
  try {
    const existing = await getTraderOfferById(req.params.id);
    if (!existing) throw httpError(404, 'Buying offer not found.');
    if (existing.trader_id !== req.user.id) {
      throw httpError(403, 'You can only update your own offers.');
    }

    const patch = {};
    if (req.body?.offerPricePerQ !== undefined) {
      const price = toPositiveNumber(req.body.offerPricePerQ);
      if (!price || price > 500000) throw httpError(400, 'Offer price must be between ₹1 and ₹5,00,000 per quintal.');
      patch.offer_price_per_q = price;
    }
    if (req.body?.minQtyQ !== undefined) {
      const minQ = toPositiveNumber(req.body.minQtyQ);
      if (!minQ || minQ > 50000) throw httpError(400, 'Min quantity must be between 1 and 50,000q.');
      patch.min_qty_q = minQ;
    }
    if (req.body?.maxQtyQ !== undefined) {
      const maxQ = toPositiveNumber(req.body.maxQtyQ);
      if (!maxQ || maxQ > 50000) throw httpError(400, 'Max quantity must be between 1 and 50,000q.');
      patch.max_qty_q = maxQ;
    }
    if (req.body?.grade !== undefined) patch.grade = normalizeGrade(req.body.grade, existing.grade);
    if (req.body?.notes !== undefined) patch.notes = cleanText(req.body.notes, 240) || null;
    if (typeof req.body?.isActive === 'boolean') patch.is_active = req.body.isActive;

    const nextMin = patch.min_qty_q ?? Number(existing.min_qty_q);
    const nextMax = patch.max_qty_q ?? Number(existing.max_qty_q);
    if (nextMax < nextMin) {
      throw httpError(400, 'Max quantity must be greater than or equal to min quantity.');
    }

    const updated = await updateTraderOffer(existing.id, patch);
    const [hydrated] = await hydrateOffers([updated]);
    res.json({ offer: hydrated });
  } catch (err) {
    next(err);
  }
});

router.delete('/offers/:id', requireAuth, requireRole('trader'), async (req, res, next) => {
  try {
    const existing = await getTraderOfferById(req.params.id);
    if (!existing) throw httpError(404, 'Buying offer not found.');
    if (existing.trader_id !== req.user.id) {
      throw httpError(403, 'You can only delete your own offers.');
    }
    await deleteTraderOffer(existing.id);
    res.json({ deleted: true, id: existing.id });
  } catch (err) {
    next(err);
  }
});

export default router;
