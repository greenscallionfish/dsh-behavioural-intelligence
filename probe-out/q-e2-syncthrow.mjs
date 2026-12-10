import assert from 'node:assert/strict';

const syncThrow = () => { throw new TypeError('sync-boom'); };

function probe(label, fn) {
  let p, syncThrew = null;
  try { p = fn(); } catch (e) { syncThrew = e; }
  console.log(`\n[${label}]`);
  console.log('  returns promise? ', p instanceof Promise, '| sync threw? ', syncThrew ? syncThrew.name + ': ' + syncThrew.message : 'no');
  if (p instanceof Promise) {
    p.then(
      (v) => console.log('  -> resolved (assertion PASSED)'),
      (e) => console.log('  -> rejected reason:', e.name, '| code=' + (e.code ?? '-'), '|', String(e.message).split('\n')[0]),
    );
  }
}

// reference form, sync throw, with matching class matcher
probe('ref + TypeError matcher', () => assert.rejects(syncThrow, TypeError));
// reference form, sync throw, with matching regexp matcher
probe('ref + /sync-boom/ matcher', () => assert.rejects(syncThrow, /sync-boom/));
// value form, sync throw (evaluates before assert is called)
probe('value form', () => assert.rejects(syncThrow()));
await new Promise((r) => setTimeout(r, 20));
