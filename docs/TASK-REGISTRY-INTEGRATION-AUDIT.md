# Task Registry — DSH 集成接口审计

状态：**只读审计，未编码**
日期：2026-12-01
标注：`verified`（实测）/ `documented`（源码或文档明确）/ `assumed`（推断）/ `unsupported`

---

## 1. 这次审计要回答的问题

> **谁有权决定一个 Task 的开始与结束？**

如果答案是"模型说了算"，Task Registry 就只是一个被动记录模型声明的数据库；如果答案是"插件自动判断"，就必须回答它凭什么判断。

---

## 2. 接口审计结果

### 2.1 生命周期事件

| 接口 | 签名 | 用途 | 标注 |
|---|---|---|---|
| `session/created` | `(session) => void` | 会话建立 | 📄 documented |
| `session/disposed` | `(session) => void` | 会话销毁 | ✅ verified（Phase 3 已用于状态清理） |
| `agent/created` | `({ agent, source, signal })` | agent 建立，**带启动来源** | 📄 documented |
| `agent/disposed` | `({ agent }) => void` | agent 销毁 | 📄 documented |
| `session/event` | `(session, event)` | `turn/start`、`turn/end`、`assistant/message` | ✅ verified（Phase 0–2 持续使用） |
| `agent/turn-stopping` | `({ agent, turn, signal })` | turn 收尾前，可 `steer` | ✅ verified |

### 2.2 关键发现：`SessionStartSource`

```ts
export type SessionStartSource = 'startup' | 'resume' | 'clear' | 'compact'
```

`agent/created` 会携带它。这意味着：

- **`resume` 是客观信号** —— 重启后恢复同一会话，不需要猜「这是不是继续之前的任务」
- `startup` / `clear` / `compact` 语义不同，需要分别处理

这条把"Task 能否跨进程延续"从一个语义问题降级成了一个**可判定的枚举匹配**。

### 2.3 模型可调用的工具

| 事实 | 标注 |
|---|---|
| 插件注册的工具会出现在模型工具列表中 | ✅ verified（`evidence_record` 在 Phase 2 被多个 subagent 真实调用） |
| 工具在 `ctx.effect` 内注册，卸载时撤销 | ✅ verified |
| `tools/pre-execute` 可拒绝工具调用 | ✅ verified（Phase 3 探针注入过 deny） |

**结论：`task_close` / `task_reopen` 完全可以做成模型可调用的工具。**

---

## 3. 权限分析：开始与结束是不对称的

| 环节 | 是否存在客观信号 | 能否程序化判定 |
|---|---|---|
| **Task 开始** | 有：首个产生文件改动的 turn（`fs/*-intent` / `tools/post-execute`） | ✅ 可以 |
| **Task 跨 turn 延续** | 有：同一 `session.id` | ✅ 可以 |
| **Task 跨进程延续** | 有：`agent/created.source === 'resume'` | ✅ 可以 |
| **Task 结束** | **没有**。"任务完成"是语义判断 | ❌ 不可以 |
| **Task 恢复（closed → active）** | 没有。只能观测到模型声称"用户要求继续" | ❌ 不可以 |

**这就是整个集成的核心矛盾：开始有客观信号，结束没有。**

### 3.1 三种方案对比

| 方案 | 创建 | 关闭 | 问题 |
|---|---|---|---|
| A. 全自动 | 插件判定 | 插件判定 | 关闭只能靠启发式（无改动 N 分钟？），必然误关 |
| B. 全模型 | 模型调用 | 模型调用 | Registry 退化为"模型自述数据库"，与 Phase 0–2 的立场矛盾 |
| **C. 双钥匙** | **插件自动** | **模型请求 + 插件检查** | 需要明确"检查什么" |

**推荐 C。**

### 3.2 双钥匙的具体含义

```
模型调用 task_close(opId)
        │
        ▼
插件检查（程序化，不可绕过）
  ├─ 当前状态必须是 active
  ├─ 不能有未处理的阻止状态（未登记 Claim、未解决 Contradicted）
  ├─ Registry 未被隔离
  └─ 检查通过
        │
        ▼
   active → closing（持久化确认）→ closed
```

- **模型不能单方面关闭**：检查会拦
- **插件不能单方面关闭**：没有请求就不动
- 双方都同意才关闭

这与 Phase 0–2 的立场一致：**模型提议，插件核实**。

---

## 4. Task 创建：完全自动，不需要模型声明

| 触发 | 条件 |
|---|---|
| 新 Task | 本 Session 内出现第一个产生文件改动的 turn |
| 延续 | 同 `session.id` 的后续 turn |
| 跨进程延续 | `agent/created.source === 'resume'` |

**为什么不用模型声明创建**：创建是可自动判定的客观事实，交给模型只会引入不必要的声明成本，且模型可能"忘了创建"。

代价：纯问答（无改动）的 turn 不会创建 Task。这是**有意为之**——没有改动的对话不需要证据归属。

---

## 5. Task 结束后的状态处理

| 事件 | 处理 | 理由 |
|---|---|---|
| `session/disposed` | Task 标记 `orphaned`，**不自动关闭** | 会话结束 ≠ 任务完成 |
| 插件卸载 | 不改变 Task 状态 | 生命周期变更不等于任务状态变更 |
| 长时间无活动 | **不自动关闭** | 没有客观信号，猜就是在制造错误结论 |

**"永不自动关闭"是刻意的**：一个永远 active 的 Task 只是让表变大；一个被错误关闭的 Task 会污染证据归属。前者的代价远小于后者。

---

## 6. 恢复授权：仍然无法验证

| 情形 | 客观信号 | 处理 |
|---|---|---|
| `resume` 恢复同会话 | ✅ `source === 'resume'` | 自动延续（不改变状态） |
| `closed → active` | ❌ 无 | 必须模型显式调用 `task_reopen(opId)`，且写 `task_reopened` 审计 |

**诚实边界**：插件只能看到模型传来的 `task_reopen` 调用，无法验证用户是否真的说过"继续那个任务"。所以：

- 这条是**可审计的授权声明**，不是身份认证
- 审计记录必须包含 `reason`、`previousStatus`、`at`，供事后追责
- 契约里不得把它描述成"已确认用户授权"

---

## 7. 集成点清单

| 需求 | 挂在哪里 | 理由 |
|---|---|---|
| 创建/延续 Task | `session/event` 的 `turn/start` + 首个 `fs/write-intent` | 客观、已有实测 |
| 跨进程延续判定 | `agent/created` 的 `source` | 客观枚举 |
| 关闭请求入口 | 注册 `task_close` 工具 | 模型可控、插件可检 |
| 关闭检查 | 工具 `execute` 内（在写链上） | 避免 turn-stopping 与工具调用的竞态 |
| 收尾核查 | `agent/turn-stopping` | 已实测可 `steer` |
| 隔离判定 | 插件加载时（`open` 后） | P3 的方法 |
| 清理 | `session/disposed` | 已实测 |

**为什么关闭检查放在工具 `execute` 而不是 `turn-stopping`**：工具调用是模型主动的、时序明确；`turn-stopping` 是收尾兜底。把"检查 + 转换"放在一次工具调用里，天然满足原子性要求。

---

## 8. 尚未解决的风险

| # | 风险 | 现状 |
|---|---|---|
| R1 | 模型可能永不调用 `task_close`，Task 永久 active | 接受；不自动关闭 |
| R2 | 模型可以频繁调用 `task_close` 制造大量 Task | 每次关闭都产生审计记录，可观测 |
| R3 | `task_reopen` 无法验证用户真实意图 | 已声明为审计声明，非安全边界 |
| R4 | 多个 Session 并发时写链竞争 | 未实测（Domain 单写链，理论上安全） |
| R5 | `clear` / `compact` 来源的 Task 归属 | 未定；建议视为新 Task |
| R6 | 关闭检查的"未处理阻止状态"如何定义 | 依赖 Claim Registry，尚未实现 |

---

## 9. 待实测（编码前）

| # | 项 |
|---|---|
| I1 | `agent/created` 在真实重启后的 `source` 是否确为 `resume` |
| I2 | 模型调用 `task_close` 工具时，`exec.agent.session` 是否可用（关联 Task 归属） |
| I3 | `turn-stopping` 内读取 Task 状态的时机是否早于工具写入完成 |
| I4 | 多 Session 并发创建 Task 时 UUID 是否冲突 |

---

## 11. I1 / I2 实测结果

日期：2026-12-01
证据：`D:\dsh-i\evidence\i.jsonl`

### 11.1 I1 — `source` 在真实重启后的值（partially_verified）

一次真实 GUI 重启的完整序列：

```
08:22:00.123  新装探针      bootId=10bca2bf
08:22:03.318  tool-execute  sessionId=session-f391fe08…   (I2 第一次)
08:22:38.689  session-disposed  sessionId=session-f391fe08…   ← 重启前释放

08:22:43.921  apply         bootId=fdba2de8  pid=17000        ← 新进程
08:22:49.691  session-created   sessionId=session-f391fe08…   ← 同一会话
08:22:49.735  agent-created     source="resume"               ← 关键
                                sessionId=session-f391fe08…
```

| 检查 | 结果 |
|---|---|
| bootId 变化 | `10bca2bf` → `fdba2de8` ✅ 跨进程 |
| pid 变化 | 26016 → 17000 ✅ |
| sessionId 是否保持 | 是，`session-f391fe08…` |
| **`source` 实际值** | **`resume`** ✅ |

**结论：`resume` 场景成立。**

**但只验证了 `resume` 一种。** `startup`（全新会话）、`clear`、`compact` 三种来源均未实测，因此整体标注 `partially_verified`。

`clear` / `compact` 的 Task 归属策略仍未定（§8 R5，建议视为新 Task），这条没有因为 I1 通过而消失。

### 11.2 I2 — `task_close` 工具的执行上下文（verified）

注册了一个 `task_close` 形状的探针工具并实际调用两次（重启前、重启后各一次）：

```json
{ "hasAgent": true, "hasSession": true,
  "sessionId": "session-f391fe08-b71b-4616-8182-8ce35b9523fd",
  "callId": "call_00_uBjKezTP6dsSUqk8SsbS1211",
  "verdict": "context_available" }
```

| 检查 | 结果 |
|---|---|
| `exec.agent` 可用 | ✅ |
| `exec.agent.session` 可用 | ✅ |
| `session.id` 稳定且与真实会话一致 | ✅ 两次调用相同 |
| 重启恢复后仍可用 | ✅ |
| `callId` 可用（可用于审计去重） | ✅ |

**结论：`task_close` 的检查逻辑可以完全建立在插件侧上下文上，不需要模型传任何 `sessionId`。** 模型无法通过伪造参数冒充另一个会话。

### 11.3 仍未验证

| # | 项 |
|---|---|
| I3 | `turn-stopping` 内读取 Task 状态与工具写入完成的先后关系 |
| I4 | 多 Session 并发创建 Task 时 UUID 是否冲突 |
| — | `startup` / `clear` / `compact` 三种 source 的实际行为 |

---

## 12. I3 实测结果 — 关闭与收尾的时序（verified）

日期：2026-12-01
证据：`D:\dsh-i3\evidence\i3.jsonl`

探针注册一个 `task_close` 形状的工具（内部执行真实的 `active → closing → closed`），并在 `turn-stopping` 中读取状态、同时记录一个 `closeInFlight` 标志——如果它在关闭进行中被观测为 `true`，说明兜底钩子可能在持久化完成前运行。

### 12.1 三个场景

| 场景 | 观测 |
|---|---|
| 正常关闭 | `17.907` close 完成（`persistence_confirmed`, `statusAfter=closed`）→ `19.452` turn-stopping 读到 `task-a=closed` |
| 关闭后立即收尾 | 同上，`turn-stopping` 读到的是 `closed`，**不是过期的 `active`** |
| 关闭持久化失败 | `51.743` close 失败（`persistence_failed`, `attempts=3`, `statusAfter=active`）→ `52.854` turn-stopping 读到 `task-a=active`，**未误判为 `closed`** |

两次 `turn-stopping` 的 `closeInFlight` 均为 `false`。

### 12.2 结论：兜底逻辑不需要等待机制

原设计假设过"`task_close` 未完成时 `turn-stopping` 可能先跑"，因此兜底需要等待或报告未知。

**实测从未发生。** 因为工具调用是 step 的组成部分，`turn-stopping` 在整个 turn 收尾时才触发，此时所有工具调用必然已经 settle。工具完成到收尾之间还有约 1 秒的间隔。

所以第一版**不需要**实现"检查未完成关闭并等待"的逻辑：

- `turn-stopping` 只读核查，读到什么就是什么
- 读到 `closing` 说明关闭未走完（应由模型重新发起或显式处理），**不自行补写 `closed`**
- 读到 `active` 且本轮有失败关闭 → 报告问题，不改状态

**但这条结论有前提**：只对"模型通过同步工具调用关闭"成立。如果将来引入后台/promoted 的异步关闭，这个保证就失效了。

### 12.3 I4 — 接受风险，但存储契约必须标注清楚

不单独做探针。但审计发现一个必须先写清楚的事实：

**`put()` 是 upsert，不是 insert-only。**

证据（A1 实测）：同一个 key 连续 `put`，后一次覆盖前一次，没有任何冲突错误。

因此：

| 假设 | 实际 |
|---|---|
| "`put` 提供原子性的唯一键冲突保护" | ❌ **不成立**，无 `already-exists` 语义 |
| "UUID 随机性避免覆盖" | ✅ 成立，但这是概率论，不是存储保证 |

**实现约束**（替换原计划的"`already-exists` 时重新生成"）：

1. Task ID 必须是随机 UUID，`taskId` 即存储 key
2. 因 key 是 UUID，"同一 key 被两个不同 Task 写入"只可能发生在 UUID 碰撞上，概率可忽略
3. **但不得声称存储层提供了唯一性保护**——契约里必须写明这是 UUID 随机性带来的，不是后端保证
4. 若将来需要真正的 insert-only 语义，必须自行实现（先 `get` 再 `put`，或引入版本守卫），并接受其中存在窗口
5. 记录创建失败时不得静默覆盖已有记录

---

## 13. 集成验证（Task 层，2026-12-01）

探针安装真实事件绑定（`plugin.js`）+ 真实 storage domain，观测到完整链路。

### 13.1 实测序列

```
08:34:19  registry-loaded      status=ok isolated=false
08:34:22  task-resolved        source=unknown  created=true  certain=false   ← 首次写入触发自动创建
08:34:30  task-close           closed=true   persistence_confirmed attempts=2 statusAfter=closed
08:34:32  task-close           closed=false  invalid_transition   attempts=1 statusAfter=closed
08:34:42  agent-created        sessionId=92c785e8…  source="startup"         ← 另一会话
08:34:44  task-close-failed    code=task_missing
08:34:45  turn-stopping-inspect taskId=null status="none"                    ← 只读，无异常
```

落盘状态：

```
tasks[379fa096…]        status=closed  revision=3   (active→closing→closed 两次转换)
sessions[session-f391…] currentTaskId=379fa096…
meta.index              taskIds 长度 = 1
```

### 13.2 对照验收清单

| 验收项 | 证据 | 状态 |
|---|---|---|
| 同 Session 两 Turn 不产生重复 Task | 单测 `two turns of one session…` | ✅ |
| Resume 使用原 Task ID | 单测 + I1 实测 `source=resume` | ✅ |
| Clear 不继承旧 Task | 单测 | ✅ |
| Compact 不因压缩关闭 Task | 单测（`compaction must not close the task`） | ✅ |
| 两个 Session 互不污染 | 单测 + 实测（subagent 会话无 Task） | ✅ |
| `task_close` 重复调用结果明确 | 实测 `invalid_transition` + 单测 | ✅ |
| 持久化失败保持原状态 | 单测（injectFailures 3 次） | ✅ |
| Registry 损坏后拒绝写 | 单测（`registry_isolated`） | ✅ |
| `turn-stopping` 不写状态 | 单测（snapshot 前后一致）+ 实测 | ✅ |

### 13.3 本阶段发现的真实缺陷

**DSH 的 `session.id` 是 `session-<uuid>`，不是裸 UUID。** Schema 原本要求裸 UUID，导致真实会话下 `closeTask` 全部失败（`invalid_task: sessionId_not_uuid`）。

用假 sessionId 的单元测试无法暴露这一点——直到真实 domain 接入才炸出来。修复：`sessionId` 接受两种形式，`taskId` 仍为裸 UUID（由我们生成）。

这是继 Adapter 错误分类之后，第二次"单测通过但真实集成失败"的案例。

### 13.4 仍未验证

| # | 项 |
|---|---|
| — | 真实后端上的"重试成功"（Prototype 重试路径只有单测覆盖） |
| — | 多 Task 并发转换 |
| — | Domain 关闭后 Adapter 的行为 |
| — | `clear` / `compact` 的实际运行时来源（仅按策略实现，未观测到真实触发） |
| — | 跨进程 resume 后的 Task 延续（I1 验证了 source，但未验证 Task 指针复用） |

---

## 14. Final Integration Gates（2026-12-01）

证据：`D:\dsh-gates\evidence\`

### 14.1 P0-1 跨进程 Resume 指针复用 — ✅ verified

同一会话两次真实重启前后的对照：

```
重启前  08:37:53  task-resolved  source="unknown"  taskId=16a22cf2-…  created=true  revision=1
（真实 GUI 重启，新 pid 44368）
重启后  08:38:51  agent-created  source="resume"
        08:39:44  task-resolved  source="resume"   taskId=16a22cf2-…  created=false
```

落盘确认：`taskCount=1`（没有新建）、指针仍是 `16a22cf2-…`、`revision` 仍为 1（没有任何写入）。

**Task ID 在跨进程重启后保持不变，且复用走的是 `created=false` 分支。**

### 14.2 P0-2 真实后端重试成功 — ✅ verified

Prototype 的 `persistTransition`（不是裸 `update`）在真实后端 + 外部锁下：

```
locker   locked 16:40:42.348 → released 16:40:42.612  (264ms)
attempt1 EPERM  backoff 0      ← 锁内
attempt2 EPERM  backoff 100    ← 锁内
attempt3 ok     backoff 200    ← 锁外
finalStatus=persistence_confirmed  recovered=true  revision 1→2
```

### 14.3 P0-3 多 Task 并发转换 — ✅ verified

```
different: x=persistence_confirmed  y=persistence_confirmed   ← 互不污染
same:      z1=persistence_confirmed z2=invalid_transition     ← 状态守卫拦住一个
revisions: x=2  y=2  z=2                                      ← 无丢失
verdict:   concurrency_ok
```

### 14.4 P1 Domain 关闭行为 — ✅ verified

```
closeResult:      ok
getAfterClose:    threw:closed        ← 连内存读都被拒绝
putAfterClose:    rejected:closed
updateAfterClose: rejected:closed
reopenResult:     ok
dataAfterReopen:  present
verdict:          lifecycle_safe
```

错误码统一为 `closed`，不在 `isRetryable` 白名单内，因此不会被误重试。适配器在这一层的表现是安全的，但注意：关闭后写入会被 Prototype 报成 `persistence_failed`，而不是更精确的"生命周期错误"——第一版接受。

### 14.5 P1 Clear / Compact 真实来源 — ⚠️ not_verified

两种来源都需要真实用户操作（清空会话 / 压缩上下文）才能触发，探针无法主动构造。

**归属策略已按契约实现并通过单测，但从未观测到真实的 `clear` / `compact` 事件。** 这是策略覆盖，不是运行时验证。

### 14.6 门禁汇总

| 门禁 | 结果 |
|---|---|
| P0-1 Resume 指针复用 | ✅ verified |
| P0-2 真实后端重试成功 | ✅ verified |
| P0-3 多 Task 并发 | ✅ verified |
| P1 Domain 关闭行为 | ✅ verified |
| P1 Clear/Compact 来源 | ⚠️ not_verified |

**三项 P0 全部通过。** Task Registry 的地基现在是：无论经历多少 turn、重启、并发和状态转换，任务身份都不会被错误归属——这一条已由实测支撑，而非推断。

---

## 15. 阶段 A — 入口接线（2026-12-01）

### 15.1 改了什么

`index.js` 三处最小改动：

1. 新增 `import { installTaskRegistry } from './src/task-registry/plugin.js'`
2. `inject` 增加 `storageDomain`
3. `apply` 末尾追加 Task Registry 初始化，**整体包在 try/catch 里**，且位于所有 Phase 0–2 逻辑之后

Phase 0–2 的逻辑一行未动。

### 15.2 验证结果

探针在同一 ctx 内调用真实 `apply`（不启用主插件配置）的结果：

| 验收项 | 证据 | 状态 |
|---|---|---|
| 原有 Phase 0–2 行为不变 | `combined-apply-ok`；48 项测试仍全绿 | ✅ |
| Task Registry 正常初始化 | `registry-loaded status=ok isolated=false` | ✅ |
| Storage Domain 正确打开 | `open()` 成功后 `load()` 返回 ok | ✅ |
| Storage Domain 正确关闭 | 卸载后重装未出现 `already-open` | ✅ |
| 异常初始化不破坏 Gate | 写入非法 JSON → `task_registry_open_failed` + `combined-apply-ok` | ✅ |
| 隔离不导致插件崩溃 | 写入结构非法记录 → `registry-loaded status=recovery_required isolated=true` + `combined-apply-ok` | ✅ |
| 隔离时拒绝写 | `task_close` → `closed=false reason=registry_isolated` | ✅ |
| 损坏文件不被覆盖 | 两种损坏场景下文件 SHA256 均未变化 | ✅ |

### 15.3 仍未验证

- **事件监听是否重复注册**：多轮 apply 未观察到异常，但没有断言级验证。真实重复注册的危害（`next()` 被调用多次）尚未构造。
- Phase 0–2 的 Gate 在**同时有 Task Registry 事件监听**时的真实行为（拦截、steer）：当前只验了初始化共存，没验运行期共存。

### 15.4 状态

主插件**仍然 disabled**。`plugin.js` 已接入入口但不运行。按契约，启用需要在阶段 B（真实会话验收）通过后单独申请。

---

## 16. B0 — Listener Registration Audit（2026-12-01）

证据：`D:\dsh-b0\evidence\b0.jsonl`、`b0c.jsonl`

### 16.1 方法

用计数代理包装 `ctx`，分别调用真实的 `apply`（Gate）和 `installTaskRegistry`（Registry），记录每一次 `ctx.on` / `ctx.tools.register` / `ctx.effect`。

### 16.2 结果

**Gate — 8 项，各注册 1 次**

```
session/disposed · session/event · fs/write-intent · fs/edit-intent
fs/delete-intent · tools/post-execute · agent/turn-stopping · tool:evidence_record
```

**Registry — 5 项，各注册 1 次**

```
agent/created · fs/write-intent · tools/post-execute · agent/turn-stopping · tool:task_close
```

**重复安装被显式拒绝**：

```
tool "task_close" is already registered
```

这比"静默重复注册"安全得多——如果将来因为 HMR 或重复 apply 触发二次安装，它会立即失败而不是悄悄叠加监听器。`index.js` 的调用点有 try/catch 兜住，所以失败会记录成 `task_registry_install_failed` 而不影响 Gate。

### 16.3 验收

| 验收项 | 结果 | 状态 |
|---|---|---|
| 每个监听器只注册一次 | 8 + 5 项全部为 1 | ✅ verified |
| 卸载后无残留 | 卸载后重装未撞 `already-open`，重复安装被拒绝 | ✅ 间接验证 |
| `ctx.effect()` disposer 执行 | Domain 正确关闭 | ✅ 间接验证 |
| `next()` 调用次数 | 未构造断言 | ⚠️ not_verified |

**关于 `next()`**：本轮没有验证"多个监听器各自 `await next()` 时，下游是否只被调用一次"。这需要在真实 turn 中挂两个 `fs/write-intent` 监听器并观测调用链——属于 B1 的运行时验证范围。

### 16.4 一个值得记的插曲

第一次审计时探针失败了，报 `cannot get property "fs" without inject`。原因是代理对象**无条件**读取了 `ctx.fs`，而 Registry 根本不需要 `fs`。

这类"代理/proxy 自身的耦合"和之前两次真实缺陷是同一类问题：**测试装置本身引入了真实代码不存在的假设**。记在这里，提醒以后写审计探针时，代理只暴露被测代码真正会访问的属性。

---

## 17. B0 补测 — waterfall 的 next() 语义（2026-12-01）

证据：`D:\dsh-next\evidence\next.jsonl`

### 17.1 问题

Gate 和 Registry 都监听 `fs/write-intent`，各自 `await next()`。下游的真实写入会执行几次？

### 17.2 方法

探针注册两组监听器（`fs/write-intent` A/B、`tools/post-execute` A/B），各 `await next()` 并记录进入/返回顺序，然后触发一次真实 `write`。

### 17.3 结果

```
write-intent-enter        A (1)
write-intent-enter        B (2)
write-intent-after-next   B (2)     ← 内层先返回
write-intent-after-next   A (1)     ← 外层后返回
文件内容正确，25 字节
```

post-execute 呈现相同结构（A 进入 → B 进入 → B 返回 → A 返回）。

### 17.4 结论

**Cordis 的 waterfall 是洋葱模型**：`next()` 推进到链的下一环，最内环才是真实操作，结果沿原路返回。

- 每个监听器只被调用一次
- **下游操作只执行一次**
- 不存在"两个监听器各触发一次写入"的重复执行

这补上了 B0 的 `next()` 缺口。

**范围限定**：这是探针的两个监听器，不是 Gate + Registry 的真实组合。语义已经证明，但真实组合的行为仍归 B1（需要启用）。

### 17.5 对实现的意义

`plugin.js` 和 `index.js` 各自 `await next()` 是安全的写法，不需要额外的去重逻辑。前提是**任何一方都不在 `next()` 之外自己执行写操作**——目前两边都只记录状态，符合要求。

---

## 10. 结论

**Task 的开始由插件自动判定（客观信号）；Task 的结束由模型请求、插件核实（双钥匙）。**

这不是妥协，是对两种不同证据强度的承认：
- 有客观信号的事（改动、resume），程序说了算
- 没有客观信号的事（任务是否完成），程序只能核实一致性，不能替代判断

**所以 Task Registry 不是"模型声明的数据库"**——模型无法单方面开关 Task；**也不是"自动判定器"**——插件不自作主张关闭任务。

它是一个**只能被双方同时同意才能推进的状态机**。
