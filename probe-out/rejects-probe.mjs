import assert from 'node:assert/strict';

const rows = [];
async function check(name, fn) {
  try {
    await fn();
    rows.push([name, 'PASS']);
  } catch (e) {
    rows.push([name, `FAIL  ${e.name}${e.code ? ' ' + e.code : ''}  ${String(e.message).split('\n')[0]}`]);
  }
}

// 1. async function 正常 reject
const asyncBoom = async () => { throw new Error('boom'); };
await check('async reject | 传函数', () => assert.rejects(asyncBoom, /boom/));
await check('async reject | 传调用结果', () => assert.rejects(asyncBoom(), /boom/));

// 2. 同步 throw 的函数（错误信息仍然是 boom）
const syncBoom = () => { throw new Error('boom'); };
await check('sync throw  | 传函数', () => assert.rejects(syncBoom, /boom/));
await check('sync throw  | 传调用结果', () => assert.rejects(syncBoom(), /boom/));

// 3. 返回非 Promise
const returnsUndef = () => {};
await check('非 Promise | 传函数', () => assert.rejects(returnsUndef));
await check('非 Promise | 传调用结果', () => assert.rejects(returnsUndef()));

// 4. 根本没有 reject
const resolves = async () => 42;
await check('正常 resolve | 传函数', () => assert.rejects(resolves));
await check('正常 resolve | 传调用结果', () => assert.rejects(resolves()));

// 5. reject 了但错误对不上
const wrong = async () => { throw new Error('other'); };
await check('错误不匹配 | 传函数', () => assert.rejects(wrong, /boom/));
await check('错误不匹配 | 传调用结果', () => assert.rejects(wrong(), /boom/));

for (const [n, r] of rows) console.log(r.padEnd(60), '|', n);
