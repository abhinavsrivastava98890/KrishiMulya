import { env } from '../config/env.js';

const GEMINI_TIMEOUT_MS = 8000;

const TOOL_DECLARATIONS = [
  {
    name: 'get_mandi_price',
    description:
      'Get current mandi price (and net return on a lot) for a specific crop and optionally a specific mandi in KrishiMulya.',
    parameters: {
      type: 'OBJECT',
      properties: {
        crop: { type: 'STRING', description: 'Crop name in English or Hindi, e.g. wheat, rice, potato, onion, tomato' },
        mandi: { type: 'STRING', description: 'Optional mandi name, e.g. kanpur, unnao, etawah, kannauj, fatehpur' },
        qty: { type: 'NUMBER', description: 'Quantity in quintals (default 20)' },
        grade: { type: 'STRING', description: 'Optional grade A, B, or C' },
      },
      required: ['crop'],
    },
  },
  {
    name: 'get_best_mandi_profit',
    description: 'Find which mandi yields the highest net earnings after transport and mandi fees for selling a crop.',
    parameters: {
      type: 'OBJECT',
      properties: {
        crop: { type: 'STRING', description: 'Crop name, e.g. wheat, rice, potato, onion, tomato' },
        qty: { type: 'NUMBER', description: 'Quantity in quintals (default 20)' },
      },
      required: ['crop'],
    },
  },
  {
    name: 'get_top_arbitrage',
    description: 'Find the top live APMC buy-low sell-high arbitrage spread opportunity in a state.',
    parameters: {
      type: 'OBJECT',
      properties: {
        state: { type: 'STRING', description: 'State name: Uttar Pradesh, Punjab, Maharashtra, or Madhya Pradesh' },
        crop: { type: 'STRING', description: 'Optional commodity filter' },
        qty: { type: 'NUMBER', description: 'Lot quantity in quintals (default 20)' },
      },
    },
  },
  {
    name: 'get_trader_offers',
    description: 'Find the best active trader/FPO buying offer for a crop and optional mandi.',
    parameters: {
      type: 'OBJECT',
      properties: {
        crop: { type: 'STRING', description: 'Optional crop name' },
        mandi: { type: 'STRING', description: 'Optional mandi name' },
      },
    },
  },
  {
    name: 'get_my_price_alerts',
    description: 'Check the logged-in user’s saved price alerts watchlist.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'get_my_activity_summary',
    description: 'Summarize the logged-in farmer or trader inquiries and purchase receipts.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'get_verifier_queue_summary',
    description: 'Count pending and flagged price reports waiting for community verification.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'navigate_to_screen',
    description: 'Direct the user to an allowlisted KrishiMulya screen.',
    parameters: {
      type: 'OBJECT',
      properties: {
        screen: {
          type: 'STRING',
          enum: [
            'home',
            'compare',
            'calculator',
            'arbitrage',
            'report',
            'inquiries',
            'rates',
            'new_offer',
            'verifier',
            'profile',
            'admin_sync',
          ],
        },
      },
      required: ['screen'],
    },
  },
  {
    name: 'out_of_scope',
    description: 'Use whenever the user asks about anything unrelated to KrishiMulya mandi prices, profit, arbitrage, offers, alerts, or navigation (e.g. sports, jokes, politics, essays, general chat).',
    parameters: { type: 'OBJECT', properties: {} },
  },
];

const SYSTEM_INSTRUCTION =
  'You are the intent router for KrishiMulya, an Indian APMC mandi pricing app. ' +
  'You MUST call exactly ONE declared function matching the user request in Hindi, Hinglish, or English. ' +
  'Translate Hindi crop/mandi names (गेहूँ=wheat, आलू=potato, प्याज=onion, टमाटर=tomato, चावल/धान=rice; कानपुर=kanpur, उन्नाव=unnao, इटावा=etawah, कन्नौज=kannauj, फतेहपुर=fatehpur). ' +
  'For unrelated questions (cricket, jokes, coding, weather, general knowledge), ALWAYS call out_of_scope.';

function extractCrop(text) {
  if (/wheat|gehu|gehun|गेहूँ|गेहूं/.test(text)) return 'wheat';
  if (/potato|aloo|aalu|alu|आलू/.test(text)) return 'potato';
  if (/onion|pyaz|pyaaz|प्याज|प्याज़/.test(text)) return 'onion';
  if (/tomato|tamatar|टमाटर/.test(text)) return 'tomato';
  if (/rice|paddy|chawal|dhan|basmati|चावल|धान/.test(text)) return 'rice';
  return '';
}

function extractMandi(text) {
  if (/kanpur|कानपुर/.test(text)) return 'kanpur';
  if (/unnao|उन्नाव/.test(text)) return 'unnao';
  if (/etawah|इटावा/.test(text)) return 'etawah';
  if (/kannauj|kannuj|कन्नौज/.test(text)) return 'kannauj';
  if (/fatehpur|फतेहपुर/.test(text)) return 'fatehpur';
  return '';
}

function extractState(text) {
  if (/punjab|पंजाब|\bpb\b/.test(text)) return 'Punjab';
  if (/maha|महाराष्ट्र|\bmh\b/.test(text)) return 'Maharashtra';
  if (/madhya|मध्य|\bmp\b/.test(text)) return 'Madhya Pradesh';
  return 'Uttar Pradesh';
}

function extractQty(text) {
  const m = text.match(/(\d{1,3})\s*(q|quintal|क्विंटल|क्विं|bori|बोरी)?/i);
  if (!m) return 20;
  const n = Number(m[1]);
  return Number.isFinite(n) && n >= 1 && n <= 500 ? n : 20;
}

/**
 * Deterministic Hindi/Hinglish/English intent router.
 * Used when GEMINI_API_KEY is missing, rate-limited, or unreachable.
 */
export function routeIntentFallback(queryText) {
  const t = String(queryText || '').trim().toLowerCase();
  const crop = extractCrop(t);
  const mandi = extractMandi(t);
  const qty = extractQty(t);

  // Explicit navigation intents
  if (/(open|kholo|show|dikhao|le chalo|खोलो|खोलें|दिखाओ)/.test(t)) {
    if (/(calculator|calc|कैलकुलेटर|हिसाब)/.test(t)) return { name: 'navigate_to_screen', args: { screen: 'calculator' } };
    if (/(report|parchi|पर्ची|रिपोर्ट डाल)/.test(t) && !/(verify|queue|कतार)/.test(t)) {
      return { name: 'navigate_to_screen', args: { screen: 'report' } };
    }
    if (/(compare|tulna|तुलना)/.test(t)) return { name: 'navigate_to_screen', args: { screen: 'compare' } };
    if (/(profile|प्रोफ़ाइल|प्रोफाइल)/.test(t)) return { name: 'navigate_to_screen', args: { screen: 'profile' } };
    if (/(home|dashboard|होम|डैशबोर्ड)/.test(t)) return { name: 'navigate_to_screen', args: { screen: 'home' } };
  }

  // Arbitrage / spread gap
  if (/(arbitrage|spread|gap|antar|diff|difference|आर्बिट्राज|अंतर|गैप|सस्ता.*मह)/.test(t)) {
    return { name: 'get_top_arbitrage', args: { state: extractState(t), crop, qty } };
  }

  // Alerts
  if (/(alert|अलर्ट|notify|सूचना)/.test(t)) {
    return { name: 'get_my_price_alerts', args: {} };
  }

  // Verifier queue
  if (/(verify|queue|pending report|flagged|सत्यापन|कतार|जाँच)/.test(t)) {
    return { name: 'get_verifier_queue_summary', args: {} };
  }

  // Inquiries / receipts
  if (/(inquir|receipt|पूछताछ|रसीद|status)/.test(t)) {
    return { name: 'get_my_activity_summary', args: {} };
  }

  // Trader / buyer offers
  if (/(offer|buyer|trader|kharid|vyapari|खरीदार|व्यापारी|ऑफर)/.test(t)) {
    return { name: 'get_trader_offers', args: { crop, mandi } };
  }

  // Best mandi for profit / where to sell
  if (/(where.*sell|best.*mandi|best.*place|highest|profit|munafa|fayda|kahan.*bech|कहाँ बेच|कहां बेच|सबसे ज़्यादा|सबसे ज्यादा|मुनाफा|फायदा)/.test(t)) {
    return { name: 'get_best_mandi_profit', args: { crop: crop || 'wheat', qty } };
  }

  // Direct crop / mandi price query
  if (crop || mandi || /(price|rate|bhav|भाव|रेट|कीमत|mandi|मंडी)/.test(t)) {
    return { name: 'get_mandi_price', args: { crop: crop || 'wheat', mandi, qty } };
  }

  return { name: 'out_of_scope', args: {} };
}

export async function routeAssistantIntent(queryText) {
  if (!env.geminiApiKey) {
    return { ...routeIntentFallback(queryText), engine: 'fallback' };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: 'user', parts: [{ text: String(queryText).slice(0, 300) }] }],
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        toolConfig: { functionCallingConfig: { mode: 'ANY' } },
        generationConfig: { temperature: 0 },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini HTTP ${response.status}`);
    }

    const payload = await response.json();
    const parts = payload?.candidates?.[0]?.content?.parts || [];
    const fnCall = parts.find((p) => p?.functionCall)?.functionCall;

    if (!fnCall?.name || !TOOL_DECLARATIONS.some((d) => d.name === fnCall.name)) {
      return { ...routeIntentFallback(queryText), engine: 'fallback' };
    }

    return {
      name: fnCall.name,
      args: fnCall.args && typeof fnCall.args === 'object' ? fnCall.args : {},
      engine: 'gemini',
    };
  } catch (err) {
    console.warn('[KrishiMulya Assistant] Falling back to local intent router:', err.message);
    return { ...routeIntentFallback(queryText), engine: 'fallback' };
  } finally {
    clearTimeout(timer);
  }
}
