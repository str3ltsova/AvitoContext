create or replace function public.kt3_connect_landlord_listing()
returns table (deal_id uuid, connection_status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  requester_id uuid := auth.uid();
  landlord_profile_id uuid;
  listing_id uuid;
  existing_id uuid;
  existing_status text;
begin
  if requester_id is null or not exists (
    select 1 from public.profiles p
    where p.id = requester_id and p.role = 'tenant'::public.user_role
  ) then
    raise exception 'Подключить сервис может только арендатор';
  end if;

  select d.id, d.service_status
  into existing_id, existing_status
  from public.deals d
  where d.tenant_id = requester_id
    and d.service_status in ('invited', 'connected')
  order by d.created_at desc, d.id
  limit 1;

  if existing_id is not null then
    return query select existing_id, existing_status;
    return;
  end if;

  landlord_profile_id := public.kt3_unique_landlord_id();
  if landlord_profile_id is null then
    raise exception 'Не удалось однозначно определить арендодателя';
  end if;

  select d.id
  into listing_id
  from public.deals d
  where d.landlord_id = landlord_profile_id
    and d.service_status = 'not_connected'
    and (d.tenant_id is null or d.tenant_id = requester_id)
  order by
    case when d.tenant_id = requester_id then 0
         when d.apartment = 'Однокомнатная квартира' then 1
         else 2 end,
    d.created_at asc,
    d.id
  limit 1
  for update skip locked;

  if listing_id is null then
    raise exception 'У арендодателя пока нет объявлений без подключённого сервиса';
  end if;

  update public.deals d
  set tenant_id = requester_id,
      service_status = 'invited'
  where d.id = listing_id;

  return query select listing_id, 'invited'::text;
end;
$$;

revoke all on function public.kt3_connect_landlord_listing() from public, anon;
grant execute on function public.kt3_connect_landlord_listing() to authenticated;
