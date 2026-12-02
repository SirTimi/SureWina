// The rules of one ticket sale, kept free of React so they can be tested.

export const MAX_TICKETS = 50; // the server's street-sale cap
export const QUICK_QUANTITIES = [1, 2, 5, 10] as const;

export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_TICKETS, Math.max(1, Math.floor(value)));
}

// The same sums as the server: commission rounds down, the wallet pays the
// rest of the ticket value.
export function saleTotals(ticketPriceNgn: number, quantity: number, commissionRate: number) {
  const totalNgn = ticketPriceNgn * quantity;
  const commissionNgn = Math.floor(totalNgn * commissionRate);
  return { totalNgn, commissionNgn, walletChargeNgn: totalNgn - commissionNgn };
}

// What a failed sale request means for the agent.
//   refused:     the server said no. Nothing was sold; fix and try again.
//   unconfirmed: no clear answer (no network, timeout, server error, or
//                the sale is still being processed). The sale may have gone
//                through, so it is kept and retried under the same ID,
//                never sold again as new.
export type SaleFailure = 'refused' | 'unconfirmed';

export function classifySaleFailure(error: unknown): SaleFailure {
  const status = typeof (error as { status?: unknown })?.status === 'number'
    ? (error as { status: number }).status
    : 0;
  const message = error instanceof Error ? error.message : '';
  if (status === 0 || status >= 500) return 'unconfirmed';
  if (status === 409 && /still being processed/i.test(message)) return 'unconfirmed';
  return 'refused';
}

export function formatDrawTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-NG', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
}
