import assert from 'node:assert/strict';

process.on('unhandledRejection', (e) => console.log('  >> unhandledRejection:', e.message));

// A. 传函数 + 同步 throw：是同步抛，还是变成 rejected promise？
const syncBoom = () => { throw new Error('boom'); };
try {
  const p = assert.rejects(syncBoom, /boom/);
  console.log('A. 传函数：调用本身没抛，返回', Object.prototype.toString.call(p));
  p.catch((e) => console.log('A. 传函数：rejected 值 =', e.name, '|', e.message));
} catch (e) {
  console.log('A. 传函数：同步抛出 =', e.name, '|', e.message);
}

try {
  const p2 = assert.rejects(syncBoom(), /boom/);
  console.log('B. 传结果：能拿到返回值', p2);
} catch (e) {
  console.log('B. 传结果：同步抛出 =', e.name, '|', e.message);
}

// C. fn() 立即调用，但 assert 到下一 tick 才接上，会怎样
{
  const asyncBoom = async () => { throw new Error('late'); };
  const p = asyncBoom();
  await new Promise((r) => setTimeout(r, 0));
  try { await assert.rejects(p, /late/); console.log('C. 延迟接上：PASS（但看过上面的 unhandledRejection 没？）'); }
  catch (e) { console.log('C. 延迟接上：FAIL', e.code || e.name); }
}

// D. 直接一个表达式里传 fn()，会不会触发 unhandledRejection
{
  const asyncBoom = async () => { throw new Error('tight'); };
  await assert.rejects(asyncBoom(), /tight/);
  await new Promise((r) => setTimeout(r, 10));
  console.log('D. 单表达式传 fn()：结束，若上面没有 >> 行则未触发 unhandledRejection');
}
