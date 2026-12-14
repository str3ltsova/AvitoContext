create or replace function public.kt3_start_demo_handover(target_deal uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rental public.deals%rowtype;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'tenant' and lower(email) = 'anna.smirnova@example.com'
  ) then
    raise exception 'Запустить демо приемки может только Анна';
  end if;

  select d.* into rental from public.deals d
  join public.profiles p on p.id = d.landlord_id
  where d.id = target_deal and d.tenant_id = auth.uid()
    and p.role = 'landlord' and lower(p.email) = 'igor.petrof@example.com'
    and d.service_status = 'connected' and d.contract_status = 'signed'
  for update of d;

  if not found or rental.current_stage not in ('move', 'acceptance') then
    raise exception 'Приемка доступна на этапе переезда после оплаты';
  end if;
  if rental.current_stage = 'acceptance' then return; end if;

  update public.deals set current_stage = 'acceptance' where id = rental.id;

  insert into public.deal_notifications (deal_id, recipient_id, actor_id, kind, title, body, href)
  values
    (rental.id, rental.tenant_id, rental.tenant_id, 'handover_day', 'Сегодня день приемки',
     'Откройте приемку квартиры, чтобы подготовиться к осмотру и получению ключей.',
     '/plan?role=tenant&account=1&view=handover&deal=' || rental.id),
    (rental.id, rental.landlord_id, rental.tenant_id, 'handover_day', 'Сегодня день приемки',
     'Подготовьте ключи и опись имущества к встрече с Анной.',
     '/deal?state=success&role=landlord&account=1&mode=database&deal=' || rental.id);
end;
$$;

revoke all on function public.kt3_start_demo_handover(uuid) from public, anon;
grant execute on function public.kt3_start_demo_handover(uuid) to authenticated;
