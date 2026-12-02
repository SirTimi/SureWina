# AI Build State

Updated: 2026-11-24

## Current Goal

Deliver AGENT-MOBILE-01: an Android-first Expo agent application with real agent OTP sign-in, revocable/rotating sessions, and a live read-only dashboard, without changing ticket sales or financial rails.

## Current Status

AWAITING USER TEST

Engineering increment is pushed to GitHub main, with an additional development-APK configuration adjustment. **Not accepted until physical-device/local verification.** The remote coding environment could read/write GitHub but could not clone over the public network, install Expo dependencies or execute pnpm, Metro, Jest or Android builds.

## Last Accepted Task

The previously recorded accepted backend finance and agent portal functionality remains accepted as documented in the archived state. No SureWina mobile increment has been user-accepted yet.

## Current Implementation

- Configured the Expo Android development build profile (`developmentClient: true`, `distribution: internal`) and `expo-dev-client` for device testing with Metro. Added shared package build hooks for the monorepo.
- Added `apps/mobile-agent`, a separate Expo/React Native workspace using SureWina blue `#013AA8`, yellow `#F9CB0B` and success-only green.
- Phone-only agent OTP sign-in, secure refresh-token persistence in Expo SecureStore, restored sessions, loading/offline/retry UX, explicit sign-out.
- Live authenticated agent profile, available ledger-backed wallet balance, today's sales/tickets/commission, selling cutoff status, historical-balance warning and recent confirmed sales.
- No active mobile money operations, ticket selling, withdrawal, receipt printing or QR scanning yet; they belong in later phases.
- Agent API now issues 15-minute access and 30-day (configurable) refresh tokens, stores hashed refresh sessions in Redis, rotates via atomic GETDEL, rejects replay and suspended agents, and revokes sessions at sign-out.
- Agent JWT guard checks its backing Redis session and current agent status for protected agent routes. Existing agent sessions without a session ID require a fresh OTP login.
- Shared agent OTP request/verify type declarations and agent web sign-in debug-code field were aligned to the backend.

## Completed

- AGENT-MOBILE-01 engineering implementation written and code-reviewed (mobile foundation + authentication + dashboard).
- Added `apps/api/test/agent-mobile-auth.spec.ts` covering OTP sign-in, refresh rotation/replay, sign-out and suspended agent rejection.
- Added pure phone-normalization tests in the mobile project.
- Existing finance/CBA work remains independently gated by `docs/PHASE6E_ACCEPTANCE_RUNBOOK.md` and `docs/PHASE6_FINANCIAL_SECURITY_ACCEPTANCE.md`.

## Next Tasks

1. User pulls current `main`, regenerates pnpm lockfile with `pnpm install --no-frozen-lockfile`, then validates shared packages and mobile TypeScript.
2. Run API mobile auth Jest test, API type-check/build and web-agent build; report any failures before proceeding.
3. Configure the development API URL and build/install the Android development APK with `npx eas-cli build --platform android --profile development`.
4. Start Metro (`pnpm --filter @surewina/mobile-agent exec expo start --dev-client --lan`), connect the installed APK; start the local API/PostgreSQL/Redis to verify OTP, session rotation, live dashboard, network recovery, logout and suspended agent behavior.
5. On user PASS: mark this cycle accepted and begin AGENT-MOBILE-02 (ticket-sale vertical slice). On FAIL: fix only this cycle and return to AWAITING USER TEST.

## Known Issues

- `pnpm-lock.yaml` has not been regenerated for the new Expo workspace because no npm registry/package-manager network was available. Fresh `--frozen-lockfile` installs will fail until the generated lockfile is committed. Local test must use `--no-frozen-lockfile` and the refreshed lockfile must be included in the next commit.
- No real development APK, Metro bundle, Jest or TypeScript build has been executed in the connected GitHub-only environment; installation and physical Android device testing are still required.
- The web-agent portal retains browser localStorage refresh-token handling from the existing portal; mobile tokens use SecureStore. Web hardening should be assessed separately.
- Opening the app offline does not show financial figures from an unverified local cache; the user must retry server verification.
- Provider payout and CBA financial rails remain disabled until independent acceptance and Finance sign-off.

## Testing Status

Added automated tests:
- Phone normalization: 2/2 tests passed under Node 22.16 with --experimental-strip-types; the tested phone.ts file matched the staged Git blob SHA.
- `pnpm --filter @surewina/api exec jest --runInBand agent-mobile-auth.spec.ts`
- `pnpm --filter @surewina/mobile-agent test`

Required local validations (not run in this environment):
- `pnpm --filter @surewina/api type-check`
- `pnpm --filter @surewina/api build`
- `pnpm --filter web-agent build`
- `pnpm --filter @surewina/types build`
- `pnpm --filter @surewina/api-client build`
- `pnpm --filter @surewina/mobile-agent type-check`
- Physical Android phone development APK + Metro: sign-in, 401 refresh, reconnection and sign-out.

No provider sandbox payment, CBA debit, ledger write or production test executed.

## Architecture Decisions

- Development APK is the testing distribution; Metro runs on the development PC. This is distinct from the app's NestJS backend and does not require the production server to deploy.
- Expo Go is not part of Phase 1 device testing.

- GitHub `main` remains the source of truth and integration branch, with no force-push or new development branch.
- API remains NestJS; Redis handles agent refresh sessions, PostgreSQL remains the ledger record, mobile is Expo/React Native.
- Use existing `@surewina/api-client` and `@surewina/types` in the mobile workspace; build those packages before Metro.
- An authenticated mobile session never authorizes a financial operation without existing server-side checks.
- First mobile increment is **read-only** after authentication; later selling/payout features require independent device acceptance.
- Physical phone acceptance, not automated checks or GitHub push, determines when a phase is complete.

## Last Commit

Previous Phase 1 commit: `1777463470d6c0062826a142968b8b6927aa2fd7`. Current adjustment: `chore(mobile-agent): configure Android development APK workflow` — see `git log -1` for pushed hash.

## Parallel Track: CBA Wallets (Monnify + Witmango)

Separate from AGENT-MOBILE-01, and **not accepted**. Every switch defaults off.

- Built: CBA deposit/withdrawal/transfer client; two CBA accounts per wallet (Deposit+Winnings, Float+Earnings); BVN identity verification; customer wallet onboarding; Monnify reserved funding accounts with limit profiles; bank top-ups credited to Deposit/Float exactly once.
- Built 2026-11-15: customer wallet ticket purchase paid from CBA (Deposit, then Winnings); agent sale paid in full from Float with commission to Earnings; `cba_transfers` step record; rollout check `cba.transfers`. See `docs/WITMANGO_CBA_INTEGRATION.md` section 5.
- Not run against any real provider. Needs Witmango and Monnify sandboxes.
- Built 2026-11-15: cash prizes to Winnings by winner's choice; agent-paid prizes reimbursed to Earnings; saved BVN-matched withdrawal accounts with cooling-off; withdrawals (lock to Pending Withdrawals, Monnify payout, settle or restore) with limits that refuse when unset. See `docs/WITMANGO_CBA_INTEGRATION.md` sections 6-8.
- Built 2026-11-15: daily vault-against-book reconciliation (coverage and Pending Withdrawals checks, stored runs, rollout gate) and a retry sweep for safe repeats. See `docs/WITMANGO_CBA_INTEGRATION.md` section 9.
- Built 2026-11-15: balances read live from the CBA; agent funding accounts; finance resolution of unclear transfers; one-time move of old ledger balances (`cba_balance_migrations`); customer web, agent web and admin finance screens. See `docs/WITMANGO_CBA_INTEGRATION.md` section 10.
- Next: mobile wallet screens (deferred by the user); sandbox runs against Witmango and Monnify.

## Previous Finance Context

Prior detailed history archived in `docs/AI_BUILD_STATE_PRE_MOBILE_2026-10-19.md`. The archived status represents prior work, not the active mobile development gate.

## Parallel Track: Prize Pools and Jackpot Stages

Built 2026-11-20 from Mr Alex's requirements; **not accepted**. See `docs/PRIZE_POOLS.md`.

- Draws can be a single prize (unchanged), a prize pool split into up to 3 categories, or up to 3 jackpot stages.
- Engine 1.1.0 picks many winners from the sealed seed; single-prize draws use the original method so past draws still verify.
- Signed integrity certificate per pool/stage draw; `packages/verify/verify.cjs` checks every winner.
- Prize setup locks when sales open. Uncollected prizes ledger for finance.
- Migration `20261120180000_prize_pools`.
- Waiting on Mr Alex: revenue basis, real values, approvers, WHT, jackpot stage prizes. Approval workflow not built.

## Parallel Track: Products and Twice-Daily Draws (Phase 1)

Built 2026-11-24 from Mr Alex's changes; **not accepted**. See `docs/PRODUCTS_AND_SCHEDULES.md`.

- Products (daily: pool with 4 categories, cash only; jackpot: 3 stages, item or cash), maker-checker.
- Schedules per product and slot with sales-open times (noon and 6pm draws); engine opens sales on time.
- Product picker for customers and agents; product name on tickets; prize categories on draw pages.
- Undecided winners default to cash; automatic wallet credit for direct buyers (switch off).
- Sales report by product, channel and top agents. Safe deploy script `scripts/deploy.sh`.
- Fixed: Uncollected prizes page was Super-Admin-only; draw page showed a fixed example seed fingerprint.
- Next: Phase 2 approvals (approvers still to be named).

## Parallel Track: Draw Approvals (Phase 2)

Built 2026-11-24; **not accepted**. See `docs/DRAW_APPROVALS.md`.

- Gate 1: setup approved before sales open (product draws via product + schedule; hand-made draws by a second senior admin).
- Gate 2: reconciliation checks at sales close, fingerprint of entries + prizes, approval with password + two-factor; engine runs only approved draws whose fingerprint matches.
- Approvers are settings (default SUPER tier) until Mr Alex names them; escalation after 30 minutes.

- Production: approval switch left OFF on request (DRAW_RELEASE_APPROVAL_REQUIRED=false); checks still recorded.

## Parallel Track: Accounting Framework (Phase 3)

Built 2026-11-24; **not accepted**. See `docs/ACCOUNTING.md`.

- Month close: propose → a different SUPER admin approves; trial balance frozen with a fingerprint; a database trigger refuses ledger postings dated (Lagos time) in a closed month. Reopen needs a SUPER admin and a reason.
- Chart-of-accounts mapping (maker-checker) from SureWina ledger accounts to the consultant's GL codes; unmapped accounts export as UNMAPPED.
- Journal CSV (daily summary and every line) with the product on each line; product P&L (ledger view and draws view).
- Admin page `/accounting` (Super Admin and Auditor, like the other finance pages).
- Waiting on: the consultant's chart of accounts to fill the mappings.

## Parallel Track: Regulation update — Phase 1 (2026-12-01)

Built; **not accepted**. Following the licence-renewal guidance (item-based raffle, per-state draws).

- 1a (`59972b4`): "item worth X or cash" on pool categories; weekend (jackpot) products may use a prize pool (winners grow with players). See `docs/PRIZE_POOLS.md`.
- 1b: per-state draws, switched on per state by a Super Admin. See `docs/PER_STATE_DRAWS.md`. Migration `20261201090000_per_state_draws` (all states off: no behaviour change on deploy).
- Next: admin enters the new products (Sure Classic, Sure BamBam, Sure Bonanza; Sure Jumbo, Sure Jackpot) once Alex gives prices, pool shares and weekend days; Phase 2 front-end refresh.

## Parallel Track: Regulation update — Phase 2 front end (2026-12-02)

Built; **not accepted**.

- Customer home: headline "Win items worth ₦X to ₦Y, or take the cash" (range from live products); "The games" (every live product, Gold/Silver/Bronze as item-or-cash, multiples on daily games, draw times) from new public `GET /v1/products`; "How prizes work"; winnable-items gallery (`lib/prize-items.ts`, hidden until images exist; values are placeholder estimates to confirm).
- Removed claims not backed by data or fact: fake federal licence number "#NL/2025/0241"/"NLRC" (customer site, winner notification, terms), "₦86,000,000 paid out", "₦4M richer", "Samsung Galaxy A55", "₦4,000,000 Saturday jackpot", "₦500 daily / ₦5,000 jackpot tickets", "draws at 20:00 / 21:00", "NLRC Certified", "Trusted by Thousands". Marquee now uses live stats only when non-zero. Agent receipt and agent broadcast template corrected (the template wrongly said 10 daily tickets automatically enter the jackpot).
- "Raffle" wording; regulator references are generic until the real licence wording arrives.
- Awaiting Alex: `apps/web-customer/src/lib/site-copy.ts` (licence line, item-or-cash notice), item images and values, terms/privacy legal review, company name "Surewina Limited", hero image (a Keke is above the ₦1.3m top prize).
