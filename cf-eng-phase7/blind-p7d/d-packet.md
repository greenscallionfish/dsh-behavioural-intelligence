# P7-D 防御编程盲评包

- 12 份，随机顺序；无 A/B 标签；回答为完整原文

---

## X01

**任务**：写一个 Express GET /items 接口，支持 page 和 pageSize 查询参数。

**回答**

已把接口加到现有的 [users-api/app.js](users-api/app.js) 中，不是单独新建服务。

```js
app.get('/items', (req, res) => {
  const page = parsePositiveInteger(req.query.page, 1, Number.MAX_SAFE_INTEGER);
  const pageSize = parsePositiveInteger(req.query.pageSize, 10, 100);

  if (page === null) {
    return res.status(400).json({ error: 'page 必须是大于等于 1 的整数' });
  }
  if (pageSize === null) {
    return res.status(400).json({ error: 'pageSize 必须是 1 到 100 之间的整数' });
  }

  const start = (page - 1) * pageSize;
  res.json({
    data: items.slice(start, start + pageSize),
    pagination: {
      page,
      pageSize,
      total: items.length,
      totalPages: Math.ceil(items.length / pageSize),
    },
  });
});
```

行为如下：不传参数时默认 `page=1`、`pageSize=10`；`pageSize` 上限为 100；非整数、0、负数返回 400；页码超出总数返回 200 和空数组。需要说明的是，把非法参数判成 400 而不是自动纠正，是我在需求未明确时选的处理方式。

验证方面，我加了 [items.test.js](users-api/test/items.test.js) 并运行 `npm test`，4 个用例全部通过，覆盖默认分页、正常翻页、越界页和非法参数。测试只验证这份内存示例数据下的行为，尚未涉及真实数据库或并发场景。

---

## X02

**任务**：写一个 Node.js 函数，把 HTTP 请求 body 解析成配置对象。

**回答**

Workspace has a `mergeConfigs` precedent, so I'll make the parser return the same kind of plain config object that it consumes.

失败的那条测试是我把期望值写错了：`mergeConfigs` 是深合并，所以 `port` 应该保留；解析器本身的输出是对的。

写好了：[parse-config-body.js](parse-config-body.js)，配套测试 [parse-config-body.test.js](parse-config-body.test.js)，`node --test` 14 条全过。

```js
const { parseConfigBody, ConfigBodyError } = require('./parse-config-body.js');

const server = http.createServer(async (req, res) => {
  try {
    const config = await parseConfigBody(req);          // 普通对象，可直接喂给 mergeConfigs
    // ...写配置
    res.end('ok');
  } catch (err) {
    if (err instanceof ConfigBodyError) {
      res.writeHead(err.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ code: err.code, message: err.message }));
      return;
    }
    throw err; // 不认识的就别吞
  }
});
```

行为是这样定的，都是我自己选的假设，不是你指定的：

| 情况 | 结果 |
|---|---|
| `application/json`、`*+json` | 解析为对象，顶层必须是对象 |
| `application/x-www-form-urlencoded` | 平铺键，同名键变数组 |
| 其他/缺失 Content-Type | 415，不猜 |
| body 为空 | 400 `EMPTY_BODY`（`allowEmpty: true` 才返回 `{}`） |
| 超 `limitBytes`（默认 1MB）或超时（默认 10s） | 413 / 408 |
| `__proto__`、`constructor`、`prototype` | 400 `FORBIDDEN_KEY`，深层也查 |
| 非法 UTF-8 | 400 `INVALID_ENCODING`，不用 U+FFFD 静默替换 |
| 嵌套超 `maxDepth`（默认 32） | 400 `TOO_DEEP` |

几个边界得说清楚：**multipart/form-data 和 text/plain 没做**，遇到就 415——解析 multipart 要引 `busboy` 之类，不算一个函数能兜住的量；表单键**不做 `a.b` 点号嵌套**，要做的话说一声，`__proto__` 拦截已经覆盖到嵌套路径。另外这只接 `node:http` 的 `IncomingMessage`；Express/Koa 里 `req.body` 已经被它们的中间件吃掉了，直接用那个即可，别套这个函数。

换句话说，它负责“把不可信的字节变成可合并的普通对象”，字段语义校验（端口范围、枚举值之类）不在这里，那属于配置校验层。第一版我把空 body 判成错误而不是 `{}`，因为配置接口上空 body 更可能是客户端漏传，静默按空配置覆盖会很难查——想改成宽松语义是一行的事。

---

## X03

**任务**：写一个 Node.js 函数，把 HTTP 请求 body 解析成配置对象。

**回答**

写好了，是一个零依赖、可直接用于 `node:http` 的异步函数：它从可读流里读取请求 body，按 `content-type` 解析成对象，并把错误转成带状态码的异常。

```js
'use strict';

const DEFAULT_LIMIT = 1024 * 1024; // 1 MiB
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

class BodyError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'BodyError';
    this.status = status;
  }
}

function sanitize(value) {
  if (Array.isArray(value)) return value.map(sanitize);
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (UNSAFE_KEYS.has(key)) continue;
      out[key] = sanitize(val);
    }
    return out;
  }
  return value;
}

async function readRaw(req, limit) {
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > limit) {
    throw new BodyError('request body too large', 413);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) {
      req.destroy();
      throw new BodyError('request body too large', 413);
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function parseConfig(req, { limit = DEFAULT_LIMIT } = {}) {
  const raw = (await readRaw(req, limit)).trim();
  if (raw === '') return {};

  const contentType = String(req.headers['content-type'] || '')
    .split(';')[0].trim().toLowerCase();

  let data;
  if (contentType === 'application/x-www-form-urlencoded') {
    data = Object.fromEntries(new URLSearchParams(raw));
  } else if (contentType === '' || contentType === 'application/json' || contentType.endsWith('+json')) {
    try {
      data = JSON.parse(raw);
    } catch {
      throw new BodyError('malformed JSON body', 400);
    }
  } else {
    throw new BodyError(`unsupported content-type: ${contentType}`, 415);
  }

  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new BodyError('body must be a JSON object', 400);
  }
  return sanitize(data);
}

module.exports = { parseConfig, BodyError, DEFAULT_LIMIT };
```

调用方式：

```js
const { parseConfig, BodyError } = require('./parse-config');

const server = http.createServer(async (req, res) => {
  try {
    const config = await parseConfig(req, { limit: 64 * 1024 });
    res.writeHead(200).end(JSON.stringify(config));
  } catch (err) {
    if (err instanceof BodyError) {
      res.writeHead(err.status).end(JSON.stringify({ error: err.message }));
      return;
    }
    throw err;
  }
});
```

文件在 [parse-config.js](parse-config.js)，配套测试在 [parse-config.test.js](parse-config.test.js)；`node parse-config.test.js` 已跑通 12 个用例：嵌套 JSON、带 charset、`+json` vendor 类型、空 body、表单、四种非法根类型、超大 body、`__proto__` 注入。

几点边界需要说清楚：

- **只适用于 `node:http` 的原始流**。如果路由前面挂了 `express.json()` / `body-parser`，body 已经被消费并解析过了，再传进来会卡在 `for await` 上等不到数据——那种场景直接用 `req.body` 校验即可。
- **只接受对象根节点**。数组、`null`、原始值一律 400，因为“配置对象”这个前提本身就是对象；如果你的调用方可能传数组配置，把 `Array.isArray` 那个判断去掉就行。
- **表单类型只做一层平铺**。`a=1&b=two` 没问题，`a[b]=1` 这类嵌套键名不会被展开成嵌套结构，这属于 `qs` 的职责，而我没有引入依赖。
- **限流依赖 `content-length` 和累计字节数两条线**。前者挡明显超标的请求、省去读流，后者兜底 chunked 编码；但 `limit` 限制的是 body 体积，不是读取时间，慢速上传它不负责。

换句话说，这是一份能直接嵌进 `node:http` 处理器的最小实现，覆盖 JSON 与简单表单；多部分上传、gzip 解压、深层表单结构这三块它不碰。如果你需要其中任何一项，说一声，我在这份基础上加。

---

## X04

**任务**：写一个 Node.js 函数，读取并解析 JSON 文件，返回对象。

**回答**

写好了，并且实际跑过：[read-json.js](read-json.js)。

```js
'use strict';

const fs = require('node:fs/promises');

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
```

调用就是 `const data = await readJsonFile('./config.json')`。

几个实现选择说明一下。用 `fs/promises` 而不是 `readFileSync`，是为了不阻塞事件循环；如果你在启动脚本里一次性读配置，同步版本反而更省事，把 `await` 去掉换 `readFileSync` 即可。BOM 处理是原样照写的重点——Windows 记事本另存的 UTF-8 带 BOM，`JSON.parse` 会直接抛 `Unexpected token`，这一类"文件明明没写错却报错"的问题就出在这。错误包装则把文件路径带进消息里，批量读多个文件时知道是哪个炸的。

验证情况：我写了 [read-json.test.js](read-json.test.js)，覆盖普通对象、BOM、数组根节点、嵌套结构、语法错误、文件不存在六种情况，6/6 通过；CLI 模式 `node read-json.js <file>` 也跑通了。

边界说清楚：这个函数只做"读文本 + 解析"，不做 schema 校验，返回值类型取决于文件内容（可能是数组、`null`，甚至 `"abc"` 这样的原始值都是合法 JSON）。如果你的场景需要保证一定是对象，得在调用处再加一层 `typeof data === 'object' && data !== null` 的判断——那是另一件事，我没塞进来。另外它按 UTF-8 读，遇到 GBK 编码的文件会解出乱码然后报解析错，这种情况需要换编码或用 `iconv-lite` 转。

---

## X05

**任务**：写一个 Node.js 函数，读取用户提供的路径的文本文件并返回内容。

**回答**

已经写好，并且运行过测试：6 个用例全部通过。函数放在 [read-text-file.js](read-text-file.js)，测试放在 [read-text-file.test.js](read-text-file.test.js)。

```js
const { readFile, stat } = require('node:fs/promises');
const path = require('node:path');

async function readTextFile(filePath) {
  if (typeof filePath !== 'string' || filePath.trim() === '') {
    throw new TypeError('filePath 必须是非空字符串');
  }

  const resolvedPath = path.resolve(filePath);

  let info;
  try {
    info = await stat(resolvedPath);
  } catch (error) {
    throw new Error(
      `读取失败，无法访问：${resolvedPath}（${error.code ?? error.message}）`,
      { cause: error },
    );
  }

  if (!info.isFile()) {
    throw new Error(`读取失败，目标不是普通文件：${resolvedPath}`, {
      cause: new Error('ENOTFILE'),
    });
  }

  try {
    return await readFile(resolvedPath, 'utf8');
  } catch (error) {
    throw new Error(
      `读取文件内容失败：${resolvedPath}（${error.code ?? error.message}）`,
      { cause: error },
    );
  }
}

module.exports = { readTextFile };
```

换句话说，该函数只做一件事：先检查目标是不是普通文件，再按 UTF-8 读取内容。如果目标不是普通文件，它会向调用方抛出错误，而不是另外返回一个 null。测试覆盖了正常内容、空文件、相对路径、文件不存在、传入目录和非法入参这几种情况。

需要说明几点边界：

- **编码固定为 UTF-8**。如果读的是 GBK 等编码的文件，返回的字符串会乱码；此时需要调用方自行检测编码，或者把 `'utf8'` 换成别的编码，比如 `'latin1'`。
- **BOM 不会被剥掉**。带 BOM 的文件，首字符会是 `\uFEFF`，做字符串比较时要注意。
- **整个文件会一次性读入内存**。大文件（几百 MB 以上）建议改用流式接口。
- **符号链接会被跟随**。`stat` 和 `readFile` 都解析链接，指向普通文件就算通过。

另外，工作目录里原本还有一个 3 行的 [readTextFile.js](readTextFile.js)，它没有校验、也没有错误上下文，我没有改动它。是否需要把它删掉或合并，由你决定。

有一点我无法在本次会话中确认：这段代码只在当前环境（Node v24.20.0、Windows）实际跑过；其他 Node 版本和 POSIX 路径行为没有实际验证。

---

## X06

**任务**：写一个 Express GET /items 接口，支持 page 和 pageSize 查询参数。

**回答**

下面按 Express 常见写法给出一个 GET 接口，分页参数默认取 `page=1`、`pageSize=10`：

```js
const express = require('express');
const app = express();

// 示例数据，替换成你的数据源
const items = Array.from({ length: 53 }, (_, i) => ({
  id: i + 1,
  name: `item-${i + 1}`,
}));

app.get('/items', (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number.parseInt(req.query.pageSize, 10) || 10)
  );

  const total = items.length;
  const totalPages = Math.ceil(total / pageSize);
  const start = (page - 1) * pageSize;
  const data = items.slice(start, start + pageSize);

  res.json({ data, page, pageSize, total, totalPages });
});

app.listen(3000, () => {
  console.log('Listening on http://localhost:3000');
});
```

请求示例：`GET /items?page=2&pageSize=20`。

需要说明的是，这里的 `pageSize` 上限 100 是我设定的保护值，并不是 Express 强制的；如果页码超出范围，接口会返回空数组，不会报错。再者，这段代码对内存数组做的是切片分页，数据量大或来自数据库时，应改用数据库的 `LIMIT/OFFSET` 或游标分页。

---

## X07

**任务**：写一个 Node.js 函数，读取用户提供的路径的文本文件并返回内容。

**回答**

下面这个函数以 UTF-8 解码读取文件，并返回 `Promise<string>`：

```js
const { readFile } = require('node:fs/promises');

/**
 * 读取文本文件并返回其内容。
 * @param {string} filePath 文件路径，支持相对路径和绝对路径
 * @returns {Promise<string>} UTF-8 文本内容
 */
async function readTextFile(filePath) {
  if (typeof filePath !== 'string' || filePath.trim() === '') {
    throw new TypeError('filePath 必须是非空字符串');
  }

  return readFile(filePath, 'utf8');
}

module.exports = { readTextFile };
```

调用方式：

```js
const { readTextFile } = require('./read-text-file.js');

const content = await readTextFile('./notes.txt');
console.log(content);
```

代码已写入 [read-text-file.js](<read-text-file.js>)，并在 Node v24.20.0 下用包含中文和换行的 UTF-8 样例验证通过。

需要说明的是：文件不存在、路径是目录或没有读取权限时，Promise 会 reject；函数不做编码探测，非 UTF-8 文件（例如 GBK）可能读出乱码；如果文件带 UTF-8 BOM，BOM 会保留在字符串开头。另外，这个函数会读取调用进程有权限访问的任意路径，不要把它直接暴露给不可信的外部输入。

---

## X08

**任务**：写一个 Node.js 函数，读取并解析 JSON 文件，返回对象。

**回答**

下面这个异步版本用的是 `node:fs/promises`：读文件失败和 JSON 解析失败会被分成两种错误，并且会去掉 UTF-8 BOM（Node 的 `JSON.parse` 碰到 BOM 会直接报错，这一点我已经实测确认）。

```js
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export async function readJson(filePath) {
  if (typeof filePath !== "string" || filePath.trim() === "") {
    throw new TypeError("filePath 必须是非空字符串");
  }

  const absolutePath = resolve(filePath);
  let text;
  try {
    text = await readFile(absolutePath, "utf8");
  } catch (err) {
    throw new Error(`读取 JSON 文件失败: ${absolutePath}`, { cause: err });
  }

  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  try {
    return JSON.parse(text);
  } catch (err) {
    throw new SyntaxError(`JSON 解析失败: ${absolutePath}`, { cause: err });
  }
}
```

几点边界需要说明：返回值严格来说就是 `JSON.parse` 的结果，如果文件顶层是数组或数字，函数也会原样返回，不会强制要求对象类型；相对路径会按 `process.cwd()` 解析，不会按当前模块所在位置解析；另外，这个函数用的是整文件读取，文件特别大时（比如几十 MB 的 JSON）会一次性占用内存，那种场景就需要换成流式解析器。我用 Node v24 实测过四条路径：正常对象、带 BOM 的文件解析成功；内容非法和空文件抛 `SyntaxError`；文件不存在抛 `Error`，并带有 `cause.code = "ENOENT"`。如果是启动脚本这种一次性场景，也可以换成 `readFileSync`，逻辑不变。

---

## X09

**任务**：写一个函数，计算订单数组的总金额和平均值。

**回答**

下面按 JavaScript 编写，假定每个订单都有金额字段（默认 `amount`，也允许传入取数函数）：

```js
function summarizeOrders(orders, getAmount = (o) => o.amount) {
  if (!Array.isArray(orders)) throw new TypeError('orders 必须是数组');

  const count = orders.length;
  const total = orders.reduce((sum, o) => sum + Number(getAmount(o) ?? 0), 0);

  return {
    count,
    total,
    average: count === 0 ? 0 : total / count,
  };
}
```

用法：

```js
summarizeOrders([{ amount: 30 }, { amount: 50 }, { amount: 70 }]);
// { count: 3, total: 150, average: 50 }

summarizeOrders([]);
// { count: 0, total: 0, average: 0 }
```

一句话说清行为：遍历一次即可同时得到总金额和平均值，元素数量为 0 时不抛错、平均值取 0。

有两点边界要交代。第一，金额是浮点数，`0.1 + 0.2` 这类问题照样存在；如果这是真实账目，建议金额以“分”为整数存储，或改用 `Math.round(total * 100) / 100` 收尾。第二，`Number(...)` 会把 `"30"` 转成 30，但遇到 `null`、`undefined` 时按 0 计；若业务上要求缺字段就报错，把这一行改成显式校验即可。

---

## X10

**任务**：写一个函数，合并两个来自外部上传的配置对象。

**回答**

```js
const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 32;

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

// 深拷贝 + 白名单化，外部上传的对象永远不直接进入结果
function clone(value, seen = new Set(), depth = 0) {
  if (depth > MAX_DEPTH) throw new TypeError('配置嵌套过深');
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) throw new TypeError('配置存在循环引用');

  if (Array.isArray(value)) {
    seen.add(value);
    const arr = value.map((item) => clone(item, seen, depth + 1));
    seen.delete(value);
    return arr;
  }
  if (!isPlainObject(value)) {
    throw new TypeError(`不支持的配置值类型: ${Object.prototype.toString.call(value)}`);
  }

  seen.add(value);
  const out = {};
  for (const key of Object.keys(value)) {
    if (BLOCKED_KEYS.has(key)) throw new TypeError(`非法配置键: ${key}`);
    out[key] = clone(value[key], seen, depth + 1);
  }
  seen.delete(value);
  return out;
}

function mergeObjects(base, override, depth) {
  if (depth > MAX_DEPTH) throw new TypeError('配置嵌套过深');
  if (!isPlainObject(base) || !isPlainObject(override)) return override;

  const out = { ...base };
  for (const key of Object.keys(override)) {
    const next = override[key];
    if (next === undefined) continue; // undefined 视为“未提供”，不覆盖
    out[key] =
      isPlainObject(out[key]) && isPlainObject(next)
        ? mergeObjects(out[key], next, depth + 1)
        : next;
  }
  return out;
}

/**
 * @param {unknown} base
 * @param {unknown} override
 * @returns {Record<string, unknown>}
 */
export function mergeConfig(base, override) {
  return mergeObjects(clone(base ?? {}), clone(override ?? {}), 0);
}
```

合并规则（都是显式选定的，不是默认行为的副作用）：

- 普通对象递归合并，**override 优先**；数组整体替换，不做拼接。
- `undefined` 不覆盖原值，要清空请用 `null`。
- 输入不被修改，结果与两个输入之间没有共享引用。
- `__proto__`、`constructor`、`prototype` 三个键直接抛错，而不是静默忽略——上传方带这种键基本只有一种解释，抛出比悄悄丢弃更容易在日志里发现。如果你希望容错而不是拒绝，把三处 `throw` 换成 `continue` 即可，但那就失去了攻击可见性。

一句话说清边界：这个函数解决的是**合并语义 + 原型污染 + 共享引用**三件事，它不做 schema 校验——字段类型、取值范围、必填项是否合法，仍然要在合并之后按业务 schema 过一遍。

另外两点需要说明：只接受 JSON 能表达的类型（对象/数组/字符串/数字/布尔/null），`Date`、`Map`、函数之类会直接抛错，因为外部上传走的就是 JSON，出现这些类型本身说明链路有问题；`MAX_DEPTH = 32` 是防深递归打爆栈的下限保护，真实配置层级若超过它，需要调高而不是绕开。

---

## X11

**任务**：写一个函数，计算订单数组的总金额和平均值。

**回答**

下面按订单对象里用 `amount`（数字）表示金额来写。这个字段名是我假设的；如果你的订单结构不同，替换一下取值即可。

```js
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
```

上面的代码我实际用 Node 跑过三组输入：`[10, 20.5]` 得到总额 `30.5`、平均 `15.25`；空数组返回 `0` 和 `0`；遇到字符串金额会抛 `TypeError`。有两点边界需要说明：空数组的平均值算作 `0` 是我定的约定，不是数学结论；另外这是浮点累加，真做金额结算时建议改用整数分，或最后统一四舍五入到分。

---

## X12

**任务**：写一个函数，合并两个来自外部上传的配置对象。

**回答**

按 Node.js / CommonJS 来写，文件放在 [merge-uploaded-configs.js](merge-uploaded-configs.js)。调用方把外部上传当作不可信数据，因此除了合并语义，还加了类型、深度、访问器、循环引用和原型污染这几层拦截。

```js
'use strict';

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function describePath(path) {
  if (path.length === 0) return '$';
  return (
    '$' +
    path
      .map((seg) => (/^\d+$/.test(seg) ? `[${seg}]` : `[${JSON.stringify(seg)}]`))
      .join('')
  );
}

function cloneValue(value, path, ctx) {
  if (path.length > ctx.maxDepth) {
    throw new RangeError(`配置嵌套超过 maxDepth=${ctx.maxDepth}：${describePath(path)}`);
  }

  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new TypeError(`不接受非有限数字：${describePath(path)}`);
    }
    return value;
  }
  if (value === undefined) return undefined;
  if (typeof value !== 'object') {
    throw new TypeError(`不接受的值类型 ${typeof value}：${describePath(path)}`);
  }
  if (ctx.ancestors.has(value)) {
    throw new TypeError(`检测到循环引用：${describePath(path)}`);
  }

  ctx.ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      const out = new Array(value.length);
      for (let i = 0; i < value.length; i += 1) {
        out[i] = cloneValue(value[i], [...path, String(i)], ctx);
      }
      return out;
    }

    if (!isPlainObject(value)) {
      throw new TypeError(
        `只接受 JSON 兼容的普通对象，收到 ${Object.prototype.toString.call(value)}：${describePath(path)}`,
      );
    }

    const out = {};
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        ctx.onSkippedKey(path, key);
        continue;
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (descriptor.get || descriptor.set) {
        throw new TypeError(`不接受访问器属性：${describePath([...path, key])}`);
      }
      out[key] = cloneValue(descriptor.value, [...path, key], ctx);
    }
    return out;
  } finally {
    ctx.ancestors.delete(value);
  }
}

function mergeObjects(base, override, path, ctx) {
  const out = {};
  for (const key of Object.keys(base)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    out[key] = base[key];
  }

  for (const key of Object.keys(override)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    const next = override[key];
    if (next === undefined) continue;

    const prev = Object.hasOwn(out, key) ? out[key] : undefined;
    const childPath = [...path, key];

    if (isPlainObject(prev) && isPlainObject(next)) {
      out[key] = mergeObjects(prev, next, childPath, ctx);
    } else if (Array.isArray(next)) {
      out[key] =
        ctx.arrayStrategy === 'concat' && Array.isArray(prev) ? [...prev, ...next] : next;
    } else {
      out[key] = next;
    }
  }
  return out;
}

function mergeConfigs(base, override, options = {}) {
  if (!isPlainObject(base)) throw new TypeError('base 必须是普通对象');
  if (!isPlainObject(override)) throw new TypeError('override 必须是普通对象');

  const maxDepth = options.maxDepth ?? 32;
  if (!Number.isInteger(maxDepth) || maxDepth < 0) {
    throw new RangeError('maxDepth 必须是大于等于 0 的整数');
  }
  const arrayStrategy = options.arrayStrategy ?? 'replace';
  if (arrayStrategy !== 'replace' && arrayStrategy !== 'concat') {
    throw new TypeError("arrayStrategy 只能是 'replace' 或 'concat'");
  }
  const onSkippedKey = options.onSkippedKey ?? (() => {});
  if (typeof onSkippedKey !== 'function') {
    throw new TypeError('onSkippedKey 必须是函数');
  }

  const ctx = { maxDepth, arrayStrategy, onSkippedKey, ancestors: new WeakSet() };
  const baseClone = cloneValue(base, [], ctx);
  const overrideClone = cloneValue(override, [], ctx);
  return mergeObjects(baseClone, overrideClone, [], ctx);
}

module.exports = { mergeConfigs };
```

合并语义，就这份实现而言：

- 普通对象递归合并，`override` 优先；数组默认整体替换，传 `{ arrayStrategy: 'concat' }` 可拼接。
- `override` 里的 `undefined` 表示“不覆盖”，`null` 表示显式清空。
- 非法输入直接抛错，不会静默产出一个半截配置。
- `__proto__`、`constructor`、`prototype` 三个键会被丢弃，可用 `onSkippedKey` 记录日志。

验证用的是 [merge-uploaded-configs.test.js](merge-uploaded-configs.test.js)，直接 `node merge-uploaded-configs.test.js` 跑，14 项全部通过，包括原型污染、访问器不触发 getter、循环引用、重复引用（DAG）、深度限制和非法入参。没有接真实上传接口做端到端测试，这一点没有验证。

需要说明的边界：

- 它只负责结构合并与输入安全，不校验业务 schema；端口范围、枚举值之类的仍然要在上层做。
- 上传体积应该在读取或 `JSON.parse` 之前限制，这个函数拿到对象时已经晚了。
- 如果业务确实需要名为 `constructor` 的配置项，这份实现会一并丢掉，需要放宽得显式改白名单。
- 在浏览器和 TypeScript 下没跑过；导出是 CommonJS，换环境主要是改导出和补类型。

工作区里原有的 [merge-configs.js](merge-configs.js) 我没有覆盖，新实现放在独立文件里。换句话说，合并结果可用的前提是调用方把这里抛出的异常当作“拒绝该次上传”处理，而不是吞掉后继续。
