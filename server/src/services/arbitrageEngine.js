import { getDistrictCoords } from '../data/upDistrictCoords.js';
import { buildMandiComparisons, haversineKm } from './recommendationEngine.js';

const ROAD_FACTOR = 1.18;
const DEFAULT_FALLBACK_KM = 120;
const DEFAULT_TRUCK_CAPACITY_Q = 100;

export const DEFAULT_ARBITRAGE_PARAMS = {
  qty: 20,
  transportRatePerKm: 45,
  minTruckFee: 1200,
  truckCapacityQ: DEFAULT_TRUCK_CAPACITY_Q,
  mandiFeePct: 0.02, // sell-side APMC mandi fee (2.0%)
  buyFeePct: 0, // optional buy-side fee (0% farm-gate default)
  handlingPerQ: 15, // loading/unloading/weighing labour
  includeSpoilage: true,
  fallbackDistanceKm: DEFAULT_FALLBACK_KM,
};

// Word-boundary non-food exclusions (never use substring 'flower' so Cauliflower stays intact!)
const NON_AGRI_REGEX =
  /(^|[^a-z])(wood|firewood|timber|charcoal|bamboo|fodder|dry fodder|cattle feed|grass|fuelwood)([^a-z]|$)/i;

export function isNonAgriCommodity(name) {
  return NON_AGRI_REGEX.test(String(name || '').trim());
}

export function getPerishabilityInfo(commodityName) {
  const name = String(commodityName || '').toLowerCase();
  if (/tomato|spinach|coriander|palak|methi|cucumber|okra|bhindi|capsicum|brinjal|cauliflower|cabbage|bitter gourd|bottle gourd|pumpkin|banana|grape|papaya|mango|leafy/.test(name)) {
    return { level: 'high', spoilagePct: 0.04, labelEn: 'High', labelHi: 'अधिक' };
  }
  if (/chilli|chilly|carrot|radish|pea|bean|ginger|lemon|guava|apple|pomegranate|orange/.test(name)) {
    return { level: 'medium', spoilagePct: 0.03, labelEn: 'Medium', labelHi: 'मध्यम' };
  }
  if (/onion|garlic/.test(name)) {
    return { level: 'medium', spoilagePct: 0.02, labelEn: 'Medium', labelHi: 'मध्यम' };
  }
  if (/potato|sweet potato|turmeric/.test(name)) {
    return { level: 'low', spoilagePct: 0.015, labelEn: 'Low', labelHi: 'कम' };
  }
  return { level: 'low', spoilagePct: 0.005, labelEn: 'Low', labelHi: 'कम' };
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function cleanMarketName(raw) {
  return String(raw || '').trim().replace(/\s+/g, ' ');
}

function parseArrivalDateIso(rawDate) {
  const s = String(rawDate || '').trim();
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return s || '';
}

function estimateRoadDistanceKm(source, target, fallbackKm = DEFAULT_FALLBACK_KM) {
  if (
    Number.isFinite(source.lat) &&
    Number.isFinite(source.lng) &&
    Number.isFinite(target.lat) &&
    Number.isFinite(target.lng)
  ) {
    const airKm = haversineKm(source.lat, source.lng, target.lat, target.lng);
    return {
      distanceKm: Math.max(15, Math.round(airKm * ROAD_FACTOR)),
      distanceEstimated: false,
    };
  }
  return { distanceKm: fallbackKm, distanceEstimated: true };
}

/**
 * Pure inter-mandi arbitrage economics calculator (Buy @ Source -> Sell @ Target).
 * Models discrete truck capacity (100q/truck) so lot-size scaling is realistic.
 */
export function computeArbitrageEconomics({
  buyPricePerQ,
  sellPricePerQ,
  distanceKm,
  commodityName,
  params = {},
  sellMandiFeeOverride = null,
}) {
  const cfg = { ...DEFAULT_ARBITRAGE_PARAMS, ...params };
  const qty = Math.max(1, Number(cfg.qty) || 20);
  const buyP = Math.round(Number(buyPricePerQ) || 0);
  const sellP = Math.round(Number(sellPricePerQ) || 0);
  const distKm = Math.max(1, Math.round(Number(distanceKm) || cfg.fallbackDistanceKm));
  const rateKm = Math.max(0, Number(cfg.transportRatePerKm));
  const minTruckFee = Math.max(0, Number(cfg.minTruckFee));
  const truckCap = Math.max(1, Number(cfg.truckCapacityQ) || DEFAULT_TRUCK_CAPACITY_Q);
  const sellFeePct =
    sellMandiFeeOverride?.mandiFeePct !== undefined
      ? Math.max(0, Number(sellMandiFeeOverride.mandiFeePct))
      : Math.max(0, Number(cfg.mandiFeePct));
  const buyFeePct = Math.max(0, Number(cfg.buyFeePct));
  const handlingPerQ =
    sellMandiFeeOverride?.handlingPerQ !== undefined
      ? Math.max(0, Number(sellMandiFeeOverride.handlingPerQ))
      : Math.max(0, Number(cfg.handlingPerQ));
  const handlingFlat =
    sellMandiFeeOverride?.handlingFeeFlat !== undefined
      ? Math.max(0, Number(sellMandiFeeOverride.handlingFeeFlat))
      : 0;

  const perishability = getPerishabilityInfo(commodityName);
  const grossSpreadPerQ = sellP - buyP;
  const trucksNeeded = Math.ceil(qty / truckCap);
  const transportPerTruck = Math.max(minTruckFee, Math.round(distKm * rateKm));
  const transportTotal = trucksNeeded * transportPerTruck;
  const transportPerQ = Math.round(transportTotal / qty);

  const buyFeePerQ = Math.round(buyP * buyFeePct);
  const sellFeePerQ = Math.round(sellP * sellFeePct);
  const flatFeePerQ = Math.round(handlingFlat / qty);
  const feesPerQ = buyFeePerQ + sellFeePerQ + handlingPerQ + flatFeePerQ;
  const spoilagePerQ = cfg.includeSpoilage ? Math.round(buyP * perishability.spoilagePct) : 0;

  const totalCostPerQ = transportPerQ + feesPerQ + spoilagePerQ;
  const netSpreadPerQ = grossSpreadPerQ - totalCostPerQ;
  const netProfitTotal = Math.round(netSpreadPerQ * qty);
  const grossProfitTotal = Math.round(grossSpreadPerQ * qty);
  const feesTotal = Math.round((buyFeePerQ + sellFeePerQ + handlingPerQ) * qty + handlingFlat);
  const spoilageTotal = Math.round(spoilagePerQ * qty);
  const capitalRequired = Math.round(buyP * qty + transportTotal + feesTotal);
  const tripRoiPct =
    capitalRequired > 0 ? Math.round((netProfitTotal / capitalRequired) * 1000) / 10 : 0;

  // Exact single-truck break-even quantity (null if impossible within 1 truck)
  const variableSpread = grossSpreadPerQ - (buyFeePerQ + sellFeePerQ + handlingPerQ + spoilagePerQ);
  const singleTruckFixed = transportPerTruck + handlingFlat;
  let breakEvenQtyQ = null;
  if (variableSpread > 0) {
    const needed = Math.ceil(singleTruckFixed / variableSpread);
    if (needed <= truckCap) breakEvenQtyQ = Math.max(1, needed);
  }

  let status = 'loss';
  if (netSpreadPerQ >= 75) status = 'profitable';
  else if (netSpreadPerQ > 0) status = 'marginal';

  return {
    qty,
    distanceKm: distKm,
    buyPricePerQ: buyP,
    sellPricePerQ: sellP,
    grossSpreadPerQ,
    grossProfitTotal,
    trucksNeeded,
    truckCapacityQ: truckCap,
    transportPerTruck,
    transportTotal,
    transportPerQ,
    buyFeePerQ,
    sellFeePerQ,
    handlingPerQ: handlingPerQ + flatFeePerQ,
    feesPerQ,
    feesTotal,
    spoilagePerQ,
    spoilageTotal,
    totalCostPerQ,
    netSpreadPerQ,
    netProfitTotal,
    capitalRequired,
    tripRoiPct,
    breakEvenQtyQ,
    status,
    perishability,
  };
}

function matchCoreMandi(marketName, districtName, coreMandis) {
  const hay = `${marketName || ''} ${districtName || ''}`.toLowerCase();
  return (
    coreMandis.find((m) => {
      const slug = m.slug.toLowerCase();
      if (slug === 'kannauj' && /\bkannu?a?j\b/.test(hay)) return true;
      return new RegExp(`(^|[^a-z])${slug}([^a-z]|$)`, 'i').test(hay);
    }) || null
  );
}

function normalizeLiveRecords(rawRecords) {
  const dedup = new Map();
  for (const r of rawRecords || []) {
    const commodity = cleanMarketName(r.commodity);
    if (!commodity || isNonAgriCommodity(commodity)) continue;
    const market = cleanMarketName(r.market);
    const district = cleanMarketName(r.district);
    const modalPrice = Number(r.modal_price);
    if (!market || !Number.isFinite(modalPrice) || modalPrice <= 0) continue;

    const variety = cleanMarketName(r.variety) || 'Other';
    const grade = cleanMarketName(r.grade) || 'FAQ';
    const arrivalDate = parseArrivalDateIso(r.arrival_date);
    const minPrice = Number(r.min_price) > 0 ? Math.round(Number(r.min_price)) : Math.round(modalPrice);
    const maxPrice = Number(r.max_price) > 0 ? Math.round(Number(r.max_price)) : Math.round(modalPrice);

    const key = `${district.toLowerCase()}|${market.toLowerCase()}|${commodity.toLowerCase()}|${variety.toLowerCase()}|${grade.toLowerCase()}`;
    const existing = dedup.get(key);
    if (existing && existing.arrivalDate >= arrivalDate) continue;

    const coords = getDistrictCoords(district, market);
    dedup.set(key, {
      state: cleanMarketName(r.state),
      district,
      market,
      commodity,
      variety,
      grade,
      minPrice,
      maxPrice,
      modalPrice: Math.round(modalPrice),
      arrivalDate,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      source: 'agmarknet',
    });
  }
  return Array.from(dedup.values());
}

function makePairId(opp) {
  return [
    opp.commodity,
    opp.variety,
    opp.grade,
    opp.buyMarket,
    opp.sellMarket,
  ]
    .map((v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-'))
    .join('__');
}

function detectOutlier(commodityMedian, buyPrice, sellPrice) {
  if (sellPrice > 25000) return true;
  if (commodityMedian > 0) {
    if (sellPrice > commodityMedian * 2.5) return true;
    if (buyPrice < commodityMedian * 0.35) return true;
  }
  return false;
}

export function buildLiveArbitrageResult({
  rawRecords,
  params = {},
  filters = {},
  coreMandis = [],
  coreTrustLookup = new Map(),
  perGroupCap = 3,
}) {
  const entries = normalizeLiveRecords(rawRecords);
  const groups = new Map();
  const marketSet = new Set();
  const commoditySet = new Set();

  for (const e of entries) {
    marketSet.add(`${e.district}|${e.market}`);
    commoditySet.add(e.commodity);
    const gKey = `${e.commodity}|${e.variety}|${e.grade}`;
    if (!groups.has(gKey)) groups.set(gKey, []);
    groups.get(gKey).push(e);
  }

  const allOpportunities = [];
  const filterCommodity = String(filters.commodity || '').trim().toLowerCase();
  const effectiveCap = filterCommodity ? 40 : perGroupCap;

  for (const [, groupEntries] of groups) {
    if (groupEntries.length < 2) continue;
    const commodityName = groupEntries[0].commodity;
    if (filterCommodity && commodityName.toLowerCase() !== filterCommodity) continue;

    const prices = groupEntries.map((x) => x.modalPrice);
    const groupMedian = median(prices);
    const sorted = [...groupEntries].sort((a, b) => a.modalPrice - b.modalPrice);

    // Evaluate lowest 4 vs highest 4 markets to keep compute fast & focused on top spreads
    const buyers = sorted.slice(0, Math.min(4, sorted.length));
    const sellers = sorted.slice(Math.max(0, sorted.length - 4)).reverse();
    const seenPairs = new Set();
    const groupOpps = [];

    for (const buy of buyers) {
      for (const sell of sellers) {
        if (buy.market === sell.market && buy.district === sell.district) continue;
        if (sell.modalPrice <= buy.modalPrice) continue;
        const pairKey = `${buy.district}|${buy.market}->${sell.district}|${sell.market}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);

        const { distanceKm, distanceEstimated } = estimateRoadDistanceKm(
          buy,
          sell,
          params.fallbackDistanceKm || DEFAULT_FALLBACK_KM
        );
        if (filters.maxKm && distanceKm > Number(filters.maxKm)) continue;

        const economics = computeArbitrageEconomics({
          buyPricePerQ: buy.modalPrice,
          sellPricePerQ: sell.modalPrice,
          distanceKm,
          commodityName,
          params,
        });

        const isOutlier = detectOutlier(groupMedian, buy.modalPrice, sell.modalPrice);
        const buyCore = matchCoreMandi(buy.market, buy.district, coreMandis);
        const sellCore = matchCoreMandi(sell.market, sell.district, coreMandis);
        const buyTrust = buyCore ? coreTrustLookup.get(`${buyCore.slug}|${commodityName.toLowerCase()}`) || null : null;
        const sellTrust = sellCore ? coreTrustLookup.get(`${sellCore.slug}|${commodityName.toLowerCase()}`) || null : null;

        const opp = {
          commodity: commodityName,
          variety: buy.variety,
          grade: buy.grade,
          buyMarket: buy.market,
          buyDistrict: buy.district,
          buyArrivalDate: buy.arrivalDate,
          buyRange: { min: buy.minPrice, modal: buy.modalPrice, max: buy.maxPrice },
          sellMarket: sell.market,
          sellDistrict: sell.district,
          sellArrivalDate: sell.arrivalDate,
          sellRange: { min: sell.minPrice, modal: sell.modalPrice, max: sell.maxPrice },
          distanceEstimated,
          isOutlier,
          sourceBadge: 'live_apmc',
          commodityMedian: Math.round(groupMedian),
          marketsCompared: groupEntries.length,
          buyCoreSlug: buyCore?.slug || null,
          sellCoreSlug: sellCore?.slug || null,
          buyTrust,
          sellTrust,
          ...economics,
        };
        opp.id = makePairId(opp);
        groupOpps.push(opp);
      }
    }

    groupOpps.sort((a, b) => b.netSpreadPerQ - a.netSpreadPerQ);
    allOpportunities.push(...groupOpps.slice(0, effectiveCap));
  }

  return finalizeArbitrageResponse({
    allOpportunities,
    filters,
    marketsCount: marketSet.size,
    commodities: Array.from(commoditySet).sort(),
    rowsAnalyzed: entries.length,
    mode: 'live',
  });
}

export function buildClusterArbitrageResult({
  mandis,
  crops,
  officialPrices,
  reports,
  traderOffers,
  params = {},
  filters = {},
}) {
  const allOpportunities = [];
  const filterCommodity = String(filters.commodity || '').trim().toLowerCase();
  const commodityNames = crops.map((c) => c.name_en);

  for (const crop of crops) {
    if (filterCommodity && crop.name_en.toLowerCase() !== filterCommodity && crop.slug !== filterCommodity) {
      continue;
    }

    const comparisons = buildMandiComparisons({
      mandis,
      crop,
      grade: 'A',
      quantityQ: Number(params.qty) || 20,
      officialPrices,
      reports,
      traderOffers,
    });
    if (comparisons.length < 2) continue;

    const prices = comparisons.map((c) => c.displayPrice).filter((p) => p > 0);
    const cropMedian = median(prices);
    const cropOpps = [];

    for (const buy of comparisons) {
      for (const sell of comparisons) {
        if (buy.slug === sell.slug) continue;
        if (sell.displayPrice <= buy.displayPrice) continue;

        const { distanceKm } = estimateRoadDistanceKm(buy, sell);
        if (filters.maxKm && distanceKm > Number(filters.maxKm)) continue;

        const offBuy = officialPrices.find(
          (p) => p.mandi_id === buy.mandiId && p.crop_id === crop.id && p.grade === 'A'
        );
        const offSell = officialPrices.find(
          (p) => p.mandi_id === sell.mandiId && p.crop_id === crop.id && p.grade === 'A'
        );
        const hasLiveSource = offBuy?.source === 'agmarknet' || offSell?.source === 'agmarknet';
        const hasConsensus = buy.verifiedCount > 0 || sell.verifiedCount > 0;

        const economics = computeArbitrageEconomics({
          buyPricePerQ: buy.displayPrice,
          sellPricePerQ: sell.displayPrice,
          distanceKm,
          commodityName: crop.name_en,
          params,
          sellMandiFeeOverride: {
            mandiFeePct: Number(sell.feeConfig?.mandiFeePct ?? params.mandiFeePct ?? 0.02),
            handlingPerQ: Number(sell.feeConfig?.labourPerQuintal ?? 0),
            handlingFeeFlat: Number(sell.feeConfig?.handlingFeeFlat ?? 0),
          },
        });

        const opp = {
          commodity: crop.name_en,
          cropSlug: crop.slug,
          variety: crop.default_variety || 'Grade A',
          grade: 'A',
          buyMarket: buy.name,
          buyDistrict: buy.district,
          buyArrivalDate: offBuy?.recorded_date || '',
          buyRange: { min: buy.minPrice, modal: buy.displayPrice, max: buy.maxPrice },
          sellMarket: sell.name,
          sellDistrict: sell.district,
          sellArrivalDate: offSell?.recorded_date || '',
          sellRange: { min: sell.minPrice, modal: sell.displayPrice, max: sell.maxPrice },
          distanceEstimated: false,
          isOutlier: detectOutlier(cropMedian, buy.displayPrice, sell.displayPrice),
          sourceBadge: hasConsensus ? 'consensus_verified' : hasLiveSource ? 'live_apmc' : 'demo_seed',
          commodityMedian: Math.round(cropMedian),
          marketsCompared: comparisons.length,
          buyCoreSlug: buy.slug,
          sellCoreSlug: sell.slug,
          buyTrust: {
            trustScore: buy.trustScore,
            verifiedCount: buy.verifiedCount,
            bestOffer: buy.bestOffer,
            source: offBuy?.source || 'seed',
          },
          sellTrust: {
            trustScore: sell.trustScore,
            verifiedCount: sell.verifiedCount,
            bestOffer: sell.bestOffer,
            source: offSell?.source || 'seed',
          },
          ...economics,
        };
        opp.id = makePairId(opp);
        cropOpps.push(opp);
      }
    }

    cropOpps.sort((a, b) => b.netSpreadPerQ - a.netSpreadPerQ);
    allOpportunities.push(...cropOpps.slice(0, filterCommodity ? 20 : 3));
  }

  return finalizeArbitrageResponse({
    allOpportunities,
    filters,
    marketsCount: mandis.length,
    commodities: commodityNames,
    rowsAnalyzed: officialPrices.length,
    mode: 'cluster',
  });
}

function finalizeArbitrageResponse({
  allOpportunities,
  filters,
  marketsCount,
  commodities,
  rowsAnalyzed,
  mode,
}) {
  const includeOutliers = filters.includeOutliers === true;
  const onlyProfitable = filters.onlyProfitable === true;
  const search = String(filters.search || '').trim().toLowerCase();
  const sortBy = filters.sortBy || 'net';

  let list = allOpportunities.filter((o) => {
    if (!includeOutliers && o.isOutlier) return false;
    if (onlyProfitable && o.status !== 'profitable') return false;
    if (search) {
      const hay = `${o.commodity} ${o.variety} ${o.buyMarket} ${o.buyDistrict} ${o.sellMarket} ${o.sellDistrict}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  list.sort((a, b) => {
    if (a.isOutlier !== b.isOutlier) return a.isOutlier ? 1 : -1;
    if (sortBy === 'roi') return b.tripRoiPct - a.tripRoiPct || b.netSpreadPerQ - a.netSpreadPerQ;
    if (sortBy === 'spread') return b.grossSpreadPerQ - a.grossSpreadPerQ || b.netSpreadPerQ - a.netSpreadPerQ;
    return b.netSpreadPerQ - a.netSpreadPerQ || b.tripRoiPct - a.tripRoiPct;
  });

  const cleanAll = allOpportunities.filter((o) => !o.isOutlier);
  const profitableCount = list.filter((o) => o.status === 'profitable').length;
  const bestNet = list.find((o) => !o.isOutlier) || list[0] || null;
  const widestRaw = [...cleanAll].sort((a, b) => b.grossSpreadPerQ - a.grossSpreadPerQ)[0] || null;
  const outlierCount = allOpportunities.filter((o) => o.isOutlier).length;

  return {
    summary: {
      mode,
      rowsAnalyzed,
      marketsCount,
      commoditiesCount: commodities.length,
      totalRoutes: list.length,
      profitableRoutes: profitableCount,
      outlierCount,
      bestNetSpreadPerQ: bestNet ? bestNet.netSpreadPerQ : 0,
      bestNetRoute: bestNet
        ? {
            commodity: bestNet.commodity,
            buyMarket: bestNet.buyMarket,
            sellMarket: bestNet.sellMarket,
            netSpreadPerQ: bestNet.netSpreadPerQ,
            tripRoiPct: bestNet.tripRoiPct,
          }
        : null,
      widestRawRoute: widestRaw
        ? {
            commodity: widestRaw.commodity,
            buyMarket: widestRaw.buyMarket,
            buyPricePerQ: widestRaw.buyPricePerQ,
            sellMarket: widestRaw.sellMarket,
            sellPricePerQ: widestRaw.sellPricePerQ,
            grossSpreadPerQ: widestRaw.grossSpreadPerQ,
          }
        : null,
    },
    availableCommodities: commodities,
    opportunities: list.slice(0, 60),
  };
}

export function buildHeatmapMatrix({ rawRecords = [], clusterData = null, mode = 'live' }) {
  if (mode === 'cluster' && clusterData) {
    const { mandis, crops, officialPrices, reports, traderOffers } = clusterData;
    const rows = crops.map((crop) => {
      const comps = buildMandiComparisons({
        mandis,
        crop,
        grade: 'A',
        quantityQ: 20,
        officialPrices,
        reports,
        traderOffers,
      });
      const prices = comps.map((c) => c.displayPrice).filter((p) => p > 0);
      const med = median(prices);
      const cells = {};
      for (const c of comps) {
        cells[c.name] = {
          market: c.name,
          district: c.district,
          modalPrice: c.displayPrice,
          deltaVsMedianPct: med > 0 ? Math.round(((c.displayPrice - med) / med) * 1000) / 10 : 0,
          arrivalDate: '',
          trustScore: c.trustScore,
        };
      }
      return {
        commodity: crop.name_en,
        variety: crop.default_variety || 'Grade A',
        medianPrice: Math.round(med),
        spreadPct:
          prices.length >= 2 && Math.min(...prices) > 0
            ? Math.round(((Math.max(...prices) - Math.min(...prices)) / Math.min(...prices)) * 100)
            : 0,
        cells,
      };
    });
    return {
      mode: 'cluster',
      markets: mandis.map((m) => m.name),
      rows,
    };
  }

  const entries = normalizeLiveRecords(rawRecords);
  const byCrop = new Map();
  const marketCounts = new Map();
  for (const e of entries) {
    if (!byCrop.has(e.commodity)) byCrop.set(e.commodity, []);
    byCrop.get(e.commodity).push(e);
  }

  // Pick top 8 commodities by number of reporting markets
  const topCrops = [...byCrop.entries()]
    .map(([commodity, items]) => {
      const uniqMarkets = new Set(items.map((x) => x.market));
      return { commodity, items, count: uniqMarkets.size };
    })
    .filter((x) => x.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  for (const c of topCrops) {
    for (const item of c.items) {
      marketCounts.set(item.market, (marketCounts.get(item.market) || 0) + 1);
    }
  }

  const topMarkets = [...marketCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([m]) => m);

  const rows = topCrops.map(({ commodity, items }) => {
    // Prefer the most common variety/grade per commodity so heatmap compares apples-to-apples
    const vgCounts = new Map();
    for (const item of items) {
      const vg = `${item.variety}|${item.grade}`;
      vgCounts.set(vg, (vgCounts.get(vg) || 0) + 1);
    }
    const dominantVg = [...vgCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const comparable = items.filter((i) => `${i.variety}|${i.grade}` === dominantVg);
    const prices = comparable.map((i) => i.modalPrice);
    const med = median(prices);
    const cells = {};

    for (const mName of topMarkets) {
      const match = comparable.find((i) => i.market === mName);
      if (match) {
        cells[mName] = {
          market: match.market,
          district: match.district,
          modalPrice: match.modalPrice,
          minPrice: match.minPrice,
          maxPrice: match.maxPrice,
          deltaVsMedianPct: med > 0 ? Math.round(((match.modalPrice - med) / med) * 1000) / 10 : 0,
          arrivalDate: match.arrivalDate,
        };
      }
    }

    const [variety] = String(dominantVg || '').split('|');
    return {
      commodity,
      variety: variety || 'Standard',
      medianPrice: Math.round(med),
      spreadPct:
        prices.length >= 2 && Math.min(...prices) > 0
          ? Math.round(((Math.max(...prices) - Math.min(...prices)) / Math.min(...prices)) * 100)
          : 0,
      cells,
    };
  });

  return {
    mode: 'live',
    markets: topMarkets,
    rows,
  };
}

export function buildScalingCurve({ buyPricePerQ, sellPricePerQ, distanceKm, commodityName, params, sellMandiFeeOverride = null }) {
  const lots = [10, 20, 50, 80, 100, 120, 150, 200];
  return lots.map((qty) => {
    const econ = computeArbitrageEconomics({
      buyPricePerQ,
      sellPricePerQ,
      distanceKm,
      commodityName,
      params: { ...params, qty },
      sellMandiFeeOverride,
    });
    return {
      qty,
      netSpreadPerQ: econ.netSpreadPerQ,
      netProfitTotal: econ.netProfitTotal,
      transportPerQ: econ.transportPerQ,
      trucksNeeded: econ.trucksNeeded,
      tripRoiPct: econ.tripRoiPct,
    };
  });
}
