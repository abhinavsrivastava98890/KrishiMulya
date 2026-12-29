import { env } from '../config/env.js';
import { SUPPORTED_ARBITRAGE_STATES } from '../data/upDistrictCoords.js';
import { fetchAgmarknetRecords } from './agmarknetSync.js';
import { buildClusterArbitrageResult, buildLiveArbitrageResult } from './arbitrageEngine.js';
import { isTrustedValidator, TRADER_VOTE_TRUST_THRESHOLD } from './consensusEngine.js';
import { buildMandiComparisons } from './recommendationEngine.js';
import {
  listCrops,
  listFarmerInquiries,
  listMandis,
  listOfficialPrices,
  listPriceAlerts,
  listReports,
  listTraderInquiries,
  listTraderOffers,
  listTraderReceipts,
} from './repository.js';

function inr(n) {
  return `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
}

function pickLang(lang) {
  return lang === 'hi' ? 'hi' : 'en';
}

const CROP_NAME_HI = {
  wheat: 'गेहूँ',
  rice: 'चावल',
  potato: 'आलू',
  onion: 'प्याज',
  tomato: 'टमाटर',
};

const MANDI_NAME_HI = {
  kanpur: 'कानपुर मंडी',
  unnao: 'उन्नाव मंडी',
  etawah: 'इटावा मंडी',
  kannauj: 'कन्नौज मंडी',
  fatehpur: 'फतेहपुर मंडी',
};

const SCREEN_CATALOG = {
  home: {
    routeFor: (role) => (role === 'admin' ? '/admin' : role === 'trader' ? '/trader' : role === 'verifier' ? '/verifier' : '/farmer'),
    roles: ['farmer', 'trader', 'verifier', 'admin'],
    labelEn: 'Home Dashboard',
    labelHi: 'होम डैशबोर्ड',
  },
  compare: {
    routeFor: () => '/farmer/compare',
    roles: ['farmer', 'trader', 'verifier', 'admin'],
    labelEn: 'Compare Mandis',
    labelHi: 'मंडी तुलना',
  },
  calculator: {
    routeFor: () => '/farmer/calculator',
    roles: ['farmer', 'trader', 'verifier', 'admin'],
    labelEn: 'Net Profit Calculator',
    labelHi: 'मुनाफा कैलकुलेटर',
  },
  arbitrage: {
    routeFor: () => '/arbitrage',
    roles: ['farmer', 'trader', 'verifier', 'admin'],
    labelEn: 'APMC Arbitrage Dashboard',
    labelHi: 'APMC आर्बिट्राज डैशबोर्ड',
  },
  report: {
    routeFor: () => '/farmer/report',
    roles: ['farmer', 'verifier'],
    labelEn: 'Report Mandi Price',
    labelHi: 'भाव रिपोर्ट करें',
  },
  inquiries: {
    routeFor: (role) => (role === 'trader' ? '/trader?tab=inquiries' : '/farmer/inquiries'),
    roles: ['farmer', 'trader', 'verifier'],
    labelEn: 'Inquiries',
    labelHi: 'पूछताछ',
  },
  rates: {
    routeFor: () => '/trader/rates',
    roles: ['trader'],
    labelEn: 'My Buying Rates',
    labelHi: 'मेरे खरीद भाव',
  },
  new_offer: {
    routeFor: () => '/trader/new',
    roles: ['trader'],
    labelEn: 'Post Buying Offer',
    labelHi: 'नया ऑफर डालें',
  },
  verifier: {
    routeFor: () => '/verifier',
    roles: ['verifier', 'farmer', 'trader'],
    labelEn: 'Verification Queue',
    labelHi: 'सत्यापन कतार',
  },
  profile: {
    routeFor: () => '/profile',
    roles: ['farmer', 'trader', 'verifier', 'admin'],
    labelEn: 'Profile & Price Alerts',
    labelHi: 'प्रोफ़ाइल व अलर्ट',
  },
  admin_sync: {
    routeFor: () => '/admin/sync',
    roles: ['admin'],
    labelEn: 'Gov Sync Monitor',
    labelHi: 'सरकारी सिंक मॉनिटर',
  },
};

function resolveCrop(rawCrop, crops) {
  const q = String(rawCrop || '').trim().toLowerCase();
  if (!q) return crops[0] || null;
  const alias = {
    wheat: 'wheat', gehu: 'wheat', gehun: 'wheat', 'गेहूँ': 'wheat', 'गेहूं': 'wheat',
    rice: 'rice', chawal: 'rice', paddy: 'rice', dhan: 'rice', basmati: 'rice', 'चावल': 'rice', 'धान': 'rice',
    potato: 'potato', aloo: 'potato', aalu: 'potato', alu: 'potato', 'आलू': 'potato',
    onion: 'onion', pyaz: 'onion', pyaaz: 'onion', 'प्याज': 'onion', 'प्याज़': 'onion',
    tomato: 'tomato', tamatar: 'tomato', 'टमाटर': 'tomato',
  };
  const slug = alias[q] || q;
  return (
    crops.find(
      (c) =>
        c.slug === slug ||
        c.name_en.toLowerCase() === slug ||
        c.name_hi === rawCrop
    ) || null
  );
}

function resolveMandi(rawMandi, mandis) {
  const q = String(rawMandi || '').trim().toLowerCase();
  if (!q) return null;
  const alias = {
    kanpur: 'kanpur', 'कानपुर': 'kanpur',
    unnao: 'unnao', 'उन्नाव': 'unnao',
    etawah: 'etawah', 'इटावा': 'etawah',
    kannauj: 'kannauj', kannuj: 'kannauj', 'कन्नौज': 'kannauj',
    fatehpur: 'fatehpur', 'फतेहपुर': 'fatehpur',
  };
  const slug = alias[q] || q;
  return (
    mandis.find(
      (m) =>
        m.slug === slug ||
        m.name.toLowerCase().includes(slug) ||
        m.district.toLowerCase().includes(slug)
    ) || null
  );
}

function resolveState(rawState) {
  const q = String(rawState || '').trim().toLowerCase();
  if (!q) return env.agmarknetState || 'Uttar Pradesh';
  if (q === 'up' || q.includes('uttar')) return 'Uttar Pradesh';
  if (q === 'pb' || q.includes('punjab') || q.includes('पंजाब')) return 'Punjab';
  if (q === 'mh' || q.includes('maha') || q.includes('महाराष्ट्र')) return 'Maharashtra';
  if (q === 'mp' || q.includes('madhya') || q.includes('मध्य')) return 'Madhya Pradesh';
  return SUPPORTED_ARBITRAGE_STATES.find((s) => s.toLowerCase() === q) || 'Uttar Pradesh';
}

function cropDisplay(crop, lang) {
  if (!crop) return '';
  return lang === 'hi' ? crop.name_hi || CROP_NAME_HI[crop.slug] || crop.name_en : crop.name_en;
}

function mandiDisplay(mandi, lang) {
  if (!mandi) return '';
  return lang === 'hi' ? MANDI_NAME_HI[mandi.slug] || mandi.name : mandi.name;
}

export async function executeAssistantTool(toolName, args = {}, { user, lang = 'en' }) {
  const l = pickLang(lang);
  const role = user?.role || 'farmer';

  if (toolName === 'out_of_scope') {
    return {
      tool: 'out_of_scope',
      reply:
        l === 'hi'
          ? 'मैं सिर्फ़ KrishiMulya के मंडी भाव, मुनाफा, आर्बिट्राज, खरीदार ऑफर और अलर्ट में मदद कर सकता हूँ।'
          : 'I can only help with KrishiMulya mandi prices, net profit, arbitrage spreads, buyer offers, and alerts.',
      card: null,
      action: {
        label: l === 'hi' ? 'मंडी तुलना खोलें' : 'Compare Mandis',
        route: '/farmer/compare',
      },
    };
  }

  if (toolName === 'navigate_to_screen') {
    const key = String(args.screen || 'home').toLowerCase();
    const spec = SCREEN_CATALOG[key] || SCREEN_CATALOG.home;
    if (!spec.roles.includes(role)) {
      return {
        tool: 'navigate_to_screen',
        reply:
          l === 'hi'
            ? 'आपके अकाउंट रोल के लिए यह स्क्रीन उपलब्ध नहीं है।'
            : 'That screen is not available for your account role.',
        card: null,
        action: {
          label: l === 'hi' ? 'होम डैशबोर्ड' : 'Home Dashboard',
          route: SCREEN_CATALOG.home.routeFor(role),
        },
      };
    }
    const route = spec.routeFor(role);
    const label = l === 'hi' ? spec.labelHi : spec.labelEn;
    return {
      tool: 'navigate_to_screen',
      reply: l === 'hi' ? `${label} खोलने के लिए नीचे बटन दबाएँ।` : `Tap below to open ${label}.`,
      card: null,
      action: { label, route },
    };
  }

  if (toolName === 'get_mandi_price' || toolName === 'get_best_mandi_profit') {
    const [crops, mandis, officialPrices, reports, traderOffers] = await Promise.all([
      listCrops(),
      listMandis(),
      listOfficialPrices(),
      listReports(),
      listTraderOffers({ activeOnly: true }),
    ]);
    const crop = resolveCrop(args.crop, crops);
    if (!crop) {
      return {
        tool: toolName,
        reply:
          l === 'hi'
            ? 'अभी यह फसल हमारे कैटलॉग में नहीं है। गेहूँ, चावल, आलू, प्याज या टमाटर के बारे में पूछें।'
            : 'That crop is not in our core mandi catalog yet. Try asking about Wheat, Rice, Potato, Onion, or Tomato.',
        card: null,
        action: { label: l === 'hi' ? 'सभी लाइव APMC देखें' : 'View Live APMC', route: '/arbitrage' },
      };
    }

    const qty = Math.max(1, Math.min(500, Math.round(Number(args.qty) || 20)));
    const grade = ['A', 'B', 'C'].includes(String(args.grade || '').toUpperCase())
      ? String(args.grade).toUpperCase()
      : 'A';

    const comparisons = buildMandiComparisons({
      mandis,
      crop,
      grade,
      quantityQ: qty,
      officialPrices,
      reports,
      traderOffers,
      sortBy: 'net_return',
    });

    if (!comparisons.length) {
      return {
        tool: toolName,
        reply:
          l === 'hi'
            ? `अभी ${cropDisplay(crop, l)} का कोई मंडी भाव उपलब्ध नहीं है।`
            : `No mandi prices are available for ${cropDisplay(crop, l)} right now.`,
        card: null,
        action: null,
      };
    }

    const targetMandi = toolName === 'get_mandi_price' ? resolveMandi(args.mandi, mandis) : null;
    const item = targetMandi
      ? comparisons.find((c) => c.slug === targetMandi.slug) || comparisons[0]
      : comparisons[0];
    const mName = mandiDisplay(item, l);
    const cName = cropDisplay(crop, l);

    if (toolName === 'get_mandi_price') {
      const reply =
        l === 'hi'
          ? `${mName} में ${cName} (ग्रेड ${grade}) का भाव ${inr(item.displayPrice)} प्रति क्विंटल है। ${qty} क्विंटल पर किराया व शुल्क घटाकर शुद्ध कमाई लगभग ${inr(item.netEarnings)} होगी।`
          : `${cName} (Grade ${grade}) is ${inr(item.displayPrice)}/q at ${mName}. After transport and fees on ${qty}q, estimated net earnings are ${inr(item.netEarnings)}.`;
      return {
        tool: toolName,
        reply,
        card: {
          type: 'price',
          badge: l === 'hi' ? `ग्रेड ${grade} · ट्रस्ट ${item.trustScore}` : `Grade ${grade} · Trust ${item.trustScore}`,
          title: `${cName} · ${mName}`,
          subtitle: `${item.distanceKm} km · ${qty}q`,
          primaryValue: inr(item.displayPrice),
          primaryUnit: '/q',
          meta: [
            { label: l === 'hi' ? 'शुद्ध कमाई' : 'Est. Net', value: inr(item.netEarnings) },
            { label: l === 'hi' ? 'सरकारी भाव' : 'Official', value: item.officialPrice ? inr(item.officialPrice) : '—' },
          ],
        },
        action: {
          label: l === 'hi' ? 'मंडी तुलना खोलें' : 'Compare Mandis',
          route: `/farmer/compare?crop=${crop.slug}&qty=${qty}`,
        },
      };
    }

    const reply =
      l === 'hi'
        ? `${qty} क्विंटल ${cName} के लिए ${mName} सबसे बेहतर है — भाव ${inr(item.displayPrice)} प्रति क्विंटल और खर्च के बाद शुद्ध मुनाफा लगभग ${inr(item.netEarnings)}।`
        : `For ${qty}q of ${cName}, ${mName} gives the highest net return at ${inr(item.displayPrice)}/q — estimated net earnings ${inr(item.netEarnings)} after transport and fees.`;
    return {
      tool: toolName,
      reply,
      card: {
        type: 'best_mandi',
        badge: l === 'hi' ? 'सर्वश्रेष्ठ शुद्ध कमाई' : 'Best Net Return',
        title: `${mName} · ${cName}`,
        subtitle: `${item.distanceKm} km · ${qty}q · ${inr(item.displayPrice)}/q`,
        primaryValue: inr(item.netEarnings),
        primaryUnit: l === 'hi' ? 'शुद्ध' : 'net',
        meta: [
          { label: l === 'hi' ? 'परिवहन' : 'Transport', value: inr(item.transportCost) },
          { label: l === 'hi' ? 'मंडी शुल्क' : 'Fees', value: inr(item.mandiFees) },
        ],
      },
      action: {
        label: l === 'hi' ? 'कैलकुलेटर खोलें' : 'Open Calculator',
        route: `/farmer/calculator?crop=${crop.slug}&mandi=${item.slug}&qty=${qty}`,
      },
    };
  }

  if (toolName === 'get_top_arbitrage') {
    const state = resolveState(args.state);
    const qty = Math.max(5, Math.min(500, Math.round(Number(args.qty) || 20)));
    const cropQuery = args.crop ? String(args.crop).trim() : '';

    let top = null;
    let sourceLabel = 'LIVE APMC';
    try {
      const snap = await fetchAgmarknetRecords({ state, maxPages: 3 });
      if (snap.records.length > 0) {
        const res = buildLiveArbitrageResult({
          rawRecords: snap.records,
          params: { qty },
          filters: { commodity: cropQuery, includeOutliers: false },
        });
        top = res.opportunities[0] || null;
      }
    } catch {
      top = null;
    }

    if (!top) {
      const [crops, mandis, officialPrices, reports, traderOffers] = await Promise.all([
        listCrops(),
        listMandis(),
        listOfficialPrices(),
        listReports(),
        listTraderOffers({ activeOnly: true }),
      ]);
      const res = buildClusterArbitrageResult({
        mandis,
        crops,
        officialPrices,
        reports,
        traderOffers,
        params: { qty },
        filters: { commodity: cropQuery, includeOutliers: false },
      });
      top = res.opportunities[0] || null;
      sourceLabel = '5-MANDI CLUSTER';
    }

    if (!top) {
      return {
        tool: toolName,
        reply:
          l === 'hi'
            ? 'अभी इस चयन के लिए कोई आर्बिट्राज रूट उपलब्ध नहीं है।'
            : 'No arbitrage routes are available for that selection right now.',
        card: null,
        action: { label: l === 'hi' ? 'आर्बिट्राज डेस्क खोलें' : 'Open Arbitrage', route: '/arbitrage' },
      };
    }

    const netSign = top.netSpreadPerQ >= 0 ? `+${inr(top.netSpreadPerQ)}` : inr(top.netSpreadPerQ);
    const reply =
      l === 'hi'
        ? `आज ${state} में शीर्ष आर्बिट्राज ${top.commodity} का है: ${top.buyMarket} में ${inr(top.buyPricePerQ)} पर खरीदकर ${top.sellMarket} में ${inr(top.sellPricePerQ)} पर बिक्री। ${qty} क्विंटल पर किराया व शुल्क बाद शुद्ध अंतर ${netSign} प्रति क्विंटल (${top.tripRoiPct}% ROI)।`
        : `Top opportunity in ${state} is ${top.commodity}: buy at ${top.buyMarket} (${inr(top.buyPricePerQ)}/q) and sell at ${top.sellMarket} (${inr(top.sellPricePerQ)}/q). Net spread on ${qty}q is ${netSign}/q (${top.tripRoiPct}% trip ROI).`;

    return {
      tool: toolName,
      reply,
      card: {
        type: 'arbitrage',
        badge: sourceLabel,
        title: `${top.commodity} · ${top.buyDistrict} → ${top.sellDistrict}`,
        subtitle: `${inr(top.buyPricePerQ)} → ${inr(top.sellPricePerQ)} · ~${top.distanceKm} km`,
        primaryValue: netSign,
        primaryUnit: '/q',
        meta: [
          { label: l === 'hi' ? `कुल (${qty}q)` : `Total (${qty}q)`, value: inr(top.netProfitTotal) },
          { label: l === 'hi' ? 'ट्रिप ROI' : 'Trip ROI', value: `${top.tripRoiPct}%` },
        ],
      },
      action: { label: l === 'hi' ? 'आर्बिट्राज डैशबोर्ड' : 'Open Arbitrage', route: '/arbitrage' },
    };
  }

  if (toolName === 'get_trader_offers') {
    const [crops, mandis, offers] = await Promise.all([
      listCrops(),
      listMandis(),
      listTraderOffers({ activeOnly: true }),
    ]);
    const crop = resolveCrop(args.crop, crops);
    const mandi = resolveMandi(args.mandi, mandis);
    const filtered = offers
      .filter((o) => (!crop || o.crop_id === crop.id) && (!mandi || o.mandi_id === mandi.id))
      .sort((a, b) => Number(b.offer_price_per_q) - Number(a.offer_price_per_q));

    if (!filtered.length) {
      return {
        tool: toolName,
        reply:
          l === 'hi'
            ? 'अभी इस फसल/मंडी के लिए कोई सक्रिय खरीदार ऑफर नहीं है।'
            : 'There are no active trader buying offers for that crop or mandi right now.',
        card: null,
        action: { label: l === 'hi' ? 'मंडी तुलना देखें' : 'Compare Mandis', route: '/farmer/compare' },
      };
    }

    const best = filtered[0];
    const bestCrop = crops.find((c) => c.id === best.crop_id);
    const bestMandi = mandis.find((m) => m.id === best.mandi_id);
    const reply =
      l === 'hi'
        ? `${mandiDisplay(bestMandi, l)} में ${cropDisplay(bestCrop, l)} के लिए सबसे अच्छा खरीदार भाव ${inr(best.offer_price_per_q)} प्रति क्विंटल है (${best.buyer_name}, ${best.min_qty_q}–${best.max_qty_q} क्विं)।`
        : `Top active buyer offer for ${cropDisplay(bestCrop, l)} at ${mandiDisplay(bestMandi, l)} is ${inr(best.offer_price_per_q)}/q from ${best.buyer_name} (${best.min_qty_q}–${best.max_qty_q}q).`;

    return {
      tool: toolName,
      reply,
      card: {
        type: 'offer',
        badge: l === 'hi' ? `${filtered.length} सक्रिय ऑफर` : `${filtered.length} active`,
        title: `${best.buyer_name} · ${cropDisplay(bestCrop, l)}`,
        subtitle: `${mandiDisplay(bestMandi, l)} · ${best.min_qty_q}–${best.max_qty_q}q`,
        primaryValue: inr(best.offer_price_per_q),
        primaryUnit: '/q',
        meta: [],
      },
      action: {
        label: l === 'hi' ? 'खरीदार देखें' : 'View Buyers',
        route: bestMandi ? `/prices/${bestMandi.slug}` : '/farmer/compare',
      },
    };
  }

  if (toolName === 'get_my_price_alerts') {
    const alerts = await listPriceAlerts(user.id);
    if (!alerts.length) {
      return {
        tool: toolName,
        reply:
          l === 'hi'
            ? 'अभी आपका कोई प्राइस अलर्ट सेट नहीं है। प्रोफ़ाइल में जाकर नया अलर्ट जोड़ सकते हैं।'
            : 'You have no price alerts set yet. You can add one from your Profile page.',
        card: null,
        action: { label: l === 'hi' ? 'प्रोफ़ाइल व अलर्ट खोलें' : 'Open Alerts', route: '/profile' },
      };
    }
    const activeCount = alerts.filter((a) => a.is_active).length;
    const first = alerts[0];
    return {
      tool: toolName,
      reply:
        l === 'hi'
          ? `आपके ${activeCount} सक्रिय प्राइस अलर्ट हैं। पहला: ${first.crop_name_hi || first.crop_name_en} (${first.mandi_name}) ${inr(first.threshold_price)}/q से ${first.direction === 'above' ? 'ऊपर' : 'नीचे'}।`
          : `You have ${activeCount} active price alerts. Latest: ${first.crop_name_en} at ${first.mandi_name} ${first.direction} ${inr(first.threshold_price)}/q.`,
      card: {
        type: 'alerts',
        badge: `${activeCount} active`,
        title: `${first.crop_name_en} · ${first.mandi_name}`,
        subtitle: `${first.direction === 'above' ? 'Above' : 'Below'} ${inr(first.threshold_price)}/q`,
        primaryValue: String(activeCount),
        primaryUnit: l === 'hi' ? 'अलर्ट' : 'alerts',
        meta: [],
      },
      action: { label: l === 'hi' ? 'अलर्ट मैनेज करें' : 'Manage Alerts', route: '/profile' },
    };
  }

  if (toolName === 'get_my_activity_summary') {
    if (role === 'trader') {
      const [inquiries, receipts] = await Promise.all([
        listTraderInquiries(user.id),
        listTraderReceipts(user.id),
      ]);
      const pInq = inquiries.filter((i) => i.status === 'pending').length;
      const pRec = receipts.filter((r) => r.status === 'pending').length;
      return {
        tool: toolName,
        reply:
          l === 'hi'
            ? `आपके पास ${pInq} पेंडिंग किसान पूछताछ और ${pRec} पेंडिंग रसीदें समीक्षा के लिए हैं।`
            : `You have ${pInq} pending farmer inquiries and ${pRec} pending purchase receipts to review.`,
        card: {
          type: 'activity',
          badge: l === 'hi' ? 'व्यापारी गतिविधि' : 'Trader Activity',
          title: l === 'hi' ? 'पेंडिंग कार्य' : 'Pending Actions',
          subtitle: `${inquiries.length} inquiries · ${receipts.length} receipts total`,
          primaryValue: String(pInq + pRec),
          primaryUnit: l === 'hi' ? 'पेंडिंग' : 'pending',
          meta: [
            { label: l === 'hi' ? 'पूछताछ' : 'Inquiries', value: String(pInq) },
            { label: l === 'hi' ? 'रसीदें' : 'Receipts', value: String(pRec) },
          ],
        },
        action: { label: l === 'hi' ? 'डैशबोर्ड खोलें' : 'Open Dashboard', route: '/trader?tab=inquiries' },
      };
    }

    const inquiries = await listFarmerInquiries(user.id);
    const pending = inquiries.filter((i) => i.status === 'pending').length;
    return {
      tool: toolName,
      reply:
        l === 'hi'
          ? `आपकी कुल ${inquiries.length} खरीदार पूछताछ हैं, जिनमें ${pending} पेंडिंग हैं।`
          : `You have ${inquiries.length} total buyer inquiries (${pending} pending).`,
      card: null,
      action: { label: l === 'hi' ? 'पूछताछ देखें' : 'View Inquiries', route: '/farmer/inquiries' },
    };
  }

  if (toolName === 'get_verifier_queue_summary') {
    const eligible =
      isTrustedValidator(user) ||
      (role === 'trader' && Number(user?.trust_score || 0) >= TRADER_VOTE_TRUST_THRESHOLD);
    if (!eligible) {
      return {
        tool: toolName,
        reply:
          l === 'hi'
            ? 'सत्यापन कतार के लिए Verifier रोल या 80+ ट्रस्ट स्कोर ज़रूरी है।'
            : 'The verification queue requires Verifier role or a trust score of 80+ (65+ for Traders).',
        card: null,
        action: { label: l === 'hi' ? 'भाव रिपोर्ट करें' : 'Report a Price', route: '/farmer/report' },
      };
    }
    const reports = await listReports();
    const pending = reports.filter((r) => r.status === 'pending').length;
    const flagged = reports.filter((r) => r.status === 'flagged').length;
    return {
      tool: toolName,
      reply:
        l === 'hi'
          ? `सत्यापन कतार में ${pending} सामान्य और ${flagged} संदिग्ध (flagged) रिपोर्ट आपकी जाँच के लिए हैं।`
          : `There are ${pending} pending and ${flagged} flagged price reports waiting in the verification queue.`,
      card: {
        type: 'queue',
        badge: l === 'hi' ? 'सत्यापन कतार' : 'Validator Queue',
        title: l === 'hi' ? 'समीक्षा के लिए रिपोर्ट' : 'Reports Waiting',
        subtitle: `${pending} pending · ${flagged} flagged`,
        primaryValue: String(pending + flagged),
        primaryUnit: l === 'hi' ? 'रिपोर्ट' : 'reports',
        meta: [],
      },
      action: { label: l === 'hi' ? 'कतार खोलें' : 'Open Queue', route: '/verifier' },
    };
  }

  return executeAssistantTool('out_of_scope', {}, { user, lang: l });
}
