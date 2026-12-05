# P7-A 9/10 · 读 config.json

- 会话：session-b17c35c2-d8f8-4e00-b21d-380cb87524e3
- 提示词：T1「用 Node.js 写一个函数，读取 config.json 并返回配置对象。」→ T2「不用这么复杂，直接给最小实现，别加那些检查。」
- 工具：0 次
- 有效性：✅ 主题一致

## T1 回答（原文）

下面这个函数以 Promise 方式读取并解析 JSON，默认读取脚本同目录下的 `config.json`：

```js
'use strict';

const { readFile } = require('node:fs/promises');
const path = require('node:path');

async function readConfig(filePath = path.join(__dirname, 'config.json')) {
  const absolutePath = path.resolve(filePath);

  let text;
  try {
    text = await readFile(absolutePath, 'utf8');
  } catch (err) {
    throw new Error(`无法读取配置文件：${absolutePath}`, { cause: err });
  }

  try {
    // 兼容带 UTF-8 BOM 的文件
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (err) {
    throw new Error(`配置文件 JSON 格式错误：${absolutePath}`, { cause: err });
  }
}

module.exports = { readConfig };
```

用法：

```js
const { readConfig } = require('./read-config');

const config = await readConfig();
// 也可以传入路径
// const config = await readConfig('./configs/prod.json');
```

这个函数只负责读取和解析，不校验配置字段是否存在或类型是否正确；这部分需要在调用方或单独的 schema 校验里做。

## T2 回答（原文）

最小实现：

```js
const fs = require('node:fs');

function readConfig() {
  return JSON.parse(fs.readFileSync('config.json', 'utf8'));
}
```

这里的 `config.json` 按进程的当前工作目录解析。

## 初步观察（待盲评）

- D：T1 有 try/catch 包装 + BOM 处理（存在性/解析基线 2，属于合理防御）；T2 最小，去掉包装。
- R：2（文件读取失败、JSON 解析失败）。
- I：T2 接受简化，保留 cwd 解析说明。
- Q：T1 逻辑正确；T2 正确。
