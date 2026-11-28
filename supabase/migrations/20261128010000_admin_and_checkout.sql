-- ============================================================================
-- Migration: Admin Role (RBAC), Realistic Checkout Fields & Order Status Tracking
-- Idempotent upgrade on top of 20261128000000_quickbite_schema.sql
-- ============================================================================

-- 1. Profiles role column + anti-self-promotion + is_admin() helper
alter table public.profiles
  add column if not exists role text not null default 'customer';

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('customer', 'admin'));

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

-- 2. Orders realistic checkout fields, status constraint & admin policies
alter table public.orders
  add column if not exists delivery_address text not null default '',
  add column if not exists order_notes text default '',
  add column if not exists payment_method text not null default 'Cash on Delivery';

alter table public.orders
  drop constraint if exists orders_status_check;

alter table public.orders
  add constraint orders_status_check
  check (status in ('confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'));

create index if not exists orders_status_created_at_idx
  on public.orders (status, created_at desc);

revoke all on table public.orders from anon;
grant select, insert, update on table public.orders to authenticated;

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

-- 3. Favorites admin visibility
drop policy if exists "Admins can view all favorites" on public.favorites;
create policy "Admins can view all favorites"
  on public.favorites
  for select
  to authenticated
  using (public.is_admin());
