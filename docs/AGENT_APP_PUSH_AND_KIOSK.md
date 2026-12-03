# Agent app: push notifications, kiosk mode, updates, pilot

Covers phases B0b, B6 and B7 of `MOBILE_AGENT_PHASE_PLAN.md`.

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

## 2. Kiosk mode (B0b)

The terminal is locked to SureWina: no notification shade, no recent
apps, no home screen, no other apps. The clock, battery and power menu
stay. The app also starts by itself when the terminal powers on.

Android only allows this full lock for an app that is the terminal's
**device owner**. Device owner is set once per terminal, over USB, and
only on a terminal with **no accounts on it** (no Google account added).
Without it, the app still opens on boot and can be the home screen, but
anyone can leave it.

### Setting up a terminal (once, by SureWina staff)

1. Factory reset the terminal (Settings, System, Reset options, Erase all
   data), or start from a new one.
2. In the setup screens: choose language, connect to Wi-Fi (or insert the
   data SIM), and **skip adding a Google account**. Skip everything that
   can be skipped.
3. Turn on USB debugging: Settings, About, tap Build number 7 times; then
   Settings, System, Developer options, USB debugging on.
4. Connect the terminal to the computer and install the app:
   ```
   adb install surewina-agent.apk
   ```
5. Make SureWina the device owner:
   ```
   adb shell dpm set-device-owner com.surewina.agent/expo.modules.kiosk.KioskAdminReceiver
   ```
   It should print `Success: Device owner set`. If it says there are
   already accounts on the device, a Google account was added: reset and
   start again.
6. Open SureWina Agent once. It locks itself immediately and becomes the
   permanent home screen.
7. Turn USB debugging off again (step 3, off) only if you will not need
   adb on this terminal; leaving it on lets staff recover it over USB.
8. The agent signs in. Done.

### Supervisor unlock (field supervisors)

For changing Wi-Fi, installing an update by hand, or fixing something:

1. A Super Admin sets the supervisor PIN once: Admin, Agents, Agent app,
   Terminal supervisor PIN (6 to 8 digits). Share it only in person.
2. On the terminal: Account tab, Supervisor, enter the PIN, Unlock for
   15 minutes. SureWina checks the PIN (so the terminal needs internet
   and a signed-in agent) and records every unlock and every wrong PIN in
   the audit log. Five wrong PINs block that agent for 15 minutes.
3. The terminal locks itself again after 15 minutes, when the app restarts,
   or with Lock now.

If a terminal has no internet and nobody can sign in (for example its
Wi-Fi password changed), unlock it over USB:
```
adb shell am task lock stop
```
then fix Wi-Fi and reopen the app, which locks again.

### Taking a terminal out of service

```
adb shell dpm remove-active-admin com.surewina.agent/expo.modules.kiosk.KioskAdminReceiver
```
(Android only allows this for a test-only device owner on some builds;
otherwise a factory reset removes it.)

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
  plugins, the kiosk module): `eas build`, then install. The fingerprint
  runtime version stops an over-the-air update from reaching a build it
  does not fit, so a wrong update cannot break terminals.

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
- [ ] Supervisor PIN set in Admin.
- [ ] Firebase set up (section 1) and the app built after it.
- [ ] Each pilot terminal set up as in section 2; app version on Account
      matches the build.
- [ ] Each pilot agent active, in the right state, with a wallet top-up.
- [ ] Products and draw times approved for the pilot state.

On a terminal, once each:

- [ ] Restart: the app comes up by itself, locked.
- [ ] Sell 1 ticket and 3 tickets: both print; QR opens the ticket check.
- [ ] Turn Wi-Fi off just before confirming a sale, back on, Retry: one
      sale, one wallet charge.
- [ ] Top up the wallet in the app: "Wallet topped up" notice arrives.
- [ ] Pay a winning ticket; scan it again: "Already paid".
- [ ] After a draw: "results are out" notice arrives for agents who sold.
- [ ] Send a message from Admin: arrives; read count goes up.
- [ ] Supervisor unlock, change Wi-Fi, Lock now.
- [ ] Earnings: today's sales and commission match the sales made.
- [ ] Publish a small over-the-air update; it applies on next start.

Daily during the pilot: crash reports (section 4), audit log for
`KIOSK_UNLOCK_FAILED`, wallet and sales reconciliation.
