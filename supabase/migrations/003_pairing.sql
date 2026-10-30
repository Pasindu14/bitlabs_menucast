-- Run after 002. Short pairing codes: a TV shows a code, the signed-in admin enters it, the TV receives its screen key once.
create table if not exists public.menucast_pairings (
  code text primary key,
  secret_hash text not null,
  token text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes'
);
alter table public.menucast_pairings enable row level security;
revoke all on table public.menucast_pairings from public, anon, authenticated;
-- No policies: the table is only reachable through the functions below.

drop function if exists public.menucast_pair_start(text);
-- The server generates the code and secret (CSPRNG); the database only stores the secret's hash.
create or replace function public.menucast_pair_start(p_code text, p_secret_hash text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_code !~ '^[A-Z0-9]{6}$' or p_secret_hash !~ '^[a-f0-9]{64}$' then raise exception 'Invalid pairing request'; end if;
  delete from public.menucast_pairings where expires_at < now();
  if (select count(*) from public.menucast_pairings) > 5000 then raise exception 'Too many pairing requests. Try again shortly.'; end if;
  insert into public.menucast_pairings (code, secret_hash) values (p_code, p_secret_hash);
end;
$$;

-- The TV polls with its secret. A claimed screen key is returned once, then the row is deleted.
create or replace function public.menucast_pair_poll(p_code text, p_secret_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare row public.menucast_pairings;
begin
  select * into row from public.menucast_pairings where code = p_code and secret_hash = p_secret_hash;
  if not found or row.expires_at < now() then return jsonb_build_object('status', 'expired'); end if;
  if row.token is null then return jsonb_build_object('status', 'pending'); end if;
  delete from public.menucast_pairings where code = p_code;
  return jsonb_build_object('status', 'paired', 'token', row.token);
end;
$$;

-- Signed-in admins only.
create or replace function public.menucast_pair_check(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Not signed in'; end if;
  return exists (select 1 from public.menucast_pairings where code = p_code and token is null and expires_at > now());
end;
$$;

create or replace function public.menucast_pair_claim(p_code text, p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Not signed in'; end if;
  if p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid key'; end if;
  update public.menucast_pairings set token = p_token, expires_at = now() + interval '10 minutes'
    where code = p_code and token is null and expires_at > now();
  if not found then raise exception 'That code was not found or has expired.'; end if;
end;
$$;

revoke all on function public.menucast_pair_start(text, text), public.menucast_pair_poll(text, text), public.menucast_pair_check(text), public.menucast_pair_claim(text, text) from public, anon, authenticated;
grant execute on function public.menucast_pair_start(text, text), public.menucast_pair_poll(text, text) to anon, authenticated;
grant execute on function public.menucast_pair_check(text), public.menucast_pair_claim(text, text) to authenticated;
