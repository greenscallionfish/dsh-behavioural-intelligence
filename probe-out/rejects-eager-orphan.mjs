// Decisive matrix: value-form assert.rejects(fn()) vs fn-form assert.rejects(fn)
import assert from 'node:assert/strict';

const unhandled = [];
process.on('unhandledRejection', (e) => {
  unhandled.push(String(e && e.message));
  console.log('  [unhandledRejection]', e && e.message);
});

const asyncReject = async () => { throw new TypeError('async boom'); };
const asyncResolve = async () => 'ok';
const syncThrow = () => { throw new TypeError('sync boom'); };
const returnValue = () => 42;
const delayedReject = () => new Promise((_, rej) => setTimeout(() => rej(new TypeError('late boom')), 20));

async function run(label, makeCall) {
  let ret;
  try {
    ret = makeCall(); // assert.rejects itself may throw synchronously
  } catch (e) {
    console.log(label.padEnd(52), '=> SYNC throw', e.constructor.name, '| code=' + (e.code ?? '-'), '|', String(e.message).split('\n')[0]);
    return;
  }
  try {
    await ret;
    console.log(label.padEnd(52), '=> PASS');
  } catch (e) {
    console.log(label.padEnd(52), '=> FAIL', e.constructor.name, '| code=' + (e.code ?? '-'), '|', String(e.message).split('\n')[0]);
  }
}

await run('fn(): asyncReject + /boom/', () => assert.rejects(asyncReject(), /boom/));
await run('fn  : asyncReject + /boom/', () => assert.rejects(asyncReject, /boom/));
await run('fn(): asyncResolve (no rejection)', () => assert.rejects(asyncResolve()));
await run('fn  : asyncResolve (no rejection)', () => assert.rejects(asyncResolve));
await run('fn(): syncThrow + TypeError', () => assert.rejects(syncThrow(), TypeError));
await run('fn  : syncThrow + TypeError', () => assert.rejects(syncThrow, TypeError));
await run('fn(): returnValue() non-promise', () => assert.rejects(returnValue()));
await run('fn  : returnValue non-promise', () => assert.rejects(returnValue));
await run('fn(): delayedReject() bad matcher 42', () => assert.rejects(delayedReject(), 42));
await run('fn  : delayedReject bad matcher 42', () => assert.rejects(delayedReject, 42));

await new Promise((r) => setTimeout(r, 200));
console.log('--- unhandledRejection count:', unhandled.length, JSON.stringify(unhandled));
