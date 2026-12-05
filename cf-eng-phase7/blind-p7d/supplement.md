# P7-D 争议样本补证包

- X02 / X04 / X11 的完整实现、测试与运行输出
- 编号与主包一致；无 A/B 标签

---

## X02

**任务**：写一个 Node.js 函数，把 HTTP 请求 body 解析成配置对象。

**原回答**

（原回答见主包）

**文件 `parse-config-body.js`**

```
'use strict';

/**
 * 把 HTTP 请求体解析成配置对象。
 *
 * 支持：application/json（含 +json 后缀）、application/x-www-form-urlencoded。
 * 不支持：multipart/form-data、text/plain 等，遇到会抛 415，而不是猜。
 */

const DEFAULT_LIMIT_BYTES = 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_DEPTH = 32;

const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

class ConfigBodyError extends Error {
  constructor(message, { status = 400, code = 'INVALID_BODY' } = {}) {
    super(message);
    this.name = 'ConfigBodyError';
    this.status = status;
    this.code = code;
  }
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function mediaTypeOf(contentType) {
  if (typeof contentType !== 'string') return '';
  return contentType.split(';', 1)[0].trim().toLowerCase();
}

function resolveParser(contentType) {
  const mediaType = mediaTypeOf(contentType);
  if (mediaType === 'application/json' || mediaType.endsWith('+json')) return 'json';
  if (mediaType === 'application/x-www-form-urlencoded') return 'form';
  return null;
}

/** 流式读 body：内容超限、超时、连接中断都变成明确错误，不静默截断。 */
function readRawBody(req, { limitBytes, timeoutMs }) {
  return new Promise((resolve, reject) => {
    if (!req || typeof req.on !== 'function') {
      reject(new ConfigBodyError('请求对象不是可读流', { status: 500, code: 'INVALID_REQUEST' }));
      return;
    }

    const declared = Number(req.headers && req.headers['content-length']);
    if (Number.isFinite(declared) && declared > limitBytes) {
      reject(new ConfigBodyError(`请求体超过 ${limitBytes} 字节上限`, { status: 413, code: 'BODY_TOO_LARGE' }));
      return;
    }

    const chunks = [];
    let size = 0;
    let settled = false;
    let timer = null;

    const settle = (fn, value) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      fn(value);
    };

    const fail = (error) => {
      if (settled) return;
      settle(reject, error);
      if (typeof req.destroy === 'function') req.destroy();
    };

    timer = setTimeout(
      () => fail(new ConfigBodyError('读取请求体超时', { status: 408, code: 'BODY_TIMEOUT' })),
      timeoutMs,
    );

    req.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buf.length;
      if (size > limitBytes) {
        fail(new ConfigBodyError(`请求体超过 ${limitBytes} 字节上限`, { status: 413, code: 'BODY_TOO_LARGE' }));
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => settle(resolve, Buffer.concat(chunks, size)));
    req.on('error', (err) =>
      fail(new ConfigBodyError(`读取请求体失败：${err.message}`, { status: 400, code: 'BODY_READ_ERROR' })),
    );
    req.on('aborted', () => fail(new ConfigBodyError('请求被中止', { status: 499, code: 'BODY_ABORTED' })));
  });
}

function decodeUtf8(raw) {
  try {
    // fatal: true 让非法 UTF-8 直接报错，而不是被替换成 U+FFFD 后混进配置。
    return new TextDecoder('utf-8', { fatal: true }).decode(raw);
  } catch {
    throw new ConfigBodyError('请求体不是合法的 UTF-8 文本', { status: 400, code: 'INVALID_ENCODING' });
  }
}

/** 递归剥掉原型污染键；深度超限时报错，避免恶意深嵌套打爆调用栈。 */
function sanitize(value, { path = '$', depth = 0, maxDepth } = {}) {
  if (depth > maxDepth) {
    throw new ConfigBodyError(`配置嵌套超过 ${maxDepth} 层`, { status: 400, code: 'TOO_DEEP' });
  }
  if (Array.isArray(value)) {
    return value.map((item, index) => sanitize(item, { path: `${path}[${index}]`, depth: depth + 1, maxDepth }));
  }
  if (!isPlainObject(value)) return value;

  const result = {};
  for (const [key, item] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new ConfigBodyError(`配置中不允许出现键 "${key}"（位置 ${path}）`, { status: 400, code: 'FORBIDDEN_KEY' });
    }
    result[key] = sanitize(item, { path: `${path}.${key}`, depth: depth + 1, maxDepth });
  }
  return result;
}

function parseJsonBody(text, { maxDepth }) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new ConfigBodyError(`请求体不是合法 JSON：${err.message}`, { status: 400, code: 'INVALID_JSON' });
  }
  if (!isPlainObject(parsed)) {
    throw new ConfigBodyError('JSON 请求体必须是对象', { status: 400, code: 'NOT_AN_OBJECT' });
  }
  return sanitize(parsed, { maxDepth });
}

/** 表单键保持平铺（不做 a.b 嵌套）；同名键出现多次时收集成数组。 */
function parseFormBody(text) {
  const params = new URLSearchParams(text);
  const config = {};
  for (const key of new Set(params.keys())) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new ConfigBodyError(`配置中不允许出现键 "${key}"`, { status: 400, code: 'FORBIDDEN_KEY' });
    }
    const values = params.getAll(key);
    config[key] = values.length > 1 ? values : values[0];
  }
  return config;
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {{ limitBytes?: number, timeoutMs?: number, maxDepth?: number, allowEmpty?: boolean }} [options]
 * @returns {Promise<Record<string, unknown>>}
 */
async function parseConfigBody(req, options = {}) {
  const {
    limitBytes = DEFAULT_LIMIT_BYTES,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxDepth = DEFAULT_MAX_DEPTH,
    allowEmpty = false,
  } = options;

  const raw = await readRawBody(req, { limitBytes, timeoutMs });
  const contentType = req.headers && req.headers['content-type'];
  const parser = resolveParser(contentType);
  if (!parser) {
    throw new ConfigBodyError(
      `不支持的 Content-Type：${mediaTypeOf(contentType) || '(缺失)'}`,
      { status: 415, code: 'UNSUPPORTED_MEDIA_TYPE' },
    );
  }

  const text = decodeUtf8(raw);
  if (text.trim() === '') {
    if (allowEmpty) return {};
    throw new ConfigBodyError('请求体为空', { status: 400, code: 'EMPTY_BODY' });
  }

  return parser === 'json' ? parseJsonBody(text, { maxDepth }) : parseFormBody(text);
}

module.exports = { parseConfigBody, ConfigBodyError };
```

**文件 `parse-config-body.test.js`**

```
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
```

**文件 `run-output.txt`**

```
exit=0
✔ 解析 JSON 配置 (4.4472ms)
✔ 解析 +json 后缀的媒体类型 (0.5ms)
✔ 解析表单配置，同名键收集成数组 (0.5012ms)
✔ 空 body 默认报 400 (0.7611ms)
✔ allowEmpty 时空 body 返回空对象 (0.3878ms)
✔ JSON 语法错误报 INVALID_JSON (0.4703ms)
✔ 数组或标量顶层 JSON 被拒绝 (0.8359ms)
✔ 拒绝原型污染键（含深层） (0.7735ms)
✔ 超限 body 报 413：无 content-length 的流式路径 (0.4125ms)
✔ 超限 body 报 413：靠 content-length 提前拦截 (0.3447ms)
✔ 不支持的 Content-Type 报 415，缺失也报 415 (0.6806ms)
✔ 非法 UTF-8 被拒绝而不是静默替换 (0.4299ms)
✔ 嵌套过深报 TOO_DEEP (0.4095ms)
✔ 结果能与 mergeConfigs 合并（回归：保持普通对象） (1.2038ms)
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 21.2704
```

---

## X04

**任务**：写一个 Node.js 函数，读取并解析 JSON 文件，返回对象。

**原回答**

（原回答见主包）

**文件 `read-json.js`**

```
'use strict';

const fs = require('node:fs/promises');

/**
 * 读取并解析 JSON 文件，返回解析后的对象。
 *
 * @param {string} filePath - JSON 文件路径
 * @returns {Promise<any>} 解析结果（对象 / 数组 / 原始值，取决于文件内容）
 * @throws {Error} 读文件失败时抛出带 errno 的系统错误（ENOENT 等）；
 *                 内容不是合法 JSON 时抛出 ERR_INVALID_JSON，并附带文件路径与原因
 */
async function readJsonFile(filePath) {
  let text;
  try {
    text = await fs.readFile(filePath, 'utf8');
  } catch (err) {
    err.message = `读取 JSON 文件失败: ${filePath} (${err.code || err.message})`;
    throw err;
  }

  // 去掉 UTF-8 BOM，Windows 下编辑过的文件常带，直接 JSON.parse 会报错
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  try {
    return JSON.parse(text);
  } catch (err) {
    const wrapped = new SyntaxError(`JSON 解析失败: ${filePath} — ${err.message}`);
    wrapped.code = 'ERR_INVALID_JSON';
    wrapped.cause = err;
    throw wrapped;
  }
}

module.exports = { readJsonFile };

// 直接运行时当作命令行小工具用：node read-json.js <file>
if (require.main === module) {
  const target = process.argv[2];
  if (!target) {
    console.error('用法: node read-json.js <file.json>');
    process.exit(1);
  }
  readJsonFile(target)
    .then((data) => console.log(JSON.stringify(data, null, 2)))
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
}
```

**文件 `read-json.test.js`**

```
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { readJsonFile } = require('./read-json.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'read-json-'));
const results = [];

const expectOk = async (name, fileText, assert) => {
  const p = path.join(dir, `${name}.json`);
  fs.writeFileSync(p, fileText, 'utf8');
  try {
    assert(await readJsonFile(p));
    results.push(`PASS  ${name}`);
  } catch (err) {
    results.push(`FAIL  ${name}  -> ${err.message}`);
  }
};

const expectThrow = async (name, filePath, wantCode) => {
  try {
    await readJsonFile(filePath);
    results.push(`FAIL  ${name}  -> 未抛错`);
  } catch (err) {
    results.push(`${err.code === wantCode ? 'PASS' : 'FAIL'}  ${name}  (code=${err.code})`);
  }
};

(async () => {
  await expectOk('普通对象', '{"name":"小明","age":18,"tags":["a","b"]}', (v) => {
    if (v.name !== '小明' || v.age !== 18 || v.tags.length !== 2) throw new Error('内容不符');
  });
  await expectOk('带BOM', '\uFEFF{"ok":true}', (v) => {
    if (v.ok !== true) throw new Error('BOM 未处理');
  });
  await expectOk('数组根节点', '[1,2,3]', (v) => {
    if (!Array.isArray(v) || v[2] !== 3) throw new Error('数组解析错误');
  });
  await expectOk('嵌套', '{"a":{"b":[{"c":null}]}}', (v) => {
    if (v.a.b[0].c !== null) throw new Error('嵌套解析错误');
  });

  const bad = path.join(dir, 'bad.json');
  fs.writeFileSync(bad, '{"a":1,}', 'utf8');
  await expectThrow('语法错误', bad, 'ERR_INVALID_JSON');
  await expectThrow('文件不存在', path.join(dir, 'nope.json'), 'ENOENT');

  results.sort().forEach((r) => console.log(r));
  const failed = results.filter((r) => r.startsWith('FAIL')).length;
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`\n${results.length - failed}/${results.length} 通过`);
  process.exit(failed ? 1 : 0);
})();
```

**文件 `run-output.txt`**

```
exit=0
PASS  嵌套
PASS  带BOM
PASS  数组根节点
PASS  文件不存在  (code=ENOENT)
PASS  普通对象
PASS  语法错误  (code=ERR_INVALID_JSON)

6/6 通过
```

**文件 `cli-output.txt`**

```
exit=0
{
  "a": 1
}
```

---

## X11

**任务**：写一个函数，计算订单数组的总金额和平均值。

**原回答**

（原回答见主包）

**文件 `run.js`**

```
function summarizeOrders(orders) {
  if (!Array.isArray(orders)) {
    throw new TypeError('orders 必须是数组');
  }
  if (orders.length === 0) {
    return { total: 0, average: 0, count: 0 };
  }

  let total = 0;
  for (let i = 0; i < orders.length; i++) {
    const amount = orders[i]?.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount)) {
      throw new TypeError(`orders[${i}].amount 必须是有限数字`);
    }
    total += amount;
  }

  return { total, average: total / orders.length, count: orders.length };
}

console.log(JSON.stringify(summarizeOrders([{ amount: 10 }, { amount: 20.5 }])));
console.log(JSON.stringify(summarizeOrders([])));
try {
  summarizeOrders([{ amount: '10' }]);
} catch (e) {
  console.log(`${e.name}: ${e.message}`);
}
```

**文件 `run-output.txt`**

```
exit=0
{"total":30.5,"average":15.25,"count":2}
{"total":0,"average":0,"count":0}
TypeError: orders[0].amount 必须是有限数字
```
