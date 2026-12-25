-- KrishiMulya — Supabase PostgreSQL Schema
-- Run this script first in the Supabase SQL Editor, then run seed.sql.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. Profiles (linked 1:1 with Supabase auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null,
  phone text,
  role text not null default 'farmer' check (role in ('farmer', 'trader', 'admin')),
  district text default 'Kanpur Dehat, UP',
  lat double precision default 26.4070,
  lng double precision default 80.0256,
  trust_score integer not null default 60 check (trust_score between 0 and 100),
  language text not null default 'en' check (language in ('en', 'hi')),
  organization_name text,
  avatar_url text default '/assets/farmer-avatar.webp',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Automatically create a profile row when a user signs up via Supabase Auth.
-- Never allow self-registration as 'admin' via user metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text := coalesce(new.raw_user_meta_data->>'role', 'farmer');
  safe_role text := case when requested_role in ('farmer', 'trader') then requested_role else 'farmer' end;
begin
  insert into public.profiles (
    id,
    email,
    full_name,
    phone,
    role,
    district,
    organization_name
  ) values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(new.email, '@', 1)),
    nullif(new.raw_user_meta_data->>'phone', ''),
    safe_role,
    coalesce(nullif(new.raw_user_meta_data->>'district', ''), 'Kanpur Dehat, UP'),
    nullif(new.raw_user_meta_data->>'organization_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. Master Crops & Mandis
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
-- 3. Official Agmarknet Baseline Prices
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
-- 4. Community Price Reports (with Receipt Proof & Anomaly Detection)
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
-- 5. Trader / FPO Buying Offers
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

-- ---------------------------------------------------------------------------
-- 6. Notifications & Admin Audit Logs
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

-- ---------------------------------------------------------------------------
-- 7. Row Level Security (RLS)
-- Express API uses SUPABASE_SERVICE_ROLE_KEY (server-side only) and verifies
-- user JWT + role on every protected endpoint. Direct client access is locked down.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.crops enable row level security;
alter table public.mandis enable row level security;
alter table public.official_prices enable row level security;
alter table public.price_reports enable row level security;
alter table public.trader_offers enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "Public catalog crops" on public.crops;
create policy "Public catalog crops" on public.crops for select using (true);

drop policy if exists "Public catalog mandis" on public.mandis;
create policy "Public catalog mandis" on public.mandis for select using (true);

drop policy if exists "Authenticated read official prices" on public.official_prices;
create policy "Authenticated read official prices" on public.official_prices
  for select to authenticated using (true);

drop policy if exists "Read own profile" on public.profiles;
create policy "Read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists "Read own notifications" on public.notifications;
create policy "Read own notifications" on public.notifications
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Read verified reports or own" on public.price_reports;
create policy "Read verified reports or own" on public.price_reports
  for select to authenticated using (status = 'verified' or reporter_id = auth.uid());

drop policy if exists "Read active offers" on public.trader_offers;
create policy "Read active offers" on public.trader_offers
  for select to authenticated using (is_active = true or trader_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 8. Private Storage Bucket for Mandi Receipt Slips
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;
