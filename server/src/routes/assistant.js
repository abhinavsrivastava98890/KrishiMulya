import { Router } from 'express';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { routeAssistantIntent } from '../services/assistantEngine.js';
import { executeAssistantTool } from '../services/assistantTools.js';
import { cleanText, httpError } from '../services/validation.js';

const router = Router();
const WINDOW_MS = 60 * 1000;
const MAX_PER_WINDOW = 20;
const userBuckets = new Map();

function enforceRateLimit(userId) {
  const now = Date.now();
  if (userBuckets.size > 500) {
    for (const [k, arr] of userBuckets) {
      const fresh = arr.filter((ts) => now - ts < WINDOW_MS);
      if (fresh.length) userBuckets.set(k, fresh);
      else userBuckets.delete(k);
    }
  }
  const bucket = (userBuckets.get(userId) || []).filter((ts) => now - ts < WINDOW_MS);
  if (bucket.length >= MAX_PER_WINDOW) {
    throw httpError(429, 'Too many voice queries. Please wait a moment and try again.');
  }
  bucket.push(now);
  userBuckets.set(userId, bucket);
}

router.get('/assistant/status', requireAuth, (_req, res) => {
  res.json({
    ok: true,
    engine: env.geminiApiKey ? 'gemini' : 'fallback',
    model: env.geminiApiKey ? env.geminiModel : 'local-intent-router',
  });
});

router.post('/assistant/query', requireAuth, async (req, res, next) => {
  try {
    enforceRateLimit(req.user.id);
    const text = cleanText(req.body?.text, 300);
    if (!text) {
      throw httpError(400, 'Please say or type a question.');
    }

    // Auto-prefer Hindi reply when Devanagari script is detected or UI language is 'hi'
    const hasDevanagari = /[\u0900-\u097F]/.test(text);
    const lang = req.body?.lang === 'hi' || hasDevanagari ? 'hi' : 'en';

    const intent = await routeAssistantIntent(text);
    const result = await executeAssistantTool(intent.name, intent.args, {
      user: req.user,
      lang,
    });

    res.json({
      ok: true,
      lang,
      engine: intent.engine,
      tool: result.tool,
      reply: result.reply,
      card: result.card,
      action: result.action,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
