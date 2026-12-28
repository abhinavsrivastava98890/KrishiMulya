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

const MANDI_ALIASES = {
  kanpur: ['kanpur', 'kanpur(grain)', 'kanpur grain', 'kanpur nagar', 'chakery'],
  unnao: ['unnao', 'unnao naveen', 'safipur'],
  etawah: ['etawah', 'etawah krishi', 'bharthana'],
  kannauj: ['kannauj', 'chhibramau'],
  fatehpur: ['fatehpur', 'bindki'],
};

const CROP_ALIASES = {
  wheat: ['wheat', 'gehu', 'gehun'],
  rice: ['rice', 'paddy', 'paddy(dhan)(common)', 'basmati', 'dhan'],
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

    const PAGE_LIMIT = 500;
    const MAX_PAGES = 5;
    const records = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const url = new URL(`https://api.data.gov.in/resource/${env.agmarknetResourceId}`);
      url.searchParams.set('api-key', env.dataGovApiKey);
      url.searchParams.set('format', 'json');
      url.searchParams.set('limit', String(PAGE_LIMIT));
      url.searchParams.set('offset', String(page * PAGE_LIMIT));
      if (env.agmarknetState) {
        url.searchParams.set('filters[state.keyword]', env.agmarknetState);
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

      const batch = Array.isArray(payload?.records) ? payload.records : [];
      records.push(...batch);
      if (batch.length < PAGE_LIMIT) break;
    }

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
