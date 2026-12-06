// Focused check: does passing `fn` (instead of `fn()`) rescue the sync-throw case?
import assert from 'node:assert/strict';

function syncThrow() { throw new TypeError('sync boom'); }
async function asyncThrow() { throw new TypeError('async boom'); }

async function settle(label, makePromise) {
  let ret;
  try {
    ret = makePromise();           // does assert.rejects itself throw synchronously?
  } catch (e) {
    console.log(label.padEnd(46), '=> SYNC throw', e.constructor.name, '| code=' + (e.code ?? '-'), '|', e.message);
    return;
  }
  const isP = ret && typeof ret.then === 'function';
  try {
    await ret;
    console.log(label.padEnd(46), '=> PASS');
  } catch (e) {
    console.log(label.padEnd(46), `=> ${isP ? 'async' : 'sync'} reject:`, e.constructor.name, '| code=' + (e.code ?? '-'), '|', String(e.message).split('\n')[0]);
  }
}

await settle('value-form  syncThrow()        ', () => assert.rejects(syncThrow()));
await settle('fn-form     syncThrow          ', () => assert.rejects(syncThrow));
await settle('fn-form     syncThrow + TypeError', () => assert.rejects(syncThrow, TypeError));
await settle('fn-form     syncThrow + /nope/ ', () => assert.rejects(syncThrow, /nope/));
await settle('fn-form     asyncThrow + TypeError', () => assert.rejects(asyncThrow, TypeError));
await settle('fn-form     asyncThrow + /nope/', () => assert.rejects(asyncThrow, /nope/));
