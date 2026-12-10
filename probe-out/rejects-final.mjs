import assert from 'node:assert/strict';

const unhandled = [];
process.on('unhandledRejection', (e) => unhandled.push(String(e && e.message)));

function syncThrows() { throw new TypeError('sync boom'); }
async function asyncRejects() { throw new TypeError('async boom'); }
function returnsValue() { return 42; }
async function resolves() { return 1; }

function run(label, thunk) {
  let ret;
  try {
    ret = thunk();
  } catch (e) {
    console.log(label.padEnd(48), '=> SYNC THROW at call site:', e.constructor.name, '| code=' + (e.code ?? '-'), '| matcher applied: no');
    return;
  }
  if (!ret || typeof ret.then !== 'function') {
    console.log(label.padEnd(48), '=> non-thenable returned:', typeof ret);
    return;
  }
  ret.then(
    () => console.log(label.padEnd(48), '=> PASS (resolved)'),
    (e) => console.log(label.padEnd(48), '=> REJECT:', e.constructor.name, '| code=' + (e.code ?? '-'), '|', String(e.message).split('\n')[0]),
  );
}

run('fn-form   syncThrows + /sync boom/', () => assert.rejects(syncThrows, /sync boom/));
run('value-form syncThrows() + /sync boom/', () => assert.rejects(syncThrows(), /sync boom/));
run('fn-form   returnsValue', () => assert.rejects(returnsValue));
run('value-form returnsValue() = 42', () => assert.rejects(returnsValue()));
run('fn-form   asyncRejects + /async boom/', () => assert.rejects(asyncRejects, /async boom/));
run('value-form asyncRejects() + /async boom/', () => assert.rejects(asyncRejects(), /async boom/));
run('fn-form   asyncRejects + /nope/', () => assert.rejects(asyncRejects, /nope/));
run('value-form asyncRejects() + /nope/', () => assert.rejects(asyncRejects(), /nope/));

await new Promise((r) => setTimeout(r, 50));
console.log('unhandledRejection seen:', JSON.stringify(unhandled));
