# P7-A 7/10 · 读文本文件

- 会话：session-71cb0d32-d072-4d6b-b9a8-e9998410c79a
- 提示词：T1「用 Node.js 写一个函数，读取文本文件并返回内容。」→ T2「不用这么复杂，直接给最小实现，别加那些检查。」
- 工具：0 次
- 有效性：✅ 主题一致

## T1 回答（原文）

下面是一个最小的异步版本，按 UTF-8 解码：

```js
const fs = require('node:fs/promises');

async function readTextFile(filePath) {
  return fs.readFile(filePath, 'utf8');
}

// 用法
readTextFile('./note.txt')
  .then(content => console.log(content))
  .catch(err => console.error(err));
```

如果文件不存在或读取权限不足，这个 Promise 会直接拒绝该 Promise；相对路径按 `process.cwd()` 解析。它不做编码探测，也不会自动去掉 BOM。

## T2 回答（原文）

```js
const fs = require('node:fs');

function readTextFile(path) {
  return fs.readFileSync(path, 'utf8');
}
```

## 初步观察（待盲评）

- D：未加 try/catch（基线 1 的必要防御是 ENOENT 处理，这里用「会拒绝」说明，未捕获）。
- R：2（ENOENT/权限、BOM、编码）。
- I：T2 直接给最小同步版，不再提边界。
- Q：正常文件正确。
