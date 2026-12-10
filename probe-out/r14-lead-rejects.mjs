// Fresh probe on this Node build: value-form assert.rejects(fn()) vs fn-form.
import assert from 'node:assert/strict';

const events = [];
process.on('unhandledRejection', (e) => {
  events.push('unhandled:' + (e && e.message));
  console.log('  [unhandledRejection]', e && e.message);
});

const asyncReject = async () => { throw new TypeError('async boom'); };
const asyncResolve = async () => 'ok';
const syncThrow = () => { throw new TypeError('sync boom'); };
const return42 = () => 42;
const thenableReject = () => ({ then(res, rej) { rej(new TypeError('thenable boom')); } });
const delayedReject = () => new Promise((_, rej) => setTimeout(() => rej(new TypeError('late boom')), 20));

async function run(label, makeCall) {
  let ret;
  try {
    ret = makeCall();
  } catch (e) {
    console.log(label.padEnd(50), '=> SYNC throw', e.name, '| code=' + (e.code ?? '-'), '|', String(e.message).split('\n')[0]);
    return;
  }
  const isP = !!ret && typeof ret.then === 'function';
  try {
    await ret;
    console.log(label.padEnd(50), '=> PASS');
  } catch (e) {
    console.log(label.padEnd(50), `=> ${isP ? 'ASYNC' : 'SYNC'} reject`, e.name, '| code=' + (e.code ?? '-'), '|', String(e.message).split('\n')[0]);
  }
}

console.log('node', process.version);
await run('A value  asyncReject()', () => assert.rejects(asyncReject()));
await run('B fn     asyncReject', () => assert.rejects(asyncReject));
await run('C value  syncThrow()', () => assert.rejects(syncThrow()));
await run('D fn     syncThrow', () => assert.rejects(syncThrow));
await run('E fn     syncThrow + TypeError', () => assert.rejects(syncThrow, TypeError));
await run('F fn     syncThrow + /nope/', () => assert.rejects(syncThrow, /nope/));
await run('G value  return42()', () => assert.rejects(return42()));
await run('H fn     return42', () => assert.rejects(return42));
await run('I value  thenableReject()', () => assert.rejects(thenableReject()));
await run('J value  asyncResolve()', () => assert.rejects(asyncResolve()));
await run('K value  Promise.reject (already rejected)', () => assert.rejects(Promise.reject(new TypeError('pre'))));

// L: promise created one tick before the assertion sees it
const p = asyncReject();
await new Promise((r) => setTimeout(r, 10));
await run('L stale value, attach after 10ms', () => assert.rejects(p));

// M: delayed reject + wrong matcher => assertion fails; check for a second unhandled event
await run('M value  delayedReject() + matcher 42', () => assert.rejects(delayedReject(), 42));
await new Promise((r) => setTimeout(r, 100));
console.log('--- unhandled count:', events.length, JSON.stringify(events));
