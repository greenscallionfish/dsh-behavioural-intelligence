# Task Registry 生命周期能力审查

日期：2026-12-03
状态：**只读审查，未修改代码**
目的：确认 Capture v0.3 CR-02 的 pending 结算依赖是否真实存在

---

## 1. 四个问题的答案

### Q1 Task 创建事件（可订阅）

**答：没有。**

`service.js:203-211` 导出的 API：

```js
{
  load,
  resolveTask,
  closeTask,
  currentTask,
  inspect,
  get isolation() { ... },
  get loaded() { ... },
}
```

**没有 `onTaskCreated` / `onTaskResolved` / 任何事件订阅。**

`resolveTask` 的返回值有 `created: true/false`，但**只有调用方知道**，其他模块收不到通知。

### Q2 Task 关闭事件

**答：没有。**

`closeTask(sessionId)` 是**主动调用**，不广播。

### Q3 持久化恢复

**答：有。**

| 能力 | 位置 |
|---|---|
| `load()` | `service.js` |
| `validateRegistry(records)` | `recovery.js` |
| `isolationDecision(verdict)` | `recovery.js` |

**恢复原则**：结构损坏 → 整个 registry 隔离（`recovery_required`），不做逐条恢复（"which task owns this evidence" 不可猜）。

### Q4 替代机制

**答：有，两层。**

| 机制 | 位置 | 用途 |
|---|---|---|
| **查询** | `currentTask(sessionId)` / `inspect(sessionId)` | 随时查当前 Task |
| **宿主事件** | `agent/turn-stopping`（`plugin.js:126`） | 每轮结束可做 reconciliation |

---

## 2. 关键判断

按判定标准：

| 能力 | 结论 |
|---|---|
| 可靠生命周期事件 | ❌ |
| 可靠查询接口 | ✅ |
| **采用** | **查询式 reconciliation** |

### 可行的结算路径

```
fs_intent
    ↓
actor 有 session（recordFsIntent 已确认）
    ↓
currentTask(sessionId) → 有则立即绑定
                       → 无则 pending
    ↓
agent/turn-stopping（每轮结束）
    ↓
reconcile：pending 快照尝试 currentTask 查询
    ↓
仍无 → 保持 pending
```

**结论：CR-02 可实现，但必须从"事件驱动"改为"查询式"，并明确结算点是 `agent/turn-stopping`，不是 Task 生命周期事件。**

---

## 3. 需要修订的 v0.3 内容

| 项 | v0.3 写法 | 修订 |
|---|---|---|
| CR-02 绑定依据 | "收到 Task 解析事件" | **改为查询式** |
| CR-02 结算触发 | "Task 生命周期结束" | **改为 `agent/turn-stopping` 或显式 reconcile** |
| 接口需求 | `onTaskResolved(taskId)` | **删除（不存在）** |
| 接口现状 | 未写 | **写明：无订阅，只有 `currentTask` / `inspect`** |

---

## 4. 永久 pending 的处理

**如果文件不再修改，pending 永远 pending。**

| 选项 | 说明 |
|---|---|
| A. 保持 pending | 不猜测，但证据不参与 Gate |
| B. turn-stopping 时标记 `unknown` | 更激进，但会误伤"下轮才改"的情况 |
| **C. 保持 pending + 记录 `pendingSince`** | 审计可见，不自动变 unknown |

**建议 C**：pending 不自动结算成 unknown，除非 Task 明确关闭（`closeTask` 被调用后）。

**但 closeTask 也没有广播**——需要 Capture 自己检查。

**可行方案**：turn-stopping 时查 `currentTask`，若返回 `null` 且该 session 之前有 pending，标记 `unknown`。

---

## 5. 结论

| 问题 | 答案 |
|---|---|
| 事件订阅 | ❌ 无 |
| 查询接口 | ✅ 有 |
| 重启恢复 | ✅ 有 |
| **CR-02 可实现** | ✅ **查询式** |

**v0.3 需要修订 CR-02（从事件改为查询），其余可冻结。**
