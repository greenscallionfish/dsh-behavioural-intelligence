import assert from 'node:assert/strict';
const log = [];
process.on('unhandledRejection', (e) => log.push('UNHANDLED: ' + e.message));

// 1) value-form + invalid matcher, rejection arrives later
const p = new Promise((_, rej) => setTimeout(() => rej(new Error('late-boom')), 10));
try {
  assert.rejects(p, 42);
  console.log('no sync throw from assert.rejects');
} catch (e) {
  console.log('sync throw from assert.rejects:', e.code);
}
await new Promise((r) => setTimeout(r, 120));
console.log('after wait ->', log.length ? log : 'no unhandledRejection');

// 2) is the matcher consulted for sync throws in value form?
let matcherRan = false;
try {
  await assert.rejects((() => { throw new TypeError('sync'); })(), () => { matcherRan = true; return true; });
} catch (e) {
  console.log('value form, sync throw -> escaped:', e.constructor.name, '| matcherRan=', matcherRan);
}
matcherRan = false;
try {
  await assert.rejects(() => { throw new TypeError('sync'); }, () => { matcherRan = true; return true; });
  console.log('fn form, sync throw -> PASS | matcherRan=', matcherRan);
} catch (e) {
  console.log('fn form -> FAIL', e.code, '| matcherRan=', matcherRan);
}
