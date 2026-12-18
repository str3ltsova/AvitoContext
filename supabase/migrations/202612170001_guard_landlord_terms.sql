-- RLS controls access to the row. This trigger guards landlord-only fields
-- for direct PostgREST updates by an authenticated tenant.
create or replace function public.guard_landlord_terms()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and (select auth.uid()) = old.tenant_id
     and (select auth.uid()) is distinct from old.landlord_id
     and row(new.apartment, new.district, new.address, new.area_sqm,
             new.rent_amount, new.move_in, new.status, new.photo_urls)
         is distinct from
         row(old.apartment, old.district, old.address, old.area_sqm,
             old.rent_amount, old.move_in, old.status, old.photo_urls) then
    raise exception 'Условия объявления может менять только арендодатель.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_landlord_terms
before update on public.deals
for each row execute function public.guard_landlord_terms();
