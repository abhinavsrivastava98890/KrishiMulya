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
  role text not null default 'farmer' check (role in ('farmer', 'trader', 'admin')),
  district text default 'Kanpur Dehat, UP',
  lat double precision default 26.4070,
  lng double precision default 80.0256,
  trust_score integer not null default 60 check (trust_score between 0 and 100),
  language text not null default 'en' check (language in ('en', 'hi')),
  organization_name text,
  avatar_url text default 'https://res.cloudinary.com/u9srh0kb/image/upload/v1798306490/krishimulya/avatars/default-farmer.webp',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- If an older Supabase Auth-linked profiles table exists, detach it cleanly
-- from auth.users so standalone Phone OTP + DATABASE_URL auth works seamlessly.
alter table public.profiles add column if not exists password_hash text;
alter table public.profiles alter column id set default gen_random_uuid();
alter table public.profiles alter column email drop not null;
alter table public.profiles drop constraint if exists profiles_id_fkey;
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
  created_at timestamptz not null default now()
);

create index if not exists idx_price_reports_status
  on public.price_reports (status, created_at desc);
create index if not exists idx_price_reports_lookup
  on public.price_reports (mandi_id, crop_id, grade, status, created_at desc);
create index if not exists idx_price_reports_hash
  on public.price_reports (receipt_hash) where receipt_hash is not null;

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
-- 7. Notifications & Admin Audit Logs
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

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles(id) on delete set null,
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  reason text,
  created_at timestamptz not null default now()
);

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
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
