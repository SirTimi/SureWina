# SureWina Agent Mobile Phase Plan

Android first, React Native + Expo. The existing Next.js agent portal is reference implementation; the NestJS API, PostgreSQL ledger and Redis are reused.

**Target device:** GT81EZ Android 14 POS terminal (built-in thermal printer, rear camera, NFC). Also published on Google Play, which needs Google's real-money gambling approval under the operator's licence.

**Acceptance rule:** one meaningful increment per push to `main`, status `AWAITING DEVICE TEST` until it passes on a GT81EZ.

| Phase | What | Device acceptance |
| --- | --- | --- |
| B0a | Tab navigation, home dashboard, More (profile, version, sign-out), home-screen (launcher) mode, HTTPS-only release builds, local `index.ts` entry | Sign in by real SMS, restart keeps session, sign-out, suspended agent refused, offline screen; set as Home app and reboot opens SureWina |
| B0b | Kiosk lock (device owner + lock task) with supervisor PIN unlock to Settings | Agent cannot leave the app; supervisor can reach Wi-Fi settings and return. Built in 0.8.0: local native module (modules/kiosk) with lock-task mode and a device-admin receiver; supervisor PIN set in Admin, checked by the API, 15-minute unlock, audited; starts on boot (0.7.0). Setup: docs/AGENT_APP_PUSH_AND_KIOSK.md |
| B1 | Sell: product picker, quantity, customer phone, confirm, success; double-sale protection; keep screen on while selling | One controlled sale debits once; forced network drop does not duplicate. Built in 0.3.0: device sale ID (`clientSaleId`) saved before sending; the API returns the earlier sale on a retry; to verify on the terminal |
| B2 | Receipts: built-in printer, ticket QR, sales history, reprint, share | Printed receipt QR verifies the ticket. Built in 0.4.0: one slip per ticket on the Noryox printer (nyx-printer-react-native, patched: bold, no QUERY_ALL_PACKAGES, safe unbind, types), QR to surewina.com/lookup, Sales tab with reprint (marked REPRINT) and share; to verify on the terminal |
| B3 | Wallet: balance, history, funding account, withdrawals with PIN | Sandbox top-up arrives; wrong PIN / low balance refused. Built in 0.5.0: Wallet from the Home balance card (balance, Monnify top-up in an in-app browser with the result checked on return, recent top-ups, statement); bank-transfer Float for agents on it (account number with copy, BVN issue, withdraw with PIN and retry-safe request ID, bank accounts, PIN set/change/reset); to verify on the terminal |
| B4 | Prize payout: QR scan or reference, eligibility, pay once, reimbursement | Paid once; second attempt and ineligible tickets refused. Built in 0.6.0: Pay out tab, camera QR scan (reads the ref from the printed ticket's check link) or typed ref, clear verdicts (winner, already paid, draw not yet held, over the agent limit), two checks before paying, retry by the same agent returns the earlier payment, payout slip with signature line; to verify on the terminal |
| B5 | Commission, performance, daily records | Totals match the sales made. Built in 0.8.0: Earnings from Home (all-time commission, today/week/month/all-time sales, day by day, old balances settled from the wallet) |
| B6 | Profile, announcements, push notifications | Notifications arrive on the terminal. Built in 0.8.0: inbox (bell on Home), push via Expo and Firebase for top-ups, results and admin messages (Admin, Agents, Agent app). Needs Firebase set up once |
| B7 | App lock, forced update, over-the-air updates, crash reporting, pilot with 5 to 10 agents | Full regression on the terminal. Built in 0.8.0: EAS Update (preview/production channels, fingerprint runtime), crash screen and reports to the API, offline banner; pilot checklist in docs/AGENT_APP_PUSH_AND_KIOSK.md |

## Phase 1 deployment constraints

- Expo app cannot connect to desktop `localhost` from a real phone; use a trusted reachable API URL.
- Real OTP requires registered agent, Redis and SMS delivery; `debugOtp` is non-production only.
- Refresh JWTs rotate atomically and are held in device SecureStore. Agent JWT verification checks active Redis session and current agent status.
- No mobile sale or payout buttons are enabled in Phase 1; prevent accidental live-money testing.
- Validate and commit regenerated `pnpm-lock.yaml` after dependency installation. CI frozen installs will fail until this is done.

## Navigation (final)

Four tabs: **Home** (balance, today, earnings), **Sell**, **Pay out**, **Sales**, with Material Community Icons. Wallet opens from the Home balance card; account details and sign-out from the account button in the Home header (done in 0.6.0).
