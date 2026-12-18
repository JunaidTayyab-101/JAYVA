-- JAYVA marketplace schema — run this first in Supabase SQL Editor, then seed.sql.
-- Safe to re-run (idempotent where practical).

create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text,
  phone text,
  city text,
  role text not null default 'customer' check (role in ('customer', 'seller', 'admin')),
  created_at timestamptz not null default now()
);

-- Existing databases: allow the seller role (buyer + seller + admin).
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('customer', 'seller', 'admin'));

-- Linked accounts (same email, buyer + seller): the buyer account and the
-- seller account stay SEPARATE records (buyer orders/wishlist vs shop/
-- listings/payouts), but they hang off ONE auth identity, so a single
-- sign-in opens both sides and role switching never asks for the password
-- again. `role` keeps the primary role (admin stays exclusive); the flags
-- record which sides exist:
--   is_buyer  = this identity has a buyer account
--   is_seller = this identity has a seller account (a shop row)
-- A buyer who opens a shop with the same email gets is_seller = true
-- (server sets it in POST /api/seller/register); a seller who creates a
-- buyer account gets is_buyer = true. Gates check role OR the flag, and
-- shop ownership still scopes every seller query to that one shop.
alter table public.profiles add column if not exists is_buyer boolean not null default false;
alter table public.profiles add column if not exists is_seller boolean not null default false;
update public.profiles set is_buyer = true where role = 'customer' and not is_buyer;
update public.profiles set is_seller = true where role = 'seller' and not is_seller;

create table if not exists public.categories (
  slug text primary key,
  name text not null,
  tagline text,
  image text,
  sort_order int not null default 0
);

-- Ek seller ki ek waqt mein ek hi active (pending/approved) shop hoti hai;
-- suspended ya Admin-deleted shop ke baad wahi seller dobara nayi shop bana
-- sakta hai (neeche partial unique index ye enforce karta hai).
-- A seller runs their own shop themselves; Admin approves /
-- suspends shops and sets the minimum promoted percent. Buyers only read approved shops.
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete set null,
  slug text not null unique,
  name text not null,
  owner_name text,
  email text,
  phone text,
  city text,
  category text,
  custom_category text,
  description text,
  logo_url text,
  banner_url text,
  rating numeric(2,1) not null default 0,
  reviews int not null default 0,
  followers int not null default 0,
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended', 'deleted')),
  verified boolean not null default false,
  vacation_mode boolean not null default false,
  delivery_policy text,
  returns_policy text,
  payout_method jsonb,
  created_at timestamptz not null default now()
);

alter table public.shops add column if not exists custom_category text;
-- Existing DBs: allow Admin-deleted account tombstones + forfeited payouts.
alter table public.shops drop constraint if exists shops_status_check;
alter table public.shops add constraint shops_status_check
  check (status in ('pending', 'approved', 'suspended', 'deleted'));
alter table public.shops drop constraint if exists shops_owner_id_key;
create unique index if not exists shops_one_active_per_owner
  on public.shops (owner_id)
  where owner_id is not null and status in ('pending', 'approved');

create table if not exists public.products (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  brand text not null,
  category_slug text not null references public.categories (slug),
  custom_category text,
  price int not null check (price >= 0),
  old_price int check (old_price is null or old_price >= 0),
  rating numeric(2,1) not null default 0,
  reviews int not null default 0,
  stock int not null default 0 check (stock >= 0),
  unlimited_orders boolean not null default false,
  image text,
  gallery jsonb not null default '[]'::jsonb,
  featured boolean not null default false,
  trending boolean not null default false,
  deal boolean not null default false,
  -- Seller-chosen promoted percent (eBay-style): platform minimum is in
  -- settings.minPromoPercent (default 3); higher percent ranks higher and
  -- is deducted from the sale price when the product sells.
  promo_percent numeric(5,2) not null default 3 check (promo_percent >= 0 and promo_percent <= 100),
  description text,
  specs jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  shop_id uuid references public.shops (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.products add column if not exists custom_category text;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  customer jsonb not null,
  status text not null default 'Pending' check (status in ('Pending', 'Confirmed', 'On the way', 'Delivered', 'Cancelled')),
  subtotal int not null,
  delivery int not null default 0,
  total int not null,
  estimated_delivery_days int,
  customer_message text,
  payment text not null default 'Cash on delivery',
  payment_status text not null default 'Pending' check (payment_status in ('Paid','Pending','Refunded')),
  stock_restored boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  product_slug text not null,
  name text not null,
  image text,
  price int not null,
  qty int not null check (qty >= 1)
);

alter table public.order_items add column if not exists image text;
alter table public.products add column if not exists promo_percent numeric(5,2) not null default 3
  check (promo_percent >= 0 and promo_percent <= 100);
-- Snapshot of the percent at sale time, so earnings katauti never changes later.
alter table public.order_items add column if not exists promo_percent numeric(5,2) not null default 3;
alter table public.products add column if not exists shop_id uuid references public.shops (id) on delete set null;
-- Order items snapshot their shop so seller orders/earnings survive product edits.
alter table public.order_items add column if not exists shop_id uuid references public.shops (id) on delete set null;
alter table public.order_items add column if not exists shop_slug text;
alter table public.order_items add column if not exists shop_name text;
alter table public.order_items add column if not exists item_status text not null default 'Pending'
  check (item_status in ('Pending', 'Confirmed', 'On the way', 'Delivered', 'Cancelled'));

create table if not exists public.wishlist (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_slug text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, product_slug)
);

create table if not exists public.newsletter_subscribers (
  email text primary key,
  created_at timestamptz not null default now()
);

-- Sale money platform ke paas aata hai; platform apna percent kaat kar baqi
-- seller ko payout deta hai. Ek payout kai delivered orders ko cover kar
-- sakta hai (order_numbers), due_date Admin ke payout schedule se banti hai.
create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  reference text not null unique,
  amount int not null check (amount >= 0), -- seller ko diya gaya net amount
  gross int check (gross is null or gross >= 0),
  commission int check (commission is null or commission >= 0),
  method text not null default 'Bank transfer',
  status text not null default 'Pending' check (status in ('Pending', 'Paid', 'Forfeited')),
  order_numbers jsonb not null default '[]'::jsonb,
  due_date timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.payouts add column if not exists gross int;
alter table public.payouts add column if not exists commission int;
alter table public.payouts add column if not exists order_numbers jsonb not null default '[]'::jsonb;
alter table public.payouts add column if not exists due_date timestamptz;
alter table public.payouts add column if not exists paid_at timestamptz;
alter table public.orders add column if not exists delivered_at timestamptz;
alter table public.order_items add column if not exists delivered_at timestamptz;

create table if not exists public.settings (
  key text primary key,
  value jsonb not null
);

-- Admin-only merchant/payment account. Kept separate from public settings so
-- the IBAN/account number can never be read by buyers or sellers. Saving
-- these details does not connect a gateway; card checkout stays in test mode
-- until the merchant gateway is connected.
create table if not exists public.admin_payment_method (
  id boolean primary key default true check (id),
  account_title text not null default '',
  bank_name text not null default '',
  iban_or_account_number text not null default '',
  merchant_id text not null default '',
  updated_at timestamptz not null default now()
);

-- Anonymous visitor tracking: sirf page path + time (+ shop/product slug
-- jab shop ya product page ho), koi personal data nahi (no IP, no user
-- id, no cookies). Admin + seller per-shop counts yahan se aate hain.
create table if not exists public.visits (
  id bigint generated always as identity primary key,
  path text not null check (char_length(path) <= 200),
  shop_slug text,
  product_slug text,
  created_at timestamptz not null default now()
);
alter table public.visits add column if not exists shop_slug text;
alter table public.visits add column if not exists product_slug text;
create index if not exists visits_created_at_idx on public.visits (created_at desc);
create index if not exists visits_shop_slug_idx on public.visits (shop_slug, created_at desc);
create index if not exists visits_product_slug_idx on public.visits (product_slug, created_at desc);

-- ---------- Admin helper (SECURITY DEFINER avoids profiles RLS recursion) ----------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Main Admin (Juanid): protected forever. Only the Main Admin can make or
-- remove other Admins or delete accounts; nobody can delete or demote the
-- Main Admin. Enforced by RLS policies + triggers below, not just the UI.
create or replace function public.is_main_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
      and lower(email) = 'myjaanjunaidtayyab756@gmail.com'
  );
$$;

-- Seller helpers (SECURITY DEFINER avoids RLS recursion).
create or replace function public.my_shop_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.shops
  where owner_id = auth.uid()
  order by (status = 'suspended'), created_at desc
  limit 1;
$$;

create or replace function public.is_seller()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.my_shop_id() is not null;
$$;

create or replace function public.shop_status(p_shop_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select status from public.shops where id = p_shop_id;
$$;

-- ---------- Auto-create profile on signup ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Buyer and seller accounts are separate records on one identity: signup
  -- sets the first side (seller registration role=seller; buyer
  -- registration role=customer); the other side is added later with the
  -- same email via the is_buyer / is_seller flags, never by converting.
  insert into public.profiles (id, email, name, role, is_buyer, is_seller)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    case when new.raw_user_meta_data ->> 'role' = 'seller' then 'seller' else 'customer' end,
    coalesce(new.raw_user_meta_data ->> 'role', 'customer') <> 'seller',
    coalesce(new.raw_user_meta_data ->> 'role', 'customer') = 'seller'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.wishlist enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.settings enable row level security;
alter table public.admin_payment_method enable row level security;
alter table public.shops enable row level security;
alter table public.payouts enable row level security;
alter table public.visits enable row level security;

-- Public read for catalog/settings; writes admin-only.
drop policy if exists "categories public read" on public.categories;
create policy "categories public read" on public.categories for select using (true);
drop policy if exists "categories admin write" on public.categories;
create policy "categories admin write" on public.categories for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "products public read" on public.products;
create policy "products public read" on public.products for select using (
  public.is_admin()
  or shop_id = public.my_shop_id()
  or (
    active
    and (
      shop_id is null
      or exists (
        select 1 from public.shops s
        where s.id = shop_id and s.status = 'approved' and not s.vacation_mode
      )
    )
  )
);
drop policy if exists "products admin write" on public.products;
create policy "products admin write" on public.products for all using (public.is_admin()) with check (public.is_admin());
-- A seller writes ONLY their own shop's products — never another seller's.
-- No listing before Admin approval: insert requires an approved shop.
drop policy if exists "products seller insert" on public.products;
create policy "products seller insert" on public.products for insert
  with check (
    shop_id is not null
    and shop_id = public.my_shop_id()
    and public.shop_status(shop_id) = 'approved'
  );
drop policy if exists "products seller update" on public.products;
create policy "products seller update" on public.products for update
  using (shop_id = public.my_shop_id())
  with check (shop_id = public.my_shop_id());
drop policy if exists "products seller delete" on public.products;
create policy "products seller delete" on public.products for delete
  using (shop_id = public.my_shop_id());


drop policy if exists "settings public read" on public.settings;
create policy "settings public read" on public.settings for select using (true);
drop policy if exists "settings admin write" on public.settings;
create policy "settings admin write" on public.settings for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin payment method admin only" on public.admin_payment_method;
create policy "admin payment method admin only" on public.admin_payment_method
  for all using (public.is_admin()) with check (public.is_admin());

-- Shops: buyers read approved shops; a seller reads/creates/edits only their
-- own shop and can never change its status (Admin approves/suspends).
drop policy if exists "shops public read" on public.shops;
create policy "shops public read" on public.shops for select using (
  status = 'approved' or owner_id = auth.uid() or public.is_admin()
);
drop policy if exists "shops seller insert" on public.shops;
create policy "shops seller insert" on public.shops for insert to authenticated
  with check (
    owner_id = auth.uid()
    and status = 'pending'
    and not verified
    and not vacation_mode
    and rating = 0 and reviews = 0 and followers = 0
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('customer', 'seller'))
    -- Suspended shop ke baad nayi shop allowed; active shop ho to dusri nahi.
    and not exists (
      select 1 from public.shops s
      where s.owner_id = auth.uid() and s.status <> 'suspended'
    )
  );
drop policy if exists "shops seller update" on public.shops;
create policy "shops seller update" on public.shops for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and status = public.shop_status(id));
drop policy if exists "shops admin write" on public.shops;
create policy "shops admin write" on public.shops for all
  using (public.is_admin()) with check (public.is_admin());

-- Promoted percent minimum: enforced in the database too, so no client can
-- list below the Admin-set minimum (settings.minPromoPercent, default 3).
create or replace function public.enforce_promo_minimum()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_min numeric := 3;
begin
  select coalesce((value)::numeric, 3) into v_min from public.settings where key = 'minPromoPercent';
  if new.promo_percent < coalesce(v_min, 3) then
    raise exception 'PROMO_BELOW_MINIMUM:%', coalesce(v_min, 3);
  end if;
  return new;
end;
$$;

drop trigger if exists products_promo_minimum on public.products;
create trigger products_promo_minimum
  before insert or update of promo_percent on public.products
  for each row execute function public.enforce_promo_minimum();

-- Main Admin protection + admin management rules:
--   * The Main Admin (myjaanjunaidtayyab756@gmail.com) can do everything and can
--     NEVER be deleted, demoted or have their email changed — by anyone,
--     including other Admins and including themselves.
--   * Only the Main Admin can grant/remove the admin role or delete a
--     profile. Other Admins manage the platform but cannot touch admin
--     roles/accounts.
--   * Bootstrap: the database owner sets the first Main Admin in SQL
--     Editor with:  set local jayva.allow_admin_grant = 'on';
--     (SQL Editor runs without auth.uid(), so the flag is required there;
--     the Main Admin protection below applies even with the flag.)
create or replace function public.enforce_main_admin_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_main_email constant text := 'myjaanjunaidtayyab756@gmail.com';
  v_bootstrap boolean := coalesce(current_setting('jayva.allow_admin_grant', true), '') = 'on';
begin
  if tg_op = 'DELETE' then
    if lower(old.email) = v_main_email then
      raise exception 'MAIN_ADMIN_PROTECTED: The Main Admin account cannot be deleted.';
    end if;
    if not v_bootstrap and not public.is_main_admin() then
      raise exception 'MAIN_ADMIN_ONLY: Only the Main Admin can delete accounts.';
    end if;
    return old;
  end if;

  -- UPDATE: the Main Admin row itself is untouchable for role/email.
  if lower(old.email) = v_main_email
     and (new.role <> 'admin' or lower(new.email) <> v_main_email) then
    raise exception 'MAIN_ADMIN_PROTECTED: The Main Admin cannot be demoted.';
  end if;

  -- Role changes to/from admin: Main Admin only (or bootstrap SQL owner).
  if new.role is distinct from old.role
     and (new.role = 'admin' or old.role = 'admin')
     and not v_bootstrap and not public.is_main_admin() then
    raise exception 'MAIN_ADMIN_ONLY: Only the Main Admin can manage Admin accounts.';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_single_admin on public.profiles;
drop function if exists public.enforce_single_admin();
drop trigger if exists profiles_main_admin_rules on public.profiles;
create trigger profiles_main_admin_rules
  before update of role, email or delete on public.profiles
  for each row execute function public.enforce_main_admin_rules();

-- Payouts: a seller reads only their own shop's payouts; Admin manages them.
drop policy if exists "payouts seller read" on public.payouts;
create policy "payouts seller read" on public.payouts for select using (
  shop_id = public.my_shop_id() or public.is_admin()
);
drop policy if exists "payouts admin write" on public.payouts;
create policy "payouts admin write" on public.payouts for all
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Profiles: own row or admin.
drop policy if exists "profiles own read" on public.profiles;
create policy "profiles own read" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles own update" on public.profiles;
create policy "profiles own update" on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = public.current_role());

alter table public.orders add column if not exists payment_status text not null default 'Pending';

-- Orders: NO direct INSERT policy — orders are created only by place_order() below.
drop policy if exists "orders own read" on public.orders;
drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles for update using (public.is_admin()) with check (public.is_admin());
-- Account deletion: Main Admin only (trigger also refuses deleting the
-- Main Admin row itself, whoever asks).
drop policy if exists "profiles main admin delete" on public.profiles;
create policy "profiles main admin delete" on public.profiles for delete using (public.is_main_admin());

-- Check seller membership without recursively evaluating the orders policy.
create or replace function public.has_shop_item(p_order uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.order_items
    where order_id = p_order and shop_id = public.my_shop_id());
$$;

create policy "orders own read" on public.orders for select using (
  user_id = auth.uid()
  or public.is_admin()
  or public.has_shop_item(orders.id)
);
drop policy if exists "orders admin update" on public.orders;
create policy "orders admin update" on public.orders for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "order items own read" on public.order_items;
create policy "order items own read" on public.order_items for select using (
  public.is_admin()
  or shop_id = public.my_shop_id()
  or exists (
    select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()
  )
);
-- A seller updates only their own items' status (API restricts the column).
drop policy if exists "order items seller update" on public.order_items;
create policy "order items seller update" on public.order_items for update
  using (shop_id = public.my_shop_id())
  with check (shop_id = public.my_shop_id());

-- Wishlist: strictly own rows.
drop policy if exists "wishlist own all" on public.wishlist;
create policy "wishlist own all" on public.wishlist for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Newsletter: anyone may subscribe, only admin may read the list.
-- Visits: koi bhi anonymous page view bhej sakta hai, parh sirf Admin sakta hai.
drop policy if exists "visits public insert" on public.visits;
create policy "visits public insert" on public.visits for insert with check (true);
drop policy if exists "visits admin read" on public.visits;
create policy "visits admin read" on public.visits for select using (public.is_admin());
drop policy if exists "visits admin delete" on public.visits;
create policy "visits admin delete" on public.visits for delete using (public.is_admin());
-- Seller sirf apni shop ke visits parh sakta hai (dashboard Shop Visitors).
drop policy if exists "visits seller read own shop" on public.visits;
create policy "visits seller read own shop" on public.visits for select using (
  shop_slug is not null
  and shop_slug in (select slug from public.shops where owner_id = auth.uid())
);

drop policy if exists "newsletter public insert" on public.newsletter_subscribers;
create policy "newsletter public insert" on public.newsletter_subscribers for insert with check (true);
drop policy if exists "newsletter admin read" on public.newsletter_subscribers;
create policy "newsletter admin read" on public.newsletter_subscribers for select using (public.is_admin());

-- ---------- Atomic order placement with exact stock rule ----------
-- Stock 5, order 3 -> OK (2 left). Next order 3 -> refused. Order 2 -> OK (0 left).
-- Stock 0 -> refused. unlimited_orders products are exempt. Rows are locked,
-- so two simultaneous orders can never oversell.
alter table public.orders alter column payment set default 'Cash on delivery';
alter table public.orders alter column payment_status set default 'Pending';
alter table public.order_items add column if not exists size text;
drop function if exists public.place_order(jsonb, jsonb, text);
drop function if exists public.place_order(jsonb, jsonb);
create or replace function public.place_order(p_customer jsonb, p_items jsonb, p_payment text default 'Cash on delivery')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_product public.products%rowtype;
  v_shop public.shops%rowtype;
  v_qty int;
  v_subtotal int := 0;
  v_delivery int;
  v_order_id uuid;
  v_order_number text;
  v_lines jsonb := '[]'::jsonb;
  v_fee int := 250;
  v_free_over int := 5000;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and (role = 'customer' or is_buyer)
  ) then raise exception 'Buyer sign-in required.'; end if;
  if p_payment is distinct from 'Cash on delivery' then
    raise exception 'Only cash on delivery is available.';
  end if;
  if coalesce(trim(p_customer ->> 'name'), '') = ''
     or coalesce(trim(p_customer ->> 'phone'), '') = ''
     or coalesce(trim(p_customer ->> 'address'), '') = ''
     or coalesce(trim(p_customer ->> 'city'), '') = '' then
    raise exception 'Name, phone, address and city are required.';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty.';
  end if;

  if exists (select 1 from jsonb_array_elements(p_items) e
             where coalesce(e->>'qty','') !~ '^[1-9][0-9]{0,8}$') then
    raise exception 'Invalid quantity.';
  end if;
  -- Lock in slug order. Deduct each size under the same product lock.
  -- Any failed line rolls the whole transaction back.
  for v_item in
    select jsonb_build_object('slug', e->>'slug', 'size', coalesce(e->>'size',''),
                              'qty', sum((e->>'qty')::int))
    from jsonb_array_elements(p_items) e
    group by e->>'slug', coalesce(e->>'size','')
    order by e->>'slug'
  loop
    v_qty := (v_item ->> 'qty')::int;
    if v_qty is null or v_qty < 1 then
      raise exception 'Invalid quantity.';
    end if;
    select * into v_product from public.products
      where slug = v_item ->> 'slug' and active
      for update;
    if not found then
      raise exception 'Product not found: %', v_item ->> 'slug';
    end if;
    v_shop := null;
    if v_product.shop_id is not null then
      select * into v_shop from public.shops where id = v_product.shop_id;
      if not found or v_shop.status <> 'approved' or v_shop.vacation_mode then
        raise exception 'Product not found: %', v_item ->> 'slug';
      end if;
    end if;
    if not v_product.unlimited_orders and v_qty > v_product.stock then
      raise exception 'INSUFFICIENT_STOCK:%:%', v_product.stock, v_product.name;
    end if;
    if not (case
      when v_product.name ~* '(sneakers?|shoes?|boots?)\M' then
        v_item->>'size' in ('EU 38','EU 39','EU 40','EU 41','EU 42','EU 43','EU 44','EU 45')
      when v_product.name ~* '(jackets?|hoodies?|shirts?)\M' then
        v_item->>'size' in ('XS','S','M','L','XL','XXL')
      else v_item->>'size' = '' end) then
      raise exception 'Choose a valid size for %', v_product.name;
    end if;
    update public.products set stock = stock - v_qty
      where id = v_product.id and not unlimited_orders;
    v_subtotal := v_subtotal + v_product.price * v_qty;
    v_lines := v_lines || jsonb_build_object(
      'slug', v_product.slug, 'size', v_item->>'size', 'name', v_product.name || case when v_item->>'size' = '' then '' else ' · ' || (v_item->>'size') end, 'image', v_product.image,
      'price', v_product.price, 'qty', v_qty, 'promoPercent', v_product.promo_percent,
      'shopId', v_product.shop_id, 'shopSlug', v_shop.slug, 'shopName', v_shop.name,
      'itemStatus', 'Pending');
  end loop;

  select coalesce((value)::int, 250) into v_fee from public.settings where key = 'deliveryFee';
  select coalesce((value)::int, 5000) into v_free_over from public.settings where key = 'freeDeliveryOver';
  v_delivery := case when v_subtotal >= coalesce(v_free_over, 5000) then 0 else coalesce(v_fee, 250) end;
  v_order_number := 'JV-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));

  insert into public.orders (order_number, user_id, customer, subtotal, delivery, total, payment, payment_status)
  values (v_order_number, auth.uid(), p_customer, v_subtotal, v_delivery,
          v_subtotal + v_delivery, p_payment, 'Pending')
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(v_lines) loop
    insert into public.order_items (order_id, size, product_slug, name, image, price, qty, promo_percent, shop_id, shop_slug, shop_name, item_status)
    values (v_order_id, nullif(v_item->>'size',''), v_item ->> 'slug', v_item ->> 'name', v_item ->> 'image',
            (v_item ->> 'price')::int, (v_item ->> 'qty')::int,
            coalesce((v_item ->> 'promoPercent')::numeric, 3),
            nullif(v_item ->> 'shopId', '')::uuid, v_item ->> 'shopSlug', v_item ->> 'shopName', 'Pending');
  end loop;

  return jsonb_build_object(
    'orderNumber', v_order_number,
    'status', 'Pending',
    'payment', p_payment, 'paymentStatus', 'Pending',
    'items', v_lines,
    'subtotal', v_subtotal,
    'delivery', v_delivery,
    'total', v_subtotal + v_delivery
  );
end;
$$;

revoke all on function public.place_order(jsonb, jsonb, text) from public;
grant execute on function public.place_order(jsonb, jsonb, text) to authenticated;

-- ---------- Cancel order: admin only, stock restored exactly once ----------
create or replace function public.cancel_order(p_order_number text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can cancel orders.';
  end if;
  select * into v_order from public.orders where order_number = p_order_number for update;
  if not found then
    raise exception 'Order not found.';
  end if;
  if v_order.stock_restored then
    return jsonb_build_object('orderNumber', p_order_number, 'status', v_order.status, 'alreadyRestored', true);
  end if;
  for v_item in select * from public.order_items where order_id = v_order.id loop
    update public.products
      set stock = stock + v_item.qty
      where slug = v_item.product_slug and not unlimited_orders;
  end loop;
  update public.orders set status = 'Cancelled', stock_restored = true where id = v_order.id;
  return jsonb_build_object('orderNumber', p_order_number, 'status', 'Cancelled', 'alreadyRestored', false);
end;
$$;

revoke all on function public.cancel_order(text) from public;
grant execute on function public.cancel_order(text) to authenticated;

-- ---------- Admin payout: due orders ka net seller ko Paid mark karo ----------
-- Due = delivered_at + Admin payout schedule (daily 1 / 2days 2 / weekly 7).
-- Amount exact: har item sale minus us listing ka chosen percent.
create or replace function public.admin_create_payout(p_shop_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_schedule text := 'weekly';
  v_days int := 7;
  v_gross int := 0;
  v_commission int := 0;
  v_orders jsonb := '[]'::jsonb;
  v_due timestamptz;
  v_adjustment int := 0;
  v_payout public.payouts%rowtype;
  v_method text := 'Bank transfer';
begin
  if not public.is_admin() then
    raise exception 'Only the JAYVA Admin can release payouts.';
  end if;
  select coalesce(value #>> '{}', 'weekly') into v_schedule
    from public.settings where key = 'payoutSchedule';
  v_days := case coalesce(v_schedule, 'weekly')
    when 'daily' then 1 when '2days' then 2 else 7 end;

  select
    coalesce(sum(oi.price * oi.qty), 0),
    coalesce(sum(round(oi.price * oi.qty * oi.promo_percent / 100.0)), 0),
    coalesce(jsonb_agg(distinct o.order_number), '[]'::jsonb),
    min(coalesce(oi.delivered_at, o.delivered_at, o.created_at) + make_interval(days => v_days))
  into v_gross, v_commission, v_orders, v_due
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where oi.shop_id = p_shop_id
    and oi.item_status = 'Delivered'
    and coalesce(oi.delivered_at, o.delivered_at, o.created_at) + make_interval(days => v_days) <= now()
    and not exists (
      select 1 from public.payouts pay
      where pay.status = 'Paid' and pay.order_numbers ? o.order_number
    );

  if v_gross <= 0 or jsonb_array_length(v_orders) = 0 then
    raise exception 'NO_PAYOUT_DUE: Is seller ka koi payout abhi due nahi hai.';
  end if;

  -- Approved return/refund ka net adjustment is payout se katega (ek dafa).
  select coalesce(sum(payout_adjustment), 0) into v_adjustment
  from public.returns
  where shop_id = p_shop_id
    and status in ('Approved', 'Refund paid')
    and payout_adjusted_at is null;

  v_method := 'Bank transfer';

  insert into public.payouts (shop_id, reference, amount, gross, commission, method, status, order_numbers, due_date, paid_at)
  values (p_shop_id,
          'JV-PAY-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
          greatest(v_gross - v_commission - v_adjustment, 0), v_gross, v_commission,
          coalesce(v_method, 'Bank transfer'), 'Paid', v_orders, v_due, now())
  returning * into v_payout;

  update public.returns set payout_adjusted_at = now()
  where shop_id = p_shop_id
    and status in ('Approved', 'Refund paid')
    and payout_adjusted_at is null;

  return jsonb_build_object(
    'id', v_payout.id, 'reference', v_payout.reference,
    'amount', v_payout.amount, 'gross', v_payout.gross, 'commission', v_payout.commission,
    'returnAdjustment', v_adjustment,
    'method', v_payout.method, 'status', v_payout.status,
    'orderNumbers', v_payout.order_numbers, 'dueDate', v_payout.due_date,
    'paidAt', v_payout.paid_at, 'date', v_payout.paid_at);
end;
$$;

revoke all on function public.admin_create_payout(uuid) from public;
grant execute on function public.admin_create_payout(uuid) to authenticated;

-- ---------- Orders system: cancel + return/refund ----------
alter table public.orders add column if not exists cancel_reason text;
alter table public.orders add column if not exists cancelled_by text
  check (cancelled_by is null or cancelled_by in ('buyer', 'seller', 'admin'));
alter table public.orders add column if not exists cancelled_at timestamptz;
alter table public.order_items add column if not exists cancel_reason text;
alter table public.order_items add column if not exists stock_restored boolean not null default false;

create table if not exists public.returns (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  order_number text not null references public.orders (order_number) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  buyer_email text not null,
  buyer_name text,
  shop_id uuid references public.shops (id) on delete set null,
  shop_slug text,
  shop_name text,
  items jsonb not null default '[]'::jsonb,
  reason text not null check (reason in (
    'Damaged item', 'Wrong item received', 'Item not as described',
    'Size / fit issue', 'Quality issue', 'Other')),
  note text,
  status text not null default 'Pending'
    check (status in ('Pending', 'Approved', 'Rejected', 'Refund paid')),
  refund_amount int not null check (refund_amount >= 0),
  commission_reversal int not null default 0 check (commission_reversal >= 0),
  -- Seller payout se net adjustment (refund minus percent reversal).
  payout_adjustment int not null default 0 check (payout_adjustment >= 0),
  payout_adjustment_note text,
  payout_adjusted_at timestamptz,
  decided_at timestamptz,
  decided_by text check (decided_by is null or decided_by in ('seller', 'admin')),
  decision_note text,
  refund_paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists returns_order_idx on public.returns (order_number);
create index if not exists returns_shop_idx on public.returns (shop_id, status);
-- Ek order+shop par ek waqt mein ek hi open (Pending/Approved) return.
create unique index if not exists returns_one_open_per_order_shop
  on public.returns (order_number, shop_slug)
  where status in ('Pending', 'Approved');

alter table public.returns enable row level security;
drop policy if exists "returns buyer read" on public.returns;
create policy "returns buyer read" on public.returns for select using (
  user_id = auth.uid() or shop_id = public.my_shop_id() or public.is_admin()
);
drop policy if exists "returns buyer insert" on public.returns;
create policy "returns buyer insert" on public.returns for insert with check (
  user_id = auth.uid()
  and status = 'Pending'
  and exists (
    select 1 from public.orders o
    where o.order_number = returns.order_number
      and o.user_id = auth.uid() and o.status = 'Delivered'
  )
);
-- Admin returns sirf parh sakta hai (upar wali select policy mein is_admin hai);
-- approve/reject/refund-paid sirf seller karega, is liye admin write policy nahi.
drop policy if exists "returns admin write" on public.returns;

-- Buyer cancel: sirf apna Pending/New order, Processing se pehle.
-- Stock har item ka exactly once wapas.
create or replace function public.cancel_order_by_buyer(p_order_number text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
begin
  select * into v_order from public.orders
    where order_number = p_order_number for update;
  if not found then raise exception 'Order not found.'; end if;
  if v_order.user_id is distinct from auth.uid() then
    raise exception 'This order belongs to another buyer account.';
  end if;
  if v_order.status <> 'Pending'
     or exists (select 1 from public.order_items
                where order_id = v_order.id and item_status <> 'Pending') then
    raise exception 'ORDER_NOT_CANCELLABLE: This order is already % and can no longer be cancelled.', v_order.status;
  end if;
  for v_item in select * from public.order_items where order_id = v_order.id loop
    if not v_item.stock_restored then
      update public.products set stock = stock + v_item.qty
        where slug = v_item.product_slug and not unlimited_orders;
    end if;
  end loop;
  update public.order_items
    set item_status = 'Cancelled', cancel_reason = p_reason, stock_restored = true
    where order_id = v_order.id;
  update public.orders
    set status = 'Cancelled', stock_restored = true, cancel_reason = p_reason,
        cancelled_by = 'buyer', cancelled_at = now()
    where id = v_order.id;
  return jsonb_build_object('orderNumber', p_order_number, 'status', 'Cancelled');
end;
$$;
revoke all on function public.cancel_order_by_buyer(text, text) from public;
grant execute on function public.cancel_order_by_buyer(text, text) to authenticated;

-- Seller cancel: sirf apni shop ke items, New/Processing mein.
-- Shipped/delivered items cancel nahi hote. Stock exactly once wapas.
create or replace function public.cancel_order_items_by_seller(p_order_number text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_shop uuid := public.my_shop_id();
  v_item record;
  v_count int := 0;
begin
  if v_shop is null then raise exception 'No shop found for this seller account.'; end if;
  select * into v_order from public.orders
    where order_number = p_order_number for update;
  if not found then raise exception 'Order not found.'; end if;
  if not exists (select 1 from public.order_items
                 where order_id = v_order.id and shop_id = v_shop) then
    raise exception 'This order has none of your items.';
  end if;
  if exists (select 1 from public.order_items
             where order_id = v_order.id and shop_id = v_shop
               and item_status not in ('Pending', 'Confirmed')) then
    raise exception 'ORDER_NOT_CANCELLABLE: Shipped ya delivered order cancel nahi ho sakta.';
  end if;
  for v_item in select * from public.order_items
                where order_id = v_order.id and shop_id = v_shop loop
    if not v_item.stock_restored then
      update public.products set stock = stock + v_item.qty
        where slug = v_item.product_slug and not unlimited_orders;
    end if;
    v_count := v_count + 1;
  end loop;
  update public.order_items
    set item_status = 'Cancelled', cancel_reason = p_reason, stock_restored = true
    where order_id = v_order.id and shop_id = v_shop;
  if not exists (select 1 from public.order_items
                 where order_id = v_order.id and item_status <> 'Cancelled') then
    update public.orders
      set status = 'Cancelled', stock_restored = true, cancel_reason = p_reason,
          cancelled_by = 'seller', cancelled_at = now()
      where id = v_order.id;
  else
    update public.orders
      set cancel_reason = p_reason, cancelled_by = 'seller', cancelled_at = now()
      where id = v_order.id;
  end if;
  return jsonb_build_object('orderNumber', p_order_number, 'cancelledItems', v_count);
end;
$$;
revoke all on function public.cancel_order_items_by_seller(text, text) from public;
grant execute on function public.cancel_order_items_by_seller(text, text) to authenticated;

-- Return decision: sirf seller apni shop ki request approve/reject kare aur
-- refund paid bhi seller hi mark kare. Admin sirf record dekh sakta hai.
create or replace function public.update_return_status(p_return_id text, p_status text, p_note text)
returns public.returns
language plpgsql
security definer
set search_path = public
as $$
declare
  v_return public.returns%rowtype;
  v_admin boolean := public.is_admin();
begin
  select * into v_return from public.returns
    where id::text = p_return_id or reference = p_return_id
    for update;
  if not found then raise exception 'Return request not found.'; end if;
  if v_admin then
    raise exception 'RETURN_FORBIDDEN: Return and refund decisions are made by the seller only. Admin can view the record but cannot approve, reject or mark a refund as paid.';
  end if;
  if v_return.shop_id is distinct from public.my_shop_id() then
    raise exception 'RETURN_FORBIDDEN: This return request belongs to another seller.';
  end if;
  if p_status = 'Refund paid' then
    if v_return.status <> 'Approved' then
      raise exception 'RETURN_NOT_APPROVED: A refund can only be marked as paid for an Approved request.';
    end if;
  elsif p_status in ('Approved', 'Rejected') then
    if v_return.status <> 'Pending' then
      raise exception 'RETURN_ALREADY_DECIDED: This return request is already %.', v_return.status;
    end if;
  else
    raise exception 'Invalid return status.';
  end if;
  update public.returns
    set status = p_status,
        decided_at = now(),
        decided_by = 'seller',
        decision_note = coalesce(nullif(p_note, ''), decision_note),
        refund_paid_at = case when p_status = 'Refund paid' then now() else refund_paid_at end,
        payout_adjustment_note = case
          when p_status = 'Approved' then
            'Approved: ' || payout_adjustment ||
            ' will be adjusted from the seller payout (refund ' || refund_amount ||
            ', percent reversal ' || commission_reversal || ').'
          else payout_adjustment_note end
    where id = v_return.id
    returning * into v_return;
  return v_return;
end;
$$;
revoke all on function public.update_return_status(text, text, text) from public;
grant execute on function public.update_return_status(text, text, text) to authenticated;
