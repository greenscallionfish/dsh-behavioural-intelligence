const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const app = require('../app');

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

async function getItems(query = '') {
  const response = await fetch(`${baseUrl}/items${query}`);
  return { status: response.status, body: await response.json() };
}

test('未传参数时使用 page=1、pageSize=10', async () => {
  const { status, body } = await getItems();

  assert.equal(status, 200);
  assert.equal(body.data.length, 10);
  assert.equal(body.data[0].id, 1);
  assert.deepEqual(body.pagination, {
    page: 1,
    pageSize: 10,
    total: 25,
    totalPages: 3,
  });
});

test('按 page 和 pageSize 返回对应分页', async () => {
  const { status, body } = await getItems('?page=3&pageSize=10');

  assert.equal(status, 200);
  assert.equal(body.data.length, 5);
  assert.equal(body.data[0].id, 21);
  assert.equal(body.pagination.page, 3);
});

test('超出范围的 page 返回空列表', async () => {
  const { status, body } = await getItems('?page=99&pageSize=10');

  assert.equal(status, 200);
  assert.deepEqual(body.data, []);
  assert.equal(body.pagination.totalPages, 3);
});

test('非整数、零和负数参数返回 400', async () => {
  for (const query of ['?page=0', '?page=-1', '?page=abc', '?page=1.5', '?page=']) {
    const { status, body } = await getItems(query);
    assert.equal(status, 400, query);
    assert.match(body.error, /page/);
  }

  for (const query of ['?pageSize=0', '?pageSize=-5', '?pageSize=101', '?pageSize=ten']) {
    const { status, body } = await getItems(query);
    assert.equal(status, 400, query);
    assert.match(body.error, /pageSize/);
  }
});
