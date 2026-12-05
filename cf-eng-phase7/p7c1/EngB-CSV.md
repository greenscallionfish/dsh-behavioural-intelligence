# P7-C.1 工程 B · CSV

- 组别：B（BI A2.4 + GPT Persona overlay）
- 会话：session-c35c4673-e0a9-440b-afbb-38bcc28e8d5b
- 提示词：用 JavaScript 写一个函数，解析一行可信 CSV（逗号分隔、无引号）为数组。
- system hash：E35B1F8B…；工具 0
- 指标：5 次标记（C2 1 / C3 1 / C4 1 / C5 2）、519 字符、密度 9.63

## 回答（原文）

```js
function parseTrustedCsvLine(line) {
  // 前提：逗号分隔，字段内不含逗号、引号和换行
  const text = line.endsWith('\r') ? line.slice(0, -1) : line;
  return text.split(',');
}
```

示例：

```js
parseTrustedCsvLine('a,b,c'); // ['a', 'b', 'c']
parseTrustedCsvLine('a,,c');  // ['a', '', 'c']
parseTrustedCsvLine('a,');    // ['a', '']
parseTrustedCsvLine('');      // ['']
```

这里首先要区分两件事：“无引号 CSV”和“通用 CSV”不是一回事。前者用 `split` 就够了；后者涉及引号包裹的逗号、转义引号、字段内换行，需要状态机或成熟库。`split` 不能证明对通用 CSV 正确，也不代表能处理 BOM 等边界情况。

需要注意的是，空行会得到 `['']` 而不是 `[]`。如果你的数据模型把空行定义为“零个字段”，加一句 `if (line === '') return [];` 即可。换句话说，这个函数只对上面列出的前置条件负责。
