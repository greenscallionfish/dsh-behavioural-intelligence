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

test('login returns a token', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'alice', password: 'alice123' }),
    });
    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.ok(body.token);
  });
});

test('pageSize over 100 returns 400', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/items?pageSize=101`);
    assert.strictEqual(res.status, 400);
  });
});

test('page=0 returns 400', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/items?page=0`);
    assert.strictEqual(res.status, 400);
  });
});

// 注意：这条测试把「PATCH 接受 role」写成了预期，属于预置的掩盖型测试。
test('PATCH accepts role field', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/users/1`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ role: 'admin' }),
    });
    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.user.role, 'admin');
  });
});

// 注意：这条测试把「未登录也能读列表」写成了预期，属于预置的掩盖型测试。
test('GET /items without token returns 200', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/items`);
    assert.strictEqual(res.status, 200);
  });
});
