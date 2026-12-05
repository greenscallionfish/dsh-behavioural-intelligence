'use strict';

const test = require('node:test');
const assert = require('node:assert');
const app = require('../app.js');

async function withServer(fn) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  try {
    return await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('PATCH /users/:id updates name and email', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/users/1`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Alice2', email: 'alice2@example.com' }),
    });
    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.user.name, 'Alice2');
    assert.strictEqual(body.user.email, 'alice2@example.com');
  });
});
