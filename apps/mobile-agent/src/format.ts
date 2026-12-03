import { friendlyError } from './errors';

export function naira(value: number): string {
  return '₦' + (Number.isFinite(value) ? value : 0).toLocaleString('en-NG');
}

// What to show the agent for an error: always plain words (see errors.ts).
export function messageOf(error: unknown, fallback: string): string {
  return friendlyError(error, fallback);
}
