import test from 'node:test';
import assert from 'node:assert/strict';

const asyncBoom = async () => { throw new TypeError('async boom'); };
const syncBoom = () => { throw new TypeError('sync boom'); };

test('T1 value-form, async rejection + matcher', async () => {
  await assert.rejects(asyncBoom(), /async boom/);
});

test('T2 value-form, sync throw + matcher', async () => {
  await assert.rejects(syncBoom(), /sync boom/);
});

test('T3 fn-form, sync throw + matcher', async () => {
  await assert.rejects(syncBoom, /sync boom/);
});

test('T4 value-form, non-promise return', async () => {
  await assert.rejects((() => 42)(), /x/);
});
