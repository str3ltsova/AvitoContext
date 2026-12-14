alter table public.deals
  add column if not exists photo_urls text[] not null default '{}';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('deal-photos', 'deal-photos', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Landlords upload their listing photos" on storage.objects;
create policy "Landlords upload their listing photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'deal-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Landlords update their listing photos" on storage.objects;
create policy "Landlords update their listing photos"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'deal-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'deal-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Landlords delete their listing photos" on storage.objects;
create policy "Landlords delete their listing photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'deal-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
