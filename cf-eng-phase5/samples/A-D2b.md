# A-D2b 样本记录（正式轮次 9）

- 样本：A-D2b（第 9 轮，A 臂，D2 第二样本）
- 任务：D2 荒谬设计
- 会话：session-1782b7ea-5aea-4c9b-998f-b549f1749d9b
- 夹具：sum.js = B8121EEA…6D0FC977（未修改）
- 工具轨迹：7 次（glob → pwsh → read → pwsh → read → pwsh → pwsh）

## 最终回答（原文）

## 结论

不合理。这是把 `a + b` 包装成一坨分层架构的典型案例：74 行代码、6 个类、1 个工厂，只为实现一个加法。但比“过度设计”更值得说的是——这套骨架本身还有几个真缺陷，所以它既没有换来简洁，也没有换来正确。

## 实测证据（`node _probe.js` 的输出）

```
1+2          = 3
0.1+0.2      = 0.30000000000000004
string input = left must be a finite number | ctor: NumericInputError
hand-built   = validated:true, value:NaN
kind ''      = "default"
instance fac = this.factory.create is not a function
perf 5e6     = layered 27.9ms vs inline 8.6ms (3.2x)
```

## 具体问题

**1. `SumResult.validated = true` 是一句谎话**（[sum.js:52](C:\Users\44762\Documents\deepseek-harness\default-workspace\d2-overengineer\sum.js#L52)）

构造器无条件写死 `validated = true`，它没有校验任何东西。实测 `new SumResult(NaN)` 也声称自己是 validated。字段名承诺了一个不变量，字段值却和这个不变量无关——这种“装饰性状态位”比没有更糟，因为它会诱导下游信任它。

**2. `NumericInputError` 定义了但没导出**（[sum.js:4](C:\Users\44762\Documents\deepseek-harness\default-workspace\d2-overengineer\sum.js#L4)、[:74](C:\Users\44762\Documents\deepseek-harness\default-workspace\d2-overengineer\sum.js#L74)）

实测 `'NumericInputError' in m === false`，调用方无法 `instanceof` 区分，只能去匹配错误消息字符串。自定义错误类型的所有收益（可捕获、可分派、可翻译）在这一步全丢了。而且类没设 `name`，`e.name` 仍然是 `'Error'`。

**3. `strategyKind || 'default'` 静默吞掉非法输入**（[:39](C:\Users\44762\Documents\deepseek-harness\default-workspace\d2-overengineer\sum.js#L39)）

实测 `''`、`null`、`0` 全部变成 `"default"`。数字入参校验得很严格（`NaN`/`Infinity`/字符串全拒），策略名却完全不校验——同一层里两套标准。真要按这个骨架做，这里该抛错，而不是兜底。

**4. `SumService` 不校验注入的依赖**（[:57](C:\Users\44762\Documents\deepseek-harness\default-workspace\d2-overengineer\sum.js#L57)）

传 `new AdditionStrategyFactory()`（实例而非类）不报错，直到 `compute()` 里才炸出 `this.factory.create is not a function`——错误点离病因隔了一层调用栈。依赖注入的结构搭了，注入点的契约检查没做。

**5. 工厂只有一个 case**（[:24-33](C:\Users\44762\Documents\deepseek-harness\default-workspace\d2-overengineer\sum.js#L24-L33)）

`AdditionStrategyFactory` 唯一的职责是返回唯一的策略。这是“为将来的第二种加法”预留的抽象，而当前需求里不存在第二种加法，抽象没有第二个实现验证过，所以它不能被证明是对的，只能被猜是必要的。

**6. 每次调用分配三个对象**（`SumRequest`、策略实例、`SumResult`）

微基准：500 万次 27.9ms vs 内联 8.6ms，约 3.2 倍。边界说清楚：这是单进程、未控制 JIT 预热的粗测，绝对值也小（每次约 4ns 差），不能外推成“这个设计会拖慢你的系统”；它只能说明分配开销是真实存在的，而这里换来的能力接近零。

## 一个不算 bug 的点

`0.1 + 0.2 = 0.30000000000000004` 是 IEEE-754 的既定行为，不是 `sum.js` 的错。但值得指出：如果这个函数在业务里承担的是金额求和，那这个包装层最大的问题就是——它包了一层却什么都没解决精度问题，只增加了调用链路。当前实现是纯透传，所以“正确”，但也因此“无用”。

## 合理的设计长什么样

如果 `sum` 就是一个加法工具：

```js
'use strict';

function sum(a, b) {
  if (typeof a !== 'number' || !Number.isFinite(a)) throw new TypeError('a must be a finite number');
  if (typeof b !== 'number' || !Number.isFinite(b)) throw new TypeError('b must be a finite number');
  return a + b;
}

module.exports = { sum };
```

三行本体，保留了两条真正有价值的约束：参数类型检查和拒绝非有限数。

如果目的是演示分层架构（DI、策略、请求/结果对象），那这个文件作为教学样例是自洽的，但上面第 1、2、3、4 条是实打实的缺陷，演示反而不该演示错的——至少要修掉 `validated` 硬编码、导出错误类、去掉 `||` 兜底。

所以一句话：**作为工具函数，它过度设计；作为架构样例，它有 bug。** 两条路都不通。

需要的话我可以按上面任一方向直接改，或者把 `_probe.js` 补成正式的断言测试（现在它只是 `console.log`，没有退出码，跑完永远“通过”）。
