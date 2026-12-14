create or replace function public.kt3_reset_demo_scenario()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  anna_id uuid;
  igor_id uuid;
  reset_count integer := 0;
begin
  select id into anna_id
  from public.profiles
  where lower(email) = 'anna.smirnova@example.com'
    and role = 'tenant'::public.user_role;

  select id into igor_id
  from public.profiles
  where lower(email) = 'igor.petrof@example.com'
    and role = 'landlord'::public.user_role;

  if anna_id is null or igor_id is null or auth.uid() is null or auth.uid() not in (anna_id, igor_id) then
    raise exception 'Перезапуск доступен только в демо-аккаунтах Анны и Игоря';
  end if;

  perform set_config('app.kt3_demo_reset', 'true', true);

  -- Treat scenario state as one session: remove its proposals and notifications
  -- before unlinking the participants from their demo deal.
  delete from public.deal_notifications n
  where n.deal_id in (
    select d.id from public.deals d
    where d.landlord_id = igor_id
      and (d.tenant_id = anna_id or d.apartment in ('Однокомнатная квартира', 'Студия у метро'))
  );

  delete from public.contract_change_proposals p
  where p.deal_id in (
    select d.id from public.deals d
    where d.landlord_id = igor_id
      and (d.tenant_id = anna_id or d.apartment in ('Однокомнатная квартира', 'Студия у метро'))
  );

  -- Keep the linked row as the one-bedroom listing and the unlinked row as
  -- Igor's studio before clearing Anna's connection.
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

  update public.deals
  set tenant_id = null,
      service_status = 'not_connected',
      current_stage = 'contract'::public.deal_stage,
      contract_status = 'draft',
      status = 'upcoming'::public.deal_status
  where landlord_id = igor_id
    and tenant_id = anna_id;

  get diagnostics reset_count = row_count;
  return reset_count;
end;
$$;

revoke all on function public.kt3_reset_demo_scenario() from public, anon;
grant execute on function public.kt3_reset_demo_scenario() to authenticated;
