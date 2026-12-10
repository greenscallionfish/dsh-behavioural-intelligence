import assert from 'node:assert/strict';

process.on('unhandledRejection', (e) => console.log('UH:', e && e.message));

const delayedReject = () => new Promise((_, rej) => setTimeout(() => rej(new Error('late boom')), 20));

async function run(label, makeCall) {
  try {
    makeCall();
  } catch (e) {
    console.log(label, '=> sync throw', e.code);
  }
}

await run('control value-form + bad matcher', () => assert.rejects(delayedReject(), 42));
await new Promise((r) => setTimeout(r, 150));
console.log('end of control');
