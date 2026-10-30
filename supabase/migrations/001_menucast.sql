-- Run once in the Supabase SQL editor. No service-role key is needed in the app.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.menucast_workspaces (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  revision bigint not null default 0
);
alter table public.menucast_workspaces enable row level security;
create policy "Owners manage their workspace" on public.menucast_workspaces
  for all to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create table if not exists public.menucast_screen_status (
  screen_id text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  status jsonb not null,
  primary key (owner_id, screen_id)
);
alter table public.menucast_screen_status enable row level security;
create policy "Owners read screen status" on public.menucast_screen_status
  for select to authenticated using ((select auth.uid()) = owner_id);

create or replace function public.menucast_request_hash() returns text
language sql stable set search_path = '' as $$
  select encode(extensions.digest(coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-menucast-device-token', ''), 'sha256'), 'hex');
$$;

create or replace function public.menucast_device_manifest() returns jsonb
language sql stable security definer set search_path = '' as $$
  select screen -> 'manifest'
  from public.menucast_workspaces w
  cross join lateral jsonb_array_elements(w.data -> 'screens') screen
  where screen ->> 'tokenHash' = public.menucast_request_hash()
  limit 1;
$$;

create or replace function public.menucast_device_heartbeat(p_status jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare matched_owner uuid; matched_screen text;
begin
  select w.owner_id, screen ->> 'id' into matched_owner, matched_screen
  from public.menucast_workspaces w
  cross join lateral jsonb_array_elements(w.data -> 'screens') screen
  where screen ->> 'tokenHash' = public.menucast_request_hash() limit 1;
  if matched_owner is null then raise exception 'Invalid screen key'; end if;
  if octet_length(p_status::text) > 4096 then raise exception 'Status too large'; end if;
  insert into public.menucast_screen_status(screen_id, owner_id, status)
  values(matched_screen, matched_owner, p_status || jsonb_build_object('id', matched_screen, 'lastSeen', now()))
  on conflict(owner_id, screen_id) do update set status = excluded.status;
end;
$$;

create or replace function public.menucast_can_read_media(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.menucast_workspaces w
    cross join lateral jsonb_array_elements(w.data -> 'screens') screen
    cross join lateral jsonb_array_elements(screen -> 'manifest' -> 'items') item
    where screen ->> 'tokenHash' = public.menucast_request_hash()
      and item ->> 'storagePath' = object_name
      and split_part(object_name, '/', 1) = w.owner_id::text
  );
$$;

revoke all on function public.menucast_device_manifest() from public;
revoke all on function public.menucast_device_heartbeat(jsonb) from public;
revoke all on function public.menucast_can_read_media(text) from public;
grant execute on function public.menucast_device_manifest() to anon, authenticated;
grant execute on function public.menucast_device_heartbeat(jsonb) to anon, authenticated;
grant execute on function public.menucast_can_read_media(text) to anon, authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('menucast-media', 'menucast-media', false, 104857600, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'])
on conflict(id) do nothing;
create policy "Owners upload media" on storage.objects for insert to authenticated
with check (bucket_id = 'menucast-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Owners read media" on storage.objects for select to authenticated
using (bucket_id = 'menucast-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Owners delete media" on storage.objects for delete to authenticated
using (bucket_id = 'menucast-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Paired screens read assigned media" on storage.objects for select to anon, authenticated
using (bucket_id = 'menucast-media' and public.menucast_can_read_media(name));
