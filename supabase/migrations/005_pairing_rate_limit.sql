-- Run after 004. One caller can no longer fill the pairing table and block everyone else.
-- The limit also covers direct calls with the public key. Requests relayed by the app server share its address,
-- so the allowance is generous here and the app applies its own, tighter limit per TV address.
alter table public.menucast_pairings add column if not exists client_hash text;
create index if not exists menucast_pairings_client_idx on public.menucast_pairings (client_hash);

create or replace function public.menucast_pair_start(p_code text, p_secret_hash text) returns void
language plpgsql security definer set search_path = '' as $$
declare headers jsonb; client text;
begin
  if p_code !~ '^[A-Z0-9]{6}$' or p_secret_hash !~ '^[a-f0-9]{64}$' then raise exception 'Invalid pairing request'; end if;
  headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  client := encode(extensions.digest(coalesce(headers ->> 'cf-connecting-ip', nullif(split_part(headers ->> 'x-forwarded-for', ',', 1), ''), 'unknown'), 'sha256'), 'hex');
  delete from public.menucast_pairings where expires_at < now();
  if (select count(*) from public.menucast_pairings where client_hash = client) >= 200 then raise exception 'Too many pairing requests. Try again shortly.'; end if;
  if (select count(*) from public.menucast_pairings) > 5000 then raise exception 'Too many pairing requests. Try again shortly.'; end if;
  insert into public.menucast_pairings (code, secret_hash, client_hash) values (p_code, p_secret_hash, client);
end;
$$;
