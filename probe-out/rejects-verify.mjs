import assert from 'node:assert/strict';

const unhandled = [];
process.on('unhandledRejection', (e) => unhandled.push(String(e && e.message)));

async function asyncReject(msg = 'async boom') {
  throw new Error(msg);
}
function syncThrow() {
  throw new TypeError('sync boom');
}
function returnsRejected() {
  return Promise.reject(new Error('promise boom'));
}
function returnsValue() {
  return 42;
}
function resolves() {
  return Promise.resolve(1);
}

async function run(label, thunk) {
  let out;
  try {
    await thunk();
    out = 'PASS (assertion satisfied)';
  } catch (e) {
    out = `${e.constructor.name} | code=${e.code ?? '-'} | ${String(e.message).split('\n')[0]}`;
  }
  console.log(label.padEnd(52), '=>', out);
}

console.log('node', process.version);

await run('A value-form async-reject + matcher', () => assert.rejects(asyncReject(), /boom/));
await run('B fn-form    async-reject + matcher', () => assert.rejects(asyncReject, /boom/));
await run('C value-form async-reject, wrong matcher', () => assert.rejects(asyncReject(), /nope/));
await run('D value-form sync-throw (non-async fn)', () => assert.rejects(syncThrow()));
await run('E fn-form    sync-throw (non-async fn)', () => assert.rejects(syncThrow));
await run('F fn-form    sync-throw + wrong matcher', () => assert.rejects(syncThrow, /nope/));
await run('G value-form returns rejected promise', () => assert.rejects(returnsRejected()));
await run('H fn-form    returns rejected promise', () => assert.rejects(returnsRejected));
await run('I value-form returns 42', () => assert.rejects(returnsValue()));
await run('J fn-form    returns 42', () => assert.rejects(returnsValue));
await run('K value-form resolves', () => assert.rejects(resolves()));
await run('L value-form Promise.resolve(1)', () => assert.rejects(Promise.resolve(1)));

// M: promise created, then a tick passes before the assertion attaches
const late = Promise.reject(new Error('late boom'));
await new Promise((r) => setImmediate(r));
await run('M value-form, rejection 1 tick before attach', () => assert.rejects(late));
await new Promise((r) => setImmediate(r));
console.log('unhandledRejection seen:', unhandled.length ? unhandled : '(none)');
