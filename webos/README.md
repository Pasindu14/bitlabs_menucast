# MenuCast on LG webOS

A tiny app that opens the hosted player (`PLAYER_URL` in `index.html`). The player does the real work: pairing code, offline cache, schedules.
Supports webOS 5 and newer (Chromium 68+).

## Try it without a TV
1. Install the LG webOS TV SDK / CLI: `npm i -g @webos-tools/cli` (no account needed for the CLI) and optionally the **webOS TV Simulator** from webostv.developer.lge.com.
2. Package and run in the simulator:
```
ares-package webos
ares-launch --simulator 6 com.bitlabs.menucast_1.0.0_all.ipk
```
Pick the webOS version you want to match. The simulator runs a Chromium of that era, so it is a good compatibility check.

## Install on a real TV
Needs the free **Developer Mode** app on the TV (an LG developer account is required by LG for this step only).
```
ares-setup-device
ares-install --device tv com.bitlabs.menucast_1.0.0_all.ipk
ares-launch --device tv com.bitlabs.menucast
```
The TV then shows a pairing code. Enter it in the dashboard under Screens → Connect screen.

## Limits
- Opening the app with no internet **before** the player ever loaded once shows a browser error page.
- Starting the app automatically after a power cycle is a TV setting (for example a signage "auto launch" option), not something this app can force.
