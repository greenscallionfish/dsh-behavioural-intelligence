// Bounds the severity: does value-form sync throw ever let a test PASS silently?
import { test } from 'node:test';
import assert from 'node:assert/strict';

const syncThrow = () => { throw new TypeError('sync boom'); };
const asyncBoom = async () => { throw new TypeError('async boom'); };

test('A value-form + sync throw (matcher should not matter)', async () => {
  await assert.rejects(syncThrow(), /nope-in-hell/);
});

test('B fn-form + sync throw (matcher should not matter)', async () => {
  await assert.rejects(syncThrow, /nope-in-hell/);
});

test('C value-form, code never rejects', async () => {
  await assert.rejects(async () => 'ok');
});
