-- Run after 003. TV requests find their screen through an index instead of expanding every restaurant.
-- No data changes. Each function keeps its name, arguments, grants and results.
create index if not exists menucast_workspaces_screens_idx
  on public.menucast_workspaces using gin ((data -> 'screens') jsonb_path_ops);

create or replace function public.menucast_device_manifest() returns jsonb
language sql stable security definer set search_path = '' as $$
  select screen -> 'manifest'
  from public.menucast_workspaces w
  cross join lateral jsonb_array_elements(w.data -> 'screens') screen
  where (w.data -> 'screens') @> jsonb_build_array(jsonb_build_object('tokenHash', (select public.menucast_request_hash())))
    and screen ->> 'tokenHash' = (select public.menucast_request_hash())
  limit 1;
$$;

create or replace function public.menucast_device_heartbeat(p_status jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare matched_owner uuid; matched_screen text; key_hash text := public.menucast_request_hash();
begin
  select w.owner_id, screen ->> 'id' into matched_owner, matched_screen
  from public.menucast_workspaces w
  cross join lateral jsonb_array_elements(w.data -> 'screens') screen
  where (w.data -> 'screens') @> jsonb_build_array(jsonb_build_object('tokenHash', key_hash))
    and screen ->> 'tokenHash' = key_hash
  limit 1;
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
    where (w.data -> 'screens') @> jsonb_build_array(jsonb_build_object('tokenHash', (select public.menucast_request_hash())))
      and screen ->> 'tokenHash' = (select public.menucast_request_hash())
      and item ->> 'storagePath' = object_name
      and split_part(object_name, '/', 1) = w.owner_id::text
  );
$$;
