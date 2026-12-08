-- The application stores the location in district. Preserve the legacy
-- address column and populate it when a caller omits it on INSERT.
create function public.kt3_fill_deal_address()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.address = '' then
    new.address := btrim(new.district);
  end if;
  return new;
end;
$$;

create trigger kt3_fill_deal_address
before insert on public.deals
for each row execute function public.kt3_fill_deal_address();
