-- Keep identity and buyer/seller permissions separate from editable profile data.
begin;
create or replace function public.guard_profile_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Database maintenance and trusted auth synchronization have no user actor.
  if auth.uid() is null then return new; end if;

  if new.id is distinct from old.id or new.email is distinct from old.email then
    raise exception 'Profile identity changes require the account email verification flow.';
  end if;

  if public.is_admin() then return new; end if;

  if new.is_buyer is distinct from old.is_buyer then
    raise exception 'Buyer access cannot be changed through a profile update.';
  end if;

  if new.is_seller is distinct from old.is_seller and (
    not new.is_seller or not exists (
      select 1 from public.shops where owner_id = old.id and status <> 'deleted'
    )
  ) then
    raise exception 'Seller access requires an existing shop.';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_profile_identity on public.profiles;
create trigger guard_profile_identity
  before update of id, email, is_buyer, is_seller on public.profiles
  for each row execute function public.guard_profile_identity();
commit;
