import assert from 'node:assert/strict';

async function run(label, thunk) {
  try { await thunk(); console.log(label.padEnd(56), '=> PASS'); }
  catch (e) { console.log(label.padEnd(56), '=>', e.name, '|', e.code ?? '-', '|', String(e.message).split('\n')[0].slice(0, 60)); }
}

const thenable = { then(res, rej) { rej(new Error('boom-thenable')); } };
const thenableFn = () => thenable;
const objFn = () => ({});

await run('value-form thenable + /boom-thenable/', () => assert.rejects(thenable, /boom-thenable/));
await run('fn-form    thenable + /boom-thenable/', () => assert.rejects(thenableFn, /boom-thenable/));
await run('fn-form    object   + matcher', () => assert.rejects(objFn, /x/));
await run('arrow  () => fn() sync throw + matcher', () => assert.rejects(() => { throw new Error('sync boom'); }, /sync boom/));
await run('async  () => fn() sync throw + matcher', () => assert.rejects(async () => { throw new Error('sync boom'); }, /sync boom/));
await run('async  () => fn() sync throw + wrong matcher', () => assert.rejects(async () => { throw new Error('sync boom'); }, /nope/));
