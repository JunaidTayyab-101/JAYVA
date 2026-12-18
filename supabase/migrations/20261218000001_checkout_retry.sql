-- Apply after schema.sql on a staging database first.
begin;
create table if not exists public.checkout_requests (
  buyer_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  payload jsonb not null,
  receipt jsonb not null,
  created_at timestamptz not null default now(),
  primary key (buyer_id, request_id)
);
alter table public.checkout_requests enable row level security;
revoke all on public.checkout_requests from public, anon, authenticated;

create or replace function public.place_order_once(
  p_customer jsonb, p_items jsonb, p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  buyer uuid := auth.uid();
  body jsonb := jsonb_build_object('customer', p_customer, 'items', p_items);
  previous public.checkout_requests%rowtype;
  result jsonb;
begin
  if buyer is null or not exists (
    select 1 from public.profiles where id = buyer and (role = 'customer' or is_buyer)
  ) then raise exception 'Buyer sign-in required.'; end if;
  if p_request_id is null then raise exception 'Checkout request identifier required.'; end if;

  -- A transaction-scoped lock makes simultaneous retries replay the first receipt.
  perform pg_advisory_xact_lock(hashtextextended(buyer::text || ':' || p_request_id::text, 0));
  select * into previous
  from public.checkout_requests
  where buyer_id = buyer and request_id = p_request_id;
  if found then
    if previous.payload is distinct from body then
      raise exception 'CHECKOUT_REQUEST_MISMATCH';
    end if;
    return previous.receipt;
  end if;

  -- Stock locks, price calculation and order creation remain in the existing RPC.
  result := public.place_order(p_customer, p_items, 'Cash on delivery');
  insert into public.checkout_requests (buyer_id, request_id, payload, receipt)
  values (buyer, p_request_id, body, result);
  return result;
end;
$$;
revoke all on function public.place_order_once(jsonb, jsonb, uuid) from public, anon;
grant execute on function public.place_order_once(jsonb, jsonb, uuid) to authenticated;
commit;
