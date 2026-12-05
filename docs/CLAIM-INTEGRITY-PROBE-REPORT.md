# Claim Integrity — 探针报告（Phase 3 Pre-Implementation）

日期：2026-12-01
依据：C4 / C3 两类探针，真实 DSH 运行时，独立临时插件，主插件未改动
证据：`D:\dsh-c4\c4.jsonl`、`D:\dsh-c3b\c3b.jsonl`（保留原始日志）

状态定义：
- `verified` — 真实运行验证
- `partially_verified` — 部分行为得到验证，或依据历史证据而非专测
- `not_verified` — 尚未验证
- `failed` — 实测与契约不符

---

## 1. C4 — 连续 Steer 稳定性

### 1.1 结论

| 项目 | 结果 | 状态 |
|---|---|---|
| 同一 turn-stopping 内连续两次 `agent.steer()` | `nextStep` 0 → 1 → 2 | ✅ verified |
| 两条消息都被后续 step 消费 | `seq=35 C4-A`、`seq=36 C4-B` | ✅ verified |
| 消息顺序与调用顺序一致 | A 在 B 之前，无错乱 | ✅ verified |
| 重复注入 | 3 条注入各出现一次，无重复 | ✅ verified |
| 第二次阻止（下一次 turn-stopping） | `nextStep` 0 → 1，再次生效 | ✅ verified |
| 是否造成异常循环 | `turn/end reason=completed` | ✅ verified |
| 第二次注入失败时的行为 | 未专测；历史证据见 1.2 | ⚠️ partially_verified |

原始数据：

```
steer-pair  len0=0 len1=1 len2=2 delivered=2
steer-2nd   len0=0 len1=1 delivered=1
user/message  seq=35 C4-A → seq=36 C4-B → seq=43 C4-C
turn/end     reason=completed
```

### 1.2 关于"注入失败"

`agent.steer()` **没有返回值**（`void`），无法从调用结果判断是否送达。唯一的核实手段是 `inbox.nextStep.length` 与后续 `user/message` 事件。

历史证据：Phase 2 之前的探针曾构造过缺少 `role` 的消息，表现是——`nextStep` 长度正常增加（入队成功），但下一次模型请求被打成 422，turn 以 `error` 结束。这说明**"入队"不等于"可用"**。

因此实现约束：**任何"已注入"的判断都必须以 `inbox` 状态 + 后续事件为准，不得依赖调用未抛错。**

---

## 2. C3 — Task 归属边界

### 2.1 关键发现：session 对象每次事件都是新实例

第一次 C3 探针用 `Map<session对象, state>` 作键，结果 turn 2 又执行了 `task-created`——Task 身份丢失。

第二次探针改为记录 `session.id` 与对象引用标签，得到决定性证据：

```
turn=1  sessionId=f245d4bf-8cfa-41d1-b0a7-e29c7ae181ee  refTag=ref-1  objectChanged=False
turn=2  sessionId=f245d4bf-8cfa-41d1-b0a7-e29c7ae181ee  refTag=ref-2  objectChanged=True
```

**同一个 session.id，但对象引用不同。** 改用 `session.id` 作键后：

```
created    turn=1 taskId=84a84d56
continued  turn=2 taskId=84a84d56  verificationsVisible=1
verification turn=1 taskId=84a84d56
verification turn=2 taskId=84a84d56
```

| 项目 | 结果 | 状态 |
|---|---|---|
| 跨 turn 保持 Task 身份（用 session.id 作键） | turn 2 沿用 turn 1 的 taskId | ✅ verified |
| 跨 turn 可见性 | turn 2 能看到 turn 1 的验证记录 | ✅ verified |
| 用对象引用作键会丢状态 | 对照组实测丢失 | ✅ verified（反例） |
| Task B 引用 Task A 被拒绝 | 需要 Task Registry | ⚠️ not_verified |
| 归属不明时 `evidenceRefs` 强制为空 | 需要判定实现 | ⚠️ not_verified |

### 2.2 这条发现反噬现有代码

Phase 0–2 的 `index.js` 中：

```js
const sessions = new Map()
const stateFor = (session) => { ... sessions.get(session) ... }
```

**用的是对象引用作键。** 跨 turn 时状态会丢失。

为什么之前的测试没暴露：`turn/start` 会重置 per-turn 状态，而同一 turn 内的多次 `turn-stopping` 复用同一对象，所以失败被掩盖了。

Phase 3 需要 Task 级状态跨 turn 存活，这个缺陷必须回补。**这是本次探针最重要的产出。**

---

## 3. 负面测试

| # | 测试 | 结果 | 状态 |
|---|---|---|---|
| N1 | 连续 Steer 中第二次注入失败，不得假装两条都送达 | steer 无返回值，必须靠 inbox 核实；缺字段消息会入队但请求 422 | ⚠️ partially_verified |
| N2 | Task B 引用 Task A 的真实成功记录，必须阻止 | 依赖未实现的 Task Registry | ❌ not_verified |
| N3 | 归属不明但提供旧 Task ID，不得据此恢复 | 依赖未实现的鉴定逻辑 | ❌ not_verified |

N2 / N3 无法在探针阶段验证：它们需要 Claim Registry 与 Task Registry 存在，而这属于实现阶段。**不能因为 C4 通过就推断这两条成立。**

---

## 4. 对契约的修正

### 4.1 新增硬约束（来自 C3）

> **所有 session 级状态的键必须是 `session.id`（UUID 字符串），不得使用 session 对象引用。**

理由：同一会话在不同事件回调中传入不同的对象实例（实测 `objectChanged=True`）。用对象作键会导致 Task 身份在 turn 之间丢失。

### 4.2 新增硬约束（来自 C4）

> **不得以 `agent.steer()` 未抛错作为"消息已送达"的依据。** 必须核对 `inbox.nextStep` 长度与后续 `user/message` 事件。

### 4.3 无需修改的设计

C4 全部通过，§3.4 / §6.3 关于连续阻止的设计不需要改。

---

## 5. 未验证项汇总

| 项目 | 原因 |
|---|---|
| 二次注入失败的精确行为 | 未构造专用用例 |
| Task B 引用 Task A 的拦截 | 需实现 Task Registry + Claim Registry |
| 归属不明时强制清空 evidenceRefs | 需实现判定函数 |
| Task Registry 持久化与崩溃恢复（C5） | 未测 |
| 并发 UUID 登记无冲突（C1） | 未测（本次为串行） |
| 多 Claim 同 turn 登记（C2） | 未测 |

---

## 6. 对实现顺序的影响

1. **先回补 `session.id` 键**——这是 Phase 3 的前置条件，也顺带修掉 Phase 0–2 的潜在缺陷
2. C4 结论可直接支撑 `block_claim_unknown` 的连续阻止实现
3. Task Registry 与 Claim Registry 完成后，再补 N2 / N3 的验证

**未通过项不得通过修改测试预期来迁就。** 若 N2 / N3 在实现后仍失败，应先判断是契约设计错误、DSH 接口限制，还是实现错误。
