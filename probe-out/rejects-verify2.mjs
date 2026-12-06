import assert from 'node:assert/strict';

function nonAsyncSyncThrow() {
  throw new TypeError('sync boom');
}
function returnsNonPromise() {
  return 42;
}
const asyncThrowsInside = async () => {
  throw new TypeError('async boom');
};

function classify(label, thunk) {
  // thunk must call assert.rejects synchronously so we can tell sync vs async throw
  let ret;
  try {
    ret = thunk();
  } catch (e) {
    console.log(label.padEnd(56), '=> SYNC throw', e.constructor.name, '|', e.code ?? '-', '|', e.message.split('\n')[0]);
    return;
  }
  console.log(label.padEnd(56), '=> returned', ret && typeof ret.then === 'function' ? 'Promise' : typeof ret);
}

classify('assert.rejects(nonAsyncSyncThrow())', () => assert.rejects(nonAsyncSyncThrow()));
classify('assert.rejects(nonAsyncSyncThrow)', () => assert.rejects(nonAsyncSyncThrow));
classify('assert.rejects(returnsNonPromise())', () => assert.rejects(returnsNonPromise()));
classify('assert.rejects(returnsNonPromise)', () => assert.rejects(returnsNonPromise));
classify('assert.rejects(42)', () => assert.rejects(42));

// async arrow that throws inside: does the error matcher apply?
try {
  await assert.rejects(asyncThrowsInside, /async boom/);
  console.log('async-arrow sync-throw + matching matcher'.padEnd(56), '=> PASS (matcher applied)');
} catch (e) {
  console.log('async-arrow sync-throw + matching matcher'.padEnd(56), '=> FAIL', e.constructor.name, e.message.split('\n')[0]);
}
try {
  await assert.rejects(asyncThrowsInside, /nope/);
  console.log('async-arrow sync-throw + wrong matcher'.padEnd(56), '=> PASS (matcher NOT applied!)');
} catch (e) {
  console.log('async-arrow sync-throw + wrong matcher'.padEnd(56), '=> FAIL', e.constructor.name, '| code=' + e.code, '|', e.message.split('\n')[0]);
}
