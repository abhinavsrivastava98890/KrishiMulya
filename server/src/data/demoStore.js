import crypto from 'crypto';
import { env } from '../config/env.js';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!password || !stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function signDemoToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'KM' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', env.demoSessionSecret)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifyDemoToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', env.demoSessionSecret)
    .update(`${header}.${body}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

const minutesAgo = (m) => new Date(Date.now() - m * 60 * 1000).toISOString();
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const DEMO_AVATAR_URL =
  'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306490/krishimulya/avatars/default-farmer.webp';
const DEMO_SLIP_URL =
  'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306513/krishimulya/receipts/sample-mandi-slip.svg';

function createSeedState() {
  const users = [
    {
      id: 'user-farmer-1',
      email: 'farmer@krishimulya.in',
      password_hash: hashPassword('Farmer@123'),
      full_name: 'Ramesh Yadav',
      phone: '+91 98390 44556',
      role: 'farmer',
      district: 'Kanpur Dehat, UP',
      lat: 26.407,
      lng: 80.0256,
      trust_score: 78,
      is_blocked: false,
      blocked_reason: null,
      blocked_at: null,
      votes_cast: 0,
      accurate_votes: 0,
      language: 'en',
      organization_name: null,
      avatar_url: DEMO_AVATAR_URL,
      created_at: minutesAgo(60 * 24 * 12),
    },
    {
      id: 'user-trader-1',
      email: 'trader@krishimulya.in',
      password_hash: hashPassword('Trader@123'),
      full_name: 'Arvind Mishra',
      phone: '+91 98390 11220',
      role: 'trader',
      district: 'Kanpur Nagar, UP',
      lat: 26.4499,
      lng: 80.3319,
      trust_score: 91,
      is_blocked: false,
      blocked_reason: null,
      blocked_at: null,
      votes_cast: 3,
      accurate_votes: 3,
      language: 'en',
      organization_name: 'Kanpur Kisan FPO',
      registered_business_name: 'Kanpur Kisan FPO',
      shop_owner_name: 'Arvind Mishra',
      shop_phone: '+91 98390 11220',
      shop_address: 'Gate 2, Kanpur Mandi, Kanpur Nagar, UP',
      mandi_license_number: 'UP-LKD-APMC-2024-0414',
      mandi_license_expiry: '2028-03-31',
      mandi_license_verified: true,
      gstin: '09AAHCK1234A1Z5',
      gst_verified: true,
      weighbridge_name: 'Dharm Kanta #14',
      operating_hours: 'Mon-Sat: 06:00 AM - 07:00 PM',
      accepting_lots_after: '05:00 PM',
      moisture_testing_available: true,
      bank_account_name: 'Kanpur Kisan FPO',
      bank_account_number: 'XXXXXXXX9012',
      bank_ifsc: 'SBIN0001234',
      bank_name: 'State Bank of India',
      upi_id: 'kanpurkisan@upi',
      payment_immediate_cash: true,
      payment_upi: true,
      payment_rtgs_neft: true,
      sms_alerts: true,
      whatsapp_alerts: true,
      auto_accept_inquiries: false,
      avatar_url: DEMO_AVATAR_URL,
      created_at: minutesAgo(60 * 24 * 20),
    },
    {
      id: 'user-verifier-1',
      email: 'verifier@krishimulya.in',
      password_hash: hashPassword('Verifier@123'),
      full_name: 'Satyendra Tiwari',
      phone: '+91 98390 77889',
      role: 'verifier',
      district: 'Kanpur Dehat, UP',
      lat: 26.4321,
      lng: 80.1812,
      trust_score: 92,
      is_blocked: false,
      blocked_reason: null,
      blocked_at: null,
      votes_cast: 5,
      accurate_votes: 5,
      language: 'en',
      organization_name: 'Trusted Kisan Validator',
      avatar_url: DEMO_AVATAR_URL,
      created_at: minutesAgo(60 * 24 * 25),
    },
    {
      id: 'user-admin-1',
      email: 'admin@krishimulya.in',
      password_hash: hashPassword('Admin@123'),
      full_name: 'Kavita Verma',
      phone: '+91 94150 99001',
      role: 'admin',
      district: 'Kanpur Division HQ',
      lat: 26.4499,
      lng: 80.3319,
      trust_score: 100,
      is_blocked: false,
      blocked_reason: null,
      blocked_at: null,
      votes_cast: 0,
      accurate_votes: 0,
      language: 'en',
      organization_name: 'KrishiMulya Governance Desk',
      avatar_url: DEMO_AVATAR_URL,
      created_at: minutesAgo(60 * 24 * 30),
    },
  ];

  const crops = [
    { id: 'crop-wheat', slug: 'wheat', name_en: 'Wheat', name_hi: 'गेहूँ', default_variety: 'Grade A', icon_url: 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306484/krishimulya/crops/wheat.webp', sort_order: 1, is_active: true },
    { id: 'crop-rice', slug: 'rice', name_en: 'Rice', name_hi: 'चावल', default_variety: 'Basmati (Grade A)', icon_url: 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306485/krishimulya/crops/rice.webp', sort_order: 2, is_active: true },
    { id: 'crop-potato', slug: 'potato', name_en: 'Potato', name_hi: 'आलू', default_variety: 'Agra Variety', icon_url: 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306486/krishimulya/crops/potato.webp', sort_order: 3, is_active: true },
    { id: 'crop-onion', slug: 'onion', name_en: 'Onion', name_hi: 'प्याज', default_variety: 'Red Onion (Nashik)', icon_url: 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306486/krishimulya/crops/onion.webp', sort_order: 4, is_active: true },
    { id: 'crop-tomato', slug: 'tomato', name_en: 'Tomato', name_hi: 'टमाटर', default_variety: 'Hybrid Tomato', icon_url: 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306488/krishimulya/crops/tomato.webp', sort_order: 5, is_active: true },
  ];

  const mandis = [
    { id: 'mandi-kanpur', slug: 'kanpur', name: 'Kanpur Mandi', district: 'Kanpur Nagar', state: 'Uttar Pradesh', lat: 26.4499, lng: 80.3319, default_distance_km: 12, gate_label: 'Kanpur Mandi Gate #2', transport_rate_per_km: 50, min_transport_fee: 600, mandi_fee_pct: 0.01, handling_fee_flat: 100, labour_per_quintal: 5, is_active: true },
    { id: 'mandi-unnao', slug: 'unnao', name: 'Unnao Mandi', district: 'Unnao', state: 'Uttar Pradesh', lat: 26.5393, lng: 80.4878, default_distance_km: 35, gate_label: 'Unnao Naveen Mandi Gate #1', transport_rate_per_km: 50, min_transport_fee: 1800, mandi_fee_pct: 0.025, handling_fee_flat: 650, labour_per_quintal: 0, is_active: true },
    { id: 'mandi-etawah', slug: 'etawah', name: 'Etawah Mandi', district: 'Etawah', state: 'Uttar Pradesh', lat: 26.7855, lng: 79.0215, default_distance_km: 90, gate_label: 'Etawah Krishi Upaj Gate #3', transport_rate_per_km: 50, min_transport_fee: 3500, mandi_fee_pct: 0.025, handling_fee_flat: 900, labour_per_quintal: 0, is_active: true },
    { id: 'mandi-kannauj', slug: 'kannauj', name: 'Kannauj Mandi', district: 'Kannauj', state: 'Uttar Pradesh', lat: 27.0514, lng: 79.9137, default_distance_km: 82, gate_label: 'Kannauj Mandi Samiti Gate #1', transport_rate_per_km: 48, min_transport_fee: 3200, mandi_fee_pct: 0.0225, handling_fee_flat: 700, labour_per_quintal: 4, is_active: true },
    { id: 'mandi-fatehpur', slug: 'fatehpur', name: 'Fatehpur Mandi', district: 'Fatehpur', state: 'Uttar Pradesh', lat: 25.9267, lng: 80.8139, default_distance_km: 78, gate_label: 'Fatehpur Grain Yard Gate #2', transport_rate_per_km: 48, min_transport_fee: 3000, mandi_fee_pct: 0.02, handling_fee_flat: 600, labour_per_quintal: 5, is_active: true },
  ];

  const op = (mandi, crop, grade, price) => ({
    id: `op-${mandi}-${crop}-${grade}`,
    mandi_id: `mandi-${mandi}`,
    crop_id: `crop-${crop}`,
    grade,
    price_per_q: price,
    source: 'agmarknet',
    recorded_date: today,
    created_at: minutesAgo(180),
  });

  const official_prices = [
    op('kanpur', 'wheat', 'A', 2420), op('kanpur', 'wheat', 'B', 2290), op('kanpur', 'wheat', 'C', 2140),
    op('unnao', 'wheat', 'A', 2510), op('unnao', 'wheat', 'B', 2370), op('unnao', 'wheat', 'C', 2200),
    op('etawah', 'wheat', 'A', 2580), op('etawah', 'wheat', 'B', 2440), op('etawah', 'wheat', 'C', 2270),
    op('kannauj', 'wheat', 'A', 2475), op('fatehpur', 'wheat', 'A', 2460),
    op('kanpur', 'rice', 'A', 3780), op('kanpur', 'rice', 'B', 3520), op('unnao', 'rice', 'A', 3850),
    op('etawah', 'rice', 'A', 3910), op('kannauj', 'rice', 'A', 3740), op('fatehpur', 'rice', 'A', 3800),
    op('kanpur', 'potato', 'A', 1390), op('unnao', 'potato', 'A', 1460), op('etawah', 'potato', 'A', 1420),
    op('kannauj', 'potato', 'A', 1520), op('fatehpur', 'potato', 'A', 1360),
    op('kanpur', 'onion', 'A', 2110), op('unnao', 'onion', 'A', 2190), op('etawah', 'onion', 'A', 2240),
    op('kannauj', 'onion', 'A', 2080), op('fatehpur', 'onion', 'A', 2150),
    op('kanpur', 'tomato', 'A', 1820), op('unnao', 'tomato', 'A', 1900), op('etawah', 'tomato', 'A', 1960),
    op('kannauj', 'tomato', 'A', 1780), op('fatehpur', 'tomato', 'A', 1840),
  ];

  const price_reports = [
    { id: 'rep-1', reporter_id: 'user-farmer-1', reporter_name: 'Ramesh Yadav', mandi_id: 'mandi-kanpur', crop_id: 'crop-wheat', grade: 'A', price_per_q: 2450, quantity_q: 20, receipt_path: DEMO_SLIP_URL, receipt_name: 'slip_knp_01.jpg', receipt_hash: 'hash_knp_01', location_label: 'Kanpur Mandi Gate #2', captured_at: minutesAgo(18), trust_points_awarded: 25, anomaly_score: 0, flag_reason: null, status: 'verified', reviewed_by: 'user-admin-1', admin_notes: 'Slip matches weighbridge entry', reviewed_at: minutesAgo(12), created_at: minutesAgo(18) },
    { id: 'rep-2', reporter_id: null, reporter_name: 'Sunita Devi', mandi_id: 'mandi-kanpur', crop_id: 'crop-wheat', grade: 'A', price_per_q: 2448, quantity_q: 32, receipt_path: DEMO_SLIP_URL, receipt_name: 'slip_knp_02.jpg', receipt_hash: 'hash_knp_02', location_label: 'Kanpur Mandi Gate #2', captured_at: minutesAgo(45), trust_points_awarded: 25, anomaly_score: 0, flag_reason: null, status: 'verified', reviewed_by: 'user-admin-1', admin_notes: 'Verified auction slip', reviewed_at: minutesAgo(30), created_at: minutesAgo(45) },
    { id: 'rep-3', reporter_id: null, reporter_name: 'Mahesh Patel', mandi_id: 'mandi-kanpur', crop_id: 'crop-wheat', grade: 'A', price_per_q: 2452, quantity_q: 18, receipt_path: DEMO_SLIP_URL, receipt_name: 'slip_knp_03.jpg', receipt_hash: 'hash_knp_03', location_label: 'Kanpur Mandi Gate #1', captured_at: minutesAgo(95), trust_points_awarded: 25, anomaly_score: 0, flag_reason: null, status: 'verified', reviewed_by: 'user-admin-1', admin_notes: 'Confirmed', reviewed_at: minutesAgo(80), created_at: minutesAgo(95) },
    { id: 'rep-4', reporter_id: null, reporter_name: 'Harish Shukla', mandi_id: 'mandi-unnao', crop_id: 'crop-wheat', grade: 'A', price_per_q: 2550, quantity_q: 25, receipt_path: DEMO_SLIP_URL, receipt_name: 'slip_unn_01.jpg', receipt_hash: 'hash_unn_01', location_label: 'Unnao Naveen Mandi Gate #1', captured_at: minutesAgo(42), trust_points_awarded: 25, anomaly_score: 0, flag_reason: null, status: 'verified', reviewed_by: 'user-admin-1', admin_notes: 'Clear slip photo', reviewed_at: minutesAgo(35), created_at: minutesAgo(42) },
    { id: 'rep-5', reporter_id: null, reporter_name: 'Kamlesh Verma', mandi_id: 'mandi-etawah', crop_id: 'crop-wheat', grade: 'A', price_per_q: 2600, quantity_q: 40, receipt_path: null, receipt_name: null, receipt_hash: null, location_label: 'Etawah Krishi Upaj Gate #3', captured_at: minutesAgo(65), trust_points_awarded: 10, anomaly_score: 15, flag_reason: 'No receipt slip attached.', status: 'verified', reviewed_by: 'user-admin-1', admin_notes: 'Cross-checked with phone desk', reviewed_at: minutesAgo(50), created_at: minutesAgo(65) },
    { id: 'rep-6', reporter_id: null, reporter_name: 'Dinesh Tiwari', mandi_id: 'mandi-kanpur', crop_id: 'crop-rice', grade: 'A', price_per_q: 3820, quantity_q: 15, receipt_path: DEMO_SLIP_URL, receipt_name: 'slip_knp_rice.jpg', receipt_hash: 'hash_kr_01', location_label: 'Kanpur Mandi Gate #2', captured_at: minutesAgo(25), trust_points_awarded: 25, anomaly_score: 0, flag_reason: null, status: 'verified', reviewed_by: 'user-admin-1', admin_notes: 'Basmati lot verified', reviewed_at: minutesAgo(20), created_at: minutesAgo(25) },
    { id: 'rep-7', reporter_id: null, reporter_name: 'Anita Kumari', mandi_id: 'mandi-unnao', crop_id: 'crop-potato', grade: 'A', price_per_q: 1480, quantity_q: 50, receipt_path: DEMO_SLIP_URL, receipt_name: 'slip_unn_pot.jpg', receipt_hash: 'hash_up_01', location_label: 'Unnao Naveen Mandi Gate #1', captured_at: minutesAgo(32), trust_points_awarded: 25, anomaly_score: 0, flag_reason: null, status: 'verified', reviewed_by: 'user-admin-1', admin_notes: 'Valid slip', reviewed_at: minutesAgo(25), created_at: minutesAgo(32) },
    { id: 'rep-8', reporter_id: null, reporter_name: 'Rajesh Kumar', mandi_id: 'mandi-kanpur', crop_id: 'crop-onion', grade: 'A', price_per_q: 2150, quantity_q: 22, receipt_path: DEMO_SLIP_URL, receipt_name: 'slip_knp_oni.jpg', receipt_hash: 'hash_ko_01', location_label: 'Kanpur Mandi Gate #2', captured_at: minutesAgo(14), trust_points_awarded: 25, anomaly_score: 0, flag_reason: null, status: 'verified', reviewed_by: 'user-admin-1', admin_notes: 'OK', reviewed_at: minutesAgo(10), created_at: minutesAgo(14) },
    { id: 'rep-9', reporter_id: null, reporter_name: 'Pooja Singh', mandi_id: 'mandi-kanpur', crop_id: 'crop-tomato', grade: 'A', price_per_q: 1860, quantity_q: 12, receipt_path: DEMO_SLIP_URL, receipt_name: 'slip_knp_tom.jpg', receipt_hash: 'hash_kt_01', location_label: 'Kanpur Mandi Gate #2', captured_at: minutesAgo(9), trust_points_awarded: 25, anomaly_score: 0, flag_reason: null, status: 'verified', reviewed_by: 'user-admin-1', admin_notes: 'OK', reviewed_at: minutesAgo(5), created_at: minutesAgo(9) },
    { id: 'rep-10', reporter_id: 'user-farmer-1', reporter_name: 'Ramesh Yadav', mandi_id: 'mandi-kannauj', crop_id: 'crop-wheat', grade: 'A', price_per_q: 2495, quantity_q: 28, receipt_path: DEMO_SLIP_URL, receipt_name: 'slip_knn_01.jpg', receipt_hash: 'hash_knn_1', location_label: 'Kannauj Mandi Samiti Gate #1', captured_at: minutesAgo(55), trust_points_awarded: 0, anomaly_score: 0, flag_reason: null, status: 'pending', reviewed_by: null, admin_notes: null, reviewed_at: null, created_at: minutesAgo(55) },
    { id: 'rep-11', reporter_id: null, reporter_name: 'Vikram Rathore', mandi_id: 'mandi-fatehpur', crop_id: 'crop-wheat', grade: 'A', price_per_q: 2475, quantity_q: 19, receipt_path: DEMO_SLIP_URL, receipt_name: 'slip_ftp_01.jpg', receipt_hash: 'hash_ftp_1', location_label: 'Fatehpur Grain Yard Gate #2', captured_at: minutesAgo(38), trust_points_awarded: 0, anomaly_score: 0, flag_reason: null, status: 'pending', reviewed_by: null, admin_notes: null, reviewed_at: null, created_at: minutesAgo(38) },
    { id: 'rep-12', reporter_id: null, reporter_name: 'Unknown Caller', mandi_id: 'mandi-etawah', crop_id: 'crop-wheat', grade: 'A', price_per_q: 3450, quantity_q: 80, receipt_path: null, receipt_name: null, receipt_hash: null, location_label: 'Etawah Krishi Upaj Gate #3', captured_at: minutesAgo(22), trust_points_awarded: 0, anomaly_score: 70, flag_reason: 'Price +33.7% vs Agmarknet baseline (₹2,580/q); No receipt slip attached.', status: 'flagged', reviewed_by: null, admin_notes: null, reviewed_at: null, created_at: minutesAgo(22) },
    { id: 'rep-13', reporter_id: null, reporter_name: 'Ajay Traders', mandi_id: 'mandi-unnao', crop_id: 'crop-wheat', grade: 'A', price_per_q: 1790, quantity_q: 45, receipt_path: DEMO_SLIP_URL, receipt_name: 'slip_unn_01.jpg', receipt_hash: 'hash_unn_01', location_label: 'Unnao Naveen Mandi Gate #1', captured_at: minutesAgo(16), trust_points_awarded: 0, anomaly_score: 95, flag_reason: 'Price -28.7% vs Agmarknet baseline (₹2,510/q); Duplicate receipt slip hash detected (already submitted earlier).', status: 'flagged', reviewed_by: null, admin_notes: null, reviewed_at: null, created_at: minutesAgo(16) },
  ];

  const trader_offers = [
    { id: 'offer-1', trader_id: 'user-trader-1', mandi_id: 'mandi-kanpur', crop_id: 'crop-wheat', grade: 'A', offer_price_per_q: 2465, min_qty_q: 10, max_qty_q: 100, buyer_name: 'Kanpur Kisan FPO', buyer_type: 'fpo', contact_phone: '+91 98390 11220', notes: 'Same-day UPI/RTGS settlement, moisture < 12%', is_active: true, created_at: minutesAgo(140), updated_at: minutesAgo(20) },
    { id: 'offer-2', trader_id: 'user-trader-1', mandi_id: 'mandi-unnao', crop_id: 'crop-wheat', grade: 'A', offer_price_per_q: 2560, min_qty_q: 15, max_qty_q: 80, buyer_name: 'Shree Ram Agro Traders', buyer_type: 'trader', contact_phone: '+91 94150 33441', notes: 'Direct weighbridge purchase, Gate #1', is_active: true, created_at: minutesAgo(210), updated_at: minutesAgo(50) },
    { id: 'offer-3', trader_id: 'user-trader-1', mandi_id: 'mandi-kannauj', crop_id: 'crop-potato', grade: 'A', offer_price_per_q: 1555, min_qty_q: 25, max_qty_q: 200, buyer_name: 'Kannauj Cold Chain FPO', buyer_type: 'fpo', contact_phone: '+91 97930 55662', notes: 'Cold storage pickup available', is_active: true, created_at: minutesAgo(300), updated_at: minutesAgo(90) },
    { id: 'offer-4', trader_id: 'user-trader-1', mandi_id: 'mandi-kanpur', crop_id: 'crop-rice', grade: 'A', offer_price_per_q: 3850, min_qty_q: 10, max_qty_q: 60, buyer_name: 'Ganga Valley Mills', buyer_type: 'trader', contact_phone: '+91 99180 77883', notes: 'Extra ₹30/q bonus for clean Basmati', is_active: true, created_at: minutesAgo(260), updated_at: minutesAgo(40) },
  ];

  const notifications = [
    { id: 'notif-1', user_id: 'user-farmer-1', title: 'Wheat Report Verified (+25 Trust)', body: 'Your Kanpur Mandi Wheat slip (₹2,450/q) was verified by community consensus.', type: 'verified', is_read: false, created_at: minutesAgo(12) },
    { id: 'notif-2', user_id: 'user-farmer-1', title: 'New FPO Buying Offer', body: 'Kanpur Kisan FPO is offering ₹2,465/q for Wheat Grade A (10–100q).', type: 'offer', is_read: false, created_at: minutesAgo(20) },
    { id: 'notif-3', user_id: 'user-admin-1', title: '2 Suspicious Reports Flagged', body: 'Anomaly detector flagged submissions in Etawah and Unnao mandis.', type: 'alert', is_read: false, created_at: minutesAgo(16) },
    { id: 'notif-4', user_id: 'user-trader-1', title: 'High Demand in Kanpur Mandi', body: 'Wheat Grade A searches rose 24% near Kanpur Dehat today.', type: 'info', is_read: false, created_at: minutesAgo(35) },
  ];

  const crop_demands = [
    { id: 'dem-1', trader_id: 'user-trader-1', mandi_id: 'mandi-kanpur', crop_id: 'crop-wheat', grade: 'A', needed_qty_q: 120, urgency: 'high', notes: 'Urgent mill procurement — moisture < 12%, same-day payment', is_active: true, created_at: minutesAgo(90), updated_at: minutesAgo(20) },
    { id: 'dem-2', trader_id: 'user-trader-1', mandi_id: 'mandi-unnao', crop_id: 'crop-potato', grade: 'A', needed_qty_q: 200, urgency: 'medium', notes: 'Cold-storage batch requirement this week', is_active: true, created_at: minutesAgo(240), updated_at: minutesAgo(60) },
  ];

  const sync_logs = [
    { id: 'sync-1', source: 'agmarknet', status: 'skipped', records_fetched: 0, records_upserted: 0, error_message: 'DATA_GOV_API_KEY not configured yet. Using seeded Agmarknet baseline.', triggered_by: null, started_at: minutesAgo(60), finished_at: minutesAgo(60) },
  ];

  // Add past-date demo_history points for 30-day chart preview in demo mode
  const todayBase = [...official_prices];
  for (const row of todayBase) {
    for (let d = 1; d <= 29; d++) {
      const wave = Math.sin(d * 0.45 + (row.price_per_q % 10)) * 0.025 + Math.cos(d * 0.18) * 0.015;
      const dateStr = new Date(Date.now() - d * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      official_prices.push({
        id: `${row.id}-d${d}`,
        mandi_id: row.mandi_id,
        crop_id: row.crop_id,
        grade: row.grade,
        price_per_q: Math.max(100, Math.round((row.price_per_q * (1 - d * 0.0008 + wave)) / 5) * 5),
        source: 'demo_history',
        recorded_date: dateStr,
        created_at: minutesAgo(60 * 24 * d),
      });
    }
  }

  const traderReceipts = [];
  const traderReviews = [];
  for (let i = 1; i <= 148; i++) {
    const farmerId = `user-demo-farmer-${i}`;
    users.push({
      id: farmerId,
      email: `demo-farmer-${i}@krishimulya.in`,
      password_hash: null,
      full_name: `Verified Farmer ${i}`,
      phone: `+91 99999 ${String(10000 + i).slice(-5)}`,
      role: 'farmer',
      district: i % 2 ? 'Kanpur Dehat, UP' : 'Kanpur Nagar, UP',
      lat: 26.407,
      lng: 80.0256,
      trust_score: 70,
      is_blocked: false,
      blocked_reason: null,
      blocked_at: null,
      votes_cast: 0,
      accurate_votes: 0,
      language: 'en',
      organization_name: null,
      avatar_url: DEMO_AVATAR_URL,
      created_at: minutesAgo(60 * 24 * 30),
    });
    const quantity = i <= 88 ? 10 : 9;
    traderReceipts.push({
      id: `receipt-demo-${i}`,
      inquiry_id: `inquiry-demo-${i}`,
      trader_id: 'user-trader-1',
      farmer_id: farmerId,
      crop_id: 'crop-wheat',
      mandi_id: 'mandi-kanpur',
      quantity_q: quantity,
      price_per_q: 2420 + (i % 6) * 5,
      receipt_path: DEMO_SLIP_URL,
      receipt_name: `verified-purchase-${i}.jpg`,
      receipt_hash: `demo-receipt-hash-${i}`,
      status: 'confirmed',
      trader_note: null,
      created_at: minutesAgo(60 * 24 * (i % 28)),
      reviewed_at: minutesAgo(60 * 24 * (i % 28)),
    });
  }

  for (let i = 1; i <= 42; i++) {
    traderReviews.push({
      id: `trader-review-${i}`,
      trader_id: 'user-trader-1',
      farmer_id: `user-demo-farmer-${i}`,
      rating: i <= 36 ? 5 : i <= 40 ? 4 : 3,
      comment: i <= 36 ? 'Accurate weighing and timely payment.' : 'Good purchase experience.',
      created_at: minutesAgo(60 * 24 * (i % 20)),
    });
  }

  return {
    users,
    crops,
    mandis,
    official_prices,
    price_reports: price_reports.map((r) => ({
      upvotes_weight: r.status === 'verified' ? 4 : 0,
      downvotes_weight: 0,
      votes_count: r.status === 'verified' ? 2 : 0,
      verified_by_consensus: r.status === 'verified',
      consensus_resolved_at: r.status === 'verified' ? r.reviewed_at : null,
      ...r,
    })),
    trader_offers,
    trader_reports: [],
    trader_inquiries: [],
    trader_receipts: traderReceipts,
    trader_reviews: traderReviews,
    report_votes: [],
    crop_demands,
    sync_logs,
    notifications,
    audit_logs: [],
  };
}

export const demoStore = createSeedState();

export function sanitizeProfile(user) {
  if (!user) return null;
  const { password_hash, ...safe } = user;
  return safe;
}

export function hashDemoPassword(pw) {
  return hashPassword(pw);
}

export function generateId(prefix = 'id') {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
