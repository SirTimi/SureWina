import test from 'node:test';
import assert from 'node:assert/strict';
import { extractTicketRef } from './ticket-ref.ts';

test('reads the reference out of the QR on our printed tickets', () => {
  assert.equal(extractTicketRef('https://surewina.com/lookup?ref=SW-AB12-CD34'), 'SW-AB12-CD34');
  assert.equal(extractTicketRef('https://surewina.com/lookup?ref=sw-ab12-cd34&x=1'), 'SW-AB12-CD34');
});

test('takes a bare or typed reference', () => {
  assert.equal(extractTicketRef('SW-AB12-CD34'), 'SW-AB12-CD34');
  assert.equal(extractTicketRef(' sw-ab12-cd34 '), 'SW-AB12-CD34');
  assert.equal(extractTicketRef('SW AB12 CD34'), 'SW-AB12-CD34');
  assert.equal(extractTicketRef('swab12cd34'), 'SW-AB12-CD34');
});

test('refuses anything that is not a ticket', () => {
  for (const bad of ['', 'hello', 'https://example.com', 'SW-AB12', 'XX-AB12-CD34', 'https://surewina.com/lookup?ref=nope']) {
    assert.equal(extractTicketRef(bad), null);
  }
});
