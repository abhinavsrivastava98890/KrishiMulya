import { isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { demoStore, generateId, sanitizeProfile } from '../data/demoStore.js';
import { resolveReceiptUrl } from './storageService.js';

function throwIfError(error) {
  if (error) {
    const err = new Error(error.message || 'Database error');
    err.status = 500;
    throw err;
  }
}

export async function getProfileById(id) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin.from('profiles').select('*').eq('id', id).maybeSingle();
    throwIfError(error);
    return data;
  }
  return sanitizeProfile(demoStore.users.find((u) => u.id === id) || null);
}

export async function updateProfile(id, patch) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    throwIfError(error);
    return data;
  }
  const idx = demoStore.users.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  demoStore.users[idx] = { ...demoStore.users[idx], ...patch, updated_at: new Date().toISOString() };
  return sanitizeProfile(demoStore.users[idx]);
}

export async function listCrops() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin
      .from('crops')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    throwIfError(error);
    return data || [];
  }
  return [...demoStore.crops].filter((c) => c.is_active).sort((a, b) => a.sort_order - b.sort_order);
}

export async function listMandis() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin
      .from('mandis')
      .select('*')
      .eq('is_active', true)
      .order('default_distance_km', { ascending: true });
    throwIfError(error);
    return data || [];
  }
  return [...demoStore.mandis]
    .filter((m) => m.is_active)
    .sort((a, b) => a.default_distance_km - b.default_distance_km);
}

export async function listOfficialPrices() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin
      .from('official_prices')
      .select('*')
      .order('recorded_date', { ascending: false })
      .order('created_at', { ascending: false });
    throwIfError(error);
    return data || [];
  }
  return [...demoStore.official_prices];
}

export async function upsertOfficialPrice({ mandiId, cropId, grade, pricePerQ }) {
  const today = new Date().toISOString().slice(0, 10);
  if (isSupabaseConfigured) {
    const { data: existing } = await supabaseAdmin
      .from('official_prices')
      .select('id')
      .eq('mandi_id', mandiId)
      .eq('crop_id', cropId)
      .eq('grade', grade)
      .eq('recorded_date', today)
      .maybeSingle();

    if (existing) {
      const { data, error } = await supabaseAdmin
        .from('official_prices')
        .update({ price_per_q: pricePerQ })
        .eq('id', existing.id)
        .select()
        .single();
      throwIfError(error);
      return data;
    }
    const { data, error } = await supabaseAdmin
      .from('official_prices')
      .insert({ mandi_id: mandiId, crop_id: cropId, grade, price_per_q: pricePerQ, source: 'agmarknet', recorded_date: today })
      .select()
      .single();
    throwIfError(error);
    return data;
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
  if (isSupabaseConfigured) {
    let q = supabaseAdmin.from('price_reports').select('*').order('created_at', { ascending: false });
    if (status && status !== 'all') q = q.eq('status', status);
    if (reporterId) q = q.eq('reporter_id', reporterId);
    const { data, error } = await q;
    throwIfError(error);
    return data || [];
  }
  return demoStore.price_reports
    .filter((r) => (!status || status === 'all' || r.status === status) && (!reporterId || r.reporter_id === reporterId))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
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
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin.from('price_reports').insert(record).select().single();
    throwIfError(error);
    return data;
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
  return created;
}

export async function getReportById(id) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin.from('price_reports').select('*').eq('id', id).maybeSingle();
    throwIfError(error);
    return data;
  }
  return demoStore.price_reports.find((r) => r.id === id) || null;
}

export async function updateReport(id, patch) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin
      .from('price_reports')
      .update(patch)
      .eq('id', id)
      .select()
      .single();
    throwIfError(error);
    return data;
  }
  const idx = demoStore.price_reports.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  demoStore.price_reports[idx] = { ...demoStore.price_reports[idx], ...patch };
  return demoStore.price_reports[idx];
}

export async function countMatchingReceiptHashes(hash) {
  if (!hash) return 0;
  if (isSupabaseConfigured) {
    const { count, error } = await supabaseAdmin
      .from('price_reports')
      .select('id', { count: 'exact', head: true })
      .eq('receipt_hash', hash);
    throwIfError(error);
    return count || 0;
  }
  return demoStore.price_reports.filter((r) => r.receipt_hash === hash).length;
}

export async function countRecentReportsByReporter(reporterId, minutes = 15) {
  if (!reporterId) return 0;
  const cutoff = new Date(Date.now() - minutes * 60 * 1000).toISOString();
  if (isSupabaseConfigured) {
    const { count, error } = await supabaseAdmin
      .from('price_reports')
      .select('id', { count: 'exact', head: true })
      .eq('reporter_id', reporterId)
      .gte('created_at', cutoff);
    throwIfError(error);
    return count || 0;
  }
  return demoStore.price_reports.filter(
    (r) => r.reporter_id === reporterId && r.created_at >= cutoff
  ).length;
}

export async function listTraderOffers({ activeOnly = false, traderId = null } = {}) {
  if (isSupabaseConfigured) {
    let q = supabaseAdmin.from('trader_offers').select('*').order('updated_at', { ascending: false });
    if (activeOnly) q = q.eq('is_active', true);
    if (traderId) q = q.eq('trader_id', traderId);
    const { data, error } = await q;
    throwIfError(error);
    return data || [];
  }
  return demoStore.trader_offers
    .filter((o) => (!activeOnly || o.is_active) && (!traderId || o.trader_id === traderId))
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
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
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin.from('trader_offers').insert(record).select().single();
    throwIfError(error);
    return data;
  }
  const now = new Date().toISOString();
  const created = { id: generateId('offer'), is_active: true, created_at: now, updated_at: now, ...record };
  demoStore.trader_offers.unshift(created);
  return created;
}

export async function getTraderOfferById(id) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin.from('trader_offers').select('*').eq('id', id).maybeSingle();
    throwIfError(error);
    return data;
  }
  return demoStore.trader_offers.find((o) => o.id === id) || null;
}

export async function updateTraderOffer(id, patch) {
  const next = { ...patch, updated_at: new Date().toISOString() };
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin
      .from('trader_offers')
      .update(next)
      .eq('id', id)
      .select()
      .single();
    throwIfError(error);
    return data;
  }
  const idx = demoStore.trader_offers.findIndex((o) => o.id === id);
  if (idx === -1) return null;
  demoStore.trader_offers[idx] = { ...demoStore.trader_offers[idx], ...next };
  return demoStore.trader_offers[idx];
}

export async function deleteTraderOffer(id) {
  if (isSupabaseConfigured) {
    const { error } = await supabaseAdmin.from('trader_offers').delete().eq('id', id);
    throwIfError(error);
    return true;
  }
  const idx = demoStore.trader_offers.findIndex((o) => o.id === id);
  if (idx === -1) return false;
  demoStore.trader_offers.splice(idx, 1);
  return true;
}

export async function createNotification(record) {
  if (!record.user_id) return null;
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin.from('notifications').insert(record).select().single();
    if (!error) return data;
    return null;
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
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30);
    throwIfError(error);
    return data || [];
  }
  return demoStore.notifications
    .filter((n) => n.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function markNotificationRead(id, userId) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .maybeSingle();
    throwIfError(error);
    return data;
  }
  const item = demoStore.notifications.find((n) => n.id === id && n.user_id === userId);
  if (!item) return null;
  item.is_read = true;
  return item;
}

export async function logAdminAction({ adminId, entityType, entityId, action, reason }) {
  if (isSupabaseConfigured) {
    await supabaseAdmin.from('audit_logs').insert({
      admin_id: adminId,
      entity_type: entityType,
      entity_id: entityId,
      action,
      reason: reason || null,
    });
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
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseAdmin.from('profiles').select('id').eq('role', role);
    if (error) return [];
    return data || [];
  }
  return demoStore.users.filter((u) => u.role === role).map((u) => ({ id: u.id }));
}
