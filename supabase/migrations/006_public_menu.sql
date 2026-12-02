-- Run after 005. Guest menus: the published snapshot behind each restaurant's QR code (/m/<slug>), plus a public bucket
-- for menu pictures. Owners write their own rows; guests read one menu at a time by its slug through a function.

create table if not exists public.menucast_public_menus (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
  workspace_id uuid not null unique references public.menucast_workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null check (octet_length(data::text) < 600000),
  published_at timestamptz not null default now()
);
alter table public.menucast_public_menus enable row level security;

drop policy if exists "Owners manage their menus" on public.menucast_public_menus;
create policy "Owners manage their menus" on public.menucast_public_menus
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.menucast_workspaces w where w.id = workspace_id and w.owner_id = (select auth.uid()))
  );

-- Guests (no login) read exactly one published menu by slug; the table itself is never listable.
create or replace function public.menucast_public_menu(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select m.data from public.menucast_public_menus m where m.slug = lower(p_slug) limit 1;
$$;
revoke all on function public.menucast_public_menu(text) from public;
grant execute on function public.menucast_public_menu(text) to anon, authenticated;

-- Menu pictures are public by design (guests' phones load them directly). Owners write only inside their own folder.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('menucast-menu', 'menucast-menu', true, 15728640, array['image/jpeg', 'image/png', 'image/webp'])
on conflict(id) do nothing;

drop policy if exists "Owners add menu pictures" on storage.objects;
create policy "Owners add menu pictures" on storage.objects for insert to authenticated
with check (bucket_id = 'menucast-menu' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Owners read menu pictures" on storage.objects;
create policy "Owners read menu pictures" on storage.objects for select to authenticated
using (bucket_id = 'menucast-menu' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Owners delete menu pictures" on storage.objects;
create policy "Owners delete menu pictures" on storage.objects for delete to authenticated
using (bucket_id = 'menucast-menu' and (storage.foldername(name))[1] = (select auth.uid())::text);
