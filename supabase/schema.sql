-- ============================================================================
-- QuickBite — Supabase Database Schema (Full RBAC + Checkout + Order Tracking)
-- Tables: public.profiles, public.orders, public.favorites
-- Idempotent: safe to re-run in the Supabase SQL Editor or via CLI migrations.
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. PROFILES (with customer/admin role)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  role text not null default 'customer',
  updated_at timestamptz not null default timezone('utc', now())
);

-- Ensure role column and constraint exist if upgrading from an earlier schema
alter table public.profiles
  add column if not exists role text not null default 'customer';

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('customer', 'admin'));

-- Security-definer helpers (avoid RLS recursion and lock down role checks)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role
  from public.profiles
  where id = auth.uid();
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_role() to authenticated;

revoke all on table public.profiles from anon;
grant usage on schema public to authenticated;
grant select, insert, update on table public.profiles to authenticated;

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Admins can view all profiles"
  on public.profiles
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id and role = 'customer');

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = public.current_user_role()
  );

-- Auto-update updated_at on profile modifications
create or replace function public.set_profiles_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_profiles_updated_at();

-- Auto-create a profile row on first Google OAuth login (promotes designated owner admin)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, role, updated_at)
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    ),
    coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      new.raw_user_meta_data ->> 'picture',
      ''
    ),
    case
      when lower(coalesce(new.email, '')) = 'danieldamasco8@gmail.com' then 'admin'
      else 'customer'
    end,
    timezone('utc', now())
  )
  on conflict (id) do update
  set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    avatar_url = coalesce(nullif(excluded.avatar_url, ''), public.profiles.avatar_url),
    role = case
      when lower(coalesce(excluded.email, '')) = 'danieldamasco8@gmail.com' then 'admin'
      else public.profiles.role
    end,
    updated_at = timezone('utc', now());

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- ============================================================================
-- 2. ORDERS (realistic checkout fields + status workflow)
-- ============================================================================
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  item_count integer not null default 0 check (item_count >= 0),
  subtotal numeric(10, 2) not null default 0 check (subtotal >= 0),
  delivery_fee numeric(10, 2) not null default 0 check (delivery_fee >= 0),
  total numeric(10, 2) not null default 0 check (total >= 0),
  free_gift boolean not null default false,
  delivery_address text not null default '',
  order_notes text default '',
  payment_method text not null default 'Cash on Delivery',
  status text not null default 'confirmed',
  created_at timestamptz not null default timezone('utc', now())
);

-- Ensure realistic checkout columns and status constraint exist on existing tables
alter table public.orders
  add column if not exists delivery_address text not null default '',
  add column if not exists order_notes text default '',
  add column if not exists payment_method text not null default 'Cash on Delivery';

alter table public.orders
  drop constraint if exists orders_status_check;

alter table public.orders
  add constraint orders_status_check
  check (status in ('confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'));

create index if not exists orders_user_id_created_at_idx
  on public.orders (user_id, created_at desc);

create index if not exists orders_status_created_at_idx
  on public.orders (status, created_at desc);

revoke all on table public.orders from anon;
grant select, insert, update, delete on table public.orders to authenticated;

alter table public.orders enable row level security;

drop policy if exists "Users can view their own orders" on public.orders;
create policy "Users can view their own orders"
  on public.orders
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Admins can view all orders" on public.orders;
create policy "Admins can view all orders"
  on public.orders
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Users can insert their own orders" on public.orders;
create policy "Users can insert their own orders"
  on public.orders
  for insert
  to authenticated
  with check (auth.uid() = user_id and status = 'confirmed');

drop policy if exists "Admins can update all orders" on public.orders;
create policy "Admins can update all orders"
  on public.orders
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Users can cancel their own confirmed orders" on public.orders;
create policy "Users can cancel their own confirmed orders"
  on public.orders
  for update
  to authenticated
  using (auth.uid() = user_id and status = 'confirmed')
  with check (auth.uid() = user_id and status = 'cancelled');

drop policy if exists "Users can delete their own cancelled orders" on public.orders;
create policy "Users can delete their own cancelled orders"
  on public.orders
  for delete
  to authenticated
  using (auth.uid() = user_id and status = 'cancelled');

drop policy if exists "Admins can delete cancelled orders" on public.orders;
create policy "Admins can delete cancelled orders"
  on public.orders
  for delete
  to authenticated
  using (public.is_admin() and status = 'cancelled');

-- ============================================================================
-- 3. FAVORITES
-- ============================================================================
create table if not exists public.favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  restaurant_name text not null,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, restaurant_name)
);

revoke all on table public.favorites from anon;
grant select, insert, delete on table public.favorites to authenticated;

alter table public.favorites enable row level security;

drop policy if exists "Users can view their own favorites" on public.favorites;
create policy "Users can view their own favorites"
  on public.favorites
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Admins can view all favorites" on public.favorites;
create policy "Admins can view all favorites"
  on public.favorites
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Users can insert their own favorites" on public.favorites;
create policy "Users can insert their own favorites"
  on public.favorites
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own favorites" on public.favorites;
create policy "Users can delete their own favorites"
  on public.favorites
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 4. BACKFILL EXISTING AUTH USERS INTO PROFILES & PROMOTE OWNER ADMIN
-- ============================================================================
insert into public.profiles (id, email, full_name, avatar_url, role, updated_at)
select
  u.id,
  u.email,
  coalesce(
    u.raw_user_meta_data ->> 'full_name',
    u.raw_user_meta_data ->> 'name',
    ''
  ),
  coalesce(
    u.raw_user_meta_data ->> 'avatar_url',
    u.raw_user_meta_data ->> 'picture',
    ''
  ),
  case
    when lower(coalesce(u.email, '')) = 'danieldamasco8@gmail.com' then 'admin'
    else 'customer'
  end,
  timezone('utc', now())
from auth.users as u
on conflict (id) do nothing;

update public.profiles
set role = 'admin', updated_at = timezone('utc', now())
where lower(email) = 'danieldamasco8@gmail.com';
