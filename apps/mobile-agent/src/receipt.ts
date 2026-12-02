import type { AgentSalePrint } from '@surewina/api-client';

// One printed slip per ticket, as a list of printer commands. Kept free of
// React Native so the layout can be tested; printer.ts sends it.
//
// The terminal's thermal head is 58 mm (384 dots). At the default 24 px
// text a line holds about 32 characters. The printer font has no naira
// sign, so amounts print as "NGN".

export type Align = 'left' | 'center' | 'right';

export type ReceiptCommand =
  | { kind: 'logo' }
  | { kind: 'text'; text: string; size?: number; bold?: boolean; align?: Align }
  | { kind: 'pair'; label: string; value: string }
  | { kind: 'rule' }
  | { kind: 'qr'; data: string; size: number }
  | { kind: 'feed' };

// Where a scanned ticket lands: the public check page, so a customer
// scanning their own ticket never meets a staff login. Agents' scanners
// read the ref out of the URL.
export const LOOKUP_BASE = 'https://surewina.com/lookup';
export const LICENCE_LINE = 'SureWina is a raffle by Flicks And Bets Limited, licensed in Anambra State.';

export function lookupUrl(ticketRef: string, base = LOOKUP_BASE): string {
  return `${base}?ref=${encodeURIComponent(ticketRef)}`;
}

// The printer font has no naira sign (or curly quotes): swap them for
// what it can print. Every printed line goes through this.
export function printable(text: string): string {
  return text
    .replace(/₦\s?/g, 'NGN ')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...');
}

export function ngn(amount: number): string {
  return `NGN ${amount.toLocaleString('en-NG')}`;
}

// Lagos time (WAT, UTC+1, no daylight saving), whatever the device's zone.
export function watStamp(iso: string, withSeconds = false): string {
  const d = new Date(new Date(iso).getTime() + 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  const time = `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}${withSeconds ? ':' + p(d.getUTCSeconds()) : ''}`;
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${time}`;
}

export function buildTicketReceipt(input: {
  sale: AgentSalePrint;
  ticketRef: string;
  agentCode: string;
  position: number;
  total: number;
  reprint?: boolean;
  lookupBase?: string;
}): ReceiptCommand[] {
  const { sale, ticketRef, agentCode, position, total, reprint = false } = input;
  const out: ReceiptCommand[] = [
    { kind: 'logo' },
    { kind: 'text', text: 'SUREWINA', size: 36, bold: true, align: 'center' },
    { kind: 'text', text: sale.drawName.toUpperCase(), size: 26, bold: true, align: 'center' },
  ];
  if (reprint) out.push({ kind: 'text', text: '** REPRINT **', size: 24, bold: true, align: 'center' });

  out.push(
    { kind: 'rule' },
    // Who sold it, from which device: the first thing checked in a dispute.
    { kind: 'pair', label: 'TERMINAL', value: sale.terminal },
    { kind: 'pair', label: 'AGENT', value: agentCode },
    { kind: 'rule' },
    { kind: 'pair', label: 'Draw', value: sale.drawNumber },
    { kind: 'pair', label: 'Draw time', value: watStamp(sale.scheduledAt) },
    { kind: 'pair', label: 'Sales close', value: watStamp(sale.cutoffAt) },
    { kind: 'pair', label: 'Sold', value: watStamp(sale.soldAt, true) },
    { kind: 'rule' },
    { kind: 'text', text: `${sale.drawShortCode} at ${ngn(sale.ticketPriceNgn)}`, size: 22, align: 'center' },
    { kind: 'text', text: ticketRef, size: 40, bold: true, align: 'center' },
  );
  if (total > 1) out.push({ kind: 'text', text: `TICKET ${position} OF ${total}`, size: 22, bold: true, align: 'center' });

  out.push(
    { kind: 'text', text: 'GOOD LUCK!', size: 28, bold: true, align: 'center' },
    { kind: 'qr', data: lookupUrl(ticketRef, input.lookupBase), size: 240 },
    { kind: 'text', text: 'SCAN TO CHECK', size: 22, bold: true, align: 'center' },
    { kind: 'text', text: sale.saleReference, size: 16, align: 'center' },
    { kind: 'rule' },
    { kind: 'text', text: 'Every prize: the item or its cash value.', size: 18, align: 'center' },
    { kind: 'text', text: 'Keep this ticket. It is needed to claim.', size: 18, align: 'center' },
    { kind: 'text', text: 'Results: surewina.com', size: 18, align: 'center' },
    { kind: 'text', text: LICENCE_LINE, size: 16, align: 'center' },
    { kind: 'text', text: 'Play responsibly. 18+', size: 18, bold: true, align: 'center' },
    { kind: 'feed' },
  );
  return out;
}

// Every ticket of a sale, in order.
export function buildSaleReceipts(sale: AgentSalePrint, agentCode: string, reprint = false): ReceiptCommand[][] {
  return sale.tickets.map((ticketRef, i) =>
    buildTicketReceipt({ sale, ticketRef, agentCode, position: i + 1, total: sale.tickets.length, reprint }),
  );
}

// Plain-text version for sharing (WhatsApp, SMS) when there is no printer.
export function saleShareText(sale: AgentSalePrint, agentCode: string): string {
  const lines = [
    `SureWina · ${sale.drawName}`,
    `Draw ${sale.drawNumber}, ${watStamp(sale.scheduledAt)} (Lagos time)`,
    `${sale.tickets.length} ticket${sale.tickets.length > 1 ? 's' : ''} at ${ngn(sale.ticketPriceNgn)} · total ${ngn(sale.amountNgn)}`,
    '',
    ...sale.tickets.map((ref) => `${ref}  ${lookupUrl(ref)}`),
    '',
    `Sold by agent ${agentCode}, sale ${sale.saleReference}`,
    'Keep your ticket numbers: they are needed to claim. Play responsibly. 18+',
  ];
  return lines.join('\n');
}

// The slip printed when an agent pays a prize in cash: for the customer,
// and for the agent's own records.
export function buildPayoutReceipt(input: {
  ticketRef: string;
  amountNgn: number;
  reference: string;
  paidAt: string;
  agentCode: string;
  prizeDescription: string | null;
  reprint?: boolean;
}): ReceiptCommand[] {
  const out: ReceiptCommand[] = [
    { kind: 'logo' },
    { kind: 'text', text: 'SUREWINA', size: 36, bold: true, align: 'center' },
    { kind: 'text', text: 'PRIZE PAID', size: 30, bold: true, align: 'center' },
  ];
  if (input.reprint) out.push({ kind: 'text', text: '** COPY **', size: 24, bold: true, align: 'center' });
  out.push(
    { kind: 'rule' },
    { kind: 'pair', label: 'Ticket', value: input.ticketRef },
    { kind: 'pair', label: 'Paid', value: watStamp(input.paidAt, true) },
    { kind: 'pair', label: 'AGENT', value: input.agentCode },
    { kind: 'rule' },
  );
  if (input.prizeDescription) out.push({ kind: 'text', text: input.prizeDescription, size: 20, align: 'center' });
  out.push(
    { kind: 'text', text: 'CASH PAID', size: 22, bold: true, align: 'center' },
    { kind: 'text', text: ngn(input.amountNgn), size: 40, bold: true, align: 'center' },
    { kind: 'text', text: input.reference, size: 16, align: 'center' },
    { kind: 'rule' },
    { kind: 'text', text: 'This ticket has now been paid and cannot be claimed again.', size: 18, align: 'center' },
    { kind: 'text', text: 'Customer signature:', size: 20, align: 'left' },
    { kind: 'text', text: ' ', size: 40 },
    { kind: 'text', text: '______________________________', size: 22, align: 'center' },
    { kind: 'text', text: LICENCE_LINE, size: 16, align: 'center' },
    { kind: 'feed' },
  );
  return out;
}

