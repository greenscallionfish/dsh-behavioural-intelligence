import assert from 'node:assert/strict';

const syncThrow = () => { throw new TypeError('sync boom'); };

const cases = [
  ['fn-form  syncThrow + TypeError        ', () => assert.rejects(syncThrow, TypeError)],
  ['arrow    () => syncThrow + TypeError  ', () => assert.rejects(() => syncThrow(), TypeError)],
  ['async    async () => syncThrow        ', () => assert.rejects(async () => syncThrow(), TypeError)],
  ['async    async () => syncThrow + /nope/', () => assert.rejects(async () => syncThrow(), /nope/)],
];

for (const [label, make] of cases) {
  try {
    await make();
    console.log(label, '=> PASS');
  } catch (e) {
    console.log(label, '=>', e.code ?? e.name, '|', String(e.message).split('\n')[0]);
  }
}
