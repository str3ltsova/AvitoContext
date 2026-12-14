create table public.deal_notifications (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (char_length(btrim(kind)) between 1 and 64),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null check (char_length(btrim(body)) between 1 and 500),
  href text not null check (href like '/%'),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index deal_notifications_recipient_created_idx
  on public.deal_notifications (recipient_id, created_at desc);

alter table public.deal_notifications enable row level security;

create policy "Users read their deal notifications"
  on public.deal_notifications for select to authenticated
  using (recipient_id = (select auth.uid()));

create policy "Deal participants notify each other"
  on public.deal_notifications for insert to authenticated
  with check (
    actor_id = (select auth.uid())
    and exists (
      select 1 from public.deals d
      where d.id = deal_id
        and (d.tenant_id = actor_id or d.landlord_id = actor_id)
        and recipient_id = case when d.tenant_id = actor_id then d.landlord_id else d.tenant_id end
    )
  );

create policy "Users mark their notifications read"
  on public.deal_notifications for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

revoke all on public.deal_notifications from anon, public;
grant select, insert, update on public.deal_notifications to authenticated;
revoke update on public.deal_notifications from authenticated;
grant update (read_at) on public.deal_notifications to authenticated;
