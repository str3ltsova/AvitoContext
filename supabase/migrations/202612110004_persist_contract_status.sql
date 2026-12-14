alter table public.deals
  add column if not exists contract_status text not null default 'draft';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'deals_contract_status_check'
      and conrelid = 'public.deals'::regclass
  ) then
    alter table public.deals
      add constraint deals_contract_status_check
      check (contract_status in ('draft', 'sent', 'signing', 'signed'));
  end if;
end $$;

update public.deals d
set contract_status = 'sent'
where exists (
  select 1 from public.deal_notifications n
  where n.deal_id = d.id and n.kind = 'signature_sent'
)
and not exists (
  select 1 from public.deal_notifications n
  where n.deal_id = d.id and n.kind = 'tenant_signed'
);

update public.deals d
set contract_status = 'signed'
where exists (
  select 1 from public.deal_notifications n
  where n.deal_id = d.id and n.kind = 'tenant_signed'
);
