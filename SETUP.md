# Bitlabs MenuCast setup

The project is in `E:\Github\bitlabs_menucast`. The supplied Supabase URL and publishable key are in the ignored `.env.local` file.

## Start the website

```powershell
cd E:\Github\bitlabs_menucast
npm install
npm run dev -- --hostname 127.0.0.1
```

Open http://127.0.0.1:3000. For a production build, run `npm run build`, then `npm run start -- --hostname 127.0.0.1`.

## Supabase setup (cloud mode)

Steps 2 and 2b are **already applied** to project `kscstizgnhlhvytwqfzz` (tables, row-level security, device RPCs and the private `menucast-media` bucket). Steps 3 and 4 remain manual.

1. Open the SQL editor for project `kscstizgnhlhvytwqfzz`.
2. Run the complete contents of `supabase/migrations/001_menucast.sql` once, then `supabase/migrations/002_multi_restaurant.sql` (several restaurants per account), then `supabase/migrations/003_pairing.sql` (TV pairing codes). Those three are already applied to the project above. Then run `004_device_lookup_index.sql` (faster TV requests), `005_pairing_rate_limit.sql` (pairing abuse limit) and `006_public_menu.sql` (the guest menu behind each restaurant's QR code, plus a **public** `menucast-menu` bucket for its cover photo). Optional: set `NEXT_PUBLIC_MENU_ORIGIN` to the final domain (for example `https://menu.example.it`) so the QR codes point there; without it they use the address the console is open on. It creates the workspace and screen-status tables, row-level security, device RPCs, and a **private** `menucast-media` bucket.
3. In Authentication → URL configuration, allow `http://127.0.0.1:3000/auth/callback` and `http://127.0.0.1:3000/auth/callback?next=/account/password` for local development. Add equivalent HTTPS callbacks for your deployment. Set the production Site URL when you deploy.
4. Public sign-up is off. Create each account in Supabase → Authentication → Users (**Add user**, or **Invite**), and keep **Allow new users to sign up** disabled. Then sign in at `/login`.
   For local development without an account, set `MENUCAST_LOCAL_DEMO=true` and open `/auth/local` (this computer only; visiting `/login` leaves the demo).
5. A signed-in account is a superadmin who can own many restaurants. Use the switcher at the top of the sidebar, or **All restaurants**, to add, open and remove them. Each restaurant has its own media, playlists, screens, business hours and activity; nothing is shared between them. The current choice is remembered in a cookie. Deleting a restaurant deletes its media files and screens (the last restaurant cannot be deleted). Each screen key belongs to one restaurant.
6. A signed-in account uses its own Supabase workspace. Local demo data does **not** migrate automatically; upload your real content after signing in.

No service-role key is required or exposed by this implementation. The publishable key cannot create database schema. Rotate the database password you shared during setup (Settings → Database).

## Try the player

1. Upload images/videos from Media library (or use the three bundled samples).
2. Create/edit a playlist. Images support 3–3600 seconds each; videos play to completion.
3. Connect a screen, select its playlist, and copy the private connection link. Creating a screen immediately publishes its selected playlist to that screen.
4. **Pair with a code (easiest for shops):** open `https://your-domain/player` on the TV. It shows a code such as `NN5-DVV`. Choose the restaurant in the dashboard, then Screens → Connect screen, type the code and pick the playlist. The TV connects by itself and downloads its content. Codes last 15 minutes and a new one appears automatically. The screen key is handed to the TV once and is never shown. Or: open the private connection link on the screen instead.
   Link method: open the link on the screen. Use **Enter fullscreen**. Muted playback is the default because browser audio autoplay can require a gesture.
5. Open **Details** to check downloaded content and whether persistent browser storage was granted.
6. Disconnect the internet **after** the download completes. Reload the same player URL and confirm playback resumes from saved data.

For a real TV, use an HTTPS deployment. A LAN URL such as `http://192.168.x.x` is not a secure context and cannot provide this service-worker implementation's offline guarantees. Local demo access is restricted to localhost; sign in and use Supabase for actual remote devices.

## Scheduling

Enable Business hours, set the restaurant's IANA timezone, and save. Hours are included in each screen's manifest. Closing time is exclusive, matching opening/closing times mean 24 hours, and closing before opening means overnight hours. Holiday closure dates override overnight carryover. Closing pauses audio/video and makes the player black. Opening resumes the local playlist while the player remains running.

## Deployment boundaries

- Use a Node-compatible Next.js host and configure the two Supabase environment variables. Set `MENUCAST_LOCAL_DEMO=false` in hosted environments.
- Cloud mode uploads go straight from the browser to private Supabase Storage with a signed upload URL, and screens download straight from Storage with signed URLs, so host body limits do not apply. The server then streams each upload once to check its type and compute its checksum. Files are limited to 100 MB (Supabase free plans cap objects at 50 MB; raise the project limit for larger files). Local demo mode still proxies through Next.js. Cancelled uploads can leave an unregistered object in Storage.
- Uploads are stored as received. Run `npm run optimize -- <file or folder>` (needs FFmpeg) to convert videos to 1080p H.264/AAC faststart MP4 in `optimized/` before uploading. It is a local tool, not a hosted background worker.
- One account owns every restaurant it creates (a single superadmin). Staff roles or per-restaurant managers, billing, analytics, and device-level restart/power control are not implemented.
- Publishing sends a Supabase Realtime broadcast on a per-screen channel (named from the hash of the screen key), so connected screens sync immediately. The message only means "sync now"; screens still poll every 15 seconds (every 60 seconds while push is connected) and report status every 30 seconds. New media starts only after the download has completed and the player reaches a safe transition.
- Offline playback requires the player shell, media, and schedule to remain stored. Browser eviction, manual clearing, and incompatible webOS APIs remain device-specific limits.
- The TV player uses modern browser APIs including module scripts, Cache Storage, IndexedDB, Web Crypto, AbortSignal.timeout, and service workers. Older webOS releases need compatibility work or a packaged platform adapter. No webOS model is certified by this build.
- Keep devices' clocks accurate. The browser cannot turn on a powered-off TV or restart a completely frozen browser.
- Screen keys grant read access to that screen's published media. Rotating/removing a key blocks future server requests; it cannot remotely erase a disconnected device's cached files. Disconnect on the device to clear its local media.

## Validation

```powershell
npm run build
npm test
# While the local server is running:
npm run test:api
# Cloud mode, with a confirmed test account (creates and removes its own records):
$env:MENUCAST_TEST_EMAIL="..."; $env:MENUCAST_TEST_PASSWORD="..."; npm run test:cloud
```

The API suite only accepts local mode, creates temporary test records, then removes them. The schedule suite covers timezone boundaries, overnight hours, holidays, 24-hour days, and DST. The service-worker suite exercises cached shell/media responses and valid/invalid range requests in a Node harness.

Still required: real browser visual QA, full offline reload and video-decoding tests on a TV, and a multi-day endurance test. Browser automation was blocked by the app's access policy during development; no browser-level success is claimed.

## Pushing changes to a screen

- **Screens → ⋯ → Edit screen & layout** can give one screen its own layout instead of its playlist's. **Save and push** applies the playlist, layout and display settings to that TV straight away.
- **Screens → ⋯ → Push latest changes now** re-sends the screen's current playlist (for example after editing and saving it) and the TV switches within seconds, even mid-video.
- Publishing a playlist from **Playlists** still waits for the current video or slide to finish on each TV, so nothing is cut off.
