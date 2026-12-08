-- Keep the connected rental as Igor's one-bedroom apartment. The studio is
-- his second listing and remains available without the service connected.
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
from public.profiles landlord
where landlord.id = d.landlord_id
  and lower(landlord.email) = 'igor.petrof@example.com'
  and d.apartment in ('Однокомнатная квартира', 'Студия у метро')
  and (
    exists (
      select 1 from public.deals linked
      where linked.landlord_id = landlord.id
        and linked.apartment = 'Студия у метро'
        and linked.tenant_id is not null
    )
    and exists (
      select 1 from public.deals available
      where available.landlord_id = landlord.id
        and available.apartment = 'Однокомнатная квартира'
        and available.tenant_id is null
        and available.service_status = 'not_connected'
    )
  );
