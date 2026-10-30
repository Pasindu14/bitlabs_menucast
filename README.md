# Bitlabs MenuCast

Local-first restaurant signage: a responsive shadcn/ui administration dashboard and an independent fullscreen TV player.

**Next.js 16.4.3 · React 19.3.1 · TypeScript · Tailwind 4.3.3 · shadcn/ui · Supabase**

## Run

```sh
npm install
npm run dev -- --hostname 127.0.0.1
```

Open http://127.0.0.1:3000. See [SETUP.md](SETUP.md) for Supabase setup, player connection, scheduling, and deployment requirements.

## Included

- Official shadcn Sidebar, mobile drawer, dialogs, cards, tables, tabs, inputs, selects, switches, progress, and toast notifications.
- Media upload, filtering, preview, and deletion protection.
- Ordered playlists, image timing, draft/publish separation, and per-screen assignment.
- Per-screen keys, local-content reporting, fit/fill, and muted playback.
- Weekly hours, overnight schedules, IANA timezones, and holiday closures.
- Standalone player shell cached with a service worker; verified media in Cache Storage; atomic manifest switching in IndexedDB.
- Next.js 16 `proxy.ts` session refresh with the Supabase browser/server helpers.
- RLS-isolated cloud workspaces and private media; localhost-only persistent development storage.

## Structure

```text
src/app/                 Next.js dashboard, auth, and API routes
src/components/ui/       Official shadcn components
src/components/          Dashboard and editor compositions
src/utils/supabase/      Browser, server, and session helpers
src/lib/                 Types, validated actions, storage adapter
public/player/           Independent offline-first player
public/demo/             Three original sample menu-board SVGs
supabase/migrations/     Database + RLS + private bucket setup
 tests/                  Schedule, service-worker, and API checks
```

Local development state lives in `.menucast/` (gitignored). Signed-in users use Supabase instead. The two workspaces are intentionally separate.

## Checks

```sh
npm run build
npm test
npm run test:api  # requires the local server; creates and cleans up test records
```

See SETUP.md for tested behavior and remaining device/cloud validation. This is a working first implementation, not a claim of certified webOS or multi-day unattended operation.
