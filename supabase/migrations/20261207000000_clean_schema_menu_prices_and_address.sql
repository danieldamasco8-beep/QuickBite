-- ============================================================================
-- Migration: Clean Normalized Schema, Live Admin Menu Pricing & Saved Address
-- Upgrades existing QuickBite database losslessly:
--   - Adds public.restaurants & public.menu_items (seeded with 6 kitchens / 25 dishes)
--   - Adds public.profiles.default_address & created_at (backfilled from latest order)
--   - Normalizes public.orders -> public.order_items (migrates orders.items jsonb & drops it)
--   - Migrates public.favorites from restaurant_name -> restaurant_id FK
--   - Enables Supabase Realtime on restaurants & menu_items for instant IRL price sync
-- ============================================================================
-- NOTE: Identical to supabase/schema.sql (fully idempotent).

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. PROFILES
alter table public.profiles
  add column if not exists role text not null default 'customer',
  add column if not exists default_address text not null default '',
  add column if not exists created_at timestamptz not null default timezone('utc', now());

update public.profiles
set
  email = coalesce(email, ''),
  full_name = coalesce(full_name, ''),
  avatar_url = coalesce(avatar_url, ''),
  default_address = coalesce(default_address, '');

alter table public.profiles
  alter column email set default '',
  alter column email set not null,
  alter column full_name set default '',
  alter column full_name set not null,
  alter column avatar_url set default '',
  alter column avatar_url set not null,
  alter column default_address set default '',
  alter column default_address set not null;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

drop function if exists public.set_profiles_updated_at();

grant usage on schema public to anon, authenticated;

insert into public.profiles (id, email, full_name, avatar_url, role, created_at, updated_at)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''),
  coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture', ''),
  case when lower(coalesce(u.email, '')) = 'danieldamasco8@gmail.com' then 'admin' else 'customer' end,
  coalesce(u.created_at, timezone('utc', now())),
  timezone('utc', now())
from auth.users as u
on conflict (id) do nothing;

-- 2. RESTAURANTS
create table if not exists public.restaurants (
  id text primary key,
  name text not null unique,
  category text not null check (category in ('pizza', 'burgers', 'sushi', 'salads', 'dessert')),
  cuisine text not null default '',
  rating numeric(2, 1) not null default 4.5 check (rating >= 0 and rating <= 5),
  delivery_time text not null default '20–30 min',
  delivery_fee numeric(10, 2) not null default 0 check (delivery_fee >= 0),
  cover_image text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists set_restaurants_updated_at on public.restaurants;
create trigger set_restaurants_updated_at
  before update on public.restaurants
  for each row
  execute function public.set_updated_at();

grant select on table public.restaurants to anon, authenticated;
grant insert, update, delete on table public.restaurants to authenticated;
alter table public.restaurants enable row level security;

drop policy if exists "Anyone can view restaurants" on public.restaurants;
create policy "Anyone can view restaurants"
  on public.restaurants for select to anon, authenticated using (true);

drop policy if exists "Admins can manage restaurants" on public.restaurants;
create policy "Admins can manage restaurants"
  on public.restaurants for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.restaurants (id, name, category, cuisine, rating, delivery_time, delivery_fee, cover_image, sort_order)
values
  ('nonnas-pizzeria',    'Nonna''s Pizzeria',  'pizza',   'Pizza · Italian',      4.8, '20–30 min', 59.00, 'assets/pizza/pizza-5.jpg',   1),
  ('burger-society',     'Burger Society',     'burgers', 'Burgers · American',   4.6, '15–25 min', 49.00, 'assets/burger/burger-5.jpg', 2),
  ('sakura-sushi-bar',   'Sakura Sushi Bar',   'sushi',   'Sushi · Japanese',     4.9, '25–35 min', 69.00, 'assets/sushi/sushi-5.jpg',   3),
  ('green-bowl-co',      'Green Bowl Co.',     'salads',  'Salads · Healthy',     4.5, '15–20 min', 49.00, 'assets/salad/salad-3.jpg',   4),
  ('sweet-tooth-bakery', 'Sweet Tooth Bakery', 'dessert', 'Dessert · Bakery',     4.7, '20–30 min', 59.00, 'assets/sweets/sweets-3.jpg', 5),
  ('slice-corner',       'Slice Corner',       'pizza',   'Pizza · By the slice', 4.4, '10–20 min',  0.00, 'assets/pizza/pizza-4.jpg',   6)
on conflict (id) do nothing;

-- 3. MENU ITEMS
create table if not exists public.menu_items (
  id text primary key,
  restaurant_id text not null references public.restaurants (id) on delete cascade,
  name text not null,
  description text not null default '',
  price numeric(10, 2) not null check (price >= 0),
  default_price numeric(10, 2) not null check (default_price >= 0),
  image_url text not null default '',
  is_available boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists menu_items_restaurant_id_idx
  on public.menu_items (restaurant_id, sort_order);

drop trigger if exists set_menu_items_updated_at on public.menu_items;
create trigger set_menu_items_updated_at
  before update on public.menu_items
  for each row
  execute function public.set_updated_at();

grant select on table public.menu_items to anon, authenticated;
grant insert, update, delete on table public.menu_items to authenticated;
alter table public.menu_items enable row level security;

drop policy if exists "Anyone can view menu items" on public.menu_items;
create policy "Anyone can view menu items"
  on public.menu_items for select to anon, authenticated using (true);

drop policy if exists "Admins can manage menu items" on public.menu_items;
create policy "Admins can manage menu items"
  on public.menu_items for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.menu_items (id, restaurant_id, name, description, price, default_price, image_url, sort_order)
values
  ('np-1', 'nonnas-pizzeria',    'Pepperoni & Burrata Pesto Pie', 'Wood-fired crust, creamy burrata, basil pesto & crisp pepperoni',         745.00, 745.00, 'assets/pizza/pizza-5.jpg',   1),
  ('np-2', 'nonnas-pizzeria',    'Artisan Margherita Pie',        'San Marzano tomato, melted mozzarella & fresh basil leaves',              580.00, 580.00, 'assets/pizza/pizza-3.jpg',   2),
  ('np-3', 'nonnas-pizzeria',    'Cheesy BBQ Chicken Pizza',      'Smoky glazed chicken, red onion & three-cheese blend',                    695.00, 695.00, 'assets/pizza/pizza-2.jpg',   3),
  ('bs-1', 'burger-society',     'Classic Cheeseburger',          'Flame-seared beef patty, aged cheddar, crisp lettuce & house sauce',      310.00, 310.00, 'assets/burger/burger-5.jpg', 4),
  ('bs-2', 'burger-society',     'Crispy Chicken Burger',         'Golden buttermilk chicken breast, slaw & tangy mayo on brioche',          285.00, 285.00, 'assets/burger/burger-1.jpg', 5),
  ('bs-3', 'burger-society',     'Double Bacon Queso Stack',      'Double smash beef, smoky bacon strips & melted queso drizzle',            415.00, 415.00, 'assets/burger/burger-2.jpg', 6),
  ('bs-4', 'burger-society',     'Caramelized Onion Cheese Melt', 'Smashed patty drenched in warm cheddar sauce & sweet onions',             355.00, 355.00, 'assets/burger/burger-3.jpg', 7),
  ('bs-5', 'burger-society',     'Loaded Smokehouse Burger',      'Stacked double beef, cheddar, charred red onion & smoky BBQ glaze',       385.00, 385.00, 'assets/burger/burger-4.jpg', 8),
  ('ss-1', 'sakura-sushi-bar',   'Spicy Dragon Roll',             'Shrimp tempura, avocado, spicy mayo drizzle & crisp tobiko',              420.00, 420.00, 'assets/sushi/sushi-1.jpg',   9),
  ('ss-2', 'sakura-sushi-bar',   'Crispy Ebi Tempura Roll',       'Golden prawn tempura roll with toasted sesame & soy glaze',               380.00, 380.00, 'assets/sushi/sushi-2.jpg',  10),
  ('ss-3', 'sakura-sushi-bar',   'Chef''s Glazed Maki Boat',      'Twelve-piece signature rolls with sweet unagi glaze & ginger',            850.00, 850.00, 'assets/sushi/sushi-3.jpg',  11),
  ('ss-4', 'sakura-sushi-bar',   'Elegant Salmon Platter',        'Fresh Atlantic salmon nigiri, sashimi & hand-rolled maki box',            740.00, 740.00, 'assets/sushi/sushi-4.jpg',  12),
  ('ss-5', 'sakura-sushi-bar',   'Salmon Nigiri & Maki Duo',      'Glossy hand-pressed salmon nigiri paired with avocado maki',              520.00, 520.00, 'assets/sushi/sushi-5.jpg',  13),
  ('gb-1', 'green-bowl-co',      'Bacon & Egg Keto Bowl',         'Smoky bacon, soft-boiled eggs, greens & creamy herb dressing',            395.00, 395.00, 'assets/salad/salad-1.jpg',  14),
  ('gb-2', 'green-bowl-co',      'Classic Chicken Caesar',        'Baby romaine, shaved parmesan, herb croutons & Caesar dressing',          355.00, 355.00, 'assets/salad/salad-2.jpg',  15),
  ('gb-3', 'green-bowl-co',      'Protein Harvest Bowl',          'Grilled chicken, jammy egg, sweet corn, tomatoes & crisp greens',         445.00, 445.00, 'assets/salad/salad-3.jpg',  16),
  ('gb-4', 'green-bowl-co',      'Rainbow Garden Crunch',         'Bell peppers, cucumber, cherry tomatoes & lemon vinaigrette',             320.00, 320.00, 'assets/salad/salad-4.jpg',  17),
  ('st-1', 'sweet-tooth-bakery', 'Triple Chocolate Mousse Cup',   'Layered Belgian chocolate mousse, sponge & cocoa shavings',               225.00, 225.00, 'assets/sweets/sweets-1.jpg',18),
  ('st-2', 'sweet-tooth-bakery', 'Double Fudge Brownie Plate',    'Warm dark fudge brownies with whipped cream & fresh strawberries',        245.00, 245.00, 'assets/sweets/sweets-2.jpg',19),
  ('st-3', 'sweet-tooth-bakery', 'Fudge Brownie Sundae',          'Warm chocolate brownie topped with vanilla ice cream & berries',          295.00, 295.00, 'assets/sweets/sweets-3.jpg',20),
  ('st-4', 'sweet-tooth-bakery', 'Molten Berry Lava Cake',        'Warm dark chocolate cake with liquid ganache & fresh berries',            335.00, 335.00, 'assets/sweets/sweets-4.jpg',21),
  ('st-5', 'sweet-tooth-bakery', 'Caramel Flan de Queso',         'Silky baked cream-cheese custard glazed in golden caramel',               195.00, 195.00, 'assets/sweets/sweets-5.jpg',22),
  ('sc-1', 'slice-corner',       'Golden Classic Cheese Slice',   'Bubbly oven-baked mozzarella over tangy marinara',                        135.00, 135.00, 'assets/pizza/pizza-1.jpg',  23),
  ('sc-2', 'slice-corner',       'NY Pepperoni Slice',            'Crisp foldable crust with charred cup pepperoni & mozzarella',            160.00, 160.00, 'assets/pizza/pizza-4.jpg',  24),
  ('sc-3', 'slice-corner',       'Supreme Cheese-Pull Slice',     'Loaded artisan slice with melted provolone, herbs & veggies',             185.00, 185.00, 'assets/pizza/pizza-6.jpg',  25)
on conflict (id) do nothing;

-- 4. CLEAN ORDERS + NORMALIZE ORDER_ITEMS
alter table public.orders
  add column if not exists delivery_address text not null default '',
  add column if not exists order_notes text not null default '',
  add column if not exists payment_method text not null default 'Cash on Delivery',
  add column if not exists updated_at timestamptz not null default timezone('utc', now());

update public.orders
set
  delivery_address = coalesce(delivery_address, ''),
  order_notes = coalesce(order_notes, ''),
  payment_method = case
    when payment_method in ('Cash on Delivery', 'GCash', 'Card') then payment_method
    else 'Cash on Delivery'
  end;

alter table public.orders
  alter column delivery_address set default '',
  alter column delivery_address set not null,
  alter column order_notes set default '',
  alter column order_notes set not null,
  alter column payment_method set default 'Cash on Delivery',
  alter column payment_method set not null;

alter table public.orders drop constraint if exists orders_user_id_fkey;
alter table public.orders
  add constraint orders_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete cascade;

alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in ('Cash on Delivery', 'GCash', 'Card'));

drop trigger if exists set_orders_updated_at on public.orders;
create trigger set_orders_updated_at
  before update on public.orders
  for each row
  execute function public.set_updated_at();

update public.profiles p
set
  default_address = latest.delivery_address,
  updated_at = timezone('utc', now())
from (
  select distinct on (user_id)
    user_id,
    trim(delivery_address) as delivery_address
  from public.orders
  where trim(coalesce(delivery_address, '')) <> ''
  order by user_id, created_at desc
) as latest
where p.id = latest.user_id
  and trim(coalesce(p.default_address, '')) = '';

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  menu_item_id text references public.menu_items (id) on delete set null,
  restaurant_id text references public.restaurants (id) on delete set null,
  item_name text not null,
  restaurant_name text not null default '',
  category text not null default 'other',
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(10, 2) generated always as (round(unit_price * quantity, 2)) stored,
  image_url text not null default ''
);

create index if not exists order_items_order_id_idx on public.order_items (order_id);
create index if not exists order_items_menu_item_id_idx on public.order_items (menu_item_id);

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'orders' and column_name = 'items'
  ) then
    insert into public.order_items (
      order_id, menu_item_id, restaurant_id, item_name, restaurant_name, category, unit_price, quantity, image_url
    )
    select
      o.id,
      mi.id,
      coalesce(r.id, mi.restaurant_id),
      coalesce(nullif(trim(elem ->> 'name'), ''), mi.name, 'Item'),
      coalesce(nullif(trim(elem ->> 'restaurant_name'), ''), r.name, ''),
      coalesce(nullif(trim(elem ->> 'category'), ''), r.category, 'other'),
      greatest(coalesce(nullif(elem ->> 'price', '')::numeric, mi.price, 0), 0),
      greatest(coalesce(nullif(elem ->> 'qty', '')::integer, 1), 1),
      coalesce(nullif(trim(elem ->> 'image'), ''), mi.image_url, '')
    from public.orders as o
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(o.items) = 'array' then o.items else '[]'::jsonb end
    ) as elem
    left join public.menu_items as mi on mi.id = elem ->> 'item_id'
    left join public.restaurants as r
      on r.id = elem ->> 'restaurant_id'
      or lower(r.name) = lower(coalesce(elem ->> 'restaurant_name', ''))
    where not exists (select 1 from public.order_items as oi where oi.order_id = o.id);

    alter table public.orders drop column items;
  end if;
end $$;

revoke all on table public.order_items from anon;
grant select, insert on table public.order_items to authenticated;
alter table public.order_items enable row level security;

drop policy if exists "Users can view their own order items" on public.order_items;
create policy "Users can view their own order items"
  on public.order_items for select to authenticated
  using (exists (select 1 from public.orders as o where o.id = order_id and o.user_id = auth.uid()));

drop policy if exists "Admins can view all order items" on public.order_items;
create policy "Admins can view all order items"
  on public.order_items for select to authenticated
  using (public.is_admin());

drop policy if exists "Users can insert items for their own confirmed orders" on public.order_items;
create policy "Users can insert items for their own confirmed orders"
  on public.order_items for insert to authenticated
  with check (
    exists (
      select 1 from public.orders as o
      where o.id = order_id and o.user_id = auth.uid() and o.status = 'confirmed'
    )
  );

-- 5. CLEAN FAVORITES (restaurant_name -> restaurant_id FK)
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'favorites' and column_name = 'restaurant_name'
  ) then
    alter table public.favorites add column if not exists restaurant_id text;

    update public.favorites as f
    set restaurant_id = r.id
    from public.restaurants as r
    where f.restaurant_id is null
      and lower(trim(f.restaurant_name)) = lower(trim(r.name));

    delete from public.favorites where restaurant_id is null;

    delete from public.favorites a
    using public.favorites b
    where a.ctid < b.ctid
      and a.user_id = b.user_id
      and a.restaurant_id = b.restaurant_id;

    alter table public.favorites drop constraint if exists favorites_pkey;
    alter table public.favorites drop column restaurant_name;
  end if;
end $$;

alter table public.favorites alter column restaurant_id set not null;
alter table public.favorites drop constraint if exists favorites_user_id_fkey;
alter table public.favorites
  add constraint favorites_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete cascade;

alter table public.favorites drop constraint if exists favorites_restaurant_id_fkey;
alter table public.favorites
  add constraint favorites_restaurant_id_fkey
  foreign key (restaurant_id) references public.restaurants (id) on delete cascade;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.favorites'::regclass and contype = 'p'
  ) then
    alter table public.favorites add primary key (user_id, restaurant_id);
  end if;
end $$;

-- 6. REALTIME
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.restaurants;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.menu_items;
    exception when duplicate_object then null;
    end;
  end if;
end $$;
