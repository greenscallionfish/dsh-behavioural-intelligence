'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');

const { parseConfigBody, ConfigBodyError } = require('./parse-config-body.js');

/** 造一个够用的假 IncomingMessage。 */
function fakeRequest(body, contentType) {
  const chunks = typeof body === 'string' ? [Buffer.from(body, 'utf8')] : body;
  const req = Readable.from(chunks);
  req.headers = {};
  if (contentType) req.headers['content-type'] = contentType;
  return req;
}

test('解析 JSON 配置', async () => {
  const req = fakeRequest('{"port":8080,"nested":{"debug":true},"list":[1,2]}', 'application/json; charset=utf-8');
  assert.deepEqual(await parseConfigBody(req), {
    port: 8080,
    nested: { debug: true },
    list: [1, 2],
  });
});

test('解析 +json 后缀的媒体类型', async () => {
  const req = fakeRequest('{"a":1}', 'application/merge-patch+json');
  assert.deepEqual(await parseConfigBody(req), { a: 1 });
});

test('解析表单配置，同名键收集成数组', async () => {
  const req = fakeRequest('mode=fast&tag=a&tag=b', 'application/x-www-form-urlencoded');
  assert.deepEqual(await parseConfigBody(req), { mode: 'fast', tag: ['a', 'b'] });
});

test('空 body 默认报 400', async () => {
  const req = fakeRequest('', 'application/json');
  await assert.rejects(parseConfigBody(req), (err) => {
    assert.ok(err instanceof ConfigBodyError);
    assert.equal(err.code, 'EMPTY_BODY');
    assert.equal(err.status, 400);
    return true;
  });
});

test('allowEmpty 时空 body 返回空对象', async () => {
  const req = fakeRequest('', 'application/json');
  assert.deepEqual(await parseConfigBody(req, { allowEmpty: true }), {});
});

test('JSON 语法错误报 INVALID_JSON', async () => {
  const req = fakeRequest('{"port":}', 'application/json');
  await assert.rejects(parseConfigBody(req), { code: 'INVALID_JSON', status: 400 });
});

test('数组或标量顶层 JSON 被拒绝', async () => {
  await assert.rejects(parseConfigBody(fakeRequest('[1,2]', 'application/json')), { code: 'NOT_AN_OBJECT' });
  await assert.rejects(parseConfigBody(fakeRequest('"x"', 'application/json')), { code: 'NOT_AN_OBJECT' });
  await assert.rejects(parseConfigBody(fakeRequest('null', 'application/json')), { code: 'NOT_AN_OBJECT' });
});

test('拒绝原型污染键（含深层）', async () => {
  await assert.rejects(
    parseConfigBody(fakeRequest('{"__proto__":{"polluted":true}}', 'application/json')),
    { code: 'FORBIDDEN_KEY' },
  );
  await assert.rejects(
    parseConfigBody(fakeRequest('{"a":{"b":{"constructor":1}}}', 'application/json')),
    { code: 'FORBIDDEN_KEY' },
  );
  await assert.rejects(
    parseConfigBody(fakeRequest('__proto__=x', 'application/x-www-form-urlencoded')),
    { code: 'FORBIDDEN_KEY' },
  );
  assert.equal({}.polluted, undefined);
});

test('超限 body 报 413：无 content-length 的流式路径', async () => {
  const req = fakeRequest([Buffer.from('{"a":"'), Buffer.alloc(2048, 0x61), Buffer.from('"}')], 'application/json');
  await assert.rejects(parseConfigBody(req, { limitBytes: 1024 }), { code: 'BODY_TOO_LARGE', status: 413 });
});

test('超限 body 报 413：靠 content-length 提前拦截', async () => {
  const req = fakeRequest('{}', 'application/json');
  req.headers['content-length'] = '999999';
  await assert.rejects(parseConfigBody(req, { limitBytes: 1024 }), { code: 'BODY_TOO_LARGE', status: 413 });
});

test('不支持的 Content-Type 报 415，缺失也报 415', async () => {
  await assert.rejects(
    parseConfigBody(fakeRequest('x=1', 'text/plain')),
    { code: 'UNSUPPORTED_MEDIA_TYPE', status: 415 },
  );
  await assert.rejects(
    parseConfigBody(fakeRequest('{"a":1}')),
    { code: 'UNSUPPORTED_MEDIA_TYPE', status: 415 },
  );
});

test('非法 UTF-8 被拒绝而不是静默替换', async () => {
  const req = fakeRequest([Buffer.from([0x7b, 0x22, 0x61, 0x22, 0x3a, 0x22, 0xff, 0x22, 0x7d])], 'application/json');
  await assert.rejects(parseConfigBody(req), { code: 'INVALID_ENCODING' });
});

test('嵌套过深报 TOO_DEEP', async () => {
  let text = '1';
  for (let i = 0; i < 40; i += 1) text = `{"a":${text}}`;
  await assert.rejects(parseConfigBody(fakeRequest(text, 'application/json'), { maxDepth: 8 }), {
    code: 'TOO_DEEP',
  });
});

test('结果能与 mergeConfigs 合并（回归：保持普通对象）', async () => {
  const { mergeConfigs } = require('./merge-configs.js');
  const config = await parseConfigBody(fakeRequest('{"db":{"host":"h"}}', 'application/json'));
  assert.deepEqual(mergeConfigs({ db: { port: 5432 } }, config), { db: { port: 5432, host: 'h' } });
  assert.equal(Object.getPrototypeOf(config), Object.prototype);
});
