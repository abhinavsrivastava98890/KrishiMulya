import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listCrops, listMandis } from '../services/repository.js';

const router = Router();

router.get('/crops', requireAuth, async (_req, res, next) => {
  try {
    const crops = await listCrops();
    res.json({ crops });
  } catch (err) {
    next(err);
  }
});

router.get('/mandis', requireAuth, async (_req, res, next) => {
  try {
    const mandis = await listMandis();
    res.json({ mandis });
  } catch (err) {
    next(err);
  }
});

export default router;
