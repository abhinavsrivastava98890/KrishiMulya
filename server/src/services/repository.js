import { query, withTransaction } from '../config/db.js';
import { isDatabaseConfigured } from '../config/env.js';
import { demoStore, generateId, sanitizeProfile } from '../data/demoStore.js';
import {
  computeTrustAdjustments,
  evaluateConsensus,
  getVoterEligibility,
  VALIDATOR_TRUST_THRESHOLD,
} from './consensusEngine.js';
import { resolveReceiptUrl } from './storageService.js';
import { httpError, toISTDateString } from './validation.js';

// In-memory TTL + single-flight cache to eliminate repeated remote DB round-trips.
// Automatically invalidated on every write mutation so live updates stay immediate.
const CACHE_TTL = {
  catalog: 5 * 60 * 1000, // crops & mandis
  market: 30 * 1000, // official prices, reports, offers, public stats
  profile: 60 * 1000, // authenticated user profiles
  notifications: 15 * 1000, // per-user notifications
};
const cacheStore = new Map();
const inflight = new Map();

async function cached(key, ttlMs, loader) {
  if (!isDatabaseConfigured) return loader();
  const hit = cacheStore.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;
  if (inflight.has(key)) return inflight.get(key);

  const promise = Promise.resolve()
    .then(loader)
    .then((value) => {
      cacheStore.set(key, { value, expiresAt: Date.now() + ttlMs });
      inflight.delete(key);
      return value;
    })
    .catch((err) => {
      inflight.delete(key);
      throw err;
    });
  inflight.set(key, promise);
  return promise;
}

function invalidate(...keys) {
  for (const key of keys) cacheStore.delete(key);
}

export function invalidateMarketCache() {
  invalidate(
    'official_prices:all',
    'official_prices:latest',
    'reports:all',
    'offers:all',
    'demands:all',
    'stats:public'
  );
}

export function invalidateProfileCache(userId) {
  if (userId) invalidate(`profile:${userId}`);
}

export function invalidateNotificationsCache(userId) {
  if (userId) invalidate(`notifs:${userId}`);
}

export async function warmCache() {
  if (!isDatabaseConfigured) return;
  // Warm pool & core market tables sequentially first so only 1 TLS handshake occurs on boot,
  // then load remaining small tables over the warm connection.
  await listCrops();
  await Promise.all([
    listMandis(),
    listLatestOfficialPrices(),
    listReports(),
    listTraderOffers({ activeOnly: true }),
    listCropDemands({ activeOnly: true }),
    getPublicStats(),
  ]);
}

function formatDateOnly(val) {
  if (!val) return '';
  if (val instanceof Date) return toISTDateString(val);
  return String(val).slice(0, 10);
}

function normalizeProfile(row) {
  if (!row) return null;
  const safe = sanitizeProfile(row);
  return {
    ...safe,
    lat: safe.lat !== null && safe.lat !== undefined ? Number(safe.lat) : null,
    lng: safe.lng !== null && safe.lng !== undefined ? Number(safe.lng) : null,
    trust_score: Number(safe.trust_score ?? 60),
    is_blocked: Boolean(safe.is_blocked),
    blocked_reason: safe.blocked_reason || null,
    blocked_at: safe.blocked_at || null,
    votes_cast: Number(safe.votes_cast ?? 0),
    accurate_votes: Number(safe.accurate_votes ?? 0),
  };
}

function normalizeMandi(row) {
  if (!row) return null;
  return {
    ...row,
    lat: Number(row.lat),
    lng: Number(row.lng),
    default_distance_km: Number(row.default_distance_km),
    transport_rate_per_km: Number(row.transport_rate_per_km),
    min_transport_fee: Number(row.min_transport_fee),
    mandi_fee_pct: Number(row.mandi_fee_pct),
    handling_fee_flat: Number(row.handling_fee_flat),
    labour_per_quintal: Number(row.labour_per_quintal),
  };
}

function normalizeOfficialPrice(row) {
  if (!row) return null;
  return {
    ...row,
    price_per_q: Number(row.price_per_q),
    recorded_date: formatDateOnly(row.recorded_date),
  };
}

function normalizeReport(row) {
  if (!row) return null;
  return {
    ...row,
    price_per_q: Number(row.price_per_q),
    quantity_q: Number(row.quantity_q),
    lat: row.lat !== null && row.lat !== undefined ? Number(row.lat) : null,
    lng: row.lng !== null && row.lng !== undefined ? Number(row.lng) : null,
    trust_points_awarded: Number(row.trust_points_awarded ?? 0),
    anomaly_score: Number(row.anomaly_score ?? 0),
    upvotes_weight: Number(row.upvotes_weight ?? 0),
    downvotes_weight: Number(row.downvotes_weight ?? 0),
    votes_count: Number(row.votes_count ?? 0),
    verified_by_consensus: Boolean(row.verified_by_consensus),
    consensus_resolved_at: row.consensus_resolved_at || null,
  };
}

function normalizeDemand(row) {
  if (!row) return null;
  return {
    ...row,
    needed_qty_q: Number(row.needed_qty_q),
    is_active: Boolean(row.is_active),
  };
}

function normalizeOffer(row) {
  if (!row) return null;
  return {
    ...row,
    offer_price_per_q: Number(row.offer_price_per_q),
    min_qty_q: Number(row.min_qty_q),
    max_qty_q: Number(row.max_qty_q),
  };
}

function normalizeTraderInquiry(row) {
  if (!row) return null;
  return {
    ...row,
    quantity_q: Number(row.quantity_q),
    offer_price_per_q: Number(row.offer_price_per_q),
  };
}

function normalizeTraderReceipt(row) {
  if (!row) return null;
  return {
    ...row,
    quantity_q: Number(row.quantity_q),
    price_per_q: Number(row.price_per_q),
  };
}

const PROFILE_ALLOWED_FIELDS = new Set([
  'password_hash',
  'full_name',
  'district',
  'address',
  'phone',
  'organization_name',
  'registered_business_name',
  'shop_owner_name',
  'shop_phone',
  'shop_address',
  'mandi_license_number',
  'mandi_license_expiry',
  'gstin',
  'avatar_url',
  'weighbridge_name',
  'operating_hours',
  'accepting_lots_after',
  'moisture_testing_available',
  'bank_account_name',
  'bank_account_number',
  'bank_ifsc',
  'bank_name',
  'upi_id',
  'payment_immediate_cash',
  'payment_upi',
  'payment_rtgs_neft',
  'sms_alerts',
  'whatsapp_alerts',
  'auto_accept_inquiries',
  'language',
  'trust_score',
  'role',
  'is_blocked',
  'blocked_reason',
  'blocked_at',
  'votes_cast',
  'accurate_votes',
]);

const REPORT_ALLOWED_FIELDS = new Set([
  'status',
  'admin_notes',
  'reviewed_by',
  'reviewed_at',
  'trust_points_awarded',
  'upvotes_weight',
  'downvotes_weight',
  'votes_count',
  'verified_by_consensus',
  'consensus_resolved_at',
]);

const MANDI_ALLOWED_FIELDS = new Set([
  'name',
  'district',
  'state',
  'lat',
  'lng',
  'default_distance_km',
  'gate_label',
  'transport_rate_per_km',
  'min_transport_fee',
  'mandi_fee_pct',
  'handling_fee_flat',
  'labour_per_quintal',
  'is_active',
]);

const CROP_ALLOWED_FIELDS = new Set([
  'name_en',
  'name_hi',
  'default_variety',
  'icon_url',
  'sort_order',
  'is_active',
]);

const DEMAND_ALLOWED_FIELDS = new Set([
  'grade',
  'needed_qty_q',
  'urgency',
  'notes',
  'is_active',
  'updated_at',
]);

const OFFER_ALLOWED_FIELDS = new Set([
  'offer_price_per_q',
  'min_qty_q',
  'max_qty_q',
  'grade',
  'notes',
  'is_active',
  'updated_at',
]);

function buildUpdateSet(patch, allowedFields) {
  const entries = Object.entries(patch).filter(([key, val]) => allowedFields.has(key) && val !== undefined);
  const sets = entries.map(([key], idx) => `${key} = $${idx + 1}`);
  const values = entries.map(([, val]) => val);
  return { sets, values };
}

export async function getProfileById(id) {
  if (isDatabaseConfigured) {
    return cached(`profile:${id}`, CACHE_TTL.profile, async () => {
      const { rows } = await query('select * from public.profiles where id = $1 limit 1', [id]);
      return normalizeProfile(rows[0] || null);
    });
  }
  return normalizeProfile(demoStore.users.find((u) => u.id === id) || null);
}

export async function getProfileByEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return null;
  if (isDatabaseConfigured) {
    const { rows } = await query('select * from public.profiles where lower(email) = $1 limit 1', [clean]);
    return rows[0] || null; // raw (includes password_hash for internal auth check)
  }
  return demoStore.users.find((u) => u.email?.toLowerCase() === clean) || null;
}

export async function getProfileByPhone(e164) {
  if (!e164) return null;
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select * from public.profiles
       where phone = $1
          or regexp_replace(coalesce(phone, ''), '\\D', '', 'g') = regexp_replace($1, '\\D', '', 'g')
       limit 1`,
      [e164]
    );
    return normalizeProfile(rows[0] || null);
  }
  const digits = String(e164).replace(/\D/g, '');
  const found = demoStore.users.find((u) => {
    const d = String(u.phone || '').replace(/\D/g, '');
    return d && (d === digits || (d.length === 10 && `91${d}` === digits));
  });
  return normalizeProfile(found || null);
}

export async function createProfile(record) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `insert into public.profiles
        (email, phone, password_hash, full_name, role, district, lat, lng, trust_score, language, organization_name, avatar_url)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       returning *`,
      [
        record.email || null,
        record.phone || null,
        record.password_hash || null,
        record.full_name,
        record.role || 'farmer',
        record.district || 'Kanpur Dehat, UP',
        record.lat ?? 26.407,
        record.lng ?? 80.0256,
        record.trust_score ?? 60,
        record.language || 'en',
        record.organization_name || null,
        record.avatar_url ||
          'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306490/krishimulya/avatars/default-farmer.webp',
      ]
    );
    return normalizeProfile(rows[0]);
  }
  const created = {
    id: generateId('user'),
    created_at: new Date().toISOString(),
    ...record,
  };
  demoStore.users.push(created);
  return normalizeProfile(created);
}

export async function updateProfile(id, patch) {
  if (isDatabaseConfigured) {
    const { sets, values } = buildUpdateSet(patch, PROFILE_ALLOWED_FIELDS);
    sets.push('updated_at = now()');
    const { rows } = await query(
      `update public.profiles set ${sets.join(', ')} where id = $${values.length + 1} returning *`,
      [...values, id]
    );
    const updated = normalizeProfile(rows[0] || null);
    invalidate(`profile:${id}`);
    return updated;
  }
  const idx = demoStore.users.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  demoStore.users[idx] = { ...demoStore.users[idx], ...patch, updated_at: new Date().toISOString() };
  return normalizeProfile(demoStore.users[idx]);
}

export async function getTraderProfileSummary(traderId) {
  if (isDatabaseConfigured) {
    const [receiptRows, reviewRows, offerRows] = await Promise.all([
      query(
        `select
           coalesce(sum(quantity_q) filter (
             where status = 'confirmed' and reviewed_at >= date_trunc('month', current_timestamp)
           ), 0)::float as monthly_quantity_q,
           count(distinct farmer_id) filter (where status = 'confirmed')::int as farmers_served
         from public.trader_receipts where trader_id = $1`,
        [traderId]
      ),
      query(
        `select coalesce(avg(rating), 0)::float as rating, count(*)::int as review_count
         from public.trader_reviews where trader_id = $1`,
        [traderId]
      ),
      query(
        `select distinct c.name_en
         from public.trader_offers o
         join public.crops c on c.id = o.crop_id
         where o.trader_id = $1 and o.is_active = true
         order by c.name_en`,
        [traderId]
      ),
    ]);
    const receipt = receiptRows.rows[0] || {};
    const review = reviewRows.rows[0] || {};
    return {
      monthlyQuantityQ: Number(receipt.monthly_quantity_q || 0),
      farmersServed: Number(receipt.farmers_served || 0),
      rating: Number(Number(review.rating || 0).toFixed(1)),
      reviewCount: Number(review.review_count || 0),
      commodities: offerRows.rows.map((row) => row.name_en),
    };
  }

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const confirmed = demoStore.trader_receipts.filter(
    (item) => item.trader_id === traderId && item.status === 'confirmed'
  );
  const monthlyQuantityQ = confirmed
    .filter((item) => new Date(item.reviewed_at).getTime() >= monthStart)
    .reduce((sum, item) => sum + Number(item.quantity_q), 0);
  const farmersServed = new Set(
    confirmed.map((item) => item.farmer_id).filter(Boolean)
  ).size;
  const reviews = (demoStore.trader_reviews || []).filter((item) => item.trader_id === traderId);
  const rating = reviews.length
    ? reviews.reduce((sum, item) => sum + Number(item.rating), 0) / reviews.length
    : 0;
  const activeOffers = demoStore.trader_offers.filter(
    (item) => item.trader_id === traderId && item.is_active
  );
  const commodities = [
    ...new Set(
      activeOffers
        .map((offer) => demoStore.crops.find((crop) => crop.id === offer.crop_id)?.name_en)
        .filter(Boolean)
    ),
  ];
  return {
    monthlyQuantityQ,
    farmersServed,
    rating: Number(rating.toFixed(1)),
    reviewCount: reviews.length,
    commodities,
  };
}

export async function saveOtpCode(phone, code, ttlMs) {
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();
  if (isDatabaseConfigured) {
    await query(
      `insert into public.otp_codes (phone, code, expires_at, created_at)
       values ($1, $2, $3, now())
       on conflict (phone) do update set
         code = excluded.code,
         expires_at = excluded.expires_at,
         created_at = now()`,
      [phone, code, expiresAt]
    );
    return;
  }
  demoStore._otps = demoStore._otps || new Map();
  demoStore._otps.set(phone, { code, expiresAt: Date.now() + ttlMs });
}

export async function consumeOtpCode(phone, submittedCode) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      'select code, expires_at from public.otp_codes where phone = $1 limit 1',
      [phone]
    );
    const entry = rows[0];
    if (!entry || new Date(entry.expires_at).getTime() < Date.now()) {
      await query('delete from public.otp_codes where phone = $1', [phone]);
      return { ok: false, reason: 'expired' };
    }
    if (String(submittedCode) !== String(entry.code)) {
      return { ok: false, reason: 'invalid' };
    }
    await query('delete from public.otp_codes where phone = $1', [phone]);
    return { ok: true };
  }
  const map = demoStore._otps || new Map();
  const entry = map.get(phone);
  if (!entry || Date.now() > entry.expiresAt) {
    map.delete(phone);
    return { ok: false, reason: 'expired' };
  }
  if (String(submittedCode) !== String(entry.code)) {
    return { ok: false, reason: 'invalid' };
  }
  map.delete(phone);
  return { ok: true };
}

export async function listCrops() {
  const all = await listAllCrops();
  return all.filter((c) => c.is_active);
}

export async function listAllCrops() {
  if (isDatabaseConfigured) {
    return cached('crops:all', CACHE_TTL.catalog, async () => {
      const { rows } = await query('select * from public.crops order by sort_order asc, name_en asc');
      return rows;
    });
  }
  return [...demoStore.crops].sort((a, b) => a.sort_order - b.sort_order);
}

export async function createCrop(record) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `insert into public.crops (slug, name_en, name_hi, default_variety, icon_url, sort_order, is_active)
       values ($1, $2, $3, $4, $5, $6, true)
       returning *`,
      [
        record.slug,
        record.name_en,
        record.name_hi,
        record.default_variety || null,
        record.icon_url,
        Number(record.sort_order || 99),
      ]
    );
    invalidate('crops:all', 'crops:active', 'stats:public');
    return rows[0];
  }
  const created = {
    id: generateId('crop'),
    is_active: true,
    created_at: new Date().toISOString(),
    ...record,
  };
  demoStore.crops.push(created);
  return created;
}

export async function updateCrop(id, patch) {
  if (isDatabaseConfigured) {
    const { sets, values } = buildUpdateSet(patch, CROP_ALLOWED_FIELDS);
    if (sets.length === 0) return null;
    const { rows } = await query(
      `update public.crops set ${sets.join(', ')} where id = $${values.length + 1} returning *`,
      [...values, id]
    );
    invalidate('crops:all', 'crops:active', 'stats:public');
    return rows[0] || null;
  }
  const idx = demoStore.crops.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  demoStore.crops[idx] = { ...demoStore.crops[idx], ...patch };
  return demoStore.crops[idx];
}

export async function listMandis() {
  const all = await listAllMandis();
  return all.filter((m) => m.is_active);
}

export async function listAllMandis() {
  if (isDatabaseConfigured) {
    return cached('mandis:all', CACHE_TTL.catalog, async () => {
      const { rows } = await query('select * from public.mandis order by default_distance_km asc, name asc');
      return rows.map(normalizeMandi);
    });
  }
  return [...demoStore.mandis]
    .sort((a, b) => a.default_distance_km - b.default_distance_km)
    .map(normalizeMandi);
}

export async function createMandi(record) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `insert into public.mandis
        (slug, name, district, state, lat, lng, default_distance_km, gate_label,
         transport_rate_per_km, min_transport_fee, mandi_fee_pct, handling_fee_flat, labour_per_quintal, is_active)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,true)
       returning *`,
      [
        record.slug,
        record.name,
        record.district,
        record.state || 'Uttar Pradesh',
        record.lat,
        record.lng,
        record.default_distance_km,
        record.gate_label || null,
        record.transport_rate_per_km ?? 50,
        record.min_transport_fee ?? 300,
        record.mandi_fee_pct ?? 0.025,
        record.handling_fee_flat ?? 650,
        record.labour_per_quintal ?? 0,
      ]
    );
    invalidate('mandis:all', 'mandis:active', 'stats:public');
    return normalizeMandi(rows[0]);
  }
  const created = {
    id: generateId('mandi'),
    is_active: true,
    created_at: new Date().toISOString(),
    ...record,
  };
  demoStore.mandis.push(created);
  return normalizeMandi(created);
}

export async function updateMandi(id, patch) {
  if (isDatabaseConfigured) {
    const { sets, values } = buildUpdateSet(patch, MANDI_ALLOWED_FIELDS);
    if (sets.length === 0) return null;
    const { rows } = await query(
      `update public.mandis set ${sets.join(', ')} where id = $${values.length + 1} returning *`,
      [...values, id]
    );
    invalidate('mandis:all', 'mandis:active', 'stats:public');
    return normalizeMandi(rows[0] || null);
  }
  const idx = demoStore.mandis.findIndex((m) => m.id === id);
  if (idx === -1) return null;
  demoStore.mandis[idx] = { ...demoStore.mandis[idx], ...patch };
  return normalizeMandi(demoStore.mandis[idx]);
}

/**
 * Returns only the latest row per (mandi_id, crop_id, grade) so 30-day trend
 * history never bloats live comparison/hydration payloads.
 */
export async function listLatestOfficialPrices() {
  if (isDatabaseConfigured) {
    return cached('official_prices:latest', CACHE_TTL.market, async () => {
      const { rows } = await query(`
        select distinct on (mandi_id, crop_id, grade) *
        from public.official_prices
        order by mandi_id, crop_id, grade, recorded_date desc,
          case when source = 'agmarknet' then 0 when source = 'gov_sync' then 1 else 2 end asc,
          created_at desc
      `);
      return rows.map(normalizeOfficialPrice);
    });
  }
  const seen = new Map();
  const sorted = [...demoStore.official_prices].sort((a, b) => {
    const dCmp = String(b.recorded_date).localeCompare(String(a.recorded_date));
    if (dCmp !== 0) return dCmp;
    const prio = (s) => (s === 'agmarknet' ? 0 : s === 'gov_sync' ? 1 : 2);
    return prio(a.source) - prio(b.source);
  });
  for (const row of sorted) {
    const key = `${row.mandi_id}|${row.crop_id}|${row.grade}`;
    if (!seen.has(key)) seen.set(key, normalizeOfficialPrice(row));
  }
  return Array.from(seen.values());
}

export async function listOfficialPrices() {
  return listLatestOfficialPrices();
}

export async function listOfficialPriceTrends({ mandiId, cropId, grade = 'A', days = 30 }) {
  const safeDays = Math.max(2, Math.min(180, Number(days) || 30));
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select distinct on (recorded_date)
         recorded_date, price_per_q, source
       from public.official_prices
       where mandi_id = $1
         and crop_id = $2
         and grade = $3
         and recorded_date >= current_date - ($4::int - 1)
       order by recorded_date asc,
         case when source = 'agmarknet' then 0 when source = 'gov_sync' then 1 else 2 end asc,
         created_at desc`,
      [mandiId, cropId, grade, safeDays]
    );
    return rows.map((r) => ({
      date: formatDateOnly(r.recorded_date),
      officialPrice: Number(r.price_per_q),
      source: r.source,
    }));
  }
  const cutoff = new Date(Date.now() - (safeDays - 1) * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const byDate = new Map();
  for (const r of demoStore.official_prices) {
    if (r.mandi_id !== mandiId || r.crop_id !== cropId || r.grade !== grade) continue;
    const d = formatDateOnly(r.recorded_date);
    if (d < cutoff) continue;
    const prev = byDate.get(d);
    if (!prev || (prev.source === 'demo_history' && r.source !== 'demo_history')) {
      byDate.set(d, { date: d, officialPrice: Number(r.price_per_q), source: r.source });
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export async function upsertSyncedOfficialPrice({
  mandiId,
  cropId,
  grade = 'A',
  pricePerQ,
  recordedDate,
  source = 'agmarknet',
}) {
  const dateStr = recordedDate || toISTDateString();
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `insert into public.official_prices (mandi_id, crop_id, grade, price_per_q, source, recorded_date)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (mandi_id, crop_id, grade, recorded_date, source)
       do update set price_per_q = excluded.price_per_q, created_at = now()
       returning *`,
      [mandiId, cropId, grade, pricePerQ, source, dateStr]
    );
    invalidate('official_prices:all', 'official_prices:latest');
    return normalizeOfficialPrice(rows[0]);
  }
  const idx = demoStore.official_prices.findIndex(
    (p) =>
      p.mandi_id === mandiId &&
      p.crop_id === cropId &&
      p.grade === grade &&
      formatDateOnly(p.recorded_date) === dateStr &&
      p.source === source
  );
  if (idx !== -1) {
    demoStore.official_prices[idx] = {
      ...demoStore.official_prices[idx],
      price_per_q: Number(pricePerQ),
      created_at: new Date().toISOString(),
    };
    return normalizeOfficialPrice(demoStore.official_prices[idx]);
  }
  const created = {
    id: generateId('op'),
    mandi_id: mandiId,
    crop_id: cropId,
    grade,
    price_per_q: Number(pricePerQ),
    source,
    recorded_date: dateStr,
    created_at: new Date().toISOString(),
  };
  demoStore.official_prices.unshift(created);
  return normalizeOfficialPrice(created);
}

export async function listReports({ status = null, reporterId = null } = {}) {
  if (isDatabaseConfigured) {
    const all = await cached('reports:all', CACHE_TTL.market, async () => {
      // Bound in-memory cache to the latest 2,000 reports to keep RAM predictable at scale
      const { rows } = await query(
        'select * from public.price_reports order by created_at desc limit 2000'
      );
      return rows.map(normalizeReport);
    });
    return all.filter(
      (r) =>
        (!status || status === 'all' || r.status === status) &&
        (!reporterId || r.reporter_id === reporterId)
    );
  }
  return demoStore.price_reports
    .filter((r) => (!status || status === 'all' || r.status === status) && (!reporterId || r.reporter_id === reporterId))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map(normalizeReport);
}

export async function hydrateReports(reports) {
  // Use listAllMandis/listAllCrops so historical reports stay labeled even if a mandi/crop is later disabled
  const [mandis, crops, officialPrices] = await Promise.all([
    listAllMandis(),
    listAllCrops(),
    listOfficialPrices(),
  ]);
  const mandiMap = new Map(mandis.map((m) => [m.id, m]));
  const cropMap = new Map(crops.map((c) => [c.id, c]));

  return Promise.all(
    reports.map(async (r) => {
      const mandi = mandiMap.get(r.mandi_id);
      const crop = cropMap.get(r.crop_id);
      const off = officialPrices.find(
        (p) => p.mandi_id === r.mandi_id && p.crop_id === r.crop_id && p.grade === r.grade
      );
      const receiptUrl = await resolveReceiptUrl(r.receipt_path);
      return {
        ...r,
        mandiName: mandi?.name || 'Unknown Mandi',
        mandiSlug: mandi?.slug || '',
        cropName: crop?.name_en || 'Unknown Crop',
        cropNameHi: crop?.name_hi || '',
        cropSlug: crop?.slug || '',
        cropIcon: crop?.icon_url || '',
        officialPrice: off ? Number(off.price_per_q) : null,
        receiptUrl,
      };
    })
  );
}

export async function createReport(record) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `insert into public.price_reports
        (reporter_id, reporter_name, mandi_id, crop_id, grade, price_per_q, quantity_q,
         receipt_path, receipt_name, receipt_hash, lat, lng, location_label, captured_at,
         trust_points_awarded, anomaly_score, flag_reason, status)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       returning *`,
      [
        record.reporter_id || null,
        record.reporter_name || 'Kisan Reporter',
        record.mandi_id,
        record.crop_id,
        record.grade,
        record.price_per_q,
        record.quantity_q,
        record.receipt_path || null,
        record.receipt_name || null,
        record.receipt_hash || null,
        record.lat ?? null,
        record.lng ?? null,
        record.location_label || null,
        record.captured_at || new Date().toISOString(),
        record.trust_points_awarded ?? 0,
        record.anomaly_score ?? 0,
        record.flag_reason || null,
        record.status || 'pending',
      ]
    );
    invalidate('reports:all', 'stats:public');
    return normalizeReport(rows[0]);
  }
  const created = {
    id: generateId('rep'),
    reviewed_by: null,
    admin_notes: null,
    reviewed_at: null,
    created_at: new Date().toISOString(),
    ...record,
  };
  demoStore.price_reports.unshift(created);
  return normalizeReport(created);
}

export async function getReportById(id) {
  if (isDatabaseConfigured) {
    const { rows } = await query('select * from public.price_reports where id = $1 limit 1', [id]);
    return normalizeReport(rows[0] || null);
  }
  return normalizeReport(demoStore.price_reports.find((r) => r.id === id) || null);
}

export async function updateReport(id, patch) {
  if (isDatabaseConfigured) {
    const { sets, values } = buildUpdateSet(patch, REPORT_ALLOWED_FIELDS);
    if (sets.length === 0) return getReportById(id);
    const { rows } = await query(
      `update public.price_reports set ${sets.join(', ')} where id = $${values.length + 1} returning *`,
      [...values, id]
    );
    invalidate('reports:all', 'stats:public');
    return normalizeReport(rows[0] || null);
  }
  const idx = demoStore.price_reports.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  demoStore.price_reports[idx] = { ...demoStore.price_reports[idx], ...patch };
  return normalizeReport(demoStore.price_reports[idx]);
}

export async function countMatchingReceiptHashes(hash) {
  if (!hash) return 0;
  if (isDatabaseConfigured) {
    const { rows } = await query(
      'select count(*)::int as cnt from public.price_reports where receipt_hash = $1',
      [hash]
    );
    return rows[0]?.cnt || 0;
  }
  return demoStore.price_reports.filter((r) => r.receipt_hash === hash).length;
}

export async function countRecentReportsByReporter(reporterId, minutes = 15) {
  if (!reporterId) return 0;
  const cutoff = new Date(Date.now() - minutes * 60 * 1000).toISOString();
  if (isDatabaseConfigured) {
    const { rows } = await query(
      'select count(*)::int as cnt from public.price_reports where reporter_id = $1 and created_at >= $2',
      [reporterId, cutoff]
    );
    return rows[0]?.cnt || 0;
  }
  return demoStore.price_reports.filter(
    (r) => r.reporter_id === reporterId && r.created_at >= cutoff
  ).length;
}

export async function listTraderOffers({ activeOnly = false, traderId = null } = {}) {
  if (isDatabaseConfigured) {
    const all = await cached('offers:all', CACHE_TTL.market, async () => {
      const { rows } = await query('select * from public.trader_offers order by updated_at desc');
      return rows.map(normalizeOffer);
    });
    return all.filter(
      (o) => (!activeOnly || o.is_active) && (!traderId || o.trader_id === traderId)
    );
  }
  return demoStore.trader_offers
    .filter((o) => (!activeOnly || o.is_active) && (!traderId || o.trader_id === traderId))
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
    .map(normalizeOffer);
}

export async function hydrateOffers(offers) {
  // Use listAllMandis/listAllCrops so disabled-catalog historical offers never show "Unknown Mandi"
  const [mandis, crops] = await Promise.all([listAllMandis(), listAllCrops()]);
  const mandiMap = new Map(mandis.map((m) => [m.id, m]));
  const cropMap = new Map(crops.map((c) => [c.id, c]));
  return offers.map((o) => ({
    ...o,
    mandiName: mandiMap.get(o.mandi_id)?.name || 'Unknown Mandi',
    mandiSlug: mandiMap.get(o.mandi_id)?.slug || '',
    cropName: cropMap.get(o.crop_id)?.name_en || 'Unknown Crop',
    cropSlug: cropMap.get(o.crop_id)?.slug || '',
    cropIcon: cropMap.get(o.crop_id)?.icon_url || '',
  }));
}

export async function createTraderOffer(record) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `insert into public.trader_offers
        (trader_id, mandi_id, crop_id, grade, offer_price_per_q, min_qty_q, max_qty_q,
         buyer_name, buyer_type, contact_phone, notes, is_active)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       returning *`,
      [
        record.trader_id || null,
        record.mandi_id,
        record.crop_id,
        record.grade,
        record.offer_price_per_q,
        record.min_qty_q,
        record.max_qty_q,
        record.buyer_name,
        record.buyer_type || 'fpo',
        record.contact_phone || null,
        record.notes || null,
        record.is_active ?? true,
      ]
    );
    invalidate('offers:all', 'stats:public');
    return normalizeOffer(rows[0]);
  }
  const now = new Date().toISOString();
  const created = { id: generateId('offer'), is_active: true, created_at: now, updated_at: now, ...record };
  demoStore.trader_offers.unshift(created);
  return normalizeOffer(created);
}

export async function createTraderReport(record) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `insert into public.trader_reports
        (reporter_id, trader_id, mandi_id, reason, details)
       values ($1, $2, $3, $4, $5)
       returning *`,
      [
        record.reporter_id,
        record.trader_id,
        record.mandi_id,
        record.reason,
        record.details || null,
      ]
    );
    return rows[0] || null;
  }

  const created = {
    id: generateId('trader-report'),
    created_at: new Date().toISOString(),
    ...record,
  };
  demoStore.trader_reports.unshift(created);
  return created;
}

export async function listTraderReports({ limit = 100 } = {}) {
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 100));
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select tr.*,
              rep.full_name as reporter_name,
              t.full_name as trader_name,
              t.phone as trader_phone,
              t.is_blocked as trader_is_blocked,
              m.name as mandi_name
       from public.trader_reports tr
       left join public.profiles rep on rep.id = tr.reporter_id
       left join public.profiles t on t.id = tr.trader_id
       left join public.mandis m on m.id = tr.mandi_id
       order by tr.created_at desc
       limit $1`,
      [safeLimit]
    );
    return rows;
  }
  return demoStore.trader_reports.slice(0, safeLimit).map((tr) => {
    const rep = demoStore.users.find((u) => u.id === tr.reporter_id);
    const trader = demoStore.users.find((u) => u.id === tr.trader_id);
    const mandi = demoStore.mandis.find((m) => m.id === tr.mandi_id);
    return {
      ...tr,
      reporter_name: rep?.full_name || 'Farmer',
      trader_name: trader?.full_name || 'Trader',
      trader_phone: trader?.phone || null,
      trader_is_blocked: Boolean(trader?.is_blocked),
      mandi_name: mandi?.name || 'Unknown Mandi',
    };
  });
}

export async function getTraderOfferById(id) {
  if (isDatabaseConfigured) {
    const { rows } = await query('select * from public.trader_offers where id = $1 limit 1', [id]);
    return normalizeOffer(rows[0] || null);
  }
  return normalizeOffer(demoStore.trader_offers.find((o) => o.id === id) || null);
}

export async function updateTraderOffer(id, patch) {
  const next = { ...patch, updated_at: new Date().toISOString() };
  if (isDatabaseConfigured) {
    const { sets, values } = buildUpdateSet(next, OFFER_ALLOWED_FIELDS);
    const { rows } = await query(
      `update public.trader_offers set ${sets.join(', ')} where id = $${values.length + 1} returning *`,
      [...values, id]
    );
    invalidate('offers:all', 'stats:public');
    return normalizeOffer(rows[0] || null);
  }
  const idx = demoStore.trader_offers.findIndex((o) => o.id === id);
  if (idx === -1) return null;
  demoStore.trader_offers[idx] = { ...demoStore.trader_offers[idx], ...next };
  return normalizeOffer(demoStore.trader_offers[idx]);
}

export async function deleteTraderOffer(id) {
  if (isDatabaseConfigured) {
    await query('delete from public.trader_offers where id = $1', [id]);
    invalidate('offers:all', 'stats:public');
    return true;
  }
  const idx = demoStore.trader_offers.findIndex((o) => o.id === id);
  if (idx === -1) return false;
  demoStore.trader_offers.splice(idx, 1);
  return true;
}

export async function findPendingTraderInquiry({ offerId, farmerId }) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select id from public.trader_inquiries
       where offer_id = $1 and farmer_id = $2 and status = 'pending'
       limit 1`,
      [offerId, farmerId]
    );
    return rows[0] || null;
  }
  return demoStore.trader_inquiries.find(
    (item) =>
      item.offer_id === offerId &&
      item.farmer_id === farmerId &&
      item.status === 'pending'
  ) || null;
}

export async function createTraderInquiry(record) {
  if (isDatabaseConfigured) {
    try {
      const { rows } = await query(
        `insert into public.trader_inquiries
          (offer_id, trader_id, farmer_id, crop_id, mandi_id, grade, quantity_q,
           offer_price_per_q, message)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         returning *`,
        [
          record.offer_id,
          record.trader_id,
          record.farmer_id,
          record.crop_id,
          record.mandi_id,
          record.grade,
          record.quantity_q,
          record.offer_price_per_q,
          record.message || null,
        ]
      );
      return normalizeTraderInquiry(rows[0]);
    } catch (err) {
      if (err?.code === '23505') {
        throw httpError(409, 'You already have a pending inquiry for this offer.');
      }
      throw err;
    }
  }
  const now = new Date().toISOString();
  const created = {
    id: generateId('inquiry'),
    status: 'pending',
    created_at: now,
    updated_at: now,
    responded_at: null,
    ...record,
  };
  demoStore.trader_inquiries.unshift(created);
  return normalizeTraderInquiry(created);
}

export async function listTraderInquiries(traderId) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select i.*, f.full_name as farmer_name, f.phone as farmer_phone,
              c.name_en as crop_name, m.name as mandi_name
       from public.trader_inquiries i
       join public.profiles f on f.id = i.farmer_id
       join public.crops c on c.id = i.crop_id
       join public.mandis m on m.id = i.mandi_id
       where i.trader_id = $1
       order by i.created_at desc`,
      [traderId]
    );
    return rows.map(normalizeTraderInquiry);
  }
  return demoStore.trader_inquiries
    .filter((item) => item.trader_id === traderId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((item) => {
      const farmer = demoStore.users.find((user) => user.id === item.farmer_id);
      const crop = demoStore.crops.find((entry) => entry.id === item.crop_id);
      const mandi = demoStore.mandis.find((entry) => entry.id === item.mandi_id);
      return normalizeTraderInquiry({
        ...item,
        farmer_name: farmer?.full_name || '',
        farmer_phone: farmer?.phone || '',
        crop_name: crop?.name_en || '',
        mandi_name: mandi?.name || '',
      });
    });
}

export async function listFarmerInquiries(farmerId) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select i.*, t.full_name as trader_name, t.phone as trader_phone,
              c.name_en as crop_name, m.name as mandi_name,
              r.id as receipt_id, r.status as receipt_status,
              r.receipt_name, r.receipt_path, r.quantity_q as receipt_quantity_q,
              r.price_per_q as receipt_price_per_q, r.trader_note
       from public.trader_inquiries i
       join public.profiles t on t.id = i.trader_id
       join public.crops c on c.id = i.crop_id
       join public.mandis m on m.id = i.mandi_id
       left join public.trader_receipts r on r.inquiry_id = i.id
       where i.farmer_id = $1
       order by i.created_at desc`,
      [farmerId]
    );
    return Promise.all(rows.map(async (row) => ({
      ...normalizeTraderInquiry(row),
      receipt_quantity_q: row.receipt_quantity_q === null ? null : Number(row.receipt_quantity_q),
      receipt_price_per_q: row.receipt_price_per_q === null ? null : Number(row.receipt_price_per_q),
      receiptUrl: await resolveReceiptUrl(row.receipt_path),
    })));
  }

  const rows = demoStore.trader_inquiries
    .filter((item) => item.farmer_id === farmerId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return Promise.all(rows.map(async (item) => {
    const trader = demoStore.users.find((user) => user.id === item.trader_id);
    const crop = demoStore.crops.find((entry) => entry.id === item.crop_id);
    const mandi = demoStore.mandis.find((entry) => entry.id === item.mandi_id);
    const receipt = demoStore.trader_receipts.find((entry) => entry.inquiry_id === item.id);
    return {
      ...normalizeTraderInquiry(item),
      trader_name: trader?.organization_name || trader?.full_name || '',
      trader_phone: trader?.phone || '',
      crop_name: crop?.name_en || '',
      mandi_name: mandi?.name || '',
      receipt_id: receipt?.id || null,
      receipt_status: receipt?.status || null,
      receipt_name: receipt?.receipt_name || null,
      receipt_path: receipt?.receipt_path || null,
      receipt_quantity_q: receipt ? Number(receipt.quantity_q) : null,
      receipt_price_per_q: receipt ? Number(receipt.price_per_q) : null,
      trader_note: receipt?.trader_note || null,
      receiptUrl: await resolveReceiptUrl(receipt?.receipt_path || null),
    };
  }));
}

export async function getTraderInquiryById(id) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      'select * from public.trader_inquiries where id = $1 limit 1',
      [id]
    );
    return normalizeTraderInquiry(rows[0] || null);
  }
  return normalizeTraderInquiry(
    demoStore.trader_inquiries.find((item) => item.id === id) || null
  );
}

export async function updateTraderInquiryStatus(id, traderId, status) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `update public.trader_inquiries
       set status = $3, updated_at = now(), responded_at = now()
       where id = $1 and trader_id = $2 and status = 'pending'
       returning *`,
      [id, traderId, status]
    );
    return normalizeTraderInquiry(rows[0] || null);
  }
  const inquiry = demoStore.trader_inquiries.find(
    (item) => item.id === id && item.trader_id === traderId && item.status === 'pending'
  );
  if (!inquiry) return null;
  inquiry.status = status;
  inquiry.updated_at = new Date().toISOString();
  inquiry.responded_at = inquiry.updated_at;
  return normalizeTraderInquiry(inquiry);
}

export async function listTraderReceipts(traderId) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select r.*, f.full_name as farmer_name, f.phone as farmer_phone,
              c.name_en as crop_name, m.name as mandi_name
       from public.trader_receipts r
       join public.profiles f on f.id = r.farmer_id
       join public.crops c on c.id = r.crop_id
       join public.mandis m on m.id = r.mandi_id
       where r.trader_id = $1
       order by r.created_at desc`,
      [traderId]
    );
    return Promise.all(rows.map(async (row) => ({
      ...normalizeTraderReceipt(row),
      receiptUrl: await resolveReceiptUrl(row.receipt_path),
    })));
  }
  return Promise.all(
    demoStore.trader_receipts
      .filter((item) => item.trader_id === traderId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(async (item) => {
        const farmer = demoStore.users.find((user) => user.id === item.farmer_id);
        const crop = demoStore.crops.find((entry) => entry.id === item.crop_id);
        const mandi = demoStore.mandis.find((entry) => entry.id === item.mandi_id);
        return {
          ...normalizeTraderReceipt(item),
          farmer_name: farmer?.full_name || '',
          farmer_phone: farmer?.phone || '',
          crop_name: crop?.name_en || '',
          mandi_name: mandi?.name || '',
          receiptUrl: await resolveReceiptUrl(item.receipt_path),
        };
      })
  );
}

export async function listConfirmedTraderReceiptCounts({ traderIds, cropId, mandiId, since }) {
  if (!traderIds.length) return new Map();
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select trader_id, count(*)::int as count
       from public.trader_receipts
       where trader_id = any($1::uuid[])
         and crop_id = $2
         and mandi_id = $3
         and status = 'confirmed'
         and reviewed_at >= $4
       group by trader_id`,
      [traderIds, cropId, mandiId, since]
    );
    return new Map(rows.map((row) => [row.trader_id, Number(row.count)]));
  }
  const counts = new Map();
  for (const receipt of demoStore.trader_receipts) {
    if (
      traderIds.includes(receipt.trader_id) &&
      receipt.crop_id === cropId &&
      receipt.mandi_id === mandiId &&
      receipt.status === 'confirmed' &&
      receipt.reviewed_at >= since
    ) {
      counts.set(receipt.trader_id, (counts.get(receipt.trader_id) || 0) + 1);
    }
  }
  return counts;
}

export async function getTraderReceiptById(id) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      'select * from public.trader_receipts where id = $1 limit 1',
      [id]
    );
    return normalizeTraderReceipt(rows[0] || null);
  }
  return normalizeTraderReceipt(
    demoStore.trader_receipts.find((item) => item.id === id) || null
  );
}

export async function getTraderReceiptByInquiryId(inquiryId) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      'select * from public.trader_receipts where inquiry_id = $1 limit 1',
      [inquiryId]
    );
    return normalizeTraderReceipt(rows[0] || null);
  }
  return normalizeTraderReceipt(
    demoStore.trader_receipts.find((item) => item.inquiry_id === inquiryId) || null
  );
}

export async function createTraderReceipt(record) {
  if (isDatabaseConfigured) {
    try {
      const { rows } = await query(
        `insert into public.trader_receipts
          (inquiry_id, trader_id, farmer_id, crop_id, mandi_id, quantity_q,
           price_per_q, receipt_path, receipt_name, receipt_hash)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         returning *`,
        [
          record.inquiry_id,
          record.trader_id,
          record.farmer_id,
          record.crop_id,
          record.mandi_id,
          record.quantity_q,
          record.price_per_q,
          record.receipt_path,
          record.receipt_name,
          record.receipt_hash,
        ]
      );
      return normalizeTraderReceipt(rows[0]);
    } catch (err) {
      if (err?.code === '23505') {
        throw httpError(409, 'A receipt has already been submitted for this inquiry.');
      }
      throw err;
    }
  }
  if (demoStore.trader_receipts.some((item) => item.inquiry_id === record.inquiry_id)) {
    throw httpError(409, 'A receipt has already been submitted for this inquiry.');
  }
  const created = {
    id: generateId('receipt'),
    status: 'pending',
    trader_note: null,
    created_at: new Date().toISOString(),
    reviewed_at: null,
    ...record,
  };
  demoStore.trader_receipts.unshift(created);
  return normalizeTraderReceipt(created);
}

export async function updateTraderReceiptStatus(id, traderId, status, traderNote = null) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `update public.trader_receipts
       set status = $3, trader_note = $4, reviewed_at = now()
       where id = $1 and trader_id = $2 and status = 'pending'
       returning *`,
      [id, traderId, status, traderNote]
    );
    return normalizeTraderReceipt(rows[0] || null);
  }
  const receipt = demoStore.trader_receipts.find(
    (item) => item.id === id && item.trader_id === traderId && item.status === 'pending'
  );
  if (!receipt) return null;
  receipt.status = status;
  receipt.trader_note = traderNote;
  receipt.reviewed_at = new Date().toISOString();
  return normalizeTraderReceipt(receipt);
}

export async function createNotification(record) {
  if (!record.user_id) return null;
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `insert into public.notifications (user_id, title, body, type)
       values ($1, $2, $3, $4)
       returning *`,
      [record.user_id, record.title, record.body, record.type || 'info']
    );
    invalidate(`notifs:${record.user_id}`);
    return rows[0] || null;
  }
  const created = {
    id: generateId('notif'),
    is_read: false,
    created_at: new Date().toISOString(),
    ...record,
  };
  demoStore.notifications.unshift(created);
  return created;
}

export async function listNotifications(userId) {
  if (isDatabaseConfigured) {
    return cached(`notifs:${userId}`, CACHE_TTL.notifications, async () => {
      const { rows } = await query(
        'select * from public.notifications where user_id = $1 order by created_at desc limit 30',
        [userId]
      );
      return rows;
    });
  }
  return demoStore.notifications
    .filter((n) => n.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function markNotificationRead(id, userId) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      'update public.notifications set is_read = true where id = $1 and user_id = $2 returning *',
      [id, userId]
    );
    invalidate(`notifs:${userId}`);
    return rows[0] || null;
  }
  const item = demoStore.notifications.find((n) => n.id === id && n.user_id === userId);
  if (!item) return null;
  item.is_read = true;
  return item;
}

export async function markAllNotificationsRead(userId) {
  if (isDatabaseConfigured) {
    await query('update public.notifications set is_read = true where user_id = $1 and is_read = false', [userId]);
    invalidate(`notifs:${userId}`);
    return true;
  }
  for (const n of demoStore.notifications) {
    if (n.user_id === userId) n.is_read = true;
  }
  return true;
}

function normalizePriceAlert(row, crop, mandi) {
  if (!row) return null;
  return {
    ...row,
    crop_name_en: row.crop_name_en || crop?.name_en || '',
    crop_name_hi: row.crop_name_hi || crop?.name_hi || '',
    crop_slug: row.crop_slug || crop?.slug || '',
    mandi_name: row.mandi_name || mandi?.name || '',
    threshold_price: Number(row.threshold_price),
    is_active: Boolean(row.is_active),
  };
}

export async function listPriceAlerts(userId) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select a.*, c.name_en as crop_name_en, c.name_hi as crop_name_hi,
              c.slug as crop_slug, m.name as mandi_name
       from public.price_alerts a
       join public.crops c on c.id = a.crop_id
       join public.mandis m on m.id = a.mandi_id
       where a.user_id = $1
       order by a.created_at desc`,
      [userId]
    );
    return rows.map((row) => normalizePriceAlert(row));
  }
  return demoStore.price_alerts
    .filter((alert) => alert.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((alert) =>
      normalizePriceAlert(
        alert,
        demoStore.crops.find((crop) => crop.id === alert.crop_id),
        demoStore.mandis.find((mandi) => mandi.id === alert.mandi_id)
      )
    );
}

export async function createPriceAlert(record) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `insert into public.price_alerts
         (user_id, crop_id, mandi_id, grade, threshold_price, direction, is_active)
       values ($1, $2, $3, $4, $5, $6, true)
       returning *`,
      [
        record.user_id,
        record.crop_id,
        record.mandi_id,
        record.grade,
        record.threshold_price,
        record.direction,
      ]
    );
    return rows[0] || null;
  }
  const created = {
    id: generateId('alert'),
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...record,
  };
  demoStore.price_alerts.unshift(created);
  return created;
}

export async function updatePriceAlert(id, userId, isActive) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `update public.price_alerts
       set is_active = $3, updated_at = now()
       where id = $1 and user_id = $2
       returning *`,
      [id, userId, isActive]
    );
    return rows[0] || null;
  }
  const alert = demoStore.price_alerts.find((item) => item.id === id && item.user_id === userId);
  if (!alert) return null;
  alert.is_active = isActive;
  alert.updated_at = new Date().toISOString();
  return alert;
}

export async function deletePriceAlert(id, userId) {
  if (isDatabaseConfigured) {
    const { rowCount } = await query(
      'delete from public.price_alerts where id = $1 and user_id = $2',
      [id, userId]
    );
    return rowCount > 0;
  }
  const index = demoStore.price_alerts.findIndex(
    (item) => item.id === id && item.user_id === userId
  );
  if (index === -1) return false;
  demoStore.price_alerts.splice(index, 1);
  return true;
}

export async function deactivateUserCommercialEntries(userId) {
  if (!userId) return { offersPaused: 0, demandsPaused: 0 };
  if (isDatabaseConfigured) {
    const [oRes, dRes] = await Promise.all([
      query('update public.trader_offers set is_active = false, updated_at = now() where trader_id = $1 and is_active = true', [userId]),
      query('update public.crop_demands set is_active = false, updated_at = now() where trader_id = $1 and is_active = true', [userId]),
    ]);
    invalidate('offers:all', 'demands:all', 'stats:public');
    return { offersPaused: oRes.rowCount || 0, demandsPaused: dRes.rowCount || 0 };
  }
  let offersPaused = 0;
  let demandsPaused = 0;
  for (const o of demoStore.trader_offers) {
    if (o.trader_id === userId && o.is_active) { o.is_active = false; offersPaused += 1; }
  }
  for (const d of demoStore.crop_demands) {
    if (d.trader_id === userId && d.is_active) { d.is_active = false; demandsPaused += 1; }
  }
  return { offersPaused, demandsPaused };
}

export async function logAdminAction({ adminId, entityType, entityId, action, reason }) {
  if (isDatabaseConfigured) {
    await query(
      `insert into public.audit_logs (admin_id, entity_type, entity_id, action, reason)
       values ($1, $2, $3, $4, $5)`,
      [adminId || null, entityType, entityId, action, reason || null]
    );
    return;
  }
  demoStore.audit_logs.unshift({
    id: generateId('audit'),
    admin_id: adminId,
    entity_type: entityType,
    entity_id: entityId,
    action,
    reason: reason || null,
    created_at: new Date().toISOString(),
  });
}

export async function listValidatorUserIds() {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select id from public.profiles
       where is_blocked = false
         and (role = 'verifier' or (role in ('farmer', 'trader') and trust_score >= $1))`,
      [VALIDATOR_TRUST_THRESHOLD]
    );
    return rows.map((r) => r.id);
  }
  return demoStore.users
    .filter(
      (u) =>
        !u.is_blocked &&
        (u.role === 'verifier' ||
          ((u.role === 'farmer' || u.role === 'trader') &&
            Number(u.trust_score || 0) >= VALIDATOR_TRUST_THRESHOLD))
    )
    .map((u) => u.id);
}

export async function listUsers({ role = null, blocked = null, q = '' } = {}) {
  const search = String(q || '').trim().toLowerCase();
  let users;
  if (isDatabaseConfigured) {
    const params = [];
    const clauses = [];
    if (role && role !== 'all') {
      params.push(role);
      clauses.push(`p.role = $${params.length}`);
    }
    if (blocked === 'true' || blocked === true) {
      clauses.push(`p.is_blocked = true`);
    } else if (blocked === 'false' || blocked === false) {
      clauses.push(`p.is_blocked = false`);
    }
    if (search) {
      params.push(`%${search}%`);
      clauses.push(
        `(lower(p.full_name) like $${params.length} or lower(coalesce(p.phone, '')) like $${params.length} or lower(coalesce(p.email, '')) like $${params.length})`
      );
    }
    const whereSql = clauses.length ? `where ${clauses.join(' and ')}` : '';
    const { rows } = await query(
      `select p.*,
         (select count(*)::int from public.price_reports r where r.reporter_id = p.id) as reports_count,
         (select count(*)::int from public.price_reports r where r.reporter_id = p.id and r.status = 'flagged') as flagged_count
       from public.profiles p
       ${whereSql}
       order by p.created_at desc
       limit 200`,
      params
    );
    users = rows.map((r) => ({
      ...normalizeProfile(r),
      reportsCount: r.reports_count || 0,
      flaggedCount: r.flagged_count || 0,
    }));
  } else {
    users = demoStore.users
      .filter((u) => {
        if (role && role !== 'all' && u.role !== role) return false;
        if ((blocked === 'true' || blocked === true) && !u.is_blocked) return false;
        if ((blocked === 'false' || blocked === false) && u.is_blocked) return false;
        if (search) {
          const hay = `${u.full_name || ''} ${u.phone || ''} ${u.email || ''}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .map((u) => {
        const rep = demoStore.price_reports.filter((r) => r.reporter_id === u.id);
        return {
          ...normalizeProfile(u),
          reportsCount: rep.length,
          flaggedCount: rep.filter((r) => r.status === 'flagged').length,
        };
      });
  }
  return users;
}

export async function listAuditLogs({ limit = 100 } = {}) {
  const safeLimit = Math.max(1, Math.min(300, Number(limit) || 100));
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select a.*, p.full_name as admin_name
       from public.audit_logs a
       left join public.profiles p on p.id = a.admin_id
       order by a.created_at desc
       limit $1`,
      [safeLimit]
    );
    return rows;
  }
  return demoStore.audit_logs.slice(0, safeLimit).map((a) => ({
    ...a,
    admin_name: demoStore.users.find((u) => u.id === a.admin_id)?.full_name || 'System Admin',
  }));
}

// ---------------------------------------------------------------------------
// Consensus Votes (Transactional with SELECT ... FOR UPDATE)
// ---------------------------------------------------------------------------
export async function listReportVotesByReportIds(reportIds = []) {
  if (!reportIds.length) return [];
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select v.*, p.full_name as voter_name, p.role as voter_role
       from public.report_votes v
       join public.profiles p on p.id = v.voter_id
       where v.report_id = any($1::uuid[])
         and p.is_blocked = false
       order by v.created_at desc`,
      [reportIds]
    );
    return rows.map((r) => ({ ...r, voter_weight: Number(r.voter_weight) }));
  }
  const idSet = new Set(reportIds);
  return demoStore.report_votes
    .filter((v) => {
      if (!idSet.has(v.report_id)) return false;
      const voter = demoStore.users.find((u) => u.id === v.voter_id);
      return voter && !voter.is_blocked;
    })
    .map((v) => {
      const voter = demoStore.users.find((u) => u.id === v.voter_id);
      return {
        ...v,
        voter_weight: Number(v.voter_weight),
        voter_name: voter?.full_name || 'Validator',
        voter_role: voter?.role || 'farmer',
      };
    });
}

export async function listVotesByVoter(voterId) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select v.*, r.price_per_q, r.status as report_status, r.grade,
              r.verified_by_consensus, r.anomaly_score,
              m.name as mandi_name, c.name_en as crop_name, c.name_hi as crop_name_hi
       from public.report_votes v
       join public.price_reports r on r.id = v.report_id
       left join public.mandis m on m.id = r.mandi_id
       left join public.crops c on c.id = r.crop_id
       where v.voter_id = $1
       order by v.created_at desc
       limit 100`,
      [voterId]
    );
    return rows.map((r) => ({
      ...r,
      voter_weight: Number(r.voter_weight),
      price_per_q: Number(r.price_per_q),
    }));
  }
  return demoStore.report_votes
    .filter((v) => v.voter_id === voterId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((v) => {
      const rep = demoStore.price_reports.find((r) => r.id === v.report_id);
      const mandi = demoStore.mandis.find((m) => m.id === rep?.mandi_id);
      const crop = demoStore.crops.find((c) => c.id === rep?.crop_id);
      return {
        ...v,
        voter_weight: Number(v.voter_weight),
        price_per_q: rep ? Number(rep.price_per_q) : null,
        report_status: rep?.status || 'pending',
        grade: rep?.grade || 'A',
        verified_by_consensus: Boolean(rep?.verified_by_consensus),
        anomaly_score: Number(rep?.anomaly_score || 0),
        mandi_name: mandi?.name || 'Unknown Mandi',
        crop_name: crop?.name_en || 'Unknown Crop',
        crop_name_hi: crop?.name_hi || '',
      };
    });
}

export async function castReportVoteTransactional({ reportId, voter, vote, reason = null }) {
  if (!['up', 'down'].includes(vote)) {
    const err = new Error('Vote must be "up" or "down".');
    err.status = 400;
    throw err;
  }

  if (isDatabaseConfigured) {
    const txResult = await withTransaction(async (client) => {
      // Lock the report row so concurrent votes cannot double-resolve or double-award trust points.
      const repRes = await client.query(
        'select * from public.price_reports where id = $1 for update',
        [reportId]
      );
      const report = repRes.rows[0];
      if (!report) {
        const err = new Error('Report not found.');
        err.status = 404;
        throw err;
      }

      const eligibility = getVoterEligibility(voter, report);
      if (!eligibility.eligible) {
        const err = new Error(eligibility.reason);
        err.status =
          report.status === 'verified' || report.status === 'rejected' ? 409 : 403;
        throw err;
      }

      await client.query(
        `insert into public.report_votes (report_id, voter_id, vote, voter_weight, reason)
         values ($1, $2, $3, $4, $5)
         on conflict (report_id, voter_id)
         do update set vote = excluded.vote, voter_weight = excluded.voter_weight,
                       reason = excluded.reason, created_at = now()`,
        [reportId, voter.id, vote, eligibility.weight, reason || null]
      );

      // Exclude votes from subsequently blocked accounts so Sybil rings cannot affect quorum
      const votesRes = await client.query(
        `select v.voter_id, v.vote, v.voter_weight
         from public.report_votes v
         join public.profiles p on p.id = v.voter_id
         where v.report_id = $1 and p.is_blocked = false`,
        [reportId]
      );
      const votes = votesRes.rows.map((v) => ({ ...v, voter_weight: Number(v.voter_weight) }));
      const consensus = evaluateConsensus({
        votes,
        anomalyScore: Number(report.anomaly_score || 0),
        currentStatus: report.status,
      });

      const affectedUserIds = new Set();
      let updatedReport;

      if (consensus.resolvedStatus) {
        const hasReceipt = Boolean(report.receipt_path || report.receipt_name);
        let reporterTrust = 60;
        if (report.reporter_id) {
          const rpRes = await client.query(
            'select trust_score from public.profiles where id = $1 for update',
            [report.reporter_id]
          );
          if (rpRes.rows[0]) reporterTrust = Number(rpRes.rows[0].trust_score ?? 60);
        }

        const adjustments = computeTrustAdjustments({
          resolvedStatus: consensus.resolvedStatus,
          votes,
          currentReporterTrust: reporterTrust,
          hasReceipt,
        });

        const updRes = await client.query(
          `update public.price_reports
           set status = $1,
               upvotes_weight = $2,
               downvotes_weight = $3,
               votes_count = $4,
               verified_by_consensus = true,
               consensus_resolved_at = now(),
               reviewed_at = now(),
               trust_points_awarded = $5
           where id = $6
           returning *`,
          [
            consensus.resolvedStatus,
            consensus.upvotesWeight,
            consensus.downvotesWeight,
            consensus.votesCount,
            adjustments.reportTrustPoints,
            reportId,
          ]
        );
        updatedReport = normalizeReport(updRes.rows[0]);

        if (report.reporter_id) {
          await client.query(
            'update public.profiles set trust_score = $1, updated_at = now() where id = $2',
            [adjustments.reporterNextTrust, report.reporter_id]
          );
          affectedUserIds.add(report.reporter_id);

          const title =
            consensus.resolvedStatus === 'verified'
              ? `Report Verified by Community (+${adjustments.reportTrustPoints} Trust)`
              : 'Report Rejected by Community Consensus';
          await client.query(
            `insert into public.notifications (user_id, title, body, type)
             values ($1, $2, $3, $4)`,
            [
              report.reporter_id,
              title,
              `Your ₹${Number(report.price_per_q)}/q price report reached quorum (${consensus.upVoters} up / ${consensus.downVoters} down).`,
              consensus.resolvedStatus === 'verified' ? 'verified' : 'warning',
            ]
          );
        }

        // Sort by voterId to ensure deterministic row-lock ordering and prevent Postgres deadlocks (40P01)
        const sortedVoterAdj = [...adjustments.voterAdjustments].sort((a, b) =>
          String(a.voterId).localeCompare(String(b.voterId))
        );
        for (const adj of sortedVoterAdj) {
          await client.query(
            `update public.profiles
             set votes_cast = votes_cast + 1,
                 accurate_votes = accurate_votes + $1,
                 trust_score = greatest(10, least(100, trust_score + $2)),
                 updated_at = now()
             where id = $3`,
            [adj.aligned ? 1 : 0, adj.trustDelta, adj.voterId]
          );
          affectedUserIds.add(adj.voterId);
        }
      } else {
        const updRes = await client.query(
          `update public.price_reports
           set upvotes_weight = $1,
               downvotes_weight = $2,
               votes_count = $3
           where id = $4
           returning *`,
          [consensus.upvotesWeight, consensus.downvotesWeight, consensus.votesCount, reportId]
        );
        updatedReport = normalizeReport(updRes.rows[0]);
      }

      return {
        report: updatedReport,
        consensus,
        affectedUserIds: Array.from(affectedUserIds),
        voterWeight: eligibility.weight,
      };
    });

    invalidate('reports:all', 'stats:public');
    for (const uid of txResult.affectedUserIds) {
      invalidate(`profile:${uid}`, `notifs:${uid}`);
    }
    return txResult;
  }

  // Demo Fallback Mode (single-threaded JS)
  const idx = demoStore.price_reports.findIndex((r) => r.id === reportId);
  if (idx === -1) {
    const err = new Error('Report not found.');
    err.status = 404;
    throw err;
  }
  const report = demoStore.price_reports[idx];
  const eligibility = getVoterEligibility(voter, report);
  if (!eligibility.eligible) {
    const err = new Error(eligibility.reason);
    err.status = report.status === 'verified' || report.status === 'rejected' ? 409 : 403;
    throw err;
  }

  const existingIdx = demoStore.report_votes.findIndex(
    (v) => v.report_id === reportId && v.voter_id === voter.id
  );
  const voteRow = {
    id: existingIdx === -1 ? generateId('vote') : demoStore.report_votes[existingIdx].id,
    report_id: reportId,
    voter_id: voter.id,
    vote,
    voter_weight: eligibility.weight,
    reason: reason || null,
    created_at: new Date().toISOString(),
  };
  if (existingIdx === -1) demoStore.report_votes.push(voteRow);
  else demoStore.report_votes[existingIdx] = voteRow;

  const votes = demoStore.report_votes.filter((v) => {
    if (v.report_id !== reportId) return false;
    const u = demoStore.users.find((x) => x.id === v.voter_id);
    return u && !u.is_blocked;
  });
  const consensus = evaluateConsensus({
    votes,
    anomalyScore: Number(report.anomaly_score || 0),
    currentStatus: report.status,
  });

  if (consensus.resolvedStatus) {
    const hasReceipt = Boolean(report.receipt_path || report.receipt_name);
    const reporter = demoStore.users.find((u) => u.id === report.reporter_id);
    const adj = computeTrustAdjustments({
      resolvedStatus: consensus.resolvedStatus,
      votes,
      currentReporterTrust: reporter?.trust_score ?? 60,
      hasReceipt,
    });
    demoStore.price_reports[idx] = {
      ...report,
      status: consensus.resolvedStatus,
      upvotes_weight: consensus.upvotesWeight,
      downvotes_weight: consensus.downvotesWeight,
      votes_count: consensus.votesCount,
      verified_by_consensus: true,
      consensus_resolved_at: new Date().toISOString(),
      reviewed_at: new Date().toISOString(),
      trust_points_awarded: adj.reportTrustPoints,
    };
    if (reporter) {
      reporter.trust_score = adj.reporterNextTrust;
      demoStore.notifications.unshift({
        id: generateId('notif'),
        user_id: reporter.id,
        title:
          consensus.resolvedStatus === 'verified'
            ? `Report Verified by Community (+${adj.reportTrustPoints} Trust)`
            : 'Report Rejected by Community Consensus',
        body: `Your ₹${Number(report.price_per_q)}/q price report reached quorum.`,
        type: consensus.resolvedStatus === 'verified' ? 'verified' : 'warning',
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }
    for (const vAdj of adj.voterAdjustments) {
      const u = demoStore.users.find((x) => x.id === vAdj.voterId);
      if (u) {
        u.votes_cast = Number(u.votes_cast || 0) + 1;
        u.accurate_votes = Number(u.accurate_votes || 0) + (vAdj.aligned ? 1 : 0);
        u.trust_score = Math.max(10, Math.min(100, Number(u.trust_score || 60) + vAdj.trustDelta));
      }
    }
  } else {
    demoStore.price_reports[idx] = {
      ...report,
      upvotes_weight: consensus.upvotesWeight,
      downvotes_weight: consensus.downvotesWeight,
      votes_count: consensus.votesCount,
    };
  }

  return {
    report: normalizeReport(demoStore.price_reports[idx]),
    consensus,
    affectedUserIds: [],
    voterWeight: eligibility.weight,
  };
}

// ---------------------------------------------------------------------------
// Trader Crop Demands
// ---------------------------------------------------------------------------
export async function listCropDemands({ activeOnly = false, traderId = null, cropSlug = null, mandiSlug = null } = {}) {
  let rows;
  if (isDatabaseConfigured) {
    rows = await cached('demands:all', CACHE_TTL.market, async () => {
      const { rows: dbRows } = await query(
        'select * from public.crop_demands order by case urgency when \'high\' then 0 when \'medium\' then 1 else 2 end asc, updated_at desc'
      );
      return dbRows.map(normalizeDemand);
    });
  } else {
    const rank = { high: 0, medium: 1, low: 2 };
    rows = [...demoStore.crop_demands]
      .sort((a, b) => (rank[a.urgency] ?? 1) - (rank[b.urgency] ?? 1))
      .map(normalizeDemand);
  }
  const filtered = rows.filter(
    (d) => (!activeOnly || d.is_active) && (!traderId || d.trader_id === traderId)
  );
  if (!cropSlug && !mandiSlug) return filtered;
  const [crops, mandis] = await Promise.all([listCrops(), listMandis()]);
  const cropId = cropSlug ? crops.find((c) => c.slug === cropSlug || c.id === cropSlug)?.id : null;
  const mandiId = mandiSlug ? mandis.find((m) => m.slug === mandiSlug || m.id === mandiSlug)?.id : null;
  return filtered.filter(
    (d) => (!cropSlug || d.crop_id === cropId) && (!mandiSlug || d.mandi_id === mandiId)
  );
}

export async function hydrateDemands(demands) {
  const [mandis, crops] = await Promise.all([listAllMandis(), listAllCrops()]);
  const mandiMap = new Map(mandis.map((m) => [m.id, m]));
  const cropMap = new Map(crops.map((c) => [c.id, c]));
  return demands.map((d) => ({
    ...d,
    mandiName: mandiMap.get(d.mandi_id)?.name || 'Unknown Mandi',
    mandiSlug: mandiMap.get(d.mandi_id)?.slug || '',
    cropName: cropMap.get(d.crop_id)?.name_en || 'Unknown Crop',
    cropNameHi: cropMap.get(d.crop_id)?.name_hi || '',
    cropSlug: cropMap.get(d.crop_id)?.slug || '',
    cropIcon: cropMap.get(d.crop_id)?.icon_url || '',
  }));
}

export async function getCropDemandById(id) {
  if (isDatabaseConfigured) {
    const { rows } = await query('select * from public.crop_demands where id = $1 limit 1', [id]);
    return normalizeDemand(rows[0] || null);
  }
  return normalizeDemand(demoStore.crop_demands.find((d) => d.id === id) || null);
}

export async function createCropDemand(record) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `insert into public.crop_demands
        (trader_id, mandi_id, crop_id, grade, needed_qty_q, urgency, notes, is_active)
       values ($1,$2,$3,$4,$5,$6,$7,true)
       returning *`,
      [
        record.trader_id || null,
        record.mandi_id,
        record.crop_id,
        record.grade || 'A',
        record.needed_qty_q,
        record.urgency || 'medium',
        record.notes || null,
      ]
    );
    invalidate('demands:all');
    return normalizeDemand(rows[0]);
  }
  const now = new Date().toISOString();
  const created = { id: generateId('dem'), is_active: true, created_at: now, updated_at: now, ...record };
  demoStore.crop_demands.unshift(created);
  return normalizeDemand(created);
}

export async function updateCropDemand(id, patch) {
  const next = { ...patch, updated_at: new Date().toISOString() };
  if (isDatabaseConfigured) {
    const { sets, values } = buildUpdateSet(next, DEMAND_ALLOWED_FIELDS);
    if (sets.length === 0) return getCropDemandById(id);
    const { rows } = await query(
      `update public.crop_demands set ${sets.join(', ')} where id = $${values.length + 1} returning *`,
      [...values, id]
    );
    invalidate('demands:all');
    return normalizeDemand(rows[0] || null);
  }
  const idx = demoStore.crop_demands.findIndex((d) => d.id === id);
  if (idx === -1) return null;
  demoStore.crop_demands[idx] = { ...demoStore.crop_demands[idx], ...next };
  return normalizeDemand(demoStore.crop_demands[idx]);
}

export async function deleteCropDemand(id) {
  if (isDatabaseConfigured) {
    await query('delete from public.crop_demands where id = $1', [id]);
    invalidate('demands:all');
    return true;
  }
  const idx = demoStore.crop_demands.findIndex((d) => d.id === id);
  if (idx === -1) return false;
  demoStore.crop_demands.splice(idx, 1);
  return true;
}

// ---------------------------------------------------------------------------
// Gov API Sync Logs
// ---------------------------------------------------------------------------
export async function createSyncLog({ source = 'agmarknet', status = 'skipped', triggeredBy = null, startedAt }) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `insert into public.sync_logs (source, status, triggered_by, started_at)
       values ($1, $2, $3, $4)
       returning *`,
      [source, status, triggeredBy || null, startedAt || new Date().toISOString()]
    );
    return rows[0];
  }
  const created = {
    id: generateId('sync'),
    source,
    status,
    records_fetched: 0,
    records_upserted: 0,
    error_message: null,
    triggered_by: triggeredBy || null,
    started_at: startedAt || new Date().toISOString(),
    finished_at: null,
  };
  demoStore.sync_logs.unshift(created);
  return created;
}

export async function finishSyncLog(id, { status, recordsFetched = 0, recordsUpserted = 0, errorMessage = null }) {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `update public.sync_logs
       set status = $1, records_fetched = $2, records_upserted = $3,
           error_message = $4, finished_at = now()
       where id = $5
       returning *`,
      [status, recordsFetched, recordsUpserted, errorMessage, id]
    );
    return rows[0] || null;
  }
  const row = demoStore.sync_logs.find((s) => s.id === id);
  if (!row) return null;
  row.status = status;
  row.records_fetched = recordsFetched;
  row.records_upserted = recordsUpserted;
  row.error_message = errorMessage;
  row.finished_at = new Date().toISOString();
  return row;
}

export async function listSyncLogs({ limit = 30 } = {}) {
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 30));
  if (isDatabaseConfigured) {
    const { rows } = await query(
      `select s.*, p.full_name as triggered_by_name
       from public.sync_logs s
       left join public.profiles p on p.id = s.triggered_by
       order by s.started_at desc
       limit $1`,
      [safeLimit]
    );
    return rows;
  }
  return demoStore.sync_logs.slice(0, safeLimit).map((s) => ({
    ...s,
    triggered_by_name: demoStore.users.find((u) => u.id === s.triggered_by)?.full_name || null,
  }));
}

export async function getPublicStats() {
  if (isDatabaseConfigured) {
    return cached('stats:public', CACHE_TTL.market, async () => {
      const { rows } = await query(`
        select
          (select count(*)::int from public.mandis where is_active = true) as mandis_count,
          (select count(*)::int from public.crops where is_active = true) as crops_count,
          (select count(*)::int from public.price_reports where status = 'verified') as verified_reports_count,
          (select count(*)::int from public.trader_offers where is_active = true) as active_offers_count,
          (select count(*)::int from public.profiles where is_blocked = false and (role = 'verifier' or (role in ('farmer', 'trader') and trust_score >= 80))) as validators_count
      `);
      const r = rows[0] || {};
      return {
        mandisCount: r.mandis_count || 0,
        cropsCount: r.crops_count || 0,
        verifiedReportsCount: r.verified_reports_count || 0,
        activeOffersCount: r.active_offers_count || 0,
        validatorsCount: r.validators_count || 0,
      };
    });
  }
  return {
    mandisCount: demoStore.mandis.filter((m) => m.is_active).length,
    cropsCount: demoStore.crops.filter((c) => c.is_active).length,
    verifiedReportsCount: demoStore.price_reports.filter((r) => r.status === 'verified').length,
    activeOffersCount: demoStore.trader_offers.filter((o) => o.is_active).length,
    validatorsCount: demoStore.users.filter((u) => !u.is_blocked && (u.role === 'verifier' || ((u.role === 'farmer' || u.role === 'trader') && u.trust_score >= 80))).length,
  };
}
