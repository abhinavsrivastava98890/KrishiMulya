import { query } from '../config/db.js';
import { isDatabaseConfigured } from '../config/env.js';
import { demoStore, generateId, sanitizeProfile } from '../data/demoStore.js';
import { resolveReceiptUrl } from './storageService.js';

function formatDateOnly(val) {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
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

const PROFILE_ALLOWED_FIELDS = new Set([
  'full_name',
  'district',
  'phone',
  'organization_name',
  'language',
  'trust_score',
]);

const REPORT_ALLOWED_FIELDS = new Set([
  'status',
  'admin_notes',
  'reviewed_by',
  'reviewed_at',
  'trust_points_awarded',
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
    const { rows } = await query('select * from public.profiles where id = $1 limit 1', [id]);
    return normalizeProfile(rows[0] || null);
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
    return normalizeProfile(rows[0] || null);
  }
  const idx = demoStore.users.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  demoStore.users[idx] = { ...demoStore.users[idx], ...patch, updated_at: new Date().toISOString() };
  return normalizeProfile(demoStore.users[idx]);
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
  if (isDatabaseConfigured) {
    const { rows } = await query(
      'select * from public.crops where is_active = true order by sort_order asc'
    );
    return rows;
  }
  return [...demoStore.crops].filter((c) => c.is_active).sort((a, b) => a.sort_order - b.sort_order);
}

export async function listMandis() {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      'select * from public.mandis where is_active = true order by default_distance_km asc'
    );
    return rows.map(normalizeMandi);
  }
  return [...demoStore.mandis]
    .filter((m) => m.is_active)
    .sort((a, b) => a.default_distance_km - b.default_distance_km)
    .map(normalizeMandi);
}

export async function listOfficialPrices() {
  if (isDatabaseConfigured) {
    const { rows } = await query(
      'select * from public.official_prices order by recorded_date desc, created_at desc'
    );
    return rows.map(normalizeOfficialPrice);
  }
  return demoStore.official_prices.map(normalizeOfficialPrice);
}

export async function upsertOfficialPrice({ mandiId, cropId, grade, pricePerQ }) {
  const today = new Date().toISOString().slice(0, 10);
  if (isDatabaseConfigured) {
    const existing = await query(
      `select id from public.official_prices
       where mandi_id = $1 and crop_id = $2 and grade = $3 and recorded_date = $4
       limit 1`,
      [mandiId, cropId, grade, today]
    );
    if (existing.rows[0]) {
      const { rows } = await query(
        'update public.official_prices set price_per_q = $1 where id = $2 returning *',
        [pricePerQ, existing.rows[0].id]
      );
      return normalizeOfficialPrice(rows[0]);
    }
    const { rows } = await query(
      `insert into public.official_prices (mandi_id, crop_id, grade, price_per_q, source, recorded_date)
       values ($1, $2, $3, $4, 'agmarknet', $5)
       returning *`,
      [mandiId, cropId, grade, pricePerQ, today]
    );
    return normalizeOfficialPrice(rows[0]);
  }

  const idx = demoStore.official_prices.findIndex(
    (p) => p.mandi_id === mandiId && p.crop_id === cropId && p.grade === grade
  );
  if (idx !== -1) {
    demoStore.official_prices[idx] = {
      ...demoStore.official_prices[idx],
      price_per_q: Number(pricePerQ),
      recorded_date: today,
      created_at: new Date().toISOString(),
    };
    return demoStore.official_prices[idx];
  }
  const created = {
    id: generateId('op'),
    mandi_id: mandiId,
    crop_id: cropId,
    grade,
    price_per_q: Number(pricePerQ),
    source: 'agmarknet',
    recorded_date: today,
    created_at: new Date().toISOString(),
  };
  demoStore.official_prices.unshift(created);
  return created;
}

export async function listReports({ status = null, reporterId = null } = {}) {
  if (isDatabaseConfigured) {
    const conds = [];
    const params = [];
    if (status && status !== 'all') {
      params.push(status);
      conds.push(`status = $${params.length}`);
    }
    if (reporterId) {
      params.push(reporterId);
      conds.push(`reporter_id = $${params.length}`);
    }
    const where = conds.length ? `where ${conds.join(' and ')}` : '';
    const { rows } = await query(
      `select * from public.price_reports ${where} order by created_at desc`,
      params
    );
    return rows.map(normalizeReport);
  }
  return demoStore.price_reports
    .filter((r) => (!status || status === 'all' || r.status === status) && (!reporterId || r.reporter_id === reporterId))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map(normalizeReport);
}

export async function hydrateReports(reports) {
  const [mandis, crops, officialPrices] = await Promise.all([
    listMandis(),
    listCrops(),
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
    const conds = [];
    const params = [];
    if (activeOnly) conds.push('is_active = true');
    if (traderId) {
      params.push(traderId);
      conds.push(`trader_id = $${params.length}`);
    }
    const where = conds.length ? `where ${conds.join(' and ')}` : '';
    const { rows } = await query(
      `select * from public.trader_offers ${where} order by updated_at desc`,
      params
    );
    return rows.map(normalizeOffer);
  }
  return demoStore.trader_offers
    .filter((o) => (!activeOnly || o.is_active) && (!traderId || o.trader_id === traderId))
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
    .map(normalizeOffer);
}

export async function hydrateOffers(offers) {
  const [mandis, crops] = await Promise.all([listMandis(), listCrops()]);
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
    return normalizeOffer(rows[0]);
  }
  const now = new Date().toISOString();
  const created = { id: generateId('offer'), is_active: true, created_at: now, updated_at: now, ...record };
  demoStore.trader_offers.unshift(created);
  return normalizeOffer(created);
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
    return true;
  }
  const idx = demoStore.trader_offers.findIndex((o) => o.id === id);
  if (idx === -1) return false;
  demoStore.trader_offers.splice(idx, 1);
  return true;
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
    const { rows } = await query(
      'select * from public.notifications where user_id = $1 order by created_at desc limit 30',
      [userId]
    );
    return rows;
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
    return rows[0] || null;
  }
  const item = demoStore.notifications.find((n) => n.id === id && n.user_id === userId);
  if (!item) return null;
  item.is_read = true;
  return item;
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

export async function listUsersByRole(role) {
  if (isDatabaseConfigured) {
    const { rows } = await query('select id from public.profiles where role = $1', [role]);
    return rows;
  }
  return demoStore.users.filter((u) => u.role === role).map((u) => ({ id: u.id }));
}

export async function getPublicStats() {
  if (isDatabaseConfigured) {
    const { rows } = await query(`
      select
        (select count(*)::int from public.mandis where is_active = true) as mandis_count,
        (select count(*)::int from public.crops where is_active = true) as crops_count,
        (select count(*)::int from public.price_reports where status = 'verified') as verified_reports_count,
        (select count(*)::int from public.trader_offers where is_active = true) as active_offers_count
    `);
    const r = rows[0] || {};
    return {
      mandisCount: r.mandis_count || 0,
      cropsCount: r.crops_count || 0,
      verifiedReportsCount: r.verified_reports_count || 0,
      activeOffersCount: r.active_offers_count || 0,
    };
  }
  return {
    mandisCount: demoStore.mandis.filter((m) => m.is_active).length,
    cropsCount: demoStore.crops.filter((c) => c.is_active).length,
    verifiedReportsCount: demoStore.price_reports.filter((r) => r.status === 'verified').length,
    activeOffersCount: demoStore.trader_offers.filter((o) => o.is_active).length,
  };
}
