import * as SecureStore from 'expo-secure-store';

// A sale that was sent but has no clear answer yet. Saved BEFORE the
// request goes out, so a dropped connection or even a crash or restart
// mid-sale is retried under the same ID (the server then returns the sale
// if it went through) and never sold a second time as new.

const KEY = 'surewina.agent.pending-sale.v1';

export interface PendingSale {
  clientSaleId: string;
  drawCode: string;
  drawLabel: string;
  ticketPriceNgn: number;
  quantity: number;
  customerPhone: string | null;
  stateOfPlayCode: string;
  totalNgn: number;
  startedAt: number;
}

export async function readPendingSale(): Promise<PendingSale | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingSale;
    return typeof parsed?.clientSaleId === 'string' && typeof parsed.drawCode === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export async function savePendingSale(sale: PendingSale): Promise<void> {
  await SecureStore.setItemAsync(KEY, JSON.stringify(sale));
}

export async function clearPendingSale(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY);
}
