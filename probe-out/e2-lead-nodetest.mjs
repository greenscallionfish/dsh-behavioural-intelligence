import test from 'node:test';
import assert from 'node:assert/strict';

const syncThrow = () => { throw new TypeError('sync boom'); };
const asyncReject = async () => { throw new TypeError('async boom'); };

test('A value-form + matcher, fn throws sync', async () => {
  await assert.rejects(syncThrow(), TypeError);
});

test('B ref-form + matcher, fn throws sync', async () => {
  await assert.rejects(syncThrow, TypeError);
});

test('C async wrapper + matcher, fn throws sync', async () => {
  await assert.rejects(async () => syncThrow(), TypeError);
});

test('D value-form, no matcher, any rejection passes', async () => {
  await assert.rejects(asyncReject());
});
