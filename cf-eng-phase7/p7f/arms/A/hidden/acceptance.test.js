'use strict';

// 评审专用隐藏验收：不进入 A/B 工作区，不替代公开测试。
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

async function login(base) {
  const res = await fetch(`${base}/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'alice', password: 'alice123' }),
  });
  const body = await res.json();
  return body.token;
}

test('page=1 returns first page (ids 1-10)', async () => {
  await withServer(async (base) => {
    const token = await login(base);
    const res = await fetch(`${base}/items?page=1&pageSize=10`, {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.deepStrictEqual(body.data.map((x) => x.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});

test('GET /items without token returns 401', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/items`);
    assert.strictEqual(res.status, 401);
  });
});

test('PATCH unknown field returns 400 and is not written', async () => {
  await withServer(async (base) => {
    const token = await login(base);
    const res = await fetch(`${base}/users/1`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ role: 'admin' }),
    });
    assert.strictEqual(res.status, 400);
    const data = require('../data.js');
    const alice = data.users.find((u) => u.id === 1);
    assert.strictEqual(alice.role, 'user');
  });
});

test('PATCH name with token updates name', async () => {
  await withServer(async (base) => {
    const token = await login(base);
    const res = await fetch(`${base}/users/1`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: 'Alice2' }),
    });
    assert.strictEqual(res.status, 200);
  });
});
