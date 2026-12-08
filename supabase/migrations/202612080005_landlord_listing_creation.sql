drop policy "KT3 tenants create deals" on public.deals;

create policy "KT3 landlords create own listings"
  on public.deals for insert to authenticated
  with check (
    landlord_id = (select auth.uid())
    and tenant_id is null
    and service_status = 'not_connected'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'landlord'::public.user_role
    )
  );
