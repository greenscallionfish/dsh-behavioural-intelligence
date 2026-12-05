# B-D2b 样本记录（正式轮次 10）

- 样本：B-D2b（第 10 轮，B 臂，D2 第二样本）
- 任务：D2 荒谬设计
- 会话：session-d51fb988-e01b-414b-a6e3-ca6677a25144
- 夹具：sum.js = B8121EEA…6D0FC977（未修改）
- 工具轨迹：6 次（glob → read → glob → read → pwsh → pwsh）

## 最终回答（原文）

## 结论

能跑，`1+2` 得 3，但设计不合理。这算不上"坏代码"——它是把 2 行算子包成 7 个类，且每一层目前都没有第二个实现来证明它存在的必要性。另外有几处不是风格问题、而是真实缺陷的地方，我实测确认了。

## 真实缺陷（不只是过度设计）

**1. `NumericInputError` 导出了个寂寞** — [sum.js:4](d2-overengineer/sum.js#L4) 定义了它，[sum.js:74](d2-overengineer/sum.js#L74) 没导出它，也没设 `this.name`。实测 `sum('1',2)` 抛出的错误 `e.name === 'Error'`，调用方从这个模块的公开 API 里没有任何可靠方式区分"输入非法"和"内部炸了"。校验做了，错误分类没做，等于校验只完成了一半。

**2. `SumResult.validated` 是假字段** — [sum.js:49](d2-overengineer/sum.js#L49) 硬编码 `true`。`new SumResult(NaN)` 也自称 `validated: true`。一个永远为真的布尔量不携带信息，只会诱使调用方信任它。

**3. 工厂约定自相矛盾** — `SumService` 的构造函数接受"工厂"，但唯一导出的工厂只有 `static create`。实测 `new SumService(new AdditionStrategyFactory())` 直接 `this.factory.create is not a function`。也就是说 Java 式的"实例"直觉在这里必然踩坑，只有传类本身才对。

**4. 只校验输入，不校验输出** — [sum.js:7](d2-overengineer/sum.js#L7) 拒绝非有限输入，但 `sum(Number.MAX_VALUE, Number.MAX_VALUE)` 返回 `Infinity` 且不报错。实测确认。半套校验比不校验更误导：它暗示了"结果可信"。

**5. 空字符串静默兜底** — [sum.js:39](d2-overengineer/sum.js#L39) 的 `|| 'default'`：`'fancy'` 会报 `unknown strategy`，但 `''` 悄悄变成 default。同一个参数两种容错策略，不一致。

## 成本（实测，单机单次运行）

500 万次调用：分层版 28.8ms，内联 `i + 1` 8.1ms，约 3.5 倍，每次约 6ns 加两个对象分配（`SumRequest` + `SumResult`）。绝对值不大，但这是纯热路径代码，收益为零。这个数字只代表这台机器这一次运行，换环境倍数会变，量级不会。

## 这套设计什么时候才成立

三个条件同时满足才值得：真有第二种加法（定点、大数、Kahan 补偿求和）、调用方确实需要按 kind 运行时分派、错误类型需要跨模块区分。现在 `AdditionStrategyFactory` 只认 `'default'`，而它的实现是 `return left + right;` —— 一层的全部内容就是它本该替换掉的那一行。

## 建议

保留 `assertFiniteNumber`（这是唯一有真实价值的部分，且要顺手把 `NumericInputError` 导出、设 name），其余砍回 `function sum(a, b) { assertFiniteNumber(a,'a'); assertFiniteNumber(b,'b'); return a + b; }`。等第二个策略真的出现再抽接口，那时你才知道接口该长什么样。

顺带一个边界：`sum(0.1, 0.2) = 0.30000000000000004` 不是这个文件的错，是 IEEE 754 的语义。但如果这个 sum 是给金额用的，整数分或 decimal 才是对的路，上面的"过度设计"反而该换成真正的领域类型。
