import { env } from '../config/env.js';
import { toISTDateString } from './validation.js';
import {
  createSyncLog,
  finishSyncLog,
  invalidateMarketCache,
  listAllCrops,
  listAllMandis,
  upsertSyncedOfficialPrice,
} from './repository.js';

let syncInProgress = false;
const SNAPSHOT_TTL_MS = 15 * 60 * 1000;
const REFRESH_COOLDOWN_MS = 60 * 1000;
const snapshotCache = new Map();
const inflightFetches = new Map();
const lastManualRefreshAt = new Map();

const MANDI_ALIASES = {
  kanpur: ['kanpur', 'kanpur(grain)', 'kanpur grain', 'kanpur nagar', 'chakery'],
  unnao: ['unnao', 'unnao naveen', 'safipur'],
  etawah: ['etawah', 'etawah krishi', 'bharthana', 'bharthna'],
  kannauj: ['kannauj', 'kannuj', 'chhibramau'],
  fatehpur: ['fatehpur', 'bindki'],
};

// Keep unmilled Paddy separate from milled Rice to prevent misleading price gaps
const CROP_ALIASES = {
  wheat: ['wheat', 'gehu', 'gehun'],
  rice: ['rice', 'rice(common)', 'basmati'],
  potato: ['potato', 'aloo'],
  onion: ['onion', 'pyaz', 'pyaaz'],
  tomato: ['tomato', 'tamatar'],
};

function hasWordBoundaryMatch(text, alias) {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(text);
}

function matchSlugByName(rawName, entities, aliasMap) {
  const clean = String(rawName || '').trim().toLowerCase();
  if (!clean) return null;

  for (const entity of entities) {
    const nameLower = String(entity.name || entity.name_en || '').toLowerCase();
    const districtLower = String(entity.district || '').toLowerCase();
    if (clean === entity.slug || clean === nameLower || (districtLower && clean === districtLower)) {
      return entity;
    }
    const aliases = aliasMap[entity.slug] || [];
    if (aliases.some((a) => clean === a || hasWordBoundaryMatch(clean, a))) {
      return entity;
    }
  }
  return null;
}

function mapAgmarknetGrade(rawGrade) {
  const g = String(rawGrade || '').trim().toUpperCase();
  if (!g || g === 'FAQ' || g.includes('A') || g.includes('LARGE') || g.includes('SUPER')) return 'A';
  if (g.includes('MEDIUM') || g.includes('B')) return 'B';
  if (g.includes('SMALL') || g.includes('C')) return 'C';
  return 'A';
}

function parseArrivalDate(rawDate) {
  const s = String(rawDate || '').trim();
  // Agmarknet commonly returns DD/MM/YYYY
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return toISTDateString();
}

/**
 * Shared cached fetcher for data.gov.in Agmarknet API.
 * Uses single-flight deduplication and a 15-minute per-state snapshot cache.
 */
export async function fetchAgmarknetRecords({
  state = env.agmarknetState,
  maxPages = 3,
  force = false,
  isManual = false,
} = {}) {
  const normalizedState = String(state || env.agmarknetState || 'Uttar Pradesh').trim();
  const cacheKey = normalizedState.toLowerCase();

  if (!env.dataGovApiKey) {
    return {
      records: [],
      totalAvailable: 0,
      truncated: false,
      fetchedAt: null,
      state: normalizedState,
      source: 'unconfigured',
      fromCache: false,
      errorMessage:
        'DATA_GOV_API_KEY is not configured in server/.env. Showing database snapshot instead.',
    };
  }

  if (isManual) {
    const lastRefresh = lastManualRefreshAt.get(cacheKey) || 0;
    const elapsed = Date.now() - lastRefresh;
    if (elapsed < REFRESH_COOLDOWN_MS) {
      const retryAfterSec = Math.ceil((REFRESH_COOLDOWN_MS - elapsed) / 1000);
      const err = new Error(`Please wait ${retryAfterSec}s before refreshing ${normalizedState} again.`);
      err.status = 429;
      err.retryAfterSec = retryAfterSec;
      throw err;
    }
  }

  if (!force) {
    const cached = snapshotCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAtMs < SNAPSHOT_TTL_MS) {
      return { ...cached.payload, fromCache: true };
    }
  }

  if (inflightFetches.has(cacheKey)) {
    return inflightFetches.get(cacheKey);
  }

  const promise = (async () => {
    const PAGE_LIMIT = 500;
    const safeMaxPages = Math.max(1, Math.min(5, Number(maxPages) || 3));
    const records = [];
    let totalAvailable = 0;

    for (let page = 0; page < safeMaxPages; page++) {
      const url = new URL(`https://api.data.gov.in/resource/${env.agmarknetResourceId}`);
      url.searchParams.set('api-key', env.dataGovApiKey);
      url.searchParams.set('format', 'json');
      url.searchParams.set('limit', String(PAGE_LIMIT));
      url.searchParams.set('offset', String(page * PAGE_LIMIT));
      if (normalizedState) {
        url.searchParams.set('filters[state.keyword]', normalizedState);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      let payload;
      try {
        const response = await fetch(url.toString(), { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Agmarknet API responded with HTTP ${response.status}`);
        }
        payload = await response.json();
      } finally {
        clearTimeout(timer);
      }

      if (page === 0) {
        totalAvailable = Number(payload?.total) || 0;
      }
      const batch = Array.isArray(payload?.records) ? payload.records : [];
      records.push(...batch);
      if (batch.length < PAGE_LIMIT) break;
    }

    const fetchedAt = new Date().toISOString();
    const resolvedTotal = totalAvailable || records.length;
    const result = {
      records,
      totalAvailable: resolvedTotal,
      truncated: resolvedTotal > records.length,
      fetchedAt,
      state: normalizedState,
      source: 'data.gov.in',
      fromCache: false,
      errorMessage: null,
    };
    snapshotCache.set(cacheKey, { fetchedAtMs: Date.now(), payload: result });
    if (isManual) lastManualRefreshAt.set(cacheKey, Date.now());
    return result;
  })();

  inflightFetches.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inflightFetches.delete(cacheKey);
  }
}

export function getAgmarknetCacheMeta(state = env.agmarknetState) {
  const cacheKey = String(state || env.agmarknetState || 'Uttar Pradesh').trim().toLowerCase();
  const cached = snapshotCache.get(cacheKey);
  if (!cached) return null;
  return {
    state: cached.payload.state,
    rowsCached: cached.payload.records.length,
    totalAvailable: cached.payload.totalAvailable,
    truncated: cached.payload.truncated,
    fetchedAt: cached.payload.fetchedAt,
    ttlRemainingSec: Math.max(0, Math.round((SNAPSHOT_TTL_MS - (Date.now() - cached.fetchedAtMs)) / 1000)),
  };
}

/**
 * Pulls live commodity modal prices from data.gov.in (Agmarknet API).
 * Gracefully records 'skipped' when DATA_GOV_API_KEY is not configured.
 */
export async function runAgmarknetSync({ triggeredBy = null } = {}) {
  if (syncInProgress) {
    const err = new Error('An Agmarknet sync is already running. Please wait.');
    err.status = 409;
    throw err;
  }

  syncInProgress = true;
  const startedAt = new Date().toISOString();
  const log = await createSyncLog({
    source: 'agmarknet',
    status: 'skipped',
    triggeredBy,
    startedAt,
  });

  try {
    if (!env.dataGovApiKey) {
      return await finishSyncLog(log.id, {
        status: 'skipped',
        recordsFetched: 0,
        recordsUpserted: 0,
        errorMessage:
          'DATA_GOV_API_KEY is not configured in server/.env. Add a free data.gov.in key to enable live Agmarknet sync.',
      });
    }

    const snapshot = await fetchAgmarknetRecords({
      state: env.agmarknetState,
      maxPages: 5,
      force: true,
    });
    const records = snapshot.records;

    const [mandis, crops] = await Promise.all([listAllMandis(), listAllCrops()]);

    let upserted = 0;
    for (const rec of records) {
      const mandi =
        matchSlugByName(rec.market, mandis, MANDI_ALIASES) ||
        matchSlugByName(rec.district, mandis, MANDI_ALIASES);
      const crop = matchSlugByName(rec.commodity, crops, CROP_ALIASES);
      const pricePerQ = Number(rec.modal_price);
      if (!mandi || !crop || !Number.isFinite(pricePerQ) || pricePerQ <= 0) continue;

      await upsertSyncedOfficialPrice({
        mandiId: mandi.id,
        cropId: crop.id,
        grade: mapAgmarknetGrade(rec.grade),
        pricePerQ: Math.round(pricePerQ),
        recordedDate: parseArrivalDate(rec.arrival_date),
        source: 'agmarknet',
      });
      upserted += 1;
    }

    invalidateMarketCache();
    return await finishSyncLog(log.id, {
      status: 'ok',
      recordsFetched: records.length,
      recordsUpserted: upserted,
      errorMessage:
        records.length > 0 && upserted === 0
          ? 'Fetched records but none matched configured mandi/crop aliases.'
          : null,
    });
  } catch (err) {
    const msg = err?.name === 'AbortError' ? 'Agmarknet API request timed out (10s).' : err.message;
    return await finishSyncLog(log.id, {
      status: 'error',
      recordsFetched: 0,
      recordsUpserted: 0,
      errorMessage: msg,
    });
  } finally {
    syncInProgress = false;
  }
}

export function isSyncRunning() {
  return syncInProgress;
}
