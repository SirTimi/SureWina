import test from 'node:test';
import assert from 'node:assert/strict';
import { isPin, lagosTime, parseWholeNaira, walletDelta, withdrawalStatusLabel } from './wallet-logic.ts';

const entry = (side, amountNgn, belongsToWallet) => ({ side, amountNgn, belongsToWallet });

test('a statement line counts only this wallet\'s own entries', () => {
  // Top-up: wallet credited 5,000; the clearing account's debit is not ours.
  assert.equal(walletDelta({ entries: [entry('CREDIT', 5000, true), entry('DEBIT', 5000, false)] }), 5000);
  // Sale: wallet pays 850.
  assert.equal(walletDelta({ entries: [entry('DEBIT', 850, true), entry('CREDIT', 850, false)] }), -850);
  // Available to held inside the same wallet: no change.
  assert.equal(walletDelta({ entries: [entry('DEBIT', 300, true), entry('CREDIT', 300, true)] }), 0);
});

test('amounts must be whole naira', () => {
  assert.equal(parseWholeNaira('5,000'), 5000);
  assert.equal(parseWholeNaira('₦ 20000'), 20000);
  for (const bad of ['', '0', '12.50', '-5', 'abc', '99999999999999999999']) assert.equal(parseWholeNaira(bad), null);
});

test('PIN is exactly four digits', () => {
  assert.ok(isPin('0420'));
  for (const bad of ['123', '12345', '12a4', '']) assert.ok(!isPin(bad));
});

test('withdrawal states read plainly', () => {
  assert.equal(withdrawalStatusLabel('PAID').text, 'Paid');
  assert.equal(withdrawalStatusLabel('RESTORED').tone, 'bad');
  assert.equal(withdrawalStatusLabel('PAYOUT_PENDING').text, 'On its way');
});

test('times show in Lagos time', () => {
  assert.equal(lagosTime('2026-12-02T23:30:00.000Z'), '03 Dec, 00:30');
});
