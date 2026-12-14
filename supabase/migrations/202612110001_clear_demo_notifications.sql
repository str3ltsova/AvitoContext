create or replace function public.kt3_clear_demo_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  anna_id uuid;
  igor_id uuid;
  deleted_count integer := 0;
begin
  select id into anna_id
  from public.profiles
  where lower(email) = 'anna.smirnova@example.com'
    and role = 'tenant'::public.user_role;

  select id into igor_id
  from public.profiles
  where lower(email) = 'igor.petrof@example.com'
    and role = 'landlord'::public.user_role;

  if anna_id is null or igor_id is null or auth.uid() not in (anna_id, igor_id) then
    raise exception 'Очистка доступна только в демо-аккаунтах Анны и Игоря';
  end if;

  delete from public.deal_notifications n
  using public.deals d
  where n.deal_id = d.id
    and d.landlord_id = igor_id
    and (
      d.tenant_id = anna_id
      or d.apartment in ('Однокомнатная квартира', 'Студия у метро')
    );

  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.kt3_clear_demo_notifications() from public, anon;
grant execute on function public.kt3_clear_demo_notifications() to authenticated;
