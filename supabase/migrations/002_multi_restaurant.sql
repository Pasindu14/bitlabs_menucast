-- Run after 001. One account (the superadmin) can own many restaurants; each restaurant is one workspace row.
alter table public.menucast_workspaces add column if not exists id uuid not null default gen_random_uuid();
alter table public.menucast_workspaces add column if not exists created_at timestamptz not null default now();
alter table public.menucast_workspaces add column if not exists name text generated always as (coalesce(data -> 'settings' ->> 'name', '')) stored;
alter table public.menucast_workspaces drop constraint if exists menucast_workspaces_pkey;
alter table public.menucast_workspaces add primary key (id);
create index if not exists menucast_workspaces_owner_idx on public.menucast_workspaces (owner_id, created_at);

-- Removing a restaurant also removes its screens' status rows.
drop policy if exists "Owners delete screen status" on public.menucast_screen_status;
create policy "Owners delete screen status" on public.menucast_screen_status
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- Summary used by the restaurant switcher. Runs as the caller, so row-level security applies.
create or replace function public.menucast_list_restaurants()
returns table (id uuid, name text, screens int, media int, playlists int, online int, created_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select w.id, w.name,
    jsonb_array_length(coalesce(w.data -> 'screens', '[]'::jsonb)),
    jsonb_array_length(coalesce(w.data -> 'media', '[]'::jsonb)),
    jsonb_array_length(coalesce(w.data -> 'playlists', '[]'::jsonb)),
    (select count(*)::int from public.menucast_screen_status s
      where s.owner_id = w.owner_id
        and s.screen_id in (select e ->> 'id' from jsonb_array_elements(coalesce(w.data -> 'screens', '[]'::jsonb)) e)
        and (s.status ->> 'lastSeen')::timestamptz > now() - interval '2 minutes'),
    w.created_at
  from public.menucast_workspaces w
  where w.owner_id = (select auth.uid())
  order by w.created_at, w.id;
$$;

-- First sign-in creates exactly one restaurant, even when several requests arrive together.
create or replace function public.menucast_ensure_workspace(p_data jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare uid uuid := (select auth.uid()); found uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  perform pg_advisory_xact_lock(hashtext('menucast:' || uid::text));
  select w.id into found from public.menucast_workspaces w where w.owner_id = uid order by w.created_at, w.id limit 1;
  if found is null then
    insert into public.menucast_workspaces (owner_id, data, revision) values (uid, p_data, 0) returning id into found;
  end if;
  return found;
end;
$$;

revoke all on function public.menucast_list_restaurants() from public, anon;
revoke all on function public.menucast_ensure_workspace(jsonb) from public, anon;
grant execute on function public.menucast_list_restaurants() to authenticated;
grant execute on function public.menucast_ensure_workspace(jsonb) to authenticated;
