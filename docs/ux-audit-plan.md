# MenuCast UI/UX audit and improvement plan

- **Audited:** commit `cdc6e05`, 1 December 2026. Line numbers refer to that commit.
- **Method:** code reading, plus headless Chrome screenshots of the local demo (1440×900, 1366×650, 390×844).
- **Proof:** "Seen" = reproduced in the browser. "Code" = found by reading, not reproduced.
- **Not tested:** real TV, iOS, screen reader, live upload, restaurant switching, cloud mode.
- **Status:** all 28 items implemented on 1 December 2026, not committed. The tables below are the original findings.
- **Verified:** 38 unit tests, lint (0 errors), typecheck, build, and a headless Chrome run on the local demo (pairing, upload, publish, removal, hours, offline, three screen widths).
- **Still unverified:** real TV, iOS, screen reader, cloud mode (including video thumbnail bandwidth), haptics on a phone.
- **Differs from the plan:** #20 adds media with one tap per item instead of a multi-select. #5 keeps unsaved business hours across pages instead of asking before leaving.
- **Effort:** S = under 1 hour, M = half a day, L = 1 day or more.

## Batch 1: broken or misleading (do first)

| # | Issue and files | Fix | Impact | Effort | Proof |
|---|---|---|---|---|---|
| 1 | **Screen dialog runs off the screen.** At 650 px height it spans −284 to 934 px, so title and Save are unreachable. `editors.tsx:60`, `ui/dialog.tsx:56` | `max-height: 90dvh` with scrolling body and fixed footer on every dialog | Setup works on laptops and phones | S | Seen |
| 2 | **Dashboard contradicts itself.** "1 published playlists" while the card says "Draft"; "Make your first playlist" when one exists. `dashboard.tsx:119-126` | One status: Draft / Unpublished changes / Live. Count only live. Hero link follows real state | Users trust what they see | S | Seen |
| 3 | **Offline screens look healthy.** Green "files cached" tick, no last-seen time, "0 online" shown quietly. `screen-table.tsx:42-64`, `dashboard.tsx:120` | Show "Offline · last seen 5m ago", grey the tick, warning style when any screen is down | Dead TVs get noticed | S | Seen |
| 4 | **Wrong state while loading.** Header says "Local workspace" and "Sign in" before data arrives; restaurant switch blanks the sidebar. `dashboard.tsx:40-45,90,112,116` | Neutral placeholders; keep restaurant list during switch; skeleton shaped like each view | No flicker or layout jump | M | Code |
| 5 | **Unsaved work vanishes.** Esc or outside click closes playlist and screen editors; changing page drops hour edits. `editors.tsx:60,91,95` | Dirty check, "Discard changes?" dialog, sticky "Unsaved changes · Save" bar on hours | No lost work | M | Code |
| 6 | **Search with no match says "Upload media".** Playlists show a blank area. `dashboard.tsx:125-126` | "No results for …" with Clear search | Less confusion | S | Seen |
| 7 | **Holiday date can default to yesterday.** UTC date is used; in Sri Lanka this happens before 5:30 am. `editors.tsx:96` | Use the local date | Correct closures | S | Code |
| 8 | **Toasts follow the OS dark theme** in a light app. `ui/sonner.tsx:8` (no ThemeProvider) | `theme="light"` | Consistent look | S | Code |
| 9 | **Upload dialog keeps old state.** Files stay after Cancel, progress is not reset, one big file rejects the whole selection, wrong types fail late, owners see "npm run optimize". `editors.tsx:35-53` | Reset on close, validate per file, drag highlight, plain-language hint | Fewer failed uploads | S | Code |

## Batch 2: feedback and feel

| # | Issue and files | Fix | Impact | Effort | Proof |
|---|---|---|---|---|---|
| 10 | **Publish and delete give no local feedback.** One global `busy`; no spinner on Publish, confirm, remove, settings save. `dashboard.tsx:74-76,126,135,141` | Pending state per action; button shows Publishing… then ✓ | Every tap answers instantly | M | Code |
| 11 | **Toast waits for a full reload.** `dashboard.tsx:75` | Show success on server reply, refresh behind it. Optimistic only for media and playlist removal, with rollback | Feels much faster | S | Code |
| 12 | **Browser Back leaves the dashboard; scroll position carries over.** `use-view.ts:18`, `dashboard.tsx:113` | `pushState`, reset scroll, 150 ms fade on view change | Natural navigation | S | Code |
| 13 | **No offline state.** Raw fetch error plus "Sign in" button. `dashboard.tsx:64,115` | "You're offline" banner, keep last data, retry on `online`; Sign in only on 401. Add `app/error.tsx` | Calm failure | S | Code |
| 14 | **Little press and hover response.** 1 px press only. `ui/button.tsx:6`, `media-card.tsx:15` | Press scale 0.98, card hover lift, 150–200 ms ease-out. Reduced motion already handled (`globals.css:151`) | Tactile, premium | S | Code |
| 15 | **Delete is refused only after confirming.** `dashboard.tsx:99`, `actions.ts:35,57` | Say "Used in 2 playlists" up front and disable | No dead ends | S | Code |
| 16 | **Login button re-enables during redirect;** no show-password. `login/page.tsx:88-92`, `account/password/page.tsx` | Stay busy until navigation; eye toggle; show the 8-character rule up front | Smoother first impression | S | Code |

## Batch 3: engagement (honest rewards)

| # | Issue and files | Fix | Impact | Effort | Proof |
|---|---|---|---|---|---|
| 17 | **Marketing banner pushes status below the fold.** `dashboard.tsx:119` | New users: 4-step checklist with progress (Upload → Playlist → Publish → Pair). Set up: live banner "3 of 3 screens live" | Clear next step; reason to return | M | Seen |
| 18 | **Publish and pairing end at a toast.** `dashboard.tsx:82,126` | Follow screen status: "Updating 1 of 3… All screens live ✓". Poll every 3 s while waiting | The main reward moment | M | Code |
| 19 | **Videos have no thumbnail**, so they look identical. `media-card.tsx:16`, `dashboard.tsx:126` | First-frame preview (`preload="metadata"`), duration badge. Watch bandwidth in cloud mode | Find content at a glance | M | Seen |
| 20 | **Playlist building is slow:** add one at a time from a names-only list; no total loop time. `editors.tsx:88-91` | Thumbnail grid with multi-select, loop length, "Save and publish" | Far fewer clicks | L | Code |
| 21 | **No haptics.** | `navigator.vibrate(10)` on publish and pair success; off with reduced motion. Android only; iOS Safari has no support | Small mobile polish | S | n/a |

## Batch 4: TV player (bump `SHELL`, test on a real TV)

| # | Issue and files | Fix | Impact | Effort | Proof |
|---|---|---|---|---|---|
| 22 | **Hard cuts and possible black flash** between video and image. `player.js:177-181` | Decode image first, then 300 ms crossfade; keep old frame until ready | Biggest visible quality gain for diners | M | Code |
| 23 | **Player is lime green with a "▥" mark;** admin is Bitlabs orange. `player.css`, `index.html:6` | Use orange and the logo | One brand | S | Seen |
| 24 | **Setup polish:** Disconnect shows before connecting, text-only download progress, cursor stays visible, browser `confirm()`. `index.html:14`, `player.js:31,296` | Hide when unpaired, progress bar, `cursor:none` when quiet, in-page confirm | Cleaner TV | S | Seen / Code |

## Batch 5: accessibility and polish

| # | Issue and files | Fix | Impact | Effort | Proof |
|---|---|---|---|---|---|
| 25 | **White on orange is about 3.3:1** (needs 4.5:1). `globals.css:58` | Darker button fill `#D14000` (about 4.7:1); keep `#FE4E00` for accents | Readable buttons | S | Calculated |
| 26 | **10–11 px text remains.** `globals.css:148-149`, `form-field.tsx:11`, `login/page.tsx:35,50,119` | 12 px minimum; remove unused `.brand-icon` | Readability | S | Seen |
| 27 | **Clutter:** page name shown twice, decorative footer takes mobile space, login showcase scrolls at 900 px height. `dashboard.tsx:112-114,132`, `login/page.tsx:40-73` | Drop footer, shorten headers, tighten showcase | More content visible | S | Seen |
| 28 | **Mobile screen table scrolls sideways;** hours form Save is far down. `screen-table.tsx:29`, `editors.tsx:96` | Card rows on phones; sticky save | Easier on phones | M | Seen |

## Rules for implementation

- shadcn components only. No new dependencies.
- Animate only `transform` and `opacity`.
- No streaks, fake urgency or confetti.
- Per batch: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, then screenshots at the three sizes.
- Add tests for playlist status (#2), holiday date (#7) and player transitions (#22).

## Defaults that change the look (veto if unwanted)

- #17 replaces the hero banner.
- #23 recolours the TV player.
- #25 darkens the primary button.

Suggested order: Batch 1, 2, 3, 5, then 4 (needs a TV).
