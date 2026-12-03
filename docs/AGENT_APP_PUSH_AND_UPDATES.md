# Agent app: push notifications, start-up, updates, pilot

Covers phases B6 and B7 of `MOBILE_AGENT_PHASE_PLAN.md`. The kiosk lock
(B0b) was dropped on 3 December 2026.

## 1. Push notifications (B6)

What agents are told, as an inbox in the app (bell on Home) and as a push
notification on the terminal:

| Notice | When |
|---|---|
| Wallet topped up | A Monnify top-up is credited |
| Float topped up | A bank transfer into the agent's Float is credited |
| Results are out | A draw the agent sold tickets in has been held |
| Message from SureWina | Sent from Admin, Agents, Agent app |

How it works: the API (or the worker, for results) writes a row in
`agent_notifications`. The worker sends unsent rows every 15 seconds
through Expo's push service, which hands them to Firebase on the terminal.
A notice older than 6 hours that could not be pushed stays in the inbox
only. Notices never hold up the money movement that caused them.

### One-time setup (Firebase, then Expo)

The terminal has Google Play services (`com.google.android.gms`), so it
can receive pushes once Firebase is set up for the app:

1. In the Firebase console (with the SureWina Google account), add a
   project, then an Android app with package name `com.surewina.agent`.
2. Download `google-services.json`. Do not commit it.
3. Give it to EAS as a file secret, from `apps/mobile-agent`:
   ```
   eas env:create --scope project --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --environment preview --environment production
   ```
4. In Firebase, Project settings, Service accounts, generate a new private
   key (a JSON file). Upload it to EAS for push sending:
   ```
   eas credentials
   ```
   Android, production (and preview), Google Service Account, "Manage your
   Google Service Account Key for Push Notifications (FCM V1)", upload the
   JSON.
5. Build the app again. On first start the terminal asks to allow
   notifications; choose Allow.

Until then, builds work as before; notices appear in the inbox only.

Server: nothing to configure. Optional `EXPO_ACCESS_TOKEN` in the worker's
env if Expo push security is turned on for the account;
`AGENT_PUSH_ENABLED=false` stops pushes (the inbox still fills).

## 2. Opening on power-on

The app opens by itself when the terminal is switched on. On each
terminal, once: Account, Start on power-on, then both steps (make
SureWina the home screen; allow Display over other apps). Agents can
still leave the app; there is no kiosk lock.

## 3. Updates (B7)

Two kinds:

- **Over the air** (JavaScript, screens, wording, images): published from a
  computer, reach terminals the next time the app starts, no reinstall.
  From `apps/mobile-agent`:
  ```
  pnpm run update preview "What changed"
  pnpm run update production "What changed"
  ```
  `preview` reaches APKs built with the preview profile; `production`
  the Play Store build. The script always bakes in the live API address.
- **New build** (anything native: new packages, permissions, app.json
  plugins): bump `version` in app.json, `eas build`, then install. The
  runtime version is the app version, so an over-the-air update only
  reaches builds of the same version and cannot break an older one.

Agents can also tap Account, App updates, Check for updates now.

## 4. Crash reports and offline (B7)

- A crash shows "Something went wrong, Restart the app" instead of a blank
  screen, and is reported to the API. Read them on the server:
  `journalctl -u surewina-api | grep "app error"` (at most 20 per agent per
  hour).
- Without internet a red banner says so: selling, payouts and top-ups need
  a connection. Nothing is sold or paid offline.

## 5. Pilot checklist (5 to 10 agents)

Before:

- [ ] API, worker and admin deployed with the agent-app migration.
- [ ] Firebase set up (section 1) and the app built after it.
- [ ] Each pilot terminal set up as in section 2; app version on Account
      matches the build.
- [ ] Each pilot agent active, in the right state, with a wallet top-up.
- [ ] Products and draw times approved for the pilot state.

On a terminal, once each:

- [ ] Restart: the app comes up by itself.
- [ ] Sell 1 ticket and 3 tickets: both print; QR opens the ticket check.
- [ ] Turn Wi-Fi off just before confirming a sale, back on, Retry: one
      sale, one wallet charge.
- [ ] Top up the wallet in the app: "Wallet topped up" notice arrives.
- [ ] Pay a winning ticket; scan it again: "Already paid".
- [ ] After a draw: "results are out" notice arrives for agents who sold.
- [ ] Send a message from Admin: arrives; read count goes up.
- [ ] Earnings: today's sales and commission match the sales made.
- [ ] Publish a small over-the-air update; it applies on next start.

Daily during the pilot: crash reports (section 4), wallet and sales
reconciliation.
