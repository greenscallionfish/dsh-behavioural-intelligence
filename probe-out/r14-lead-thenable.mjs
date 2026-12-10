import assert from 'node:assert/strict';

const makeThenable = () => ({ then(res, rej) { rej(new TypeError('thenable boom')); } });

for (const [label, make] of [
  ['value: thenable object  ', () => assert.rejects(makeThenable())],
  ['fn:    returns thenable  ', () => assert.rejects(makeThenable)],
  ['value: Promise subclass  ', () => assert.rejects(Promise.reject(new Error('x')))],
]) {
  try {
    await make();
    console.log(label, '=> PASS');
  } catch (e) {
    console.log(label, '=>', e.code ?? e.name, '|', String(e.message).split('\n')[0]);
  }
}
