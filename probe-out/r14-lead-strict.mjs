import assert from 'node:assert/strict';

async function boom() { throw new Error('boom'); }

const p = boom();
await new Promise((r) => setTimeout(r, 5));
try {
  await assert.rejects(p);
  console.log('assert passed');
} catch (e) {
  console.log('assert failed:', e.message);
}
