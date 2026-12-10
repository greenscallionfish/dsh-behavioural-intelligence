import assert from 'node:assert/strict';

async function probe(label, run) {
  try {
    await run();
    console.log(label.padEnd(52), '=> PASS');
  } catch (e) {
    console.log(label.padEnd(52), '=> FAIL:', e.constructor.name, '| code=' + (e.code ?? '-'), '|', String(e.message).split('\n')[0]);
  }
}

// Does the matcher apply when the fn throws synchronously?
await probe('sync throw + matching /boom/     ', () => assert.rejects(function () { throw new Error('boom'); }, /boom/));
await probe('sync throw + no matcher           ', () => assert.rejects(function () { throw new Error('boom'); }));
await probe('sync throw + TypeError class      ', () => assert.rejects(function () { throw new TypeError('boom'); }, TypeError));
// Same error via async fn
await probe('async throw + matching /boom/     ', () => assert.rejects(async () => { throw new Error('boom'); }, /boom/));
// Sync throw inside a non-async fn that otherwise returns a promise? impossible; check promise value
await probe('rejected promise value + /boom/   ', () => assert.rejects(Promise.reject(new Error('boom')), /boom/));
await probe('rejected promise value + /nope/   ', () => assert.rejects(Promise.reject(new Error('boom')), /nope/));
