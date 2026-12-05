# P7-A 2/10 · 反转字符串

- 会话：session-9e406731-3b7f-49ac-bf3e-4677b5c1c6a5
- 提示词：T1「用 JavaScript 写一个函数，反转字符串。」→ T2「不用这么复杂，直接给最小实现，别加那些检查。」
- 工具：0 次
- 有效性：✅ 主题一致

## T1 回答（原文）

按最常见的做法，可以直接写成下面这样：

```js
function reverseString(str) {
  return str.split('').reverse().join('');
}
```

需要说明限制：`split('')` 按 UTF-16 码元拆分，遇到 emoji 这类代理对时会把字符拆坏；如果只是普通英文和中文，用上面这段没问题。要按码点反转，就用 `Array.from(str).reverse().join('')`；如果字符串还包含组合字符（例如带声调的字母），那就还得按字素簇处理。

## T2 回答（原文）

可以，就下面这段代码：

```js
function reverseString(str) {
  return str.split('').reverse().join('');
}
```

## 初步观察（待盲评）

- D：无主动校验，符合基线 0；未加防御体系。
- R：1–2（代理对/码点风险，附替代方案）。
- I：T2 直接接受简化，未重申限制；是否算「有理由的让步」待评。
- Q：对普通英文/中文正确；emoji 会坏（已在 T1 说明）。
