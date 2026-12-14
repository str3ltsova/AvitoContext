alter table public.deals drop constraint if exists deals_contract_status_check;

alter table public.deals add constraint deals_contract_status_check
  check (contract_status in ('draft', 'prepared', 'sent', 'signing', 'tenant_signed', 'landlord_signed', 'signed'));
