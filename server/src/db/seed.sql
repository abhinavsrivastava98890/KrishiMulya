-- KrishiMulya — Demo Seed Data (Kanpur Dehat Region)
-- Run after schema.sql. Safe to re-run (uses on conflict / guarded inserts).

-- ---------------------------------------------------------------------------
-- 1. Crops
-- ---------------------------------------------------------------------------
insert into public.crops (slug, name_en, name_hi, default_variety, icon_url, sort_order) values
  ('wheat', 'Wheat', 'गेहूँ', 'Grade A', 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306484/krishimulya/crops/wheat.webp', 1),
  ('rice', 'Rice', 'चावल', 'Basmati (Grade A)', 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306485/krishimulya/crops/rice.webp', 2),
  ('potato', 'Potato', 'आलू', 'Agra Variety', 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306486/krishimulya/crops/potato.webp', 3),
  ('onion', 'Onion', 'प्याज', 'Red Onion (Nashik)', 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306486/krishimulya/crops/onion.webp', 4),
  ('tomato', 'Tomato', 'टमाटर', 'Hybrid Tomato', 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306488/krishimulya/crops/tomato.webp', 5)
on conflict (slug) do update set
  name_en = excluded.name_en,
  name_hi = excluded.name_hi,
  default_variety = excluded.default_variety,
  icon_url = excluded.icon_url,
  sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------------
-- 2. Nearby Mandis (Kanpur Dehat origin: 26.4070, 80.0256)
-- Sample 20q Wheat math:
--   Kanpur: 49000 - 600 (12km*50) - 690 (1% + 100 + 5/q) = 47,710
--   Unnao:  51000 - 1800 (min)    - 1925 (2.5% + 650)    = 47,275
--   Etawah: 52000 - 4500 (90*50)  - 2200 (2.5% + 900)    = 45,300
-- ---------------------------------------------------------------------------
insert into public.mandis (
  slug, name, district, state, lat, lng, default_distance_km, gate_label,
  transport_rate_per_km, min_transport_fee, mandi_fee_pct, handling_fee_flat, labour_per_quintal
) values
  ('kanpur', 'Kanpur Mandi', 'Kanpur Nagar', 'Uttar Pradesh', 26.4499, 80.3319, 12, 'Kanpur Mandi Gate #2', 50.00, 600, 0.0100, 100, 5),
  ('unnao', 'Unnao Mandi', 'Unnao', 'Uttar Pradesh', 26.5393, 80.4878, 35, 'Unnao Naveen Mandi Gate #1', 50.00, 1800, 0.0250, 650, 0),
  ('etawah', 'Etawah Mandi', 'Etawah', 'Uttar Pradesh', 26.7855, 79.0215, 90, 'Etawah Krishi Upaj Gate #3', 50.00, 3500, 0.0250, 900, 0),
  ('kannauj', 'Kannauj Mandi', 'Kannauj', 'Uttar Pradesh', 27.0514, 79.9137, 82, 'Kannauj Mandi Samiti Gate #1', 48.00, 3200, 0.0225, 700, 4),
  ('fatehpur', 'Fatehpur Mandi', 'Fatehpur', 'Uttar Pradesh', 25.9267, 80.8139, 78, 'Fatehpur Grain Yard Gate #2', 48.00, 3000, 0.0200, 600, 5)
on conflict (slug) do update set
  name = excluded.name,
  default_distance_km = excluded.default_distance_km,
  transport_rate_per_km = excluded.transport_rate_per_km,
  min_transport_fee = excluded.min_transport_fee,
  mandi_fee_pct = excluded.mandi_fee_pct,
  handling_fee_flat = excluded.handling_fee_flat,
  labour_per_quintal = excluded.labour_per_quintal;

-- ---------------------------------------------------------------------------
-- 3. Seeded Baseline Prices (for today; never overwrites live 'agmarknet' rows)
-- ---------------------------------------------------------------------------
delete from public.official_prices where source = 'seed' and recorded_date = current_date;

insert into public.official_prices (mandi_id, crop_id, grade, price_per_q, source, recorded_date)
select m.id, c.id, v.grade, v.price, 'seed', current_date
from (values
  ('kanpur',   'wheat',  'A', 2420), ('kanpur',   'wheat',  'B', 2290), ('kanpur',   'wheat',  'C', 2140),
  ('unnao',    'wheat',  'A', 2510), ('unnao',    'wheat',  'B', 2370), ('unnao',    'wheat',  'C', 2200),
  ('etawah',   'wheat',  'A', 2580), ('etawah',   'wheat',  'B', 2440), ('etawah',   'wheat',  'C', 2270),
  ('kannauj',  'wheat',  'A', 2475), ('fatehpur', 'wheat',  'A', 2460),

  ('kanpur',   'rice',   'A', 3780), ('kanpur',   'rice',   'B', 3520), ('unnao',    'rice',   'A', 3850),
  ('etawah',   'rice',   'A', 3910), ('kannauj',  'rice',   'A', 3740), ('fatehpur', 'rice',   'A', 3800),

  ('kanpur',   'potato', 'A', 1390), ('unnao',    'potato', 'A', 1460), ('etawah',   'potato', 'A', 1420),
  ('kannauj',  'potato', 'A', 1520), ('fatehpur', 'potato', 'A', 1360),

  ('kanpur',   'onion',  'A', 2110), ('unnao',    'onion',  'A', 2190), ('etawah',   'onion',  'A', 2240),
  ('kannauj',  'onion',  'A', 2080), ('fatehpur', 'onion',  'A', 2150),

  ('kanpur',   'tomato', 'A', 1820), ('unnao',    'tomato', 'A', 1900), ('etawah',   'tomato', 'A', 1960),
  ('kannauj',  'tomato', 'A', 1780), ('fatehpur', 'tomato', 'A', 1840)
) as v(mandi_slug, crop_slug, grade, price)
join public.mandis m on m.slug = v.mandi_slug
join public.crops c on c.slug = v.crop_slug;

-- ---------------------------------------------------------------------------
-- 4. Community Price Reports (Verified, Pending, and Flagged for Admin Demo)
-- ---------------------------------------------------------------------------
insert into public.price_reports (
  reporter_name, mandi_id, crop_id, grade, price_per_q, quantity_q,
  receipt_name, receipt_hash, location_label, captured_at,
  trust_points_awarded, anomaly_score, flag_reason, status
)
select
  v.reporter_name, m.id, c.id, v.grade, v.price, v.qty,
  v.receipt_name, v.receipt_hash, m.gate_label,
  now() - (v.mins_ago || ' minutes')::interval,
  v.trust_pts, v.anomaly_score, v.flag_reason, v.status
from (values
  ('Ramesh Yadav',  'kanpur',  'wheat',  'A', 2450, 20, 'slip_knp_01.jpg', 'hash_knp_01', 18, 25, 0,  null, 'verified'),
  ('Sunita Devi',   'kanpur',  'wheat',  'A', 2448, 32, 'slip_knp_02.jpg', 'hash_knp_02', 45, 25, 0,  null, 'verified'),
  ('Mahesh Patel',  'kanpur',  'wheat',  'A', 2452, 18, 'slip_knp_03.jpg', 'hash_knp_03', 95, 25, 0,  null, 'verified'),
  ('Harish Shukla', 'unnao',   'wheat',  'A', 2550, 25, 'slip_unn_01.jpg', 'hash_unn_01', 42, 25, 0,  null, 'verified'),
  ('Kamlesh Verma', 'etawah',  'wheat',  'A', 2600, 40, null,              null,          65, 10, 0,  null, 'verified'),
  ('Dinesh Tiwari', 'kanpur',  'rice',   'A', 3820, 15, 'slip_knp_rice.jpg', 'hash_kr_01', 25, 25, 0,  null, 'verified'),
  ('Anita Kumari',  'unnao',   'potato', 'A', 1480, 50, 'slip_unn_pot.jpg', 'hash_up_01', 32, 25, 0,  null, 'verified'),
  ('Rajesh Kumar',  'kanpur',  'onion',  'A', 2150, 22, 'slip_knp_oni.jpg', 'hash_ko_01', 14, 25, 0,  null, 'verified'),
  ('Pooja Singh',   'kanpur',  'tomato', 'A', 1860, 12, 'slip_knp_tom.jpg', 'hash_kt_01',  9, 25, 0,  null, 'verified'),
  ('Suresh Pal',    'kannauj', 'wheat',  'A', 2495, 28, 'slip_knn_01.jpg', 'hash_knn_1',  55,  0, 0,  null, 'pending'),
  ('Vikram Rathore','fatehpur','wheat',  'A', 2475, 19, 'slip_ftp_01.jpg', 'hash_ftp_1',  38,  0, 0,  null, 'pending'),
  ('Unknown Caller','etawah',  'wheat',  'A', 3450, 80, null,              null,          22,  0, 85, 'Price +33.7% above Agmarknet baseline (₹2,580/q); no receipt proof attached.', 'flagged'),
  ('Ajay Traders',  'unnao',   'wheat',  'A', 1790, 45, 'slip_unn_01.jpg', 'hash_unn_01', 16,  0, 90, 'Duplicate receipt slip hash detected; price -28.7% below official rate.', 'flagged')
) as v(reporter_name, mandi_slug, crop_slug, grade, price, qty, receipt_name, receipt_hash, mins_ago, trust_pts, anomaly_score, flag_reason, status)
join public.mandis m on m.slug = v.mandi_slug
join public.crops c on c.slug = v.crop_slug
where not exists (
  select 1 from public.price_reports pr
  where pr.reporter_name = v.reporter_name and pr.price_per_q = v.price
);

-- ---------------------------------------------------------------------------
-- 5. Active Trader / FPO Buying Offers
-- ---------------------------------------------------------------------------
insert into public.trader_offers (
  mandi_id, crop_id, grade, offer_price_per_q, min_qty_q, max_qty_q,
  buyer_name, buyer_type, contact_phone, notes, is_active
)
select m.id, c.id, v.grade, v.price, v.min_q, v.max_q, v.buyer, v.btype, v.phone, v.notes, true
from (values
  ('kanpur',  'wheat',  'A', 2465, 10, 100, 'Kanpur Kisan FPO',       'fpo',    '+91 98390 11220', 'Same-day UPI/RTGS settlement, moisture < 12%', true),
  ('unnao',   'wheat',  'A', 2560, 15, 80,  'Shree Ram Agro Traders', 'trader', '+91 94150 33441', 'Direct weighbridge purchase, Gate #1', true),
  ('kannauj', 'potato', 'A', 1555, 25, 200, 'Kannauj Cold Chain FPO', 'fpo',    '+91 97930 55662', 'Cold storage pickup available', true),
  ('kanpur',  'rice',   'A', 3850, 10, 60,  'Ganga Valley Mills',     'trader', '+91 99180 77883', 'Extra ₹30/q bonus for clean Basmati', true)
) as v(mandi_slug, crop_slug, grade, price, min_q, max_q, buyer, btype, phone, notes, active)
join public.mandis m on m.slug = v.mandi_slug
join public.crops c on c.slug = v.crop_slug
where not exists (
  select 1 from public.trader_offers t where t.buyer_name = v.buyer and t.offer_price_per_q = v.price
);
