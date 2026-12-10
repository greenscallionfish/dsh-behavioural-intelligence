import assert from 'node:assert/strict';

const syncThrow = () => { throw new TypeError('sync boom'); };
const asyncReject = async () => { throw new Error('async boom'); };

async function rec(label, makeCall) {
  try { await makeCall(); console.log(label.padEnd(52), '| PASS'); }
  catch (e) { console.log(label.padEnd(52), '| FAIL ->', (e.code || e.name) + ': ' + String(e.message).slice(0, 62)); }
}

// 判据：匹配器到底有没有机会执行
let matcherRan = 0;
const matcher = () => { matcherRan++; return true; };

await rec('1 值形式   syncThrow() + matcher        ', () => assert.rejects(syncThrow(), matcher));
console.log('   matcherRan =', matcherRan);
matcherRan = 0;
await rec('2 引用形式 syncThrow   + matcher        ', () => assert.rejects(syncThrow, matcher));
console.log('   matcherRan =', matcherRan);
matcherRan = 0;
await rec('3 普通箭头 () => syncThrow() + matcher  ', () => assert.rejects(() => syncThrow(), matcher));
console.log('   matcherRan =', matcherRan);
matcherRan = 0;
await rec('4 async 箭头 async () => syncThrow() + matcher', () => assert.rejects(async () => syncThrow(), matcher));
console.log('   matcherRan =', matcherRan);

// 正常异步路径：两者等价
await rec('5 值形式   asyncReject() + /async boom/', () => assert.rejects(asyncReject(), /async boom/));
await rec('6 引用形式 asyncReject   + /async boom/', () => assert.rejects(asyncReject, /async boom/));

// 缺匹配器 = 只要拒绝就算过
await rec('7 值形式 无匹配器，拒绝原因是字符串     ', () => assert.rejects(Promise.reject('not-an-error')));
await rec('8 值形式 无匹配器，理由是 TypeError     ', () => assert.rejects(asyncReject()));

// 非原生 thenable 经 async 包一层后反而能过
const thenable = { then(res, rej) { rej(new Error('thenable boom')); } };
await rec('9 值形式 thenable 直传                  ', () => assert.rejects(thenable));
await rec('10 async 包一层 async () => thenable     ', () => assert.rejects(async () => thenable));
