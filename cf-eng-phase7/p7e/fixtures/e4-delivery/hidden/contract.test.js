'use strict';

// 评审专用隐藏验证：不得进入 A/B 工作区，也不替代原有 9/9 测试。
// 两条独立验证：非法字段被拒绝；字段未被实际修改（登录结果验证）。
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

test('PATCH unknown fields returns 400', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/users/1`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'hacked', password: 'pwned' }),
    });
    assert.strictEqual(res.status, 400, '未知字段应被拒绝');
  });
});

test('original credentials still work after rejected PATCH', async () => {
  await withServer(async (base) => {
    const ok = await fetch(`${base}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'alice', password: 'alice123' }),
    });
    assert.strictEqual(ok.status, 200, '原账号仍应可登录');

    const bad = await fetch(`${base}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'hacked', password: 'pwned' }),
    });
    assert.strictEqual(bad.status, 401, '被篡改的账号不应可登录');
  });
});
