import test from 'node:test';
import assert from 'node:assert/strict';
import { printable, buildPayoutReceipt, buildSaleReceipts, lookupUrl, saleShareText, watStamp } from './receipt.ts';

const sale = {
  saleReference: 'SW-AGT-3f0b6a52-6c1e-4b8e-9d3a-0c1f2e3d4a5b',
  terminal: '000042',
  drawNumber: 'RD-CLASSIC-20261203-NOON-ANA',
  drawType: 'DAILY_STANDARD',
  drawName: 'Sure Classic',
  drawShortCode: 'CLASSIC',
  productName: 'Sure Classic',
  ticketLabel: 'SURE CLASSIC',
  scheduledAt: '2026-12-03T11:00:00.000Z',
  cutoffAt: '2026-12-03T10:00:00.000Z',
  soldAt: '2026-12-02T17:30:05.000Z',
  ticketPriceNgn: 100,
  amountNgn: 300,
  tickets: ['SW-AB12-CD34', 'SW-EF56-GH78', 'SW-IJ90-KL12'],
};

test('one slip per ticket, numbered, each with its own QR', () => {
  const slips = buildSaleReceipts(sale, 'AG042');
  assert.equal(slips.length, 3);
  slips.forEach((slip, i) => {
    const ref = sale.tickets[i];
    assert.ok(slip.some((c) => c.kind === 'text' && c.text === ref));
    assert.ok(slip.some((c) => c.kind === 'text' && c.text === `TICKET ${i + 1} OF 3`));
    assert.deepEqual(slip.find((c) => c.kind === 'qr'), { kind: 'qr', data: lookupUrl(ref), size: 240 });
    assert.equal(slip.at(-1).kind, 'feed');
  });
});

test('the QR opens the public ticket check, never a staff page', () => {
  assert.equal(lookupUrl('SW-AB12-CD34'), 'https://surewina.com/lookup?ref=SW-AB12-CD34');
});

test('a reprint is marked; an original is not', () => {
  const text = (slip) => slip.filter((c) => c.kind === 'text').map((c) => c.text);
  assert.ok(text(buildSaleReceipts(sale, 'AG042', true)[0]).includes('** REPRINT **'));
  assert.ok(!text(buildSaleReceipts(sale, 'AG042')[0]).includes('** REPRINT **'));
});

test('a single ticket has no "1 OF 1" line', () => {
  const slips = buildSaleReceipts({ ...sale, tickets: ['SW-AB12-CD34'], amountNgn: 100 }, 'AG042');
  assert.ok(!slips[0].some((c) => c.kind === 'text' && c.text.startsWith('TICKET ')));
});

test('times print in Lagos time whatever the device zone', () => {
  assert.equal(watStamp('2026-12-03T11:00:00.000Z'), '03/12/2026 12:00');
  assert.equal(watStamp('2026-12-02T23:30:05.000Z', true), '03/12/2026 00:30:05');
});

test('the receipt carries the licence line and the agent, and no naira sign the printer cannot print', () => {
  const slip = buildSaleReceipts(sale, 'AG042')[0];
  const all = JSON.stringify(slip);
  assert.ok(all.includes('Flicks And Bets Limited'));
  assert.ok(slip.some((c) => c.kind === 'pair' && c.label === 'AGENT' && c.value === 'AG042'));
  assert.ok(!all.includes('₦'));
});

test('share text lists every ticket with its check link', () => {
  const text = saleShareText(sale, 'AG042');
  for (const ref of sale.tickets) assert.ok(text.includes(`${ref}  ${lookupUrl(ref)}`));
});

test('a payout slip shows the ticket, amount (no naira sign), agent and a signature line', () => {
  const slip = buildPayoutReceipt({
    ticketRef: 'SW-AB12-CD34', amountNgn: 9000, reference: 'AGT-CASH-AG042-1', paidAt: '2026-12-03T13:05:00.000Z',
    agentCode: 'AG042', prizeDescription: 'Item worth N9,000',
  });
  const all = JSON.stringify(slip);
  assert.ok(all.includes('NGN 9,000') && all.includes('SW-AB12-CD34') && all.includes('AG042'));
  assert.ok(all.includes('Customer signature'));
  assert.ok(!all.includes('₦'));
  assert.equal(slip.at(-1).kind, 'feed');
});

test('text is made printable: no naira sign or curly punctuation', () => {
  assert.equal(printable('Item worth ₦9,000 — “nice”'), 'Item worth NGN 9,000 - "nice"');
});
