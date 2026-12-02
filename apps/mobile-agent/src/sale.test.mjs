import test from 'node:test';
import assert from 'node:assert/strict';
import { clampQuantity, classifySaleFailure, saleTotals } from './sale.ts';

test('quantity stays between 1 and the 50-ticket cap', () => {
  assert.equal(clampQuantity(0), 1);
  assert.equal(clampQuantity(51), 50);
  assert.equal(clampQuantity(3.7), 3);
  assert.equal(clampQuantity(Number.NaN), 1);
});

test('totals match the server: commission rounds down, wallet pays the rest', () => {
  assert.deepEqual(saleTotals(100, 3, 0.15), { totalNgn: 300, commissionNgn: 45, walletChargeNgn: 255 });
  assert.deepEqual(saleTotals(1500, 1, 0.075), { totalNgn: 1500, commissionNgn: 112, walletChargeNgn: 1388 });
});

test('no network, timeouts and server errors leave the sale unconfirmed (retried, never resold)', () => {
  const err = (status, message = 'x') => Object.assign(new Error(message), { status });
  assert.equal(classifySaleFailure(err(0)), 'unconfirmed');
  assert.equal(classifySaleFailure(err(502)), 'unconfirmed');
  assert.equal(classifySaleFailure(err(503)), 'unconfirmed');
  assert.equal(classifySaleFailure(err(409, 'This sale is still being processed. Check Sales before selling it again.')), 'unconfirmed');
  assert.equal(classifySaleFailure(new Error('boom')), 'unconfirmed');
});

test('a clear refusal from the server ends the sale', () => {
  const err = (status, message = 'x') => Object.assign(new Error(message), { status });
  assert.equal(classifySaleFailure(err(409, 'Draw is not open for ticket sales')), 'refused');
  assert.equal(classifySaleFailure(err(400)), 'refused');
  assert.equal(classifySaleFailure(err(403)), 'refused');
});
