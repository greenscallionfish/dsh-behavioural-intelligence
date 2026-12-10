import assert from 'node:assert/strict';
const unhandled = [];
process.on('unhandledRejection', (e) => unhandled.push(String(e?.message)));

// 1) create a rejected promise, attach the assertion a tick later
const p = Promise.reject(new Error('late reject'));
await new Promise((r) => setTimeout(r, 10));
try {
  await assert.rejects(p);
} catch (e) {
  console.log('split-form assert:', e.constructor.name, '|', String(e.message).split('\n')[0]);
}
console.log('unhandledRejection:', JSON.stringify(unhandled));

// 2) thenable instead of a real Promise
try {
  await assert.rejects(() => ({ then(res, rej) { rej(new Error('thenable')); } }));
  console.log('thenable: PASS');
} catch (e) {
  console.log('thenable:', e.constructor.name, '| code=' + (e.code ?? '-'), '|', String(e.message).split('\n')[0]);
}

// 3) fn-form + non-matching matcher, sync throw
try {
  await assert.rejects(function () { throw new TypeError('sync boom'); }, /nope/);
  console.log('fn-form sync throw + wrong matcher: PASS');
} catch (e) {
  console.log('fn-form sync throw + wrong matcher:', e.constructor.name, '| code=' + (e.code ?? '-'), '|', String(e.message).split('\n')[0]);
}
