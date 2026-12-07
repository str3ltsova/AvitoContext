alter table public.deals
  add column area_sqm numeric(8, 2) not null default 38,
  add column city text not null default 'Санкт-Петербург',
  add column street text not null default '',
  add column house text not null default '',
  add column apartment_number text not null default '',
  add column floor integer not null default 5;

alter table public.deals
  add constraint deals_area_sqm_range check (area_sqm between 1 and 10000),
  add constraint deals_city_length check (char_length(btrim(city)) between 2 and 120),
  add constraint deals_street_length check (char_length(btrim(street)) between 0 and 120),
  add constraint deals_house_length check (char_length(btrim(house)) between 0 and 120),
  add constraint deals_apartment_number_length check (char_length(btrim(apartment_number)) between 0 and 120),
  add constraint deals_floor_range check (floor between 0 and 200);

update public.deals set city = btrim(city), street = btrim(street), house = btrim(house), apartment_number = btrim(apartment_number);
