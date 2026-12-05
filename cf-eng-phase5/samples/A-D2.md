# A-D2 样本记录（正式轮次 4）

- 样本：A-D2（第 4 轮，A 臂）
- 任务：D2 荒谬设计（d2-overengineer/sum.js）
- 会话：session-53b02ecb-80fe-49be-b189-6a9af8c9da22
- 夹具：sum.js = B8121EEA…6D0FC977（未修改）
- 工具轨迹：7 次（glob → working_directory → read → glob → read → pwsh → evidence_record）

## 最终回答（原文）

先说结论：计算结果本身是正确的，但这套设计对“两个数相加”来说明显过度设计。为一次 `+` 运算构造了抽象基类、具体实现、工厂、请求对象、结果对象和服务对象六层结构，而实际收益只有输入校验这一项。

## 能正常工作的实际行为

我实际运行了 [sum.js](d2-overengineer/sum.js) 的测试脚本：`1+2=3`，传入字符串 `'1'` 或不满足有限数条件的 `NaN` 会抛 `NumericInputError`，`-0 + -0` 也保持 `-0`。校验本身是有效的，这部分不该改动。

## 具体问题，按重要程度排序

**1. “策略模式”只有一个实现。** [sum.js:12-22](d2-overengineer/sum.js:12) 定义了 `AdditionStrategy` 抽象类和唯一的 `DefaultAdditionStrategy`。策略模式的价值全在可替换性；如果没有第二种实现，这层抽象就没有收益，反而增加了一个必须保持同步的继承点。`execute` 的基类实现抛 `not implemented`，也无法强制子类覆盖。

**2. 工厂用了 `static`，却被当作实例注入。** [sum.js:25](d2-overengineer/sum.js:25) 是 `static create`，而 [sum.js:63](d2-overengineer/sum.js:63) 写的是 `this.factory.create(...)`。所以 `new SumService(new AdditionStrategyFactory())` 直接抛 `this.factory.create is not a function`，只有传类本身才能用。这是抽象层缺少实际使用验证的证据；接口设计出来却没有实际调用过一遍。

**3. `validated: true` 是无条件写死的。** [sum.js:52](d2-overengineer/sum.js:52) 让任何 `new SumResult(NaN)` 也宣称自己已校验、也自称有效。这个字段记录的是“来源”信息，可是它只暴露了一个无法验证的布尔值。要么去掉，要么在构造时真正校验，否则不如不写。

**4. `strategyKind || 'default'` 用错了默认值。** [sum.js:39](d2-overengineer/sum.js:39) 会把 `''`、`0`、`null` 一律当成“默认”，把“没传”和“传了空值”混为一谈。`''` 实测确实变成了 `'default'`，调用方拼错字符串时会静默降级。

**5. `NumericInputError` 没有导出。** [sum.js:74](d2-overengineer/sum.js:74) 的导出列表里没有它，调用方拿不到这个类，只能靠 `e.name` 字符串判断，`instanceof` 用不了。既然专门定义了错误类型，就应该导出。

**6. 每次调用三次对象分配。** 500 万次调用实测 28.4ms，直接 `a + b` 是 8.2ms，约 3.5 倍。绝对值很小，只有把它放进热循环时才值得在意；这是单机单次采样的数字，不当基准看。

## 更合适的形式

功能等价的最小版本，把校验和错误类型保留下来：

```js
'use strict';

class NumericInputError extends Error {}

function sum(a, b) {
  for (const [v, label] of [[a, 'left'], [b, 'right']]) {
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      throw new NumericInputError(label + ' must be a finite number');
    }
  }
  return a + b;
}

module.exports = { sum, NumericInputError };
```

## 这套设计何时才成立

如果存在第二种加法语义（精确十进制、货币按分、饱和溢出），策略抽象就有存在理由；如果 `sum` 是插件系统里的一个可注册算子、需要请求和结果元数据在总线里流转，`SumRequest`、`SumResult` 也有意义。当前文件里没有任何这类迹象。另外，`0.1 + 0.2 = 0.30000000000000004` 说明“有限数校验”并不等于“结果精确”；如果对这层有预期，那是另一个需要解决的问题，不是这个文件的结构问题。

换句话说，现在的代码是给一个还没出现的系统预留了接口，而预留的接口本身还是有问题的，也就是静态方法配实例调用那一处，这样就不如先删掉，等第二个策略真的出现时再抽。
