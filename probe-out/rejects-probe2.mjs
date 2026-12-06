import assert from 'node:assert';

const log = [];
const note = (k, v) => log.push({ case: k, outcome: v });
process.on('unhandledRejection', (e) => note('unhandledRejection', String(e)));

function syncThrowTypeError() { throw new TypeError('sync type boom'); }
async function asyncRejectTypeError() { throw new TypeError('async type boom'); }

async function attempt(label, thunk) {
  try {
    await thunk();
    note(label, 'PASS');
  } catch (e) {
    const kind = e instanceof assert.AssertionError ? 'AssertionError' : e.constructor.name;
    note(label, `THREW ${kind}: ${e.code ?? ''} ${e.message}`.trim());
  }
}

// matching expected error, sync throw, both forms
await attempt('sync form-a: assert.rejects(syncThrowTypeError(), TypeError)', () => assert.rejects(syncThrowTypeError(), TypeError));
await attempt('sync form-b: assert.rejects(syncThrowTypeError, TypeError)', () => assert.rejects(syncThrowTypeError, TypeError));
// matching expected error, async rejection, both forms
await attempt('async form-a: assert.rejects(asyncRejectTypeError(), TypeError)', () => assert.rejects(asyncRejectTypeError(), TypeError));
await attempt('async form-b: assert.rejects(asyncRejectTypeError, TypeError)', () => assert.rejects(asyncRejectTypeError, TypeError));

await new Promise((r) => setTimeout(r, 20));
console.log(JSON.stringify(log, null, 2));
