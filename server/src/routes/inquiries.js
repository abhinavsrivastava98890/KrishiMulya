import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  createNotification,
  createTraderInquiry,
  createTraderReceipt,
  findPendingTraderInquiry,
  getTraderInquiryById,
  getTraderOfferById,
  getTraderReceiptById,
  getTraderReceiptByInquiryId,
  listFarmerInquiries,
  listTraderInquiries,
  listTraderReceipts,
  updateTraderInquiryStatus,
  updateTraderReceiptStatus,
} from '../services/repository.js';
import { saveReceiptFile } from '../services/storageService.js';
import { cleanText, httpError, toPositiveNumber } from '../services/validation.js';

const router = Router();
const farmerRoles = ['farmer', 'verifier'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(httpError(400, 'Only JPG, PNG, WebP images or PDF slips are allowed.'));
  },
});

router.get('/trader/inquiries', requireAuth, requireRole('trader'), async (req, res, next) => {
  try {
    const inquiries = await listTraderInquiries(req.user.id);
    res.json({ inquiries });
  } catch (err) {
    next(err);
  }
});

router.get('/trader/receipts', requireAuth, requireRole('trader'), async (req, res, next) => {
  try {
    const receipts = await listTraderReceipts(req.user.id);
    res.json({ receipts });
  } catch (err) {
    next(err);
  }
});

router.get('/inquiries/mine', requireAuth, requireRole(...farmerRoles), async (req, res, next) => {
  try {
    const inquiries = await listFarmerInquiries(req.user.id);
    res.json({ inquiries });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/offers/:offerId/inquiries',
  requireAuth,
  requireRole(...farmerRoles),
  async (req, res, next) => {
    try {
      const offer = await getTraderOfferById(req.params.offerId);
      if (!offer || !offer.is_active || !offer.trader_id) {
        throw httpError(404, 'This buying offer is no longer available.');
      }
      if (offer.trader_id === req.user.id) {
        throw httpError(400, 'You cannot send an inquiry to your own offer.');
      }

      const quantityQ = toPositiveNumber(req.body?.quantityQ);
      if (
        !quantityQ ||
        quantityQ < offer.min_qty_q ||
        quantityQ > offer.max_qty_q
      ) {
        throw httpError(
          400,
          `Quantity must be between ${offer.min_qty_q}q and ${offer.max_qty_q}q.`
        );
      }

      const existing = await findPendingTraderInquiry({
        offerId: offer.id,
        farmerId: req.user.id,
      });
      if (existing) throw httpError(409, 'You already have a pending inquiry for this offer.');

      const inquiry = await createTraderInquiry({
        offer_id: offer.id,
        trader_id: offer.trader_id,
        farmer_id: req.user.id,
        crop_id: offer.crop_id,
        mandi_id: offer.mandi_id,
        grade: offer.grade,
        quantity_q: quantityQ,
        offer_price_per_q: offer.offer_price_per_q,
        message: cleanText(req.body?.message, 240) || null,
      });

      await createNotification({
        user_id: offer.trader_id,
        title: 'New farmer inquiry',
        body: `${req.user.full_name} is interested in your ${quantityQ}q ${offer.grade}-grade buying offer.`,
        type: 'offer',
      });
      res.status(201).json({ inquiry, message: 'Inquiry sent to the trader.' });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/trader/inquiries/:id',
  requireAuth,
  requireRole('trader'),
  async (req, res, next) => {
    try {
      const status = String(req.body?.status || '').trim().toLowerCase();
      if (!['accepted', 'rejected'].includes(status)) {
        throw httpError(400, 'Inquiry status must be accepted or rejected.');
      }

      const existing = await getTraderInquiryById(req.params.id);
      if (!existing) throw httpError(404, 'Inquiry not found.');
      if (existing.trader_id !== req.user.id) {
        throw httpError(403, 'You can only respond to your own offer inquiries.');
      }
      if (existing.status !== 'pending') {
        throw httpError(409, 'This inquiry has already been answered.');
      }

      const inquiry = await updateTraderInquiryStatus(req.params.id, req.user.id, status);
      if (!inquiry) throw httpError(409, 'This inquiry has already been answered.');
      await createNotification({
        user_id: inquiry.farmer_id,
        title: status === 'accepted' ? 'Trader accepted your inquiry' : 'Trader declined your inquiry',
        body: `${req.user.organization_name || req.user.full_name} ${status} your ${inquiry.quantity_q}q inquiry.`,
        type: status === 'accepted' ? 'verified' : 'info',
      });
      res.json({ inquiry });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/inquiries/:id/receipt',
  requireAuth,
  requireRole(...farmerRoles),
  upload.single('receipt'),
  async (req, res, next) => {
    try {
      const inquiry = await getTraderInquiryById(req.params.id);
      if (!inquiry) throw httpError(404, 'Inquiry not found.');
      if (inquiry.farmer_id !== req.user.id) {
        throw httpError(403, 'You can only submit receipts for your own inquiries.');
      }
      if (inquiry.status !== 'accepted') {
        throw httpError(409, 'The trader must accept this inquiry before a receipt is submitted.');
      }
      if (await getTraderReceiptByInquiryId(inquiry.id)) {
        throw httpError(409, 'A receipt has already been submitted for this inquiry.');
      }
      if (!req.file) throw httpError(400, 'Attach the mandi receipt or purchase slip.');

      const quantityQ = toPositiveNumber(req.body?.quantityQ);
      const pricePerQ = toPositiveNumber(req.body?.pricePerQ);
      if (!quantityQ || quantityQ > inquiry.quantity_q || quantityQ > 50000) {
        throw httpError(400, `Receipt quantity must be positive and no more than ${inquiry.quantity_q}q.`);
      }
      if (!pricePerQ || pricePerQ > 500000) {
        throw httpError(400, 'Enter a valid receipt rate per quintal (₹1 – ₹5,00,000).');
      }

      const receiptMeta = await saveReceiptFile(req.file);
      const receipt = await createTraderReceipt({
        inquiry_id: inquiry.id,
        trader_id: inquiry.trader_id,
        farmer_id: inquiry.farmer_id,
        crop_id: inquiry.crop_id,
        mandi_id: inquiry.mandi_id,
        quantity_q: quantityQ,
        price_per_q: pricePerQ,
        receipt_path: receiptMeta.receiptPath,
        receipt_name: receiptMeta.receiptName,
        receipt_hash: receiptMeta.receiptHash,
      });
      await createNotification({
        user_id: inquiry.trader_id,
        title: 'Purchase receipt needs confirmation',
        body: `${req.user.full_name} submitted a receipt for ${quantityQ}q at ₹${pricePerQ}/q.`,
        type: 'offer',
      });
      res.status(201).json({ receipt, message: 'Receipt submitted for trader confirmation.' });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/trader/receipts/:id',
  requireAuth,
  requireRole('trader'),
  async (req, res, next) => {
    try {
      const status = String(req.body?.status || '').trim().toLowerCase();
      if (!['confirmed', 'disputed'].includes(status)) {
        throw httpError(400, 'Receipt status must be confirmed or disputed.');
      }
      const existing = await getTraderReceiptById(req.params.id);
      if (!existing) throw httpError(404, 'Receipt not found.');
      if (existing.trader_id !== req.user.id) {
        throw httpError(403, 'You can only review receipts for your own offers.');
      }
      if (existing.status !== 'pending') {
        throw httpError(409, 'This receipt has already been reviewed.');
      }

      const traderNote = cleanText(req.body?.note, 240) || null;
      const receipt = await updateTraderReceiptStatus(
        req.params.id,
        req.user.id,
        status,
        traderNote
      );
      if (!receipt) throw httpError(409, 'This receipt has already been reviewed.');
      await createNotification({
        user_id: receipt.farmer_id,
        title: status === 'confirmed' ? 'Purchase receipt confirmed' : 'Purchase receipt needs review',
        body: status === 'confirmed'
          ? `${req.user.organization_name || req.user.full_name} confirmed your ${receipt.quantity_q}q receipt.`
          : `${req.user.organization_name || req.user.full_name} disputed your receipt${traderNote ? `: ${traderNote}` : '.'}`,
        type: status === 'confirmed' ? 'verified' : 'warning',
      });
      res.json({ receipt });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
