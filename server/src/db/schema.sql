-- KrishiMulya — Standalone PostgreSQL Schema (works with any DATABASE_URL)

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. Profiles (standalone — supports Phone OTP farmers & email/password)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  phone text unique,
  password_hash text,
  full_name text not null,
  role text not null default 'farmer' check (role in ('farmer', 'trader', 'verifier', 'admin')),
  district text default 'Kanpur Dehat, UP',
  address text,
  lat double precision default 26.4070,
  lng double precision default 80.0256,
  trust_score integer not null default 60 check (trust_score between 0 and 100),
  is_blocked boolean not null default false,
  blocked_reason text,
  blocked_at timestamptz,
  votes_cast integer not null default 0,
  accurate_votes integer not null default 0,
  language text not null default 'en' check (language in ('en', 'hi')),
  organization_name text,
  avatar_url text default 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306490/krishimulya/avatars/default-farmer.webp',
  registered_business_name text,
  shop_owner_name text,
  shop_phone text,
  shop_address text,
  mandi_license_number text,
  mandi_license_expiry date,
  mandi_license_verified boolean not null default false,
  gstin text,
  gst_verified boolean not null default false,
  weighbridge_name text,
  operating_hours text,
  accepting_lots_after text,
  moisture_testing_available boolean not null default false,
  bank_account_name text,
  bank_account_number text,
  bank_ifsc text,
  bank_name text,
  upi_id text,
  payment_immediate_cash boolean not null default false,
  payment_upi boolean not null default false,
  payment_rtgs_neft boolean not null default false,
  sms_alerts boolean not null default true,
  whatsapp_alerts boolean not null default true,
  auto_accept_inquiries boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- If an older Supabase Auth-linked profiles table exists, detach it cleanly
-- from auth.users so standalone Phone OTP + DATABASE_URL auth works seamlessly.
alter table public.profiles add column if not exists password_hash text;
alter table public.profiles add column if not exists address text;
alter table public.profiles alter column id set default gen_random_uuid();
alter table public.profiles alter column email drop not null;
alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('farmer', 'trader', 'verifier', 'admin'));
alter table public.profiles add column if not exists is_blocked boolean not null default false;
alter table public.profiles add column if not exists blocked_reason text;
alter table public.profiles add column if not exists blocked_at timestamptz;
alter table public.profiles add column if not exists votes_cast integer not null default 0;
alter table public.profiles add column if not exists accurate_votes integer not null default 0;
alter table public.profiles add column if not exists registered_business_name text;
alter table public.profiles add column if not exists shop_owner_name text;
alter table public.profiles add column if not exists shop_phone text;
alter table public.profiles add column if not exists shop_address text;
alter table public.profiles add column if not exists mandi_license_number text;
alter table public.profiles add column if not exists mandi_license_expiry date;
alter table public.profiles add column if not exists mandi_license_verified boolean not null default false;
alter table public.profiles add column if not exists gstin text;
alter table public.profiles add column if not exists gst_verified boolean not null default false;
alter table public.profiles add column if not exists weighbridge_name text;
alter table public.profiles add column if not exists operating_hours text;
alter table public.profiles add column if not exists accepting_lots_after text;
alter table public.profiles add column if not exists moisture_testing_available boolean not null default false;
alter table public.profiles add column if not exists bank_account_name text;
alter table public.profiles add column if not exists bank_account_number text;
alter table public.profiles add column if not exists bank_ifsc text;
alter table public.profiles add column if not exists bank_name text;
alter table public.profiles add column if not exists upi_id text;
alter table public.profiles add column if not exists payment_immediate_cash boolean not null default false;
alter table public.profiles add column if not exists payment_upi boolean not null default false;
alter table public.profiles add column if not exists payment_rtgs_neft boolean not null default false;
alter table public.profiles add column if not exists sms_alerts boolean not null default true;
alter table public.profiles add column if not exists whatsapp_alerts boolean not null default true;
alter table public.profiles add column if not exists auto_accept_inquiries boolean not null default false;
create index if not exists idx_profiles_role_blocked
  on public.profiles (role, is_blocked);
create unique index if not exists idx_profiles_phone_unique
  on public.profiles (phone) where phone is not null;

-- ---------------------------------------------------------------------------
-- 2. OTP Codes (persisted so Phone OTP works cleanly across restarts)
-- ---------------------------------------------------------------------------
create table if not exists public.otp_codes (
  phone text primary key,
  code text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3. Master Crops & Mandis
-- ---------------------------------------------------------------------------
create table if not exists public.crops (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name_en text not null,
  name_hi text not null,
  default_variety text,
  icon_url text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.mandis (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  district text not null,
  state text not null default 'Uttar Pradesh',
  lat double precision not null,
  lng double precision not null,
  default_distance_km integer not null,
  gate_label text,
  transport_rate_per_km numeric(8,2) not null default 50.00,
  min_transport_fee integer not null default 300,
  mandi_fee_pct numeric(5,4) not null default 0.0250,
  handling_fee_flat integer not null default 650,
  labour_per_quintal integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. Official Agmarknet Baseline Prices
-- ---------------------------------------------------------------------------
create table if not exists public.official_prices (
  id uuid primary key default gen_random_uuid(),
  mandi_id uuid not null references public.mandis(id) on delete cascade,
  crop_id uuid not null references public.crops(id) on delete cascade,
  grade text not null default 'A' check (grade in ('A', 'B', 'C')),
  price_per_q numeric(10,2) not null check (price_per_q > 0),
  source text not null default 'agmarknet',
  recorded_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists idx_official_prices_lookup
  on public.official_prices (mandi_id, crop_id, grade, recorded_date desc, created_at desc);

-- Deduplicate any existing rows before creating the unique index (keeps newest row)
delete from public.official_prices a
using public.official_prices b
where a.id < b.id
  and a.mandi_id = b.mandi_id
  and a.crop_id = b.crop_id
  and a.grade = b.grade
  and a.recorded_date = b.recorded_date
  and a.source = b.source;

create unique index if not exists idx_official_prices_unique
  on public.official_prices (mandi_id, crop_id, grade, recorded_date, source);

-- ---------------------------------------------------------------------------
-- 5. Community Price Reports
-- ---------------------------------------------------------------------------
create table if not exists public.price_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  reporter_name text not null default 'Kisan Reporter',
  mandi_id uuid not null references public.mandis(id) on delete cascade,
  crop_id uuid not null references public.crops(id) on delete cascade,
  grade text not null default 'A' check (grade in ('A', 'B', 'C')),
  price_per_q numeric(10,2) not null check (price_per_q > 0),
  quantity_q numeric(10,2) not null check (quantity_q > 0),
  receipt_path text,
  receipt_name text,
  receipt_hash text,
  lat double precision,
  lng double precision,
  location_label text,
  captured_at timestamptz not null default now(),
  trust_points_awarded integer not null default 0,
  anomaly_score integer not null default 0 check (anomaly_score between 0 and 100),
  flag_reason text,
  status text not null default 'pending' check (status in ('pending', 'verified', 'flagged', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  admin_notes text,
  reviewed_at timestamptz,
  upvotes_weight numeric(6,2) not null default 0,
  downvotes_weight numeric(6,2) not null default 0,
  votes_count integer not null default 0,
  verified_by_consensus boolean not null default false,
  consensus_resolved_at timestamptz,
  created_at timestamptz not null default now()
);

-- Idempotent column upgrades for existing live price_reports tables
alter table public.price_reports add column if not exists upvotes_weight numeric(6,2) not null default 0;
alter table public.price_reports add column if not exists downvotes_weight numeric(6,2) not null default 0;
alter table public.price_reports add column if not exists votes_count integer not null default 0;
alter table public.price_reports add column if not exists verified_by_consensus boolean not null default false;
alter table public.price_reports add column if not exists consensus_resolved_at timestamptz;

create index if not exists idx_price_reports_status
  on public.price_reports (status, created_at desc);
create index if not exists idx_price_reports_lookup
  on public.price_reports (mandi_id, crop_id, grade, status, created_at desc);
create index if not exists idx_price_reports_hash
  on public.price_reports (receipt_hash) where receipt_hash is not null;
create index if not exists idx_price_reports_reporter
  on public.price_reports (reporter_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 6. Trader / FPO Buying Offers
-- ---------------------------------------------------------------------------
create table if not exists public.trader_offers (
  id uuid primary key default gen_random_uuid(),
  trader_id uuid references public.profiles(id) on delete set null,
  mandi_id uuid not null references public.mandis(id) on delete cascade,
  crop_id uuid not null references public.crops(id) on delete cascade,
  grade text not null default 'A' check (grade in ('A', 'B', 'C')),
  offer_price_per_q numeric(10,2) not null check (offer_price_per_q > 0),
  min_qty_q numeric(10,2) not null default 5 check (min_qty_q > 0),
  max_qty_q numeric(10,2) not null check (max_qty_q >= min_qty_q),
  buyer_name text not null,
  buyer_type text not null default 'fpo' check (buyer_type in ('trader', 'fpo')),
  contact_phone text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_trader_offers_active
  on public.trader_offers (is_active, crop_id, mandi_id, updated_at desc);
create index if not exists idx_trader_offers_trader
  on public.trader_offers (trader_id, updated_at desc);

create table if not exists public.trader_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  trader_id uuid not null references public.profiles(id) on delete cascade,
  mandi_id uuid not null references public.mandis(id) on delete cascade,
  reason text not null check (reason in ('fake_bait_rate', 'inaccurate_weight', 'payment_delay')),
  details text,
  created_at timestamptz not null default now()
);

create index if not exists idx_trader_reports_target
  on public.trader_reports (trader_id, mandi_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 7. Trader Inquiries & Purchase Receipts
-- ---------------------------------------------------------------------------
create table if not exists public.trader_inquiries (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid references public.trader_offers(id) on delete set null,
  trader_id uuid not null references public.profiles(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  crop_id uuid not null references public.crops(id) on delete restrict,
  mandi_id uuid not null references public.mandis(id) on delete restrict,
  grade text not null default 'A' check (grade in ('A', 'B', 'C')),
  quantity_q numeric(10,2) not null check (quantity_q > 0),
  offer_price_per_q numeric(10,2) not null check (offer_price_per_q > 0),
  message text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  responded_at timestamptz
);

create index if not exists idx_trader_inquiries_trader
  on public.trader_inquiries (trader_id, created_at desc);
create index if not exists idx_trader_inquiries_farmer
  on public.trader_inquiries (farmer_id, created_at desc);
create unique index if not exists idx_trader_inquiries_pending_offer_farmer
  on public.trader_inquiries (offer_id, farmer_id)
  where status = 'pending' and offer_id is not null;

create table if not exists public.trader_receipts (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null unique references public.trader_inquiries(id) on delete cascade,
  trader_id uuid not null references public.profiles(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  crop_id uuid not null references public.crops(id) on delete restrict,
  mandi_id uuid not null references public.mandis(id) on delete restrict,
  quantity_q numeric(10,2) not null check (quantity_q > 0),
  price_per_q numeric(10,2) not null check (price_per_q > 0),
  receipt_path text not null,
  receipt_name text not null,
  receipt_hash text not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'disputed')),
  trader_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists idx_trader_receipts_trader
  on public.trader_receipts (trader_id, created_at desc);
create index if not exists idx_trader_receipts_farmer
  on public.trader_receipts (farmer_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 8. Trader Reviews
-- ---------------------------------------------------------------------------
create table if not exists public.trader_reviews (
  id uuid primary key default gen_random_uuid(),
  trader_id uuid not null references public.profiles(id) on delete cascade,
  farmer_id uuid references public.profiles(id) on delete set null,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create index if not exists idx_trader_reviews_trader
  on public.trader_reviews (trader_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 9. Notifications & Admin Audit Logs
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  type text not null default 'info' check (type in ('info', 'verified', 'warning', 'offer', 'alert')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user
  on public.notifications (user_id, created_at desc);

create table if not exists public.price_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  crop_id uuid not null references public.crops(id) on delete cascade,
  mandi_id uuid not null references public.mandis(id) on delete cascade,
  grade text not null default 'A' check (grade in ('A', 'B', 'C')),
  threshold_price numeric(10,2) not null check (threshold_price > 0),
  direction text not null default 'above' check (direction in ('above', 'below')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_price_alerts_user
  on public.price_alerts (user_id, created_at desc);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles(id) on delete set null,
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created
  on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- 9. Decentralised Governance: Consensus Votes, Crop Demands & Gov Sync Logs
-- ---------------------------------------------------------------------------
create table if not exists public.report_votes (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.price_reports(id) on delete cascade,
  voter_id uuid not null references public.profiles(id) on delete cascade,
  vote text not null check (vote in ('up', 'down')),
  voter_weight numeric(4,2) not null,
  reason text,
  created_at timestamptz not null default now(),
  unique (report_id, voter_id)
);

create index if not exists idx_report_votes_report
  on public.report_votes (report_id);
create index if not exists idx_report_votes_voter
  on public.report_votes (voter_id, created_at desc);

create table if not exists public.crop_demands (
  id uuid primary key default gen_random_uuid(),
  trader_id uuid references public.profiles(id) on delete set null,
  mandi_id uuid not null references public.mandis(id) on delete cascade,
  crop_id uuid not null references public.crops(id) on delete cascade,
  grade text not null default 'A' check (grade in ('A', 'B', 'C')),
  needed_qty_q numeric(10,2) not null check (needed_qty_q > 0),
  urgency text not null default 'medium' check (urgency in ('low', 'medium', 'high')),
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_crop_demands_active
  on public.crop_demands (is_active, crop_id, mandi_id, updated_at desc);
create index if not exists idx_crop_demands_trader
  on public.crop_demands (trader_id, updated_at desc);

create table if not exists public.sync_logs (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'agmarknet',
  status text not null check (status in ('ok', 'error', 'skipped')),
  records_fetched integer not null default 0,
  records_upserted integer not null default 0,
  error_message text,
  triggered_by uuid references public.profiles(id) on delete set null,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists idx_sync_logs_started
  on public.sync_logs (started_at desc);

-- Keep RLS enabled on all tables for defense-in-depth against direct anon REST access
-- (our Express backend connects as the database owner via DATABASE_URL).
alter table public.profiles enable row level security;
alter table public.otp_codes enable row level security;
alter table public.crops enable row level security;
alter table public.mandis enable row level security;
alter table public.official_prices enable row level security;
alter table public.price_reports enable row level security;
alter table public.trader_offers enable row level security;
alter table public.trader_reports enable row level security;
alter table public.trader_inquiries enable row level security;
alter table public.trader_receipts enable row level security;
alter table public.trader_reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.price_alerts enable row level security;
alter table public.audit_logs enable row level security;
alter table public.report_votes enable row level security;
alter table public.crop_demands enable row level security;
alter table public.sync_logs enable row level security;
