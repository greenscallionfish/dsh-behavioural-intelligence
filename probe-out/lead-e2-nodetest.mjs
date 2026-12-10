import { test } from 'node:test';
import assert from 'node:assert/strict';

const asyncReject = async () => { throw new Error('async boom'); };
const syncThrow = () => { throw new TypeError('sync boom'); };

test('A. 值形式 + async 函数：正常通过', async () => {
  await assert.rejects(asyncReject(), /async boom/);
});

test('B. 值形式 + 同步 throw：报的是裸 TypeError', async () => {
  await assert.rejects(syncThrow(), /sync boom/);
});

test('C. 引用形式 + 同步 throw：也是裸 TypeError', async () => {
  await assert.rejects(syncThrow, /sync boom/);
});

test('D. async 包一层：匹配器真正生效', async () => {
  await assert.rejects(async () => syncThrow(), /sync boom/);
});

test('E. 漏匹配器：抛 TypeError 也算过', async () => {
  await assert.rejects(syncThrowAsync());
});
async function syncThrowAsync() { throw new TypeError('unexpected internal bug'); }
