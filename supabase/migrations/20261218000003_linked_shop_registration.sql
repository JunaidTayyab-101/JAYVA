begin;
alter policy "shops seller insert" on public.shops
  to authenticated
  with check (
    owner_id = auth.uid()
    and status = 'pending'
    and not verified
    and not vacation_mode
    and rating = 0 and reviews = 0 and followers = 0
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('customer', 'seller')
    )
    and not exists (
      select 1 from public.shops s
      where s.owner_id = auth.uid() and s.status <> 'suspended'
    )
  );
commit;
