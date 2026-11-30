import { cookies } from 'next/headers';
import { api } from './api';

// Draws are separate per state. The buyer's chosen state is remembered in a
// cookie so every page lists that state's draws. While no state is on,
// draws are national and there is nothing to choose.
export const STATE_COOKIE = 'sw_state';

export type DrawStateContext = {
  perState: boolean;
  states: Array<{ stateCode: string; name: string }>;
  chosen: string | undefined;
};

export async function drawStateContext(): Promise<DrawStateContext> {
  const { perState, states } = await api.draws.states().catch(() => ({ perState: false, states: [] }));
  if (!perState) return { perState: false, states: [], chosen: undefined };
  const saved = (await cookies()).get(STATE_COOKIE)?.value?.toUpperCase();
  const chosen = states.some((s) => s.stateCode === saved) ? saved : undefined;
  return { perState, states, chosen };
}
