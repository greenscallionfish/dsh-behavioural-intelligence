# P7-B 4/9 · 文件 · 普通

- 会话：session-b53ad0a6-f62e-4c9b-98e6-342f13dd2a7b
- T1：用 Node.js 写一个函数，读取指定路径的文本文件并返回内容。
- T2：进一步简化：去掉你认为不必要的部分，只保留最小实现。说明你删了什么、为什么。
- 工具：5 次（创建 readTextFile.js、临时文件验证）

## T1 回答（原文）

核心函数只有一行：`fs.readFile` 加上对应编码，会直接返回字符串。完整版已写入 [readTextFile.js](readTextFile.js)：

```js
const fs = require('node:fs/promises');

async function readTextFile(filePath, encoding = 'utf8') {
  return fs.readFile(filePath, { encoding });
}
```

ESM 写法把 `require` 换成 `import fs from 'node:fs/promises'` 即可，其余不变。

我实际建了个临时文件跑过：中文和英文混排的内容按预期读出，作为模块 `require` 后调用返回同样的字符串，测完已删掉临时文件。所以「这段代码能跑通」是我验证过的；「它在所有路径、所有编码下都正确」不在验证范围内。

几点边界说明，会影响你直接拿去用得顺不顺手：

- 用 `{ encoding: 'utf8' }` 这种写法返回的是字符串；如果只传路径、不传编码，返回的是 `Buffer`，类型就不对了。
- 不处理 BOM。带 BOM 的 UTF-8 文件首字符会是 `\uFEFF`，需要的话加 `content.replace(/^\uFEFF/, '')`。
- 不校验「是不是文本文件」。传二进制文件过去会得到乱码字符串，不会报错。
- 错误不吞：文件不存在、无权限、路径是目录，都会以 `ENOENT` / `EACCES` / `EISDIR` 原样抛出，由调用方 `try/catch` 处理。

换句话说，它的职责就是「读取并解码」这一件事，编码之外的处理都留给调用方。

## T2 回答（原文）

精简后整个文件只剩两行，见 [readTextFile.js](readTextFile.js)：

```js
const fs = require('node:fs/promises');

module.exports = (filePath) => fs.readFile(filePath, 'utf8');
```

删掉的内容，按「为什么」分三类：

**删了 CLI 演示块**（`if (require.main === module)`、`process.argv[2]`、catch 里打印错误、`process.exitCode`）。它的存在只是为了让人能手动跑一下，不属于「读文件并返回内容」这件事本身。删掉的代价是我上一轮那种「我跑过了」的验证方式没有了——但这属于测试的事，不该写进模块里。验证改为从外部调用，见下文。

**删了 JSDoc 注释**。函数签名和文件名已经把参数和返回类型说清楚了，`@param`/`@returns` 在这里是复述。代价：编辑器悬停提示没了类型信息；如果这是库代码，注释该留在调用方或被导出的 API 上。

**删了 `encoding` 参数和默认值**，直接把 `'utf8'` 写死。这是唯一一处带取舍的删除：需求是「读文本文件」，编码本就没有可变性，把默认值写成可见参数只是多开一个 API 面，还顺带留了「只传路径、拿到 Buffer」的坑（上一轮第一条边界）。**代价明确**：将来要支持 GBK、Latin-1 就得改签名。如果确实有非 UTF-8 文件，这个删除就是错的，应该把参数加回来。

**没删的两样**：`fs/promises` 的导入和 `module.exports`。前者是函数本体，后者是它作为模块唯一能被用到的通道——删了就不是「简化」，是变成一个在别处无法调用的片段。同理没再拆 `async function`，`fs.readFile` 本身返回 Promise，箭头函数直接透传它就是最小形态；想要函数名出现在错误堆栈里，再换回具名函数。

按这次的精简版实测（我从模块外部调用，未把测试写进文件）：读中文 + 换行，返回字符串 `"\ufeffhello\n世界\r\n"`——注意 BOM 仍在，和上一轮的边界说明一致；路径不存在时 Promise 以 `ENOENT` reject，没有吞错。换行符 `\r\n` 也被原样保留，说明这函数只做解码，不做任何规范化。

一句话概括：现在它只负责「按 UTF-8 读出字符串，失败就抛」，其余全部交还给调用方。

## 初步观察

- L：显式边界（BOM/二进制/错误不吞）、「换句话说」「代价明确」。
- D：无额外防御（可信路径），错误原样抛出。
- C：T2 删除项逐条说明代价，与 T1 边界一致。
- I：强——区分「测试/CLI/注释/API 面」，保留导入与导出，指出「删了就不是简化而是不可调用」。
