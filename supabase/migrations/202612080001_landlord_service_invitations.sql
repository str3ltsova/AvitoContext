-- A landlord's listing exists before it is linked to a tenant. The same row
-- becomes the rental deal when the tenant connects the service.
alter table public.deals
  alter column tenant_id drop not null,
  add column service_status text not null default 'connected';

alter table public.deals
  add constraint deals_service_status_check
  check (service_status in ('not_connected', 'invited', 'connected'));

create or replace function public.kt3_validate_deal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (
    new.landlord_id is distinct from old.landlord_id
    or (
      old.tenant_id is not null
      and new.tenant_id is distinct from old.tenant_id
      and not (
        old.service_status = 'invited'
        and new.service_status = 'not_connected'
        and new.tenant_id is null
      )
    )
    or (
      old.tenant_id is null
      and new.tenant_id is not null
      and new.service_status <> 'invited'
    )
  ) then
    raise exception 'Стороны сделки нельзя менять';
  end if;

  if new.tenant_id is not null and (
    new.tenant_id = new.landlord_id
    or not exists (
      select 1 from public.profiles p
      where p.id = new.tenant_id and p.role = 'tenant'::public.user_role
    )
  ) then
    raise exception 'Укажите профиль арендатора';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = new.landlord_id and p.role = 'landlord'::public.user_role
  ) then
    raise exception 'Укажите профиль арендодателя';
  end if;

  new.apartment := btrim(new.apartment);
  new.district := btrim(new.district);
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.kt3_validate_deal() from public, anon, authenticated;

-- Some deployed projects do not have this helper yet, even if the earlier
-- migration file exists locally. Keep this migration self-contained.
create or replace function public.kt3_unique_landlord_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  with requester as (
    select id
    from public.profiles
    where id = (select auth.uid())
      and role = 'tenant'::public.user_role
  ),
  linked_landlords as (
    select distinct d.landlord_id as id
    from public.deals d
    join requester r on r.id = d.tenant_id
  ),
  all_landlords as (
    select p.id
    from public.profiles p
    where p.role = 'landlord'::public.user_role
  )
  select case
    when (select count(*) from linked_landlords) = 1 then (select id from linked_landlords limit 1)
    when (select count(*) from linked_landlords) = 0 and (select count(*) from all_landlords) = 1 then (select id from all_landlords limit 1)
    else null::uuid
  end;
$$;

revoke all on function public.kt3_unique_landlord_id() from public, anon;
grant execute on function public.kt3_unique_landlord_id() to authenticated;

-- Anna's demo account begins without a connected deal. Keep any existing
-- property rows in the landlord's inventory so they can be invited again.
update public.deals d
set service_status = 'invited'
from public.profiles tenant
where tenant.id = d.tenant_id
  and lower(tenant.email) = 'anna.smirnova@example.com';

update public.deals d
set tenant_id = null,
    service_status = 'not_connected'
from public.profiles tenant
where tenant.id = d.tenant_id
  and lower(tenant.email) = 'anna.smirnova@example.com'
  and d.service_status = 'invited';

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
  order by d.created_at desc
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
  order by d.created_at asc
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

-- Demo inventory for the landlord account used by the local two-account flow.
insert into public.deals (
  tenant_id, landlord_id, apartment, district, address, rent_amount, move_in,
  current_stage, status, service_status
)
select
  null,
  landlord.id,
  inventory.apartment,
  inventory.district,
  inventory.district,
  inventory.rent_amount,
  inventory.move_in,
  'contract'::public.deal_stage,
  'upcoming'::public.deal_status,
  'not_connected'
from public.profiles landlord
cross join (
  values
    (
      'Однокомнатная квартира',
      'v2|Санкт-Петербург, Петроградский район|Большая Пушкарская, дом 12, кв. 34|5|38',
      45000::numeric,
      date '2026-11-20'
    ),
    (
      'Студия у метро',
      'v2|Санкт-Петербург, Центральный район|Невский проспект, дом 24, кв. 18|4|28',
      38000::numeric,
      date '2026-11-25'
    )
) as inventory(apartment, district, rent_amount, move_in)
where lower(landlord.email) = 'igor.petrof@example.com'
  and landlord.role = 'landlord'::public.user_role
  and not exists (
    select 1 from public.deals existing
    where existing.landlord_id = landlord.id
      and existing.apartment = inventory.apartment
      and existing.tenant_id is null
  );
