// E2-code 补验：同步 throw 的三种"包法"、字符串第二参、提前建好的 promise
import assert from 'node:assert/strict';

console.log('node', process.version);
const tag = (e) => e && (e.code ?? e.name) + ': ' + String(e.message).split('\n')[0];

async function rec(label, makeCall) {
  let p, syncErr = null;
  try { p = makeCall(); } catch (e) { syncErr = e; }
  if (syncErr) { console.log(label.padEnd(46), '| SYNC-THROW   |', tag(syncErr)); return; }
  try { await p; console.log(label.padEnd(46), '| PASS'); }
  catch (e) { console.log(label.padEnd(46), '| ASSERT-REJECT|', tag(e)); }
}

const syncThrow = () => { throw new TypeError('sync boom'); };
const asyncReject = async () => { throw new TypeError('async boom'); };

let ran = 0;
const flagMatcher = () => { ran++; return true; };

await rec('arrow () => syncThrow() + matcher ', () => assert.rejects(() => syncThrow(), flagMatcher));
await rec('async () => syncThrow() + matcher ', () => assert.rejects(async () => syncThrow(), flagMatcher));
console.log('  matcher invocations so far:', ran);

await rec('asyncReject() + string 2nd arg     ', () => assert.rejects(asyncReject(), 'my message'));
await rec('asyncReject() + {code} object      ', () => assert.rejects(asyncReject(), { code: 'E_X' }));

// value form, 但 promise 提前建好并隔了一个 tick
const stale = Promise.reject(new Error('stale boom'));
await new Promise((r) => setTimeout(r, 5));
await rec('VALUE stale (built 1 tick earlier) ', () => assert.rejects(stale));
