import assert from 'node:assert/strict';

const log = [];
process.on('unhandledRejection', (r) => log.push('UNHANDLED: ' + (r && r.message || r)));

function tag(e) {
  if (!e) return 'NO-ERROR';
  return `${e.constructor?.name}: ${e.message}`.slice(0, 90);
}

async function rec(label, makeCall) {
  log.length = 0;
  let outcome;
  try {
    const ret = makeCall();          // does assert.rejects throw synchronously?
    if (!ret || typeof ret.then !== 'function') {
      outcome = 'returned non-promise: ' + ret;
    } else {
      await ret;
      outcome = 'PASS (assertion resolved)';
    }
  } catch (e) {
    outcome = 'FAIL -> ' + tag(e);
  }
  await new Promise((r) => setImmediate(r));  // let unhandledRejection flush
  console.log(`${label.padEnd(46)} | ${outcome}${log.length ? ' | ' + log.join(';') : ''}`);
}

// ---- subject functions ----
const asyncReject = async () => { throw new Error('async boom'); };
const asyncResolve = async () => 'ok';
const syncThrow = () => { throw new TypeError('sync boom'); };
const returns42 = () => 42;
const thenableReject = () => ({ then(n, r) { r(new Error('thenable boom')); } });
function delayedReject() {
  return new Promise((_, rej) => setImmediate(() => rej(new Error('late boom'))));
}

let matcherTextRan = 0;
const textMatcher = (e) => { matcherTextRan++; return /boom/.test(e.message); };

console.log('--- A/B 正常路径：两种写法都 PASS，合法性确认 ---');
await rec('A value asyncReject() + /boom/', () => assert.rejects(asyncReject(), /boom/));
await rec('B ref   asyncReject   + /boom/', () => assert.rejects(asyncReject, /boom/));

console.log('\n--- C/D 同步 throw（非 async 函数）---');
console.log('  matcher 执行次数 before:', matcherTextRan);
await rec('C value syncThrow() + /boom/', () => assert.rejects(syncThrow(), /boom/));
console.log('  matcher 执行次数 after C:', matcherTextRan);
await rec('D ref   syncThrow   + /boom/', () => assert.rejects(syncThrow, /boom/));
console.log('  matcher 执行次数 after D:', matcherTextRan);

console.log('\n--- E 缺匹配器：任何拒绝都算过 ---');
await rec('E value Promise.reject("just a string")', () => assert.rejects(Promise.reject('just a string')));
await rec('E2 ref  async fn rejects a string', () => assert.rejects(async () => { throw 'nope'; }));

console.log('\n--- F 非 Promise 返回值 ---');
await rec('F value returns42()', () => assert.rejects(returns42()));
await rec('G ref   returns42  ', () => assert.rejects(returns42));

console.log('\n--- H 返回值本身是 reject 的 thenable / 正常 resolve ---');
await rec('H value thenableReject()', () => assert.rejects(thenableReject()));
await rec('I ref   asyncResolve (should fail)', () => assert.rejects(asyncResolve));
await rec('J value asyncResolve() (should fail)', () => assert.rejects(asyncResolve()));

console.log('\n--- K 非法匹配器 42：谁被调用、promise 有没有被冷落 ---');
await rec('K value delayedReject() + 42', () => assert.rejects(delayedReject(), 42));
await rec('L ref   delayedReject   + 42', () => assert.rejects(delayedReject, 42));

console.log('\n--- M 漏掉 await ---');
try {
  assert.rejects(async () => 'resolves fine');   // dangling: assertion will fail
  console.log('M dangling assertion: 同步没抛，返回了 promise（没人 await）');
} catch (e) {
  console.log('M dangling: 同步抛了', tag(e));
}
await new Promise((r) => setTimeout(r, 50));
console.log('M unhandledRejection 记录:', log.length ? log.join(';') : '(none)');
