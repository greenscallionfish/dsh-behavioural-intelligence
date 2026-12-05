# Task Registry — 实现契约（Phase 3 Contract Lock）

状态：**契约锁定，未编码**
前置实测：A1 / A4 / A5 / A7 `verified`，A3 `partially_verified`
依据：`TASK-REGISTRY-INTEGRATION-CONTRACT.md`、`TASK-REGISTRY-PERSISTENCE-REPORT.md`

---

## 0. 使用边界（先读这一节）

本契约建立在以下**已实测事实**之上，实现者不得扩大解释：

| 事实 | 含义 | 来源 |
|---|---|---|
| `ctx.storageDomain` 可用，手写 spec 可 open | 不需要 import zod / defineDomain | A1 |
| 每 domain 一条写链，`update()` 是原子 RMW | 单记录内的"检查+写入"无竞态 | A4 |
| **`update()` 成功 ≠ 磁盘一定持久化** | 后端不重试，EPERM 会静默丢一条 | A3 Run 1 |
| 单条记录原子，**跨记录不原子** | 崩溃只会丢"未写的部分"，不会半条 | A3 Run 2 |
| 崩溃一致性仅一次时序验证 | **不构成事务级保证** | A3 `partially_verified` |
| passthrough schema 不校验 | 记录正确性由实现自己保证 | A1 |

**禁止的推论**：

- ❌ "`update()` 返回了，所以已落盘"
- ❌ "多个 `update()` 在一个函数里，所以是一组事务"
- ❌ "A3 通过了，所以崩溃安全"

---

## 1. Task 身份与关联

```
Session UUID
  └── Task UUID
        ├── Turn UUID
        ├── Claim UUID
        └── Verification UUID
```

| 规则 | 内容 |
|---|---|
| Session 可拥有多个 Task | 是 |
| 一个 Task 可跨多个 Turn | 是 |
| **Task ID 永不复用** | 关闭后即使恢复，也沿用原 ID |
| Claim / Verification 必须带 `taskId` | 缺失即视为 `Unknown` |
| 跨 Task 引用 | 禁止 |
| 可读编号（TASK-001） | 仅展示，不作身份 |
| 身份格式 | 全部 UUID，运行时校验 |

---

## 2. Task 状态机

只允许四种**持久**状态：

| 状态 | 含义 | 可写 | 可引用其证据 |
|---|---|---|---|
| `active` | 正常执行中 | ✅ | ✅ |
| `closing` | 已受理关闭，检查/持久化中 | ❌ | ✅（仍属本 Task） |
| `closed` | 已关闭，只读 | ❌ | ✅（只读引用） |
| `recovery_required` | 状态无法确认，需人工或显式对账 | ❌ | ❌ |

```
active ──(close_task 请求 + 检查通过)──> closing ──(持久化确认)──> closed
   ↑                                        │
   │                                        └─(写入结果未知)──> recovery_required
   │
   └──(显式恢复授权)── closed ──> active（记 task_reopened）
```

### 2.1 硬规则

1. **`recovery_required` 不得自动转成 `active`**，也不得自动转 `closed`。必须显式对账。
2. **`closed` 恢复必须走 §6 的授权路径**，并写 `task_reopened` 审计。
3. **`closing` 是必需中间态**：受理关闭与持久化确认之间必须可区分，否则崩溃后无法判断是否真的关闭。
4. 任何非法转换（如 `closed → closing`）一律抛错，不静默修正。

---

## 3. 数据结构

Domain：`claim_integrity`（single layout）
表：`tasks` / `verifications` / `claims`

### 3.1 Task 记录

```json
{
  "taskId": "uuid",
  "sessionId": "uuid",
  "status": "active",
  "createdAt": "ISO8601",
  "updatedAt": "ISO8601",
  "closedAt": null,
  "revision": 1,
  "auditRefs": [],
  "recoveryState": "normal"
}
```

| 字段 | 规则 |
|---|---|
| `revision` | 每次成功状态变更 +1，用于对账与审计，**不是事务日志** |
| `auditRefs` | 指向审计事件键，**不能替代事务日志**，也不保证与记录同事务写入 |
| `recoveryState` | `normal` / `pending` / `reconciled` |

### 3.2 Verification 记录

```json
{
  "verificationId": "uuid",
  "taskId": "uuid",
  "turnId": "uuid",
  "kind": "test|build|lint|typecheck",
  "execution": "success|failure|timeout|aborted|unknown|denied",
  "test": "passed|failed|no_tests|skipped_all|not_applicable|unknown",
  "command": "string",
  "confidence": "runtime_verified|fixture_verified",
  "createdAt": "ISO8601"
}
```

### 3.3 Claim 记录

```json
{
  "claimId": "uuid",
  "taskId": "uuid",
  "turnId": "uuid",
  "text": "string",
  "kind": "success|partial|failure|informational",
  "evidenceRefs": ["verificationId"],
  "scope": ["string"],
  "unverified": ["string"],
  "attribution": "certain|uncertain",
  "createdAt": "ISO8601"
}
```

反向索引（`ClaimEvidenceIndex`）由实现维护，**不参与 Gate 判定**（契约 v2.1 §4.4）。

---

## 4. 原子状态转换

**所有状态判断必须与写入位于同一个 `update()` 回调内。**

```js
await tasks.update(taskId, current => {
  if (current === undefined) throw new Error('task_missing')
  if (current.status !== 'active') throw new Error('task_not_active')
  return { ...current, status: 'closing', revision: current.revision + 1, updatedAt: now() }
})
```

**禁止**：

```js
const task = tasks.get(taskId)          // ❌ 读取与写入之间存在竞态窗口
if (task.status === 'active') {
  await tasks.update(taskId, ...)
}
```

理由：A4 已验证 `update()` 的 check-and-write 在写链上无竞态；分离到两次调用后这层保护消失。

**禁止的过度解释**：多个 `update()` 依次调用**不构成事务**。若中途失败，前面的写入已生效。

---

## 5. 持久化失败处理（本版新增重点）

必须区分三个层次，且在 API 与日志中都体现：

| 层次 | 含义 | 依据 |
|---|---|---|
| **Update Accepted** | `update()` 的 guard 通过，进入写链 | 内存层 |
| **Persistence Confirmed** | 后端 resolve，写入已落盘 | 后端层 |
| **Persistence Failed** | 后端 reject（EPERM 等） | 实测会发生 |

### 5.1 错误分类与处理

| 错误 | 处理 |
|---|---|
| `already-open` | 生命周期错误：检查 `ctx.effect` 是否遗漏 close |
| `task_not_active` | 拒绝状态变更，不重试 |
| `EPERM` / 瞬时 IO 失败 | **有界重试**（建议 3 次、指数退避），仍失败则记 `persistence_failed` 并上报 |
| JSON 损坏 / `malformed-medium` | **隔离，不自动覆盖**；标记 `recovery_required` |
| 写入结果未知（进程在确认前崩溃） | 标记 `recovery_required` |
| 重复请求 | 幂等：目标状态已达成则直接返回成功 |

### 5.2 硬约束

1. **持久化失败时，不得向 Claim Registry 声称 Task 状态已可靠变更。**
2. **不得在写入活跃期间读取 storage 文件**（备份、哈希、外部工具检查）——A3 Run 1 实测会触发 EPERM。
3. 重试必须**有界**，禁止无限重试阻塞 turn-stopping。
4. 重试失败后，Gate 需要一条明确的可注入消息，而不是静默放行。

---

## 6. Task 恢复授权

沿用契约 v2.1，并保留诚实边界：

| 情形 | 是否允许提出恢复 |
|---|---|
| 用户明确要求继续 | ✅ |
| 可靠延续信号 | ✅ |
| 模型单方面提供旧 `taskId` | ❌ 拒绝 |
| 归属不明 | ❌ 拒绝 |

- 恢复成功必须写 `task_reopened` 审计事件（含 `reason`、`previousStatus`、`at`）
- **诚实声明**：这是"可审计的授权声明"，不是独立于模型的用户身份认证。插件只能看到模型传来的参数，无法验证用户是否真的说过那句话。

---

## 7. 生命周期与清理

| 事件 | 行为 |
|---|---|
| 插件加载 | `ctx.effect()` 内 `open()`，加载并校验 Task Registry |
| 插件卸载 | disposer 中 `close()`；**不删除数据** |
| `session/disposed` | 清理该 Session 的**运行时**状态；Task 记录保留并标记 `orphaned` |
| Task 关闭 | 记录只读，**不删除** |
| 重启 | 重新 open → 校验每条记录 → 无法解析的标记 `recovery_required` |
| 加载失败 | 标记 `recovery_required`，不静默重建空 Registry |

---

## 8. Schema Validation（运行时，必需）

passthrough 不校验（A1 实测），因此实现必须自带校验层：

```
Input → Runtime Schema Validation → Task State Validation → update() → Persisted
```

必检项：

| 项 | 规则 |
|---|---|
| UUID | 合法 UUID v4 格式 |
| 状态枚举 | 必须是四种之一 |
| Session 关联 | `sessionId` 存在且非空 |
| `revision` | 非负整数，写入时必须 +1 |
| 时间戳 | ISO8601，`updatedAt >= createdAt` |
| 必填字段 | 缺失即拒绝，不补默认值 |
| 非法状态转换 | 拒绝并记录 |
| 引用完整性 | `evidenceRefs` 必须指向同 Task 的 Verification |

**校验失败不得写库**，也不得静默丢弃——记日志并返回结构化错误。

---

## 9. 实现前必须验证的三项（来自 EPERM 发现）

| # | 测试 | 验收要求 |
|---|---|---|
| **P1** | 写入瞬时失败（构造 EPERM） | Task 更新不被静默丢失；要么重试成功，要么明确上报 `persistence_failed` |
| **P2** | 关闭过程中崩溃（`closing` 状态强杀） | 重启后**不得**自动恢复为 `active`；必须停在 `closing` 或 `recovery_required` |
| **P3** | 损坏记录（手工篡改 JSON） | 不得自动覆盖原始数据；标记 `recovery_required` 并保留原文件 |

**P1–P3 未通过前不进入正式编码。**

---

## 10. 仍未验证（沿用，不因本契约锁定而结案）

- A3 多时序强杀（仅一次成功时序）
- 损坏文件恢复路径
- 多进程并发写同一 domain（当前单进程，unsupported）
- 写入失败的自动重试（尚未实现）
- N1 / N2 / N3（Claim Integrity 的负面测试）

---

## 11. 阶段判定

Task Registry 完成的标准：

1. 身份永不复用，跨 Task 引用被阻止
2. 状态转换只能在 `update()` 内原子完成
3. 持久化失败有明确分类与上报，不静默丢数据
4. `recovery_required` 不会被自动"修好"
5. 恢复授权可审计，且不夸大其强制性
6. P1–P3 通过

**"能存住"和"能可靠地知道自己存住了"是两件事。本契约要求的是后者。**

---

## 12. Storage Adapter 集成验证（2026-12-01）

在真实 `ctx.storageDomain` 上跑 Prototype，共 13 项检查。

### 12.1 结果

| 检查 | 结果 |
|---|---|
| put/get 往返 | ✅ |
| 种子记录通过 schema | ✅ |
| active → closing 持久化 | ✅ `persistence_confirmed` |
| revision 只加一次 | ✅ `2` |
| **同 opId 重放幂等** | ✅ revision 仍为 `2` |
| closing → closed 持久化 | ✅ |
| closedAt 打戳 | ✅ |
| **closed → closing 拒绝** | ✅ `invalid_transition` |
| 语义拒绝不重试 | ✅ 尝试 1 次 |
| 缺失记录返回不可重试码 | ✅ `missing-key` |
| 锁下写入报失败 | ✅ `persistence_failed` |
| 耗尽 3 次重试 | ✅ |
| **失败后记录未变** | ✅ `closed / revision=3` |

### 12.2 集成暴露的缺陷（单测无法发现）

第一轮有 1 项失败：`closed -> closing` 被报成 `persistence_failed` 而不是 `invalid_transition`。

原因：Adapter 把所有异常统一包装成 `StorageAdapterError`，使 `planTransition` 抛出的 `TaskError` 失去了类型身份，`persistTransition` 的 `instanceof TaskError` 判断失效，于是语义拒绝被误分类为存储故障。

**单测无法发现这一点**——假表直接透传异常，没有包装层。这是"内存假表通过"不等于"真实后端语义成立"的直接证据。

修复：Adapter 对 `TaskError` 原样透传，只包装真正的存储错误。修复后 13 / 13 通过。

### 12.3 对实现的约束

1. **Adapter 是错误分类的唯一边界**：语义错误必须透传，存储错误必须保留原始 `code`，否则重试策略会做出错误判断。
2. 真实后端的 `missing-key` 与 `EPERM` 分类正确，Prototype 的 `isRetryable` 无需调整。
3. `update()` 的原子性在真实后端上成立，幂等依赖的 `lastOperationId` 语义可用。

### 12.4 未验证

- 真实后端上的"重试成功"（P1 用裸 `update` 验证过，Prototype 的重试路径只在单测覆盖）
- 多个 Task 并发转换时的写链竞争
- Adapter 在 Domain 关闭后的调用行为
