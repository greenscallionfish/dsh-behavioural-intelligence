// Verify assert.rejects value-form vs reference-form on this Node build.
import assert from 'node:assert/strict';

const tag = (e) => `${e?.name}|code=${e?.code ?? '-'}|${String(e?.message ?? e).split('\n')[0]}`;
const rows = [];
const rec = async (name, thunk) => {
  try { await thunk(); rows.push([name, 'PASS']); }
  catch (e) { rows.push([name, 'REJECT/THROW: ' + tag(e)]); }
};

const asyncReject = async () => { throw new TypeError('async-boom'); };
const syncThrow = () => { throw new TypeError('sync-boom'); };
const returns42 = () => 42;
const resolves = async () => 'ok';
const thenable = { then(_r, rej) { rej(new TypeError('thenable-boom')); } };

await rec('1 ref  asyncReject + TypeError', () => assert.rejects(asyncReject, TypeError));
await rec('2 call asyncReject + TypeError', () => assert.rejects(asyncReject(), TypeError));
await rec('3 ref  asyncReject + /nope/', () => assert.rejects(asyncReject, /nope/));
await rec('4 call asyncReject + /nope/', () => assert.rejects(asyncReject(), /nope/));

// sync throw: does the matcher ever run?
let ran5 = false, ran6 = false;
await rec('5 call syncThrow + matcher', () => assert.rejects(syncThrow(), () => { ran5 = true; return true; }));
await rec('6 ref  syncThrow + matcher', () => assert.rejects(syncThrow, () => { ran6 = true; return true; }));
rows.push(['   matcherRan: call=' + ran5 + ' ref=' + ran6, '']);

await rec('7 call returns42', () => assert.rejects(returns42()));
await rec('8 ref  returns42', () => assert.rejects(returns42));
await rec('9 call thenable', () => assert.rejects(thenable));
await rec('10 ref thenable', () => assert.rejects(() => thenable));
await rec('11 call 42 literal', () => assert.rejects(42));
await rec('12 call resolves()', () => assert.rejects(resolves()));

// unhandled rejection: same-tick attach for value form?
let unhandled = 0;
process.on('unhandledRejection', () => { unhandled++; });
await assert.rejects(asyncReject());
await assert.rejects(Promise.reject(new Error('fresh')));
await new Promise((r) => setTimeout(r, 30));
rows.push(['13 unhandled after same-tick value-form asserts', String(unhandled)]);

// a promise that rejected in an earlier tick, then handed to assert.rejects.
// The dangling .catch is only so this probe survives to print; remove it to see the crash.
const stale = Promise.reject(new Error('stale'));
stale.catch(() => {});
await new Promise((r) => setTimeout(r, 10));
let staleHandled = null;
try { await assert.rejects(stale); staleHandled = 'pass'; } catch (e) { staleHandled = tag(e); }
rows.push(['14 stale rejected promise -> assert.rejects', staleHandled + ' | unhandled=' + unhandled]);

// missing await + assertion that fails -> unhandled?
let unhandled2 = 0;
const h = () => { unhandled2++; };
process.on('unhandledRejection', h);
assert.rejects(resolves);
await new Promise((r) => setTimeout(r, 30));
rows.push(['15 missing await + failing assertion -> unhandled', String(unhandled2)]);

// does node:test treat a dangling assert.rejects as a failure?
console.log(rows.map(([a, b]) => (b ? a + '  =>  ' + b : a)).join('\n'));
