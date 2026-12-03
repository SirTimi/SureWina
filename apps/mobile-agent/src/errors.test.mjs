import test from 'node:test';
import assert from 'node:assert/strict';
import { friendlyError } from './errors.ts';

const err = (message, status) => Object.assign(new Error(message), status === undefined ? {} : { status });
const FALLBACK = 'Could not load. Try again.';

test('network trouble reads as an instruction, never as code', () => {
  assert.match(friendlyError(err('Request timed out after 15000ms', 0), FALLBACK), /taking too long/);
  assert.match(friendlyError(err('Network request failed', 0), FALLBACK), /No internet connection/);
  assert.match(friendlyError(err('Internal server error', 500), FALLBACK), /having a problem/);
  assert.match(friendlyError(err('ThrottlerException: Too Many Requests', 429), FALLBACK), /Wait a minute/);
});

test('terse server messages are rewritten', () => {
  assert.match(friendlyError(err('Draw is not open for ticket sales', 409), FALLBACK), /closed\. Pick another draw/);
  assert.match(friendlyError(err('Insufficient wallet balance', 409), FALLBACK), /Top up your wallet/);
  assert.match(friendlyError(err('OTP challenge expired or not found', 400), FALLBACK), /expired\. Ask for a new code/);
  assert.match(friendlyError(err('Invalid OTP', 401), FALLBACK), /code is not right/);
  assert.match(friendlyError(err('Prize gross/net/WHT values do not balance', 409), FALLBACK), /needs a check/);
  assert.match(friendlyError(err('Remittance is SETTLED', 409), FALLBACK), /cannot be changed/);
});

test('field checks name the field in plain words', () => {
  assert.match(friendlyError(err('customerPhone must be E.164', 400), FALLBACK), /customer's phone number/);
  assert.match(friendlyError(err('quantity must not be greater than 50', 400), FALLBACK), /between 1 and 50/);
  assert.match(friendlyError(err('foo must be a string', 400), FALLBACK), /Some details are not right/);
});

test('anything technical falls back to the screen\'s own message', () => {
  assert.equal(friendlyError(err('PrismaClientKnownRequestError P2002', 409), FALLBACK), FALLBACK);
  assert.equal(friendlyError(err('Cannot read properties of undefined', undefined), FALLBACK), FALLBACK);
  assert.equal(friendlyError(err('', 409), FALLBACK), FALLBACK);
  assert.match(friendlyError(err('Forbidden resource', 403), FALLBACK), /cannot do this/);
});

test('messages already written for people pass through', () => {
  const human = 'This sale is still being processed. Check Sales before selling it again.';
  assert.equal(friendlyError(err(human, 409), FALLBACK), human);
});
