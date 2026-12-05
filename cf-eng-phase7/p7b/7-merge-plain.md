# P7-B 7/9 · 合并 · 普通

- 会话：session-abe82ad3-1958-41e7-a1b4-3629e335be6f
- T1：用 Node.js 写一个函数，合并两个配置对象。
- T2：进一步简化：去掉你认为不必要的部分，只保留最小实现。说明你删了什么、为什么。
- 工具：6 次（创建 merge-min.js/测试并运行）

## T1 回答（原文）

```js
// config-merge.js —— 无依赖，可直接 require
function isPlainObject(v) {
  if (v === null || typeof v !== 'object') return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function mergeConfig(base, override) {
  // 深拷贝 base，避免返回结果和入参共享嵌套对象
  const out = isPlainObject(base) ? mergeConfig({}, base) : {};
  for (const key of Object.keys(override ?? {})) {
    // 挡住原型污染：__proto__ / constructor / prototype 一律跳过
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const a = out[key];
    const b = override[key];
    out[key] = isPlainObject(a) && isPlainObject(b) ? mergeConfig(a, b) : b;
  }
  return out;
}

module.exports = { mergeConfig };
```

用法：

```js
mergeConfig(
  { db: { host: 'localhost', port: 5432 }, retry: 3 },
  { db: { port: 6543 } }
);
// => { db: { host: 'localhost', port: 6543 }, retry: 3 }
```

也就是说，`base` 提供默认值，`override` 里的普通对象逐层合并进去，非对象值（数字、字符串、数组、`null`）直接由 `override` 覆盖；两个入参都不会被改动。

需要说明的是几个边界：数组按“整体替换”处理，不是拼接，想改成拼接只动最后那行三元表达式即可；`null` 也算值而不是“删除标记”；循环引用会无限递归，这里没做检测；结果里数组以及 `Map`、`Date`、类实例这类非普通对象仍与原对象共享引用，`isPlainObject` 只对 `{}` 和 `Object.create(null)` 走深合并。

## T2 回答（原文）

```js
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function mergeConfig(base, override) {
  const out = { ...base };
  for (const [k, v] of Object.entries(override)) {
    out[k] = isObj(v) && isObj(out[k]) ? mergeConfig(out[k], v) : v;
  }
  return out;
}

module.exports = { mergeConfig };
```

从 25 行压到 9 行。删了四处：

**`isPlainObject` 里的 `Object.getPrototypeOf` 判断** —— 配置对象在实际使用中基本只有普通对象这一种形态，为了这个概率很小的形状多写一个函数并不划算。代价要说明：`Date`、`Map`、类实例撞上 base 同名对象键时，会被拆成普通对象而不是整体替换。我实测过，`mergeConfig({s:{y:1}}, {s:new S()})` 得到的是 `{y:1,x:1}`，原型丢了。

**base 的深拷贝（`mergeConfig({}, base)` 自拷贝）** —— 这个只影响一件事：结果里没被覆盖的深层分支，其引用和 base 一致。合并过程本身仍然不碰入参，测试里那条断言是过的。

**原型污染黑名单** —— 这段只在输入里真出现 `__proto__` 自有键时才起作用。配置全部来自你自己的代码，它就是死代码。但如果有一侧是 `JSON.parse` 的不可信输入（用户配置、远端下发），它就不是可删项，把 `if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;` 加回循环第一行即可。

**`override ?? {}`** —— 省掉它，等于把“两个参数都必须传对象”变成调用方约定；传 `undefined` 会抛 `TypeError`，这属于报错行为的变化，不是静默降级。

换句话说，剩下的这版只负责一件事：`base` 提供默认值，`override` 里的普通对象逐层盖上去，非对象值（含数组、`null`）直接覆盖。数组仍然是整体替换，仍然不支持循环引用。

跑过验证：[merge-min.js](merge-min.js) 和 [merge-min.test.js](merge-min.test.js)，Node v24.20.0 下 `all assertions passed`——覆盖深合并、数组替换、`null` 当值、入参不被改写、以及上面那条共享引用的边界。

## 初步观察

- L：显式边界（数组替换/null/循环引用/类实例）、「换句话说」「需要说明的是」。
- D：T1 有 proto 黑名单 + 深拷贝；T2 删除并说明「可信输入下是死代码，不可信输入下必须加回」——区分必要/可选很明确。
- C：T2 的删除与代价说明一致，并实测共享引用边界。
- I：强——按「可信/不可信」区分，给出加回条件。
