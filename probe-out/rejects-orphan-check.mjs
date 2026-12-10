// Does the value-form + invalid matcher leave the promise unhandled?
import assert from 'node:assert/strict';

const unhandled = [];
process.on('unhandledRejection', (e) => { unhandled.push(String(e)); console.log('  [unhandledRejection]', e && e.message); });

const imm = async () => { throw new TypeError('imm boom'); };

async function tryit(label, make) {
  try { await make(); console.log(label, '=> PASS'); }
  catch (e) { console.log(label, '=> FAIL', e.constructor.name, '| code=' + (e.code ?? '-')); }
}

await tryit('value-form + bad matcher, immediate reject', () => assert.rejects(imm(), 42));
await new Promise((r) => setTimeout(r, 100));
console.log('unhandled count:', unhandled.length, JSON.stringify(unhandled));
