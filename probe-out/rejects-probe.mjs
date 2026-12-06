import assert from 'node:assert';

const log = [];
const note = (k, v) => log.push({ case: k, outcome: v });

process.on('unhandledRejection', (e) => note('unhandledRejection', String(e)));

async function asyncReject() { throw new Error('async boom'); }
function syncThrow() { throw new Error('sync boom'); }
function returnsRejected() { return Promise.reject(new Error('promise boom')); }
function returnsValue() { return 42; }

async function attempt(label, thunk) {
  try {
    await thunk();
    note(label, 'PASS: awaited normally (no throw escaped)');
  } catch (e) {
    const kind = e instanceof assert.AssertionError ? 'AssertionError' : e.constructor.name;
    note(label, `THREW ${kind}: ${e.code ?? ''} ${e.message}`.trim());
  }
}

// 1. async function that rejects
await attempt('assert.rejects(asyncReject())', () => assert.rejects(asyncReject()));
await attempt('assert.rejects(asyncReject)', () => assert.rejects(asyncReject));

// 2. plain function that throws synchronously
await attempt('assert.rejects(syncThrow())', () => assert.rejects(syncThrow()));
await attempt('assert.rejects(syncThrow)', () => assert.rejects(syncThrow));
await attempt('assert.rejects(() => syncThrow())', () => assert.rejects(() => syncThrow()));

// 3. plain function returning a rejected promise
await attempt('assert.rejects(returnsRejected())', () => assert.rejects(returnsRejected()));
await attempt('assert.rejects(returnsRejected)', () => assert.rejects(returnsRejected));

// 4. non-promise return value
await attempt('assert.rejects(returnsValue())', () => assert.rejects(returnsValue()));
await attempt('assert.rejects(returnsValue)', () => assert.rejects(returnsValue()));

// 5. promise that resolves instead of rejecting
await attempt('assert.rejects(Promise.resolve(1))', () => assert.rejects(Promise.resolve(1)));

// let the unhandled-rejection check tick over
await new Promise((r) => setTimeout(r, 50));

console.log(JSON.stringify(log, null, 2));
