import { test } from 'node:test';
import assert from 'node:assert/strict';

const boom = async () => { throw new TypeError('typed-boom'); };

test('A. value form, no matcher, non-Error rejection reason', async () => {
  await assert.rejects(Promise.reject('just-a-string'));
});

test('B. value form, wrong error, no matcher', async () => {
  await assert.rejects(boom()); // TypeError, but test only says "something rejected"
});

test('C. value form, value is a thenable not a Promise', async () => {
  const thenableFn = () => ({ then(_res, rej) { rej(new TypeError('t')); } });
  await assert.rejects(thenableFn());
});

test('D. dangling assert.rejects (no await), assertion fails', async () => {
  assert.rejects(async () => 'resolved-fine');
  await new Promise((r) => setTimeout(r, 20));
});
