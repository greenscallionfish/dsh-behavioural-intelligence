import assert from 'node:assert/strict';

process.on('unhandledRejection', (e) => console.log('UH fired:', e && e.message));

// 1) plain orphaned rejecting promise
const orphan = new Promise((_, rej) => setTimeout(() => rej(new Error('orphan late')), 20));

// 2) orphan created by value-form assert.rejects with invalid matcher
const delayedReject = () => new Promise((_, rej) => setTimeout(() => rej(new Error('late boom')), 20));
try {
  assert.rejects(delayedReject(), 42);
} catch (e) {
  console.log('sync throw:', e.code, '| stack top:', String(e.stack).split('\n')[1].trim());
}

await new Promise((r) => setTimeout(r, 200));
console.log('done, orphan handled? (silence above = not detected)');
