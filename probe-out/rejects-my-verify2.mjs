import assert from 'node:assert/strict';

const syncThrow = () => { throw new TypeError('sync boom'); };

async function probe(label, fn) {
  try {
    await fn();
    console.log(label.padEnd(46), 'PASS');
  } catch (e) {
    console.log(label.padEnd(46), 'FAIL', e.code ?? '-', '|', String(e.message).split('\n')[0]);
  }
}

await probe('fn-form  sync throw, /sync boom/', () => assert.rejects(syncThrow, /sync boom/));
await probe('fn-form  sync throw, TypeError    ', () => assert.rejects(syncThrow, TypeError));
await probe('fn-form  sync throw, /nope/       ', () => assert.rejects(syncThrow, /nope/));
await probe('fn-form  sync throw, cb=>true     ', () => assert.rejects(syncThrow, () => true));
await probe('arrow()=>fn  sync throw, /sync boom/', () => assert.rejects(() => syncThrow(), /sync boom/));
await probe('async()=>fn  sync throw, /sync boom/', () => assert.rejects(async () => syncThrow(), /sync boom/));
await probe('fn-form  sync throw, no matcher   ', () => assert.rejects(syncThrow));
