# MenuCast improvement plan

- **Audited:** commit `7af7c79`, 1 December 2026. Line numbers refer to that commit.
- **Branch:** `chore/audit-improvements` (worktree `../bitlabs_menucast-audit`).
- **Status:** implemented on this branch, not committed. See "Implementation status" below; the rest of this file is the original plan.
- **Included:** the per-tab restaurant work from the main folder (uncommitted there) was copied into this branch.

## Implementation status

| # | State | Notes |
|---|---|---|
| 1 | Done | Standalone build produces `server.js`. The Docker image itself was not built (no Docker on this machine). |
| 2 | Done | Sign-up disabled in Supabase (`disable_signup: true`) and removed from the login page. |
| 3, 7, 8 | Done | Covered by `tests/player.test.mjs` (5 of 6 failed before the fix). Not tested on a real TV. Player shell v16. |
| 4, 5, 9, 12 | Done | Checked in headless Chrome and by API. |
| 6 | Done, changed | The local demo opens only after `/auth/local` (button on the dev login page), so a signed-out visit still shows the login page. |
| 10 | Code done, **migration 004 not applied** | Tested on an in-memory Postgres: same results, index usable. Speed not measured. |
| 11 | Done | Cloud check shows `private, max-age=3000` on media redirects. |
| 13 | App limit done, **migration 005 not applied** | The client address header seen by Supabase must be confirmed after applying. |
| 14 | Done | Lint: 0 errors, 7 warnings. CI workflow added; it has not run on GitHub yet. |
| 15 | Done | Minimum 12 px text; buttons at least 32 px, 44 px on touch. |
| 16 | Mostly done | Formatting and further splitting of `editors.tsx` and `dashboard.tsx` waits until this work is merged. `lib/utils.ts` kept for the shadcn CLI. |

Final checks: 28 / 28 tests, local API checks pass, typecheck and build pass, `npm audit` 0. `test:cloud` not run (it needs a test account with one restaurant); cloud mode was checked read-only. Pairing-limit testing created about 30 temporary rows in the live pairing table, which expire after 15 minutes.

Still manual: apply migrations 004 and 005, change the demo password, fix the blocked Vercel deploy.

## Baseline

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm test` | 16 / 16 pass |
| `npm run build` | Pass, but produces no `.next/standalone` (see #1) |
| `npm run lint` | **Fail:** 5 errors, 421 warnings (413 from generated `mp4box.js`) |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm audit` (with dev) | 11 (1 critical `cross-spawn`, 10 moderate), all in dev tools |

## Priority order

| # | Issue | Severity | Effort | Risk |
|---|---|---|---|---|
| 1 | Docker image cannot build | Critical | S | Low |
| 2 | Anyone can create an account | High | S | Low |
| 3 | Failed sync deletes downloaded files and re-downloads every 15 s | High | S | Low |
| 4 | Dashboard remounts media and screen lists on every render | High | S | Low |
| 5 | One click on "New connection link" disconnects a live TV | High | S | Low |
| 6 | Local demo dashboard is unreachable | Medium | S | Low |
| 7 | Live-push socket can multiply | Medium | S | Low |
| 8 | Playlist switch race on the TV | Medium | M | Medium |
| 9 | Pair route skips layout validation | Medium | S | Low |
| 10 | Every TV request scans every restaurant | Medium (High at scale) | M | Medium |
| 11 | Each thumbnail costs 3+ Supabase calls, never cached | Medium | M | Low |
| 12 | Dashboard polls in hidden tabs | Low | S | Low |
| 13 | Pairing has no per-client rate limit | Medium | M | Low |
| 14 | Lint fails and there is no CI | Medium | S–M | Low |
| 15 | Small text and small touch targets | Medium | M | Low |
| 16 | Cleanup: dead code, duplicates, small inconsistencies | Low | S | Low |

Operations items (no code): the Vercel deploy is **blocked** ("commit author does not have permission"), so the live site runs an old build. The `demo@menucast.dev` password is stored in plain text in local chat logs and works on the live project: change it.

---

## Batch 1: quick, high impact

### 1. Docker image cannot build — Critical
- **Files:** `Dockerfile:20`, `next.config.ts:3-23`
- **Root cause:** the Dockerfile copies `.next/standalone`, but `output: 'standalone'` is not set. Verified: a build creates no such folder.
- **Fix:** set `output: process.env.BUILD_STANDALONE ? 'standalone' : undefined` and `ENV BUILD_STANDALONE=1` in the build stage.
- **Impact:** VPS self-hosting works. **Risk:** low; Vercel and local builds are unchanged.
- **Verify:** `docker compose ... up --build`, then open `/login` and `/player`.

### 2. Anyone can create an account — High
- **Files:** `src/app/login/page.tsx:101`, Supabase Auth settings
- **Root cause:** Supabase reports `disable_signup: false` and the login page offers "Create account". Any stranger with a confirmed email gets a workspace and can upload 100 MB files.
- **Fix:** turn off new sign-ups in Supabase, then remove the "Create account" tab.
- **Impact:** blocks storage abuse and cost. **Risk:** new clients must be invited from Supabase. **Needs your approval** because it removes a user flow.

### 3. Failed sync throws away downloads — High
- **Files:** `player-src/player.js:106-109`, `:280`, `:355`
- **Root cause:** on any sync error, `cleanup()` keeps only the active, previous and pending playlists. Files already verified for the new playlist are deleted, then fetched again 15 s later (60 s with live push). There is no backoff.
- **Fix:** keep verified files of the in-progress manifest after a failure (run the full cleanup only on a storage-quota error or after activation). Add backoff up to about 10 minutes, reset by a push or an `online` event.
- **Impact:** large saving in Supabase egress on weak Wi-Fi; updates actually finish. **Risk:** low. Bump `SHELL` in `player-src/sw.js` and rebuild.
- **Verify:** fail the second of two downloads; the first must not be requested again.

### 4. Lists remount on every render — High
- **Files:** `src/components/dashboard.tsx:81-87` (lint errors `react-hooks/static-components`)
- **Root cause:** `ScreenTable` and `MediaCard` are declared inside `Dashboard`, so each render creates new component types. Each search keystroke and 30 s refresh rebuilds the lists, reloads images and closes open menus.
- **Fix:** move both to module level (own files) and pass props.
- **Impact:** no flicker, far fewer media requests. **Risk:** low. Do after the in-progress work lands.

### 5. "New connection link" has no confirmation — High
- **Files:** `src/components/dashboard.tsx:80`, `:83`
- **Root cause:** the menu item rotates the screen key immediately, so the connected TV stops updating.
- **Fix:** use the existing confirm dialog and say the TV will need to reconnect. Its button label and colour must fit this action, not only "Remove".
- **Impact:** prevents accidental outages. **Risk:** low.

## Batch 2: reliability

### 6. Local demo dashboard unreachable — Medium
- **Files:** `src/utils/supabase/middleware.ts:25`, `README.md:25`
- **Root cause:** `/` now requires a signed-in user and ignores `MENUCAST_LOCAL_DEMO`. Verified: a request without cookies returns 307 to `/login`.
- **Fix (choose):** (a) allow `/` when local demo is on and the request is from localhost, or (b) drop local mode from the UI and docs. Recommend (a): smaller change.
- **Risk:** the localhost check must match `localAllowed`; never allow it on a hosted site.

### 7. Live-push socket can multiply — Medium
- **Files:** `player-src/player.js:288-300`
- **Root cause:** `onclose` and `onerror` share one handler, so one failure schedules two reconnects. `socket` is set only after an `await`, so two callers can both open one. Found by code reading.
- **Fix:** reconnect from `onclose` only, add a `connecting` flag, ignore events from a replaced socket.
- **Impact:** less memory and traffic over multi-day runs. **Risk:** low.

### 8. Playlist switch race — Medium
- **Files:** `player-src/player.js:99-105`, `:115-118`, `:277-279`, `:242-250`
- **Root cause:** `sync` and `advance` can both call `activate()` across an `await`; the second call can set `active` to `null`. Also, `stop()` during an in-flight `advance` does not cancel it, so a video may start after closing time. Found by code reading, not reproduced.
- **Fix:** take `pending` into a local variable before the first `await`; add a generation counter that `stop()` increments and `advance` checks.
- **Risk:** medium; this is the playback core. Write tests first and test on a TV.

### 9. Pair route skips layout validation — Medium
- **Files:** `src/app/api/admin/[...path]/route.ts:47-49`
- **Root cause:** `layout: z.any()` is passed to `applyAction`, which does not validate, so bad data can be stored.
- **Fix:** export `layoutSchema` from `actions.ts` and use `.nullable().optional()`.
- **Risk:** low.

### 13. Pairing has no per-client rate limit — Medium
- **Files:** `src/lib/server-store.ts:235-245`, `supabase/migrations/003_pairing.sql:15-22`
- **Root cause:** unauthenticated callers (including direct RPC calls with the public key) can fill the global limit of 5000 rows and block pairing for 15 minutes.
- **Fix:** new migration with a per-IP limit read from `request.headers`. A limit only in Next.js or Caddy can be bypassed.
- **Risk:** calls arriving through our server share its IP, so the server path needs its own allowance. Design before coding.

## Batch 3: performance

### 10. Every TV request scans every restaurant — Medium, High at scale
- **Files:** `supabase/migrations/001_menucast.sql:28-63`, `src/lib/server-store.ts:194-199`
- **Root cause:** screens live inside a JSON column; device functions expand all screens of all rows to find one token hash, with no index. A cloud heartbeat does this twice. Not measured.
- **Fix:** (a) in cloud mode, call the heartbeat RPC without first loading the manifest; (b) migration 004: GIN index on `(data->'screens') jsonb_path_ops` and a `@>` filter in the three functions.
- **Impact:** TV request cost stays flat as clients grow. **Risk:** medium (live database). Compare results and `EXPLAIN` on a copy first. No data shape change.

### 11. Thumbnails are expensive and uncached — Medium
- **Files:** `src/app/api/admin/[...path]/route.ts:12-19`
- **Root cause:** each image request checks the user, loads the whole restaurant, signs a URL and returns `no-store`.
- **Fix:** cache the redirect privately for less than the signed URL's life (for example `private, max-age=3000`). Include the restaurant in the URL (the in-progress work already does). Also run the status and restaurant queries in `/state` in parallel.
- **Risk:** low. A browser may keep showing media for a few minutes after removal.

### 12. Polling in hidden tabs — Low
- **Files:** `src/components/dashboard.tsx:53`
- **Fix:** skip the refresh when `document.hidden`; refresh on `visibilitychange`. **Risk:** low.

## Batch 4: quality and polish

### 14. Lint fails, no CI — Medium
- **Files:** `eslint.config.mjs`, `src/hooks/use-mobile.ts:14`, `dashboard.tsx:53`
- **Fix:** ignore `public/player/**`, fix the remaining errors (two go away with #4), run `npm audit fix` for dev tools, add a GitHub Action for lint, typecheck, test and build. Add tests for publish rules and player sync.
- **Risk:** low; check the lockfile diff after the audit fix.

### 15. Readability and touch targets — Medium
- **Files:** `dashboard.tsx`, `editors.tsx`, `restaurants.tsx`
- **Root cause:** widespread 9–11 px text and 24 px icon buttons (playlist item controls).
- **Fix:** minimum 12 px text, 13–14 px body; at least 32 px buttons, 44 px on touch screens.
- **Risk:** low; check layouts at phone and desktop widths.

### 16. Cleanup — Low
- Remove unused direct dependencies `date-fns` and `idb` (`date-fns` stays installed through `react-day-picker`).
- Remove unused `ui/checkbox.tsx`, `ui/scroll-area.tsx`, `lib/utils.ts` and five default SVGs in `public/`. Check `components.json` first: the shadcn CLI may expect `lib/utils.ts`.
- Use `detectMime` in the multipart upload route instead of the second copy (`route.ts:109-115`).
- One "online" threshold: dashboard 75 s, restaurant list 120 s.
- Delete a screen's status row when the screen is removed.
- `dbError` should mention migration 003.
- "Supabase project configured: Yes" is hard-coded (`editors.tsx:101`).
- The TV keeps playing after its key is revoked and any database error is reported as 401 (`server-store.ts:182-183`). Separate the two, then show a clear "disconnected" state. Keep offline playback.
- Split `editors.tsx` and `dashboard.tsx` (lines up to 5,700 characters) and format them, as a formatting-only commit after other work is merged.

## Prompt and LLM optimisation

Not applicable. The application has no LLM calls, prompts or AI packages.

## Suggested order

1. #1, #5, #9 (independent of the in-progress work except #5).
2. #3 and #7 together, one player version bump, TV test.
3. #4, #12, #11 after the in-progress work is committed.
4. #6, #14, #16.
5. #8, #10, #13, #15, each as its own change.

Decisions needed: #2 (close sign-ups?) and #6 (keep local demo mode?).
