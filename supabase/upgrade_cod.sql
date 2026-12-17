-- Apply once to an existing JAYVA database before deploying the COD API.
-- Existing orders and historical payment statuses are preserved.
-- On a fresh database use schema.sql instead.
begin;
-- Default missing signup metadata to a buyer, matching new installations.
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

drop policy if exists "orders own read" on public.orders;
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

commit;
