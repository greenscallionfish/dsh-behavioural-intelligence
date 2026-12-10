// E2-code 自验：value-form assert.rejects(fn()) vs reference-form assert.rejects(fn)
// Node 版本见输出首行。
import assert from 'node:assert/strict';

console.log('node', process.version);

const rows = [];
const firstLine = (s) => String(s).split('\n')[0];
const tag = (e) =>
  e && (e.code ? `${e.code}: ${firstLine(e.message)}` : `${e.name}: ${firstLine(e.message)}`);

async function rec(label, makeCall) {
  let p;
  let syncErr = null;
  try {
    p = makeCall();
  } catch (e) {
    syncErr = e;
  }
  if (syncErr) {
    rows.push([label, 'SYNC-THROW', tag(syncErr)]);
    return;
  }
  try {
    await p;
    rows.push([label, 'PASS', '']);
  } catch (e) {
    rows.push([label, 'ASSERT-REJECT', tag(e)]);
  }
}

const asyncReject = async () => { throw new TypeError('async boom'); };
const asyncResolve = async () => 'ok';
const syncThrow = () => { throw new TypeError('sync boom'); };
const return42 = () => 42;
const thenable = () => ({ then(res, rej) { rej(new Error('thenable boom')); } });

await rec('VALUE asyncReject()            ', () => assert.rejects(asyncReject()));
await rec('REF   asyncReject              ', () => assert.rejects(asyncReject));
await rec('VALUE asyncReject() + /boom/   ', () => assert.rejects(asyncReject(), /boom/));
await rec('VALUE asyncReject() + /nope/   ', () => assert.rejects(asyncReject(), /nope/));
await rec('VALUE syncThrow() + TypeError  ', () => assert.rejects(syncThrow(), TypeError));
await rec('REF   syncThrow + TypeError     ', () => assert.rejects(syncThrow, TypeError));
await rec('REF   syncThrow (no matcher)    ', () => assert.rejects(syncThrow));
await rec('VALUE return42()               ', () => assert.rejects(return42()));
await rec('REF   return42                 ', () => assert.rejects(return42));
await rec('VALUE thenable()               ', () => assert.rejects(thenable()));
await rec('REF   thenable                 ', () => assert.rejects(thenable));
await rec('VALUE asyncResolve()           ', () => assert.rejects(asyncResolve()));
await rec('REF   asyncResolve             ', () => assert.rejects(asyncResolve));
await rec('VALUE 42 literal               ', () => assert.rejects(42));

// 匹配器到底有没有被调用？
let matcherRanRef = false;
await rec('REF syncThrow + flag matcher   ', () =>
  assert.rejects(syncThrow, () => { matcherRanRef = true; return true; }));
rows.push(['  -> matcher invoked on REF syncThrow', String(matcherRanRef), '']);

let matcherRanVal = false;
try {
  assert.rejects(syncThrow(), () => { matcherRanVal = true; return true; });
} catch { /* expected: throws before assert.rejects */ }
rows.push(['  -> matcher invoked on VALUE syncThrow', String(matcherRanVal), '']);

for (const [l, s, d] of rows) console.log(l, '|', s, d ? '| ' + d : '');
