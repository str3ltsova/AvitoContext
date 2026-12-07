-- Keep any existing roles and profile rows. This migration also bootstraps
-- profiles on a clean database so the schema is reproducible from the repo.
do $$
begin
  create type public.user_role as enum ('visitor', 'admin');
exception
  when duplicate_object then null;
end;
$$;

alter type public.user_role add value if not exists 'tenant';
alter type public.user_role add value if not exists 'landlord';

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role public.user_role not null default 'visitor',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon;
grant select on public.profiles to authenticated;
revoke insert, update, delete on public.profiles from public, anon, authenticated;

create or replace function public.kt3_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'::public.user_role
  );
$$;
grant execute on function public.kt3_is_admin() to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_select_own'
  ) then
    create policy "profiles_select_own"
      on public.profiles for select to authenticated
      using ((select auth.uid()) = id);
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_select_admin_kt3'
  ) then
    create policy "profiles_select_admin_kt3"
      on public.profiles for select to authenticated
      using ((select public.kt3_is_admin()));
  end if;
end;
$$;

revoke all on function public.kt3_is_admin() from public, anon;
