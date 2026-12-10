import assert from 'node:assert/strict';

const unhandled = [];
process.on('unhandledRejection', (r) => unhandled.push(String(r && r.message || r)));

function delay(ms) { return new Promise((r) => setTimeout(r, ms)); }

function delayedReject(flag) {
  return new Promise((_, rej) => setTimeout(() => rej(new Error('late boom')), 10)).finally(() => { flag.called = true; });
}

// 1) 非法匹配器：抛同步还是返回 rejected promise？被提前调用的 fn 有没有被冷落？
{
  let called = { called: false };
  let syncThrow = null;
  let ret;
  try {
    ret = assert.rejects(delayedReject(called), 42);
  } catch (e) {
    syncThrow = e;
  }
  console.log('1a value+非法匹配器: syncThrow=', syncThrow && syncThrow.code || syncThrow, '| 返回值=', ret && 'promise');
  await delay(60);
  console.log('1b   fn 是否已被调用:', called.called, '| unhandledRejection:', unhandled.length ? unhandled : '(none)');
}
unhandled.length = 0;

// 2) 同样的非法匹配器，传引用：fn 还会被调用吗？
{
  let called = { called: false };
  try { assert.rejects(() => delayedReject(called), 42); } catch {}
  await delay(60);
  console.log('2  ref +非法匹配器: fn 是否已被调用:', called.called, '| unhandled:', unhandled.length ? unhandled : '(none)');
}
unhandled.length = 0;

// 3) 同步 throw：传引用是同步抛，还是返回 rejected promise？
{
  const boom = () => { throw new TypeError('sync boom'); };
  let syncThrow = null, ret;
  try { ret = assert.rejects(boom, /sync boom/); } catch (e) { syncThrow = e; }
  console.log('3  ref syncThrow: 同步抛出=', syncThrow ? syncThrow.message : 'null', '| 返回=', ret ? 'promise' : 'undefined');
  if (ret) { try { await ret; } catch (e) { console.log('   返回的 promise reject ->', e.message); } }
}

// 4) 非原生 thenable：两种写法
{
  const thenable = { then(res, rej) { rej(new Error('thenable boom')); } };
  for (const [label, call] of [
    ['4a value thenable', () => assert.rejects(thenable)],
    ['4b ref   () => thenable', () => assert.rejects(() => thenable)],
  ]) {
    try { await call(); console.log(label, '-> PASS'); }
    catch (e) { console.log(label, '-> FAIL', e.code || '', String(e.message).slice(0, 80)); }
  }
}

// 5) 原生 Promise.reject() 现成值：同一 tick 接上，会不会 unhandled？
{
  unhandled.length = 0;
  await assert.rejects(Promise.reject(new Error('already rejected')));
  await delay(20);
  console.log('5  已 reject 的原生 promise 立刻接上: unhandled =', unhandled.length ? unhandled : '(none)');
}
unhandled.length = 0;

// 6) 值形式但中间隔一个 tick：这才是 unhandled 窗口
{
  const p = Promise.reject(new Error('stale'));
  await delay(5);
  await assert.rejects(p);
  await delay(20);
  console.log('6  fn() 先建、隔一拍再接: unhandled =', unhandled.length ? unhandled : '(none)');
}

// 7) async 函数同步 throw：永远不是真的同步 throw
{
  const a = async () => { throw new Error('inside async'); };
  try { await assert.rejects(a(), /inside async/); console.log('7a value async-sync-throw -> PASS'); } catch (e) { console.log('7a FAIL', e.message); }
  try { await assert.rejects(a, /inside async/); console.log('7b ref   async-sync-throw -> PASS'); } catch (e) { console.log('7b FAIL', e.message); }
}
