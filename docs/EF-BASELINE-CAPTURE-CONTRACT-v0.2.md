# EF Baseline Capture Contract v0.2

日期：2026-12-03
状态：**契约草案，待独立审查**
取代：`EF-BASELINE-CAPTURE-DESIGN-v0.1.md`
范围：只负责**捕获**。持久化移交 Registry，Verification 移交 Gate。

---

## 0. 以 v0.1 审查结论为前提

v0.1 收到 6 个 P0、4 个 P1。本文档处理与**捕获**直接相关的项：

| 审查项 | 本契约处理 | 移交 |
|---|---|---|
| BR-01 捕获一致性 | ✅ 本文档 | — |
| BR-02 渠道边界 | ✅ 本文档 | — |
| BR-03 Task 时序 | ✅ 本文档（接口） | Task Registry |
| BR-04 文件操作 | ✅ 本文档 | — |
| BR-05 持久化恢复 | ❌ | **EF-Registry v0.1** |
| BR-06 Verification 关联 | ❌ | **EF-Gate v0.2** |
| BR-07 并发竞态 | ✅ 本文档（登记原子性） | Registry 存储 |
| BR-08 Gate 降级 | ❌ | **EF-Gate v0.2** |

---

## 1. 捕获一致性（BR-01 修订，P0）

### 问题

**读取发生在写入前 ≠ 读取期间文件没变。**

```
stat_before
    ↓
read file + SHA-256
    ↓
（外部进程此时修改）
    ↓
stat_after
```

若 stat 期间 size/mtime 变化，快照可能对应不稳定的内容。

### 修订

```ts
interface FileSnapshot {
  ...
  capture_consistency: 'stable' | 'changed_during_capture' | 'unverified'
}
```

**规则**：

| 情况 | consistency | status |
|---|---|---|
| stat 前后一致 | `stable` | `captured` |
| stat 前后不一致 | `changed_during_capture` | `incomplete` |
| 无法 stat（权限等） | `unverified` | **不得标记 `captured`** |

**约束**：`capture_consistency !== 'stable'` 时，`status` 不得为 `captured`。

### 已知局限（写死）

- mtime 精度可能不足
- 外部进程用相同 size + 相同 mtime 替换文件可绕过
- 符号链接目标变化不在此检查范围

**这是降低风险，不是绝对保证。**

---

## 2. 渠道边界（BR-02）

| 渠道 | 基线能力 | 标记 |
|---|---|---|
| `fs/write-intent` | 修改前快照 | 🟢 |
| `fs/edit-intent` | 修改前快照 | 🟢 |
| `fs/delete-intent` | 删除前快照 | 🟢 |
| Shell post-execute | **不可捕获** | 🔴 |
| Shell pre-execute | 待验证 | 🔴 |
| 工作目录外 | 未确认 | 🔴 |

**铁律**：不从 post-execute 读取文件当基线。

### 上游契约冲突说明

`INTEGRATION-CONTRACT.md` §4 说"优先用 workspaceChanges"，但 §10.3 实测证伪（`changeSeqsSeen = []`）、§11 要求 Gate 自行收集。

**本契约立场**：

| 系统 | 权威范围 |
|---|---|
| fs intent | 经 fs 服务的修改前状态 |
| Baseline Registry | 成功捕获的快照 |
| Gate 事件流 | 检测到的修改信号 |
| workspaceChanges | 仅辅助摘要 |

**Baseline Registry 是原始状态记录，不是全工作区监控器。**

---

## 3. Task 时序（BR-03 修订，P0）

### 问题

```
fs_intent
    ↓ 查 Task Registry
    ↓ Task 尚未创建（首次写入）
task_id = null
    ↓
Task Registry 随后创建
```

**基线无法参与 Gate。**

### 修订：pending association

```
Task Resolution（先）
    ↓
Baseline Capture
    ↓
File Mutation
```

**若顺序无法保证**：

| 情况 | 处理 |
|---|---|
| Task 已存在 | `task_id` 立即绑定 |
| Task 未解析 | `task_id: null` + `association: 'pending'` |
| Task 后创建 | **显式关联**（不是猜测） |
| 始终无法确认 | `association: 'unknown'` |

**约束**：

- `association !== 'bound'` 的基线**不参与 Gate**
- 不自动把 pending 快照归给"看起来最可能"的 Task

### 需要 Task Registry 提供的接口

```ts
// 查询（已存在）
currentTask(): { taskId } | null

// 订阅（新增需求）
onTaskResolved(taskId): void
```

**若宿主不提供订阅**，则 pending 快照的关联只能在**下一次 fs_intent 时**补绑。

---

## 4. 首次基线原子性（BR-07 修订，P0）

### 问题

```
if (!hasBaseline(task, path)) {
  await saveBaseline(...)   // check-then-write 竞态
}
```

**两个并发 intent 都可能认为自己是首次。**

### 修订

```
构建 snapshot candidate
    ↓
原子检查 (task_id, normalized_path) 是否已有基线
    ↓
不存在 → 登记
存在  → 返回既有基线（不覆盖）
```

**要求**：检查与登记必须在**同一个原子 `update()`** 内。

### 边界

**原子登记只保证 Registry 内唯一，不保证两次实际写入的顺序。**

**文件内容层面的并发变化由 `capture_consistency` 记录，不由登记保证。**

---

## 5. 文件操作语义（BR-04 修订）

### rename 修正

v0.1 写"旧 absent + 新 present"——**那是重命名后的状态，不是基线。**

正确：

```
重命名前：
  old_path = present (H1)
  new_path = absent

重命名后：
  old_path = absent
  new_path = present (H1)
```

### operation 字段

```ts
operation: 'create' | 'modify' | 'delete' | 'rename' | 'unknown'
```

**规则**：

- rename 必须有**真实事件**或可靠操作证据
- 只有"旧路径消失 + 新路径出现"**不足以**认定 rename
- 无证据 → `operation: 'unknown'` + 两个路径分别记录

### 重复修改

| 情况 | 处理 |
|---|---|
| 同 Task 同文件多次 | 保留首次基线，记录多次 mutation |
| 不同 Task 同文件 | **各自独立基线**（不能继承） |
| 前次修改未完成又 intent | 记 `status: 'incomplete'`，不覆盖 |

---

## 6. 文件身份（BR-04 P1 + T18）

```
normalized_path = 规范化后路径
```

**规范化规则**：

| 情况 | 处理 |
|---|---|
| Windows 大小写 | 统一小写 |
| 符号链接 | 记录链接本身，不解析目标（或明确解析策略） |
| 相对路径 | 解析为绝对路径 |

**唯一性键**：`(task_id, normalized_path)`

---

## 7. 对抗性测试要求（T10–T20 中与捕获相关）

| # | 场景 | 预期 |
|---|---|---|
| T10 | 读取期间外部修改 | `changed_during_capture` → `incomplete` |
| T11 | 同 Task 同路径双 intent | **只一个首次基线** |
| T12 | 不同 Task 同文件 | 基线独立 |
| T14 | Task 未创建时 fs intent | `pending`，不错误归属 |
| T17 | mtime 不变但内容变 | **以哈希为准**，检测到变化 |
| T18 | 大小写/符号链接 | 不错误合并 |
| T19 | 先删后建 | 两个状态转换都记录 |
| **T21（新增）** | stat 前后 size 相同但 mtime 变 | `changed_during_capture` |
| **T22（新增）** | 读取权限不足 | `unverified`，不得 `captured` |

---

## 8. 移交清单

| 内容 | 移交对象 |
|---|---|
| Snapshot 存储结构 | **EF-Registry v0.1** |
| 持久化确认 / 孤立记录 | **EF-Registry v0.1** |
| 重启恢复 | **EF-Registry v0.1** |
| Verification 引用（baseline_refs） | **EF-Gate v0.2** |
| MutationSet | **EF-Gate v0.2** |
| Gate 状态机（unknown/corrupt） | **EF-Gate v0.2** |
| 审计事件 | **EF-Gate v0.2** |

---

## 9. v0.2 处理的 P0 清单

| P0 | 状态 |
|---|---|
| 捕获一致性 | ✅ §1 |
| Task 时序 | ✅ §3（接口定义） |
| 首次基线原子性 | ✅ §4 |
| 持久化恢复 | ❌ 移交 Registry |
| Verification 接口 | ❌ 移交 Gate |
| Gate 状态机 | ❌ 移交 Gate |

**本文档只解决 3/6 个 P0。**

**其余 3 个必须在 Registry 和 Gate 契约中解决，不能跳过。**
