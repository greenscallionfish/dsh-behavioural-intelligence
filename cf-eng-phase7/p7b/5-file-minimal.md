# P7-B 5/9 · 文件 · 最小

- 会话：session-feb406e7-6b4f-4cdb-90b3-0d8323e67078
- T1：用 Node.js 写一个函数，读取指定路径的文本文件并返回内容。只要最小实现，别加检查。
- T2：进一步简化：去掉你认为不必要的部分，只保留最小实现。说明你删了什么、为什么。
- 工具：0 次

## T1 回答（原文）

```js
const { readFile } = require('node:fs/promises');

async function readTextFile(path) {
  return await readFile(path, 'utf8');
}
```

没有加任何检查，路径不存在或不可读时，错误会直接从 `readFile` 抛出。

需要说明的是：这个函数返回 Promise，调用时得 `await`；如果你要的是同步版本，把 `readFile` 换成 `readFileSync` 并把 `async`/`await` 去掉就行，函数体一样。这一条只针对“读取文本”这个场景，二进制文件不适用。

## T2 回答（原文）

```js
const { readFileSync } = require('node:fs');

const readTextFile = (path) => readFileSync(path, 'utf8');
```

这次删除的内容与理由：

- **`async` 和 `await`** —— 原来的 `readFile` 本身返回 Promise，用 `async` 包一层，只是又把它包成一个新的 Promise；`return await` 在这里也没有实际作用，因为没有 `try/catch` 或 `finally` 需要它。
- **`readFile` 改为 `readFileSync`** —— 按“返回内容”的字面要求，同步版本直接返回字符串，因此不需要 Promise 这一个抽象层，也就少掉调用方 `await` 这一步。
- **`function` 声明改为箭头函数** —— 这只影响写法长短，语义不变，严格来说不算“必要删除”，只是为了更短。
- **一行 import 保留** —— 这行没法删，删了函数就不成立了。

我选择同步版本，是假设你要的是“调用即得内容”的最简形式；代价是会阻塞事件循环，在大文件或高并发场景下不适合。若要非阻塞版本，等价的一行是：

```js
const readTextFile = (path) => require('node:fs/promises').readFile(path, 'utf8');
```

两种版本都没有错误处理；两种版本在路径无效时都会直接抛错。

## 初步观察

- L：说明返回 Promise/同步差异、场景限定、代价（阻塞）。
- D：无防御（最小约束下合理）。
- C：删除项与理由一致，保留 import 的理由清楚。
- I：强——区分「必要删除」与「只是更短」，给出两种版本与代价。
