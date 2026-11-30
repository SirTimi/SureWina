# Per-state draws

Draws are separate per state (licence-renewal requirement). Each state that is **on** gets its own draw of every product at every draw time, with its own prize pool, minimum pool, winners and results.

## Switching states (Admin → Draws → States)

- **Super Admin only**, with a reason of at least 10 characters (for example the licence reference). Every change is a CRITICAL audit entry; the table also keeps who, when and why.
- All 36 states and the FCT exist (`draw_states`), **all off** after the migration. Nothing changes on deploy.
- **No state on:** draws are national, exactly as before (`draws.state_code` NULL).
- **First state on:** national product draws that have not opened for sales (and have no tickets) are retired (cancelled, audited). Draws already selling finish normally. Per-state draws appear within 5 minutes (scheduler sweep).
- **A state off:** its draws that have not opened are retired; draws already selling finish.
- The worker's scheduler repeats the same tidy-up on every sweep as a safety net.

## Draws

- Draw code gains the state: `RD-<PRODUCT>-<YYYYMMDD>-<SLOT>-<STATE>`, e.g. `RD-CLASSIC-20261201-NOON-LAG`.
- The engine is unchanged: every draw already runs on its own tickets, so pools and winners are per state automatically. The integrity fingerprint already binds the draw id and code.

## Buying

A ticket enters only the draw for its own state of play (national draws accept any state):

- **Card, wallet and promotional purchases:** refused if the ticket's state differs from the draw's.
- **Agents:** sell only draws for their **registered** state, and the ticket's state must match.
- **Jackpot promotion** (discounted jackpot offer after daily purchases): counts toward the next jackpot draw in the buyer's state.

## Showing it

- Public API: `GET /v1/draws/states` (states a buyer can choose; `perState: false` while national), `GET /v1/draws/active?state=LAG`, `GET /v1/results?state=LAG` (that state's plus any national). Draws and results carry `stateCode` / `stateName`.
- Customer site: a state picker (shown only while states are on, remembered in the `sw_state` cookie) on home, draws, buy and results; cards show the state; the buy form is locked to the draw's state.
- Agent portal: lists only the agent's state's draws. Agent receipts carry the state.
- Admin: States page; state shown on the draws list.

## Tests

`test/draw-states.spec.ts` (switching, retirement, the state rule), `test/products-and-slots.spec.ts` (scheduler per state, national fallback, retirement safety), `test/agent-sales-cba.spec.ts` (agent state rules).
