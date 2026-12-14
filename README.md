# CrewPulse SV — Personal Beta v3.0 (portal sync)

An independent, Arabic-first mobile web application rebuilt from the supplied prototype. No affiliation with Saudia or CrewLoyal. This is a local-first MVP, not a signed iOS/Android app or a production airline system.

## Run / install
- For development, serve this folder using `python3 -m http.server 8080` and visit `http://localhost:8080` on the same computer.
- For phones, deploy all files in this folder to a static HTTPS host. On iPhone open the HTTPS URL in Safari, Share → Add to Home Screen. On Android open in Chrome → Add to Home Screen/Install if offered. The service worker caches the application shell after a successful online load. The standalone HTML can be used for preview in a browser that permits local HTML and JavaScript; file previewers may not run it or preserve storage.
- Roster data is stored in browser localStorage and is not encrypted by the app; browser storage may be cleared. Export a JSON backup. Do not store sensitive crew or operational data unless authorized.

## Implemented
Roster calendar with month navigation and duty filters, local search, manual add/edit/delete, sample data explicitly marked, next-duty countdown, explicit UTC offset, local destination time, flight statistics, configurable pay calculator, CSV/JSON roster import, calendar ICS export with VALARM reminders, in-page audible alarm + snooze, saved flight lines, trade and message drafts with external sharing, estimated time gaps, personal check-in, personal briefing notes/checklist, 90-day field feedback, light/dark, backup/restore/delete.

The original file's sample flights are retained without names/PRNs. Original pay assumptions are editable examples; this version uses per-night allowance rather than per-layover count. The incomplete and unverified IFS manual was replaced with personal notes and a checklist. No operational safety procedure or compliance guarantee is provided. Pay, rest and arrival calculations are estimates; always verify with official sources.

## Production parity roadmap
1. Obtain authorized airline data access/API and data-sharing agreement; implement roster versioning, secure user consent, timezone handling, official crew list / flight lines / live flight lookup. Do not scrape or store airline credentials without authorization.
2. Deploy identity service with authorized PRN verification, authentication, role-based access, account deletion and abuse protection. Use TLS and encrypted server-side storage.
3. Add realtime chat, messaging permissions and reporting/moderation; server-backed swap board with approval workflow, airline-defined legality validation; do not auto-approve swaps.
4. Build signed native iOS and Android clients (or native wrappers), device-scheduled notifications and verified alarms, OS permissions, lock screen integrations and push messaging. Test locked-device alarm behavior; browser alarms only while active and cannot be relied on for duty wake-up.
5. Authorized flight-status tools, optional location-based check-in with consent, prayer/Qibla tools, subscription billing, and Arabic/English localization. These are not implemented in this beta.
6. Verify official service references and pay/FTL rules with qualified airline personnel, privacy requirements, and actual iOS/Android usability before any operational or commercial release.

## Test status
JavaScript syntax validated with Node. Chromium UI tested at 390×844 via injected HTML: load demo, calendar, add/edit duties, pay edit, trade and message draft, 90-day note, ICS download, and serialization to a mocked localStorage; no JavaScript exceptions in these flows. Direct navigation and localhost were restricted by the test environment, so installed PWA/offline cache, real browser storage persistence, and iOS/Android OS behavior were not verified.


## v3.0 — CAE crew portal sync

New: **More → ربط بوابة CAE**. The user enters portal username/password once; the server stores them AES-256-GCM encrypted, polls the portal every `POLL_MIN` minutes (default 5), keeps the roster in sync, detects added / changed / removed duties, and notifies the user (in-app toast + badge, and Web Push when the app is closed).

### Run
```
cd server
npm install            # optional, only for background Web Push (web-push)
PORT=8080 PORTAL_MODE=mock node server.js     # try everything with a fake roster
```
Open http://localhost:8080 → More → ربط بوابة CAE → any username + any password (password `wrong` simulates a failed login).
Edit `server/data/mock-roster.json` and wait up to a minute (or press "مزامنة الآن") to see a change notification.

Production: deploy `server/` + the static files together on an HTTPS host (needed for PWA install and push). Set `CREWPULSE_KEY` (64 hex chars) so the encryption key is not stored next to the data; set `TRUST_PROXY=1` behind a reverse proxy; set `VAPID_SUBJECT=mailto:you@domain`. Back up / protect `server/data/`.

### Not finished: the real portal adapter
`server/adapter.js → liveFetch()` is intentionally a stub. The portal sits behind a login SSO page and was not reachable while building, so its login request, redirects and roster endpoint/HTML are unknown. Capture the login + roster requests (browser DevTools → Network → export HAR, remove the password first) and implement the 4 steps listed in that function, then run with `PORTAL_MODE=live`. MFA/captcha is not supported.

### Security notes
- Failed credentials stop polling for that user (prevents account lockout).
- Login attempts are rate-limited per IP; sessions are random tokens (only their hash is stored).
- Make sure CAE / the airline permits this kind of automated access before giving it to other crew members.

## v3.1 — Calendar
Trip bars that span the days of each trip (layover / round trip / standby / consecutive days off, split correctly across week and month boundaries; tap a bar for details) plus a monthly statistics card (Block, flights, layover nights, duty days, days off, destinations, and Block difference vs previous month). Original implementation; no third-party code.

## v4.0 changes
- Default language is English; the header button switches to Arabic (and back). Dictionary is in i18n.js.
- Colors refreshed (navy and teal theme, light theme updated).
- Durations up to 7 days accepted (multi-day rest and standby were being dropped).
- After a portal sync, the calendar jumps to the month that has portal duties.
- Live sync needs the server folder replaced with v4 and restarted: set PORTAL_MODE=live && node server.js

## v5.0 changes
- English is the default UI; the header button switches to Arabic (and back). Dictionary: i18n.js.
- Calendar and tiles follow the language direction; month names follow the language.
- Confirm/alert dialogs and portal messages follow the language.
- New color palette (charcoal with indigo accent).

## v6.0
- The server prints a line on every login and sync: [login] / [sync] with row counts, or the failure reason.

## v7.0
- Portal sync prints [portal] activity types and mapped rows, and reports a clear error when activities exist but none convert.

## v8.0
- Fixed: the server now ignores spaces around PORTAL_MODE. On Windows, "set PORTAL_MODE=live && node server.js" was saving "live " with a trailing space, so the server silently stayed in mock mode.

## v9.0
- Black background, orange accent for buttons and icons, new logo, dark hero cards.

## v10.0
- Home: a Sync now button above the upcoming duties (or a Connect button when the portal is not linked).

## v11.0
- Removed the subtitle under the app name.

## v12.0
- Home: a travel card with total legs and the countries you fly to (from the airports in your roster).

## v13.0
- Greeting uses your name from the portal profile (set automatically on the first connect).
- Flight details show the aircraft type and registration (for example 32N · HZAS73).
- The next-duty card is smaller.

## v14.0
- Flight details: crew list per flight with rank, name, staff ID and seniority, and a Copy ID button on each row. Crew is fetched on sync and cached for 6 hours. Passports, visas and addresses from the portal are not stored.

## v23.0 — Live flight tracker
- Home: **Flight tracker** card (flight number or registration; shortcut to your next flight and recent searches). Flight details: **Track this flight** button.
- Shows: in flight / on ground, route, progress, time remaining, ETA (destination local time + KSA), distance left, altitude, speed, heading, and a route map with the aircraft. Auto-refreshes every 20 s.
- Data: free public ADS-B feeds (adsb.lol, airplanes.live) and adsbdb for the route. The server proxies them at `/api/track` (15 s cache, 40 req/min per IP); on a static host the browser calls them directly. No API key.
- Test without internet: `TRACK_MODE=mock node server.js` returns a demo aircraft (marked DEMO DATA).
- Limits: ADS-B feeds only see aircraft with receiver coverage; the map has no background tiles (works offline).

## v24.0 — سما (Sama)
- New name and icon: **سما · Sama Crew** (was CrewPulse). Stored data keys are unchanged, so existing rosters stay.
- **App lock** (More → قفل التطبيق): 4-digit PIN (PBKDF2-hashed on the device), Face ID / fingerprint through WebAuthn when the device supports it, auto-lock after 0/1/5/15 min in the background, 5 wrong tries → growing wait, "Forgot PIN" resets the lock and erases Sama's data on this device. It is a privacy lock, not encryption.
- Needs HTTPS (or localhost) for the lock and Face ID.

## Install on a phone or tablet
- Live link (GitHub Pages): https://neeno63-sys.github.io/Sama/
- iPhone: open in Safari → Share → Add to Home Screen.
- Android: open in Chrome → ⋮ → Install app / Add to Home screen.
- GitHub Pages hosts the app only. CAE portal sync needs `server/` running on a Node host.

## Run everything online (app + server) on Render
1. Sign in at https://render.com with GitHub.
2. New → **Blueprint** → choose the **Sama** repo → Apply. `render.yaml` sets everything up: Node server, HTTPS URL, 1 GB disk for encrypted data, generated encryption key, live portal mode.
3. When asked, set `VAPID_SUBJECT` to `mailto:your-email`.
4. Open the Render URL (e.g. https://sama-xxxx.onrender.com) on the phone/tablet and install it from there. That URL has portal sync, push notifications and the flight tracker proxy.
Cost: Render Starter instance + disk (paid). The free instance sleeps after inactivity and has no disk, so syncing and saved logins would not survive.

## Live positions everywhere (optional, FlightAware)
Free ADS-B feeds (adsb.lol, adsb.fi, airplanes.live from the phone) do not cover oceans. Set `FLIGHTAWARE_KEY` (AeroAPI Personal key) on the server to fall back to FlightAware when the free feeds do not see the aircraft. One lookup = one `/flights/{ident}/position` call, cached `FLIGHTAWARE_CACHE_SEC` (default 120 s). Personal tier is for personal use only.

## v27 — overnight update
- Sky colour identity (blue → indigo) and new icon; English-only UI; Pay moved from the bottom bar to More.
- Crew: rank order (CA, FO … COB, GD, SNF, CH, PC, YC), bold IDs with copy confirmation, colour dot (green / red) next to names; tap a name for your private note and "Flown together" history. More → Crew notes lists everyone with search.
- Stations (More → Stations, or tap an airport on a flight / the hotel in a trip): airport, currency, local time and difference to KSA, 7-day weather (Open-Meteo, layover days highlighted), your hotel with Favorite / OK / Avoid, notes and favourite spots.
- Home shows "On layover in …" with time until report while you are on a layover.
- Calendar sync (More → Calendar sync): secret webcal link generated by the server from your synced roster; iOS Calendar keeps it updated. Reset the link any time.
- Tracker: landed city / airport, exact landing time with FlightAware key, estimated position over oceans, Flightradar24 link.
