do $$
declare
  anna_id uuid;
  igor_id uuid;
begin
  select id into anna_id
  from public.profiles
  where lower(email) = 'anna.smirnova@example.com'
    and role = 'tenant'::public.user_role;

  select id into igor_id
  from public.profiles
  where lower(email) = 'igor.petrof@example.com'
    and role = 'landlord'::public.user_role;

  if anna_id is null or igor_id is null then
    return;
  end if;

  -- If an earlier connection selected the studio, swap the property fields
  -- so Anna's linked scenario deal is always the one-bedroom listing.
  update public.deals d
  set apartment = case d.apartment
        when 'Студия у метро' then 'Однокомнатная квартира'
        when 'Однокомнатная квартира' then 'Студия у метро'
      end,
      district = case d.apartment
        when 'Студия у метро' then 'v2|Санкт-Петербург, Петроградский район|Большая Пушкарская, дом 12, кв. 34|5|38'
        when 'Однокомнатная квартира' then 'v2|Санкт-Петербург, Центральный район|Невский проспект, дом 24, кв. 18|4|28'
      end,
      rent_amount = case d.apartment
        when 'Студия у метро' then 45000
        when 'Однокомнатная квартира' then 38000
      end,
      move_in = case d.apartment
        when 'Студия у метро' then date '2026-11-20'
        when 'Однокомнатная квартира' then date '2026-11-25'
      end
  where d.landlord_id = igor_id
    and d.apartment in ('Однокомнатная квартира', 'Студия у метро')
    and exists (
      select 1 from public.deals linked
      where linked.landlord_id = igor_id
        and linked.tenant_id = anna_id
        and linked.apartment = 'Студия у метро'
    )
    and exists (
      select 1 from public.deals available
      where available.landlord_id = igor_id
        and available.tenant_id is null
        and available.service_status = 'not_connected'
        and available.apartment = 'Однокомнатная квартира'
    );

  update public.deal_notifications n
  set body = 'Сделка по объекту «Однокомнатная квартира» готова к подготовке договора.'
  from public.deals d
  where n.deal_id = d.id
    and d.landlord_id = igor_id
    and d.tenant_id = anna_id
    and n.kind = 'service_connected';
end;
$$;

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
    and d.tenant_id is null
    and d.service_status = 'not_connected'
  order by
    case when d.apartment = 'Однокомнатная квартира' then 0 else 1 end,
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
