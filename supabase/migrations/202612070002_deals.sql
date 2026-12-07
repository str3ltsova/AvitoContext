-- KT-3: add the primary product entity without recreating profiles or touching
-- the pre-existing records table/data.
create type public.deal_stage as enum ('contract', 'move', 'acceptance', 'house');
create type public.deal_status as enum ('upcoming', 'active', 'completed', 'cancelled');

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.profiles (id) on delete restrict,
  landlord_id uuid not null references public.profiles (id) on delete restrict,
  apartment text not null,
  district text not null,
  rent_amount numeric(12, 2) not null,
  move_in date not null,
  current_stage public.deal_stage not null default 'contract',
  status public.deal_status not null default 'upcoming',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint deals_distinct_parties check (tenant_id <> landlord_id),
  constraint deals_apartment_length check (char_length(btrim(apartment)) between 3 and 120),
  constraint deals_district_length check (char_length(btrim(district)) between 2 and 120),
  constraint deals_rent_amount_range check (rent_amount between 1 and 100000000)
);

create index deals_tenant_id_idx on public.deals (tenant_id);
create index deals_landlord_id_idx on public.deals (landlord_id);

-- New auth accounts receive tenant role regardless of client-supplied metadata.
-- Existing profiles and their roles/rows are preserved.
create function public.kt3_create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'tenant'::public.user_role)
  on conflict (id) do update
    set email = excluded.email,
        role = 'tenant'::public.user_role;
  return new;
end;
$$;

create trigger kt3_auth_user_created
  after insert on auth.users
  for each row execute function public.kt3_create_profile_for_new_user();

-- Reject invalid participants and prevent participant swapping on updates.
create function public.kt3_validate_deal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (
    new.tenant_id is distinct from old.tenant_id
    or new.landlord_id is distinct from old.landlord_id
  ) then
    raise exception 'Стороны сделки нельзя менять';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = new.tenant_id and p.role = 'tenant'::public.user_role
  ) or not exists (
    select 1 from public.profiles p
    where p.id = new.landlord_id and p.role = 'landlord'::public.user_role
  ) then
    raise exception 'Укажите профиль арендатора и профиль арендодателя';
  end if;

  new.apartment := btrim(new.apartment);
  new.district := btrim(new.district);
  new.updated_at := now();
  return new;
end;
$$;

create trigger kt3_validate_deal
  before insert or update on public.deals
  for each row execute function public.kt3_validate_deal();

alter table public.deals enable row level security;

create policy "KT3 participants read deals"
  on public.deals for select to authenticated
  using (tenant_id = (select auth.uid()) or landlord_id = (select auth.uid()));

create policy "KT3 tenants create deals"
  on public.deals for insert to authenticated
  with check (tenant_id = (select auth.uid()));

create policy "KT3 participants update deals"
  on public.deals for update to authenticated
  using (tenant_id = (select auth.uid()) or landlord_id = (select auth.uid()))
  with check (tenant_id = (select auth.uid()) or landlord_id = (select auth.uid()));

create policy "KT3 participants delete deals"
  on public.deals for delete to authenticated
  using (tenant_id = (select auth.uid()) or landlord_id = (select auth.uid()));

-- Existing profile policies remain as-is. Prevent client-side role changes.
revoke update on public.profiles from public, anon, authenticated;
revoke all on public.deals from anon, public;
grant select on public.deals to authenticated;
grant insert, update, delete on public.deals to authenticated;
revoke execute on function public.kt3_create_profile_for_new_user() from public, anon, authenticated;
revoke execute on function public.kt3_validate_deal() from public, anon, authenticated;
