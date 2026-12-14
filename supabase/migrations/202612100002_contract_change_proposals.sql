create table if not exists public.contract_change_proposals (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  clause text not null check (char_length(btrim(clause)) between 1 and 160),
  comment text not null check (char_length(btrim(comment)) between 1 and 3000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists contract_change_proposals_deal_created_idx
  on public.contract_change_proposals (deal_id, created_at desc);

alter table public.contract_change_proposals enable row level security;

drop policy if exists "Deal participants read contract change proposals" on public.contract_change_proposals;
create policy "Deal participants read contract change proposals"
  on public.contract_change_proposals for select to authenticated
  using (exists (
    select 1 from public.deals d
    where d.id = deal_id and (d.tenant_id = (select auth.uid()) or d.landlord_id = (select auth.uid()))
  ));

drop policy if exists "Participants submit contract change proposals" on public.contract_change_proposals;
create policy "Participants submit contract change proposals"
  on public.contract_change_proposals for insert to authenticated
  with check (
    created_by = (select auth.uid()) and status = 'pending'
    and exists (select 1 from public.deals d where d.id = deal_id and (d.tenant_id = (select auth.uid()) or d.landlord_id = (select auth.uid())))
  );

drop policy if exists "Landlords resolve contract change proposals" on public.contract_change_proposals;
create policy "Landlords resolve contract change proposals"
  on public.contract_change_proposals for update to authenticated
  using (status = 'pending' and created_by <> (select auth.uid()) and exists (
    select 1 from public.deals d where d.id = deal_id and (d.tenant_id = (select auth.uid()) or d.landlord_id = (select auth.uid()))
  ))
  with check (
    resolved_by = (select auth.uid()) and status in ('accepted', 'rejected')
    and exists (select 1 from public.deals d where d.id = deal_id and (d.tenant_id = (select auth.uid()) or d.landlord_id = (select auth.uid())))
  );

revoke all on public.contract_change_proposals from anon, public;
grant select, insert, update on public.contract_change_proposals to authenticated;
revoke update on public.contract_change_proposals from authenticated;
grant update (status, resolved_by, resolved_at) on public.contract_change_proposals to authenticated;
