-- Twale initial backend schema
-- Run only after the Twale Supabase project is ACTIVE.
-- Privileged roles (driver/admin) must be assigned by trusted server-side tooling
-- in auth.users.raw_app_meta_data; never trust user-editable user_metadata.

create extension if not exists pgcrypto;

create type public.account_role as enum ('customer', 'driver', 'admin');
create type public.delivery_status as enum (
  'requested', 'assigned', 'accepted', 'picked_up', 'in_transit',
  'delivered', 'cancelled'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  role public.account_role not null default 'customer',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.saved_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  address text not null,
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now()
);

create table public.pricing_settings (
  id boolean primary key default true check (id),
  price_per_km numeric(12,2) not null default 1000 check (price_per_km >= 0),
  minimum_fare numeric(12,2) not null default 900 check (minimum_fare >= 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  updated_at timestamptz not null default now()
);
insert into public.pricing_settings (id) values (true) on conflict (id) do nothing;

create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  tracking_code text not null unique default ('TW-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  customer_id uuid not null references auth.users(id),
  driver_id uuid references auth.users(id),
  pickup_address text not null,
  pickup_latitude double precision,
  pickup_longitude double precision,
  dropoff_address text not null,
  dropoff_latitude double precision,
  dropoff_longitude double precision,
  route_distance_km numeric(10,2),
  price_per_km numeric(12,2) not null,
  fare_amount numeric(12,2) not null,
  status public.delivery_status not null default 'requested',
  customer_note text,
  requested_at timestamptz not null default now(),
  assigned_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  updated_at timestamptz not null default now()
);
create index deliveries_customer_created_idx on public.deliveries(customer_id, requested_at desc);
create index deliveries_driver_status_idx on public.deliveries(driver_id, status);

create table public.wallet_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance numeric(14,2) not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  delivery_id uuid references public.deliveries(id),
  type text not null check (type in ('demo_credit', 'delivery_debit', 'refund', 'adjustment')),
  amount numeric(14,2) not null check (amount > 0),
  reference text unique,
  description text,
  created_at timestamptz not null default now()
);
create index wallet_transactions_user_created_idx on public.wallet_transactions(user_id, created_at desc);

create table public.driver_locations (
  driver_id uuid primary key references auth.users(id) on delete cascade,
  latitude double precision not null,
  longitude double precision not null,
  heading double precision,
  recorded_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.saved_addresses enable row level security;
alter table public.pricing_settings enable row level security;
alter table public.deliveries enable row level security;
alter table public.wallet_accounts enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.driver_locations enable row level security;

-- Profiles: customers can create/read/update their own non-privileged profile.
create policy "profiles read own or admin" on public.profiles
for select to authenticated
using (id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "customers create own profile" on public.profiles
for insert to authenticated
with check (id = (select auth.uid()) and role = 'customer');
create policy "profiles update own or admin" on public.profiles
for update to authenticated
using (id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check (
  (id = (select auth.uid()) and role = 'customer')
  or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

create policy "addresses own or admin" on public.saved_addresses
for all to authenticated
using (user_id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check (user_id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "pricing readable by signed in users" on public.pricing_settings
for select to authenticated using (true);
create policy "admin manages pricing" on public.pricing_settings
for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "delivery customer driver admin read" on public.deliveries
for select to authenticated
using (
  customer_id = (select auth.uid())
  or driver_id = (select auth.uid())
  or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);
create policy "customer creates own delivery" on public.deliveries
for insert to authenticated
with check (
  customer_id = (select auth.uid())
  and driver_id is null
  and status = 'requested'
);
create policy "assigned driver updates delivery" on public.deliveries
for update to authenticated
using (
  driver_id = (select auth.uid())
  or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
)
with check (
  driver_id = (select auth.uid())
  or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

create policy "wallet owner or admin read" on public.wallet_accounts
for select to authenticated
using (user_id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "wallet transactions owner or admin read" on public.wallet_transactions
for select to authenticated
using (user_id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "driver and admin location read" on public.driver_locations
for select to authenticated
using (
  driver_id = (select auth.uid())
  or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  or exists (
    select 1 from public.deliveries d
    where d.driver_id = driver_locations.driver_id
      and d.customer_id = (select auth.uid())
      and d.status in ('assigned', 'accepted', 'picked_up', 'in_transit')
  )
);
create policy "driver updates own location" on public.driver_locations
for insert to authenticated
with check (driver_id = (select auth.uid()) and (auth.jwt() -> 'app_metadata' ->> 'role') = 'driver');
create policy "driver edits own location" on public.driver_locations
for update to authenticated
using (driver_id = (select auth.uid()) and (auth.jwt() -> 'app_metadata' ->> 'role') = 'driver')
with check (driver_id = (select auth.uid()) and (auth.jwt() -> 'app_metadata' ->> 'role') = 'driver');

-- Expose only tables that have explicit RLS policies.
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.saved_addresses to authenticated;
grant select, update on public.pricing_settings to authenticated;
-- Delivery creation and privileged status changes are performed by trusted Edge
-- Functions after validating the route and calculating the fare server-side.
-- Clients cannot submit their own distance/fare or reassign drivers.
revoke insert, update on public.deliveries from authenticated;
grant select on public.deliveries to authenticated;
grant update (status, picked_up_at, delivered_at, updated_at) on public.deliveries to authenticated;
-- Wallet balance changes and transaction inserts are server-only.
grant select on public.wallet_accounts, public.wallet_transactions to authenticated;
grant select, insert, update on public.driver_locations to authenticated;
