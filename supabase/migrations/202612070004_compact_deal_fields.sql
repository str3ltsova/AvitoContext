alter table public.deals
  add column if not exists area_sqm numeric(8, 2) not null default 38,
  add column if not exists address text not null default '';

update public.deals
set address = btrim(district)
where char_length(btrim(address)) = 0;

alter table public.deals
  drop constraint if exists deals_area_sqm_range,
  drop constraint if exists deals_address_length;

alter table public.deals
  add constraint deals_area_sqm_range check (area_sqm between 1 and 10000),
  add constraint deals_address_length check (char_length(btrim(address)) between 2 and 120);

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
