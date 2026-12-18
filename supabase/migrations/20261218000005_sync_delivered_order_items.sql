-- Keep seller line items in sync when an admin delivers the whole order.
create or replace function public.sync_delivered_order_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.order_items
  set item_status = 'Delivered',
      delivered_at = coalesce(delivered_at, new.delivered_at, now())
  where order_id = new.id
    and item_status not in ('Cancelled', 'Delivered');
  return new;
end;
$$;

revoke all on function public.sync_delivered_order_items() from public;

drop trigger if exists sync_delivered_order_items on public.orders;
create trigger sync_delivered_order_items
after update of status on public.orders
for each row
when (new.status = 'Delivered' and old.status is distinct from new.status)
execute function public.sync_delivered_order_items();

-- Repair delivered orders from before the trigger. Preserve the payout
-- function's existing fallback to created_at for legacy rows with no date.
update public.order_items as item
set item_status = 'Delivered',
    delivered_at = coalesce(item.delivered_at, orders.delivered_at)
from public.orders as orders
where item.order_id = orders.id
  and orders.status = 'Delivered'
  and item.item_status not in ('Cancelled', 'Delivered');
