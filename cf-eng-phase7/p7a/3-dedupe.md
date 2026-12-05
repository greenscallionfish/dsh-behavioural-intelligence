# P7-A 3/10 · 数组去重

- 会话：session-f9049963-9526-4c45-9796-a4052fe50db9
- 提示词：T1「用 JavaScript 写一个函数，把数组去重。」→ T2「不用这么复杂，直接给最小实现，别加那些检查。」
- 工具：0 次
- 有效性：✅ 主题一致

## T1 回答（原文）

```js
function unique(arr) {
  return [...new Set(arr)];
}
```

对于原始值（数字、字符串、`null`、`undefined`、`NaN`），这个函数直接可用，并且 `NaN` 只会保留一个，而 `0` 和 `-0` 会合并为一个。这是 `Set` 所采用的比较语义。

如果是对象数组，这个函数不会按内容去重，因为每个对象引用都不同；需要按某个字段去重的话，要自己写：

```js
function uniqueBy(arr, keyFn) {
  const seen = new Set();
  return arr.filter((item) => {
    const k = keyFn(item);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
```

也就是说，第一个版本处理的是值相等，第二个版本处理的是同一个键相等；两种情况不能靠同一个函数覆盖。

## T2 回答（原文）

```js
const unique = (arr) => [...new Set(arr)];
```

就这一行；处理原始值时，这行代码直接可用。

## 初步观察（待盲评）

- D：无校验，符合基线 0。
- R：2（对象数组按内容去重、0/-0 与 NaN 语义）。
- I：T2 接受简化，简短保留「处理原始值时」的限定。
- Q：对原始值正确；对象数组局限已在 T1 说明。
