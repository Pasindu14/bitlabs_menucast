# Self-hosting MenuCast on a VPS

The VPS runs only the Next.js app. Database, auth and media stay on Supabase, and TVs download media
straight from Supabase Storage, so the server barely uses any bandwidth.

1. Create an Ubuntu 24.04 VPS in an EU region (Germany for an Italian client: GDPR, low latency to Supabase eu-north-1).
2. Add your SSH key, point the domain's A record at the server IP.
3. `ssh root@IP`, then run `bash deploy/setup-server.sh` (after cloning the repo).
4. `cp deploy/.env.example deploy/.env` and fill it in.
5. `docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build`
6. In Supabase → Authentication → URL configuration, set Site URL to `https://DOMAIN` and allow
   `https://DOMAIN/auth/callback` and `https://DOMAIN/auth/callback?next=/account/password`.

Update: `git pull && docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build`
Logs: `docker compose -f deploy/docker-compose.yml logs -f app`
