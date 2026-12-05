# EF Baseline Capture Contract v0.3

日期：2026-12-03
状态：**契约草案，待独立审查（CR-01～CR-10）**
取代：`EF-BASELINE-CAPTURE-CONTRACT-v0.2.md`
范围：只负责**捕获与身份**。持久化移交 Registry，Verification 移交 Gate。

---

## 0. v0.3 修订清单

| 编号 | 修订 | 状态 |
|---|---|---|
| CR-01 | 文件句柄级一致性检查 | ✅ |
| CR-02 | pending association 完整生命周期 | ✅ |
| CR-03 | Snapshot / Mutation 双身份 | ✅ |
| CR-04 | 并发捕获协调与首次基线语义 | ✅ |
| CR-05 | 完整 SnapshotEnvelope Schema | ✅ |
| CR-06 | baseline_refs / MutationSet 移交定义 | ✅ |
| CR-07 | rename 双路径模型 | ✅ |
| CR-08 | consistency / status 状态组合 | ✅ |
| CR-09 | 渠道覆盖标记 | ✅ |
| CR-10 | 审计事件 Schema | ✅ |

---

## 1. 文件句柄级一致性（CR-01，P0）

### 问题

v0.2 的 stat-read-stat 仍可能得到混合内容：

```
读前半 → 外部修改 → 读后半 → stat 前后恰好一致
```

### 修订：句柄级捕获

```
1. open(path) → fd
2. fstat(fd) → before
3. read(fd, 全部内容) → buffer
4. sha256(buffer) → hash
5. fstat(fd) → after
6. 比较 before/after（size, mtime, inode 等）
7. 任一关键属性变化 → incomplete
```

**明确**：

| 情况 | 处理 |
|---|---|
| 路径被替换 | fd 仍指向旧文件；记录 `path_replaced` |
| 符号链接 | 默认不跟随（`lstat` + `open` 不解析），策略写入配置 |
| 读取期间删除/重命名 | fd 仍可读；记录 `deleted_during_capture` |

### `stable` 的定义（写死）

> **stable = 通过约定的文件句柄一致性检查。**
> **不代表获得了文件系统级原子快照。**

### 状态

```ts
capture_consistency: 'stable' | 'changed_during_capture' | 'unverified'
```

---

## 2. Association 生命周期（CR-02，P0）

### 状态机

```
pending
  ├── 收到 Task 解析事件 → bound
  ├── Task 生命周期结束仍未解析 → unknown
  └── 关联信息损坏 → unknown
```

```ts
type AssociationStatus = 'pending' | 'bound' | 'unknown'
```

### 约束

| 规则 | 说明 |
|---|---|
| **bound 后不得静默更换 Task** | 更换需显式迁移记录 |
| **unknown 不得通过后续猜测重新绑定** | 只能人工或显式恢复 |
| **不用超时判定** | 超时只证明等待久，不证明失效 |
| **结算触发** | Task 生命周期结束（closed / recovery_required） |

### pending 的绑定依据（v0.3.1 修订：查询式）

**Task Registry 没有可订阅的生命周期事件（已实测确认）。**

可用能力：

| 能力 | 位置 |
|---|---|
| `currentTask(sessionId)` | 随时查 |
| `inspect(sessionId)` | 查状态 |
| `agent/turn-stopping` | 每轮结束（宿主事件） |

**绑定策略：查询式 reconciliation，不是事件驱动。**

```
fs_intent
    ↓
currentTask(sessionId) 查询
    ├── 有 → 立即 bound
    └── 无 → pending
    ↓
agent/turn-stopping
    ↓
对 pending 快照再次查询
    ├── 有 → bound
    └── 仍无 → 保持 pending（记录 pendingSince）
    ↓
若 turn-stopping 时 currentTask 返回 null 且 session 曾有过 Task
    → 标记 unknown（Task 已结束且未再创建）
```

**约束**：

- 不得因为"下一次 fs_intent"就绑定到"下一次的 Task"
- 绑定必须基于查询结果，不是位置推断
- pending 保留 `pendingSince` 供审计

---

## 3. 双身份（CR-03，P0）

### 三个概念必须分开

| 标识 | 用途 | 生成时机 |
|---|---|---|
| **snapshot_id** | 单个快照的永久身份 | 捕获开始时生成 UUID |
| **mutation_id** | 单次文件操作的身份 | 操作开始时生成 UUID |
| **(task_id, normalized_path)** | **仅用于首次基线查找键** | 查询时 |

### 规则

- `snapshot_id` 用 UUID，**不用路径哈希**
- 同一文件在不同 Task / 时间 / 批次可产生多个快照
- 路径组合键只负责**查询与去重**，不承担身份
- **捕获失败也保留 snapshot_id**（审计关联）

### 为什么不用路径哈希

同一文件在不同 Task 中可以有不同基线（Task A 的 H1，Task B 的 H2）。路径哈希会冲突。

---

## 4. 并发捕获协调（CR-04，P0）

### 问题

```
Intent 1: 读旧文件
Intent 2: 读旧文件
Intent 2 先完成登记（获胜）
Intent 1 后完成（被拒）
```

**Registry 登记顺序 ≠ 文件实际修改顺序。**

### 修订

| 规则 | 说明 |
|---|---|
| 每次操作生成独立 `mutation_id` | 不共享 |
| 同 Task 同文件建立捕获协调 | 串行化登记 |
| **无法确认实际操作顺序** | 标记 `incomplete`，不假装首次基线 |
| 首次基线只是"登记最早的"，**不是"修改最早的"** | 文档必须写明 |

### 边界

> **原子登记保证 Registry 唯一性，不保证物理写入顺序。**

---

## 5. SnapshotEnvelope（CR-05，P0）

Registry 必须消费的完整结构：

```ts
interface SnapshotEnvelope {
  schema_version: number

  snapshot_id: string        // UUID
  mutation_id: string        // UUID

  task_id: string | null
  turn_id: string | null

  normalized_path: string
  operation: 'create' | 'modify' | 'delete' | 'rename' | 'unknown'

  state: 'present' | 'absent' | 'unreadable'
  sha256: string | null
  size: number | null
  mtime: number | null

  status: BaselineStatus
  capture_consistency: CaptureConsistency
  association: AssociationStatus

  capture_coverage: 'fs_service' | 'shell_unavailable' | 'unknown_channel'

  captured_at: string
  capture_source: 'fs_intent' | 'manual'
}

type BaselineStatus = 'captured' | 'unavailable' | 'incomplete' | 'unknown'
type CaptureConsistency = 'stable' | 'changed_during_capture' | 'unverified'
type AssociationStatus = 'pending' | 'bound' | 'unknown'
```

### 审计三态（CR-10）

| 事件 | 含义 |
|---|---|
| `snapshot-created` | **内存中**已构建 |
| `snapshot-persisted` | **磁盘确认**成功 |
| `snapshot-recovered` | 重启后从磁盘恢复 |

**不能把 `update()` 成功当作磁盘成功。**

---

## 6. consistency / status 组合（CR-08）

### 合法组合

| consistency | status | 允许 |
|---|---|---|
| `stable` | `captured` | ✅ |
| `stable` | `incomplete` | ✅（其他原因） |
| `changed_during_capture` | `incomplete` | ✅ |
| `unverified` | `incomplete` | ✅ |
| `changed_during_capture` | `captured` | ❌ |
| `unverified` | `captured` | ❌ |
| `stable` | `unavailable` | ❌ 不建议 |

### unavailable vs unknown

| 状态 | 含义 |
|---|---|
| `unavailable` | **明确知道**无法捕获（如 Shell 事后） |
| `unknown` | **无法确认记录本身**（数据损坏、状态丢失） |

---

## 7. rename 双路径（CR-07）

```ts
interface RenameOperation {
  old_path: string
  new_path: string
}
```

**规则**：

- 两个路径**分别捕获**
- 任一端无法捕获 → 整个 rename `incomplete`
- 无真实事件 → `operation: 'unknown'`

---

## 8. 渠道覆盖（CR-09）

```ts
capture_coverage: 'fs_service' | 'shell_unavailable' | 'unknown_channel'
```

**铁律**：

> **没有捕获记录 ≠ 没有文件修改。**

下游 Gate 不得把"无捕获"当作"无修改"。

---

## 9. 移交定义（CR-06）

### 给 Registry

```ts
interface SnapshotEnvelope { ... }  // §5
```

外加：

- `snapshot-created` / `snapshot-persisted` / `snapshot-recovered` 事件
- 孤立记录检测要求（`snapshot_id` 有但索引无）

### 给 Gate

```ts
interface BaselineReference {
  snapshot_id: string
  mutation_ids: string[]
}
```

**规则**：

- Verification 必须引用**明确的 MutationSet**，不是"Task 下所有 Snapshot"
- 否则旧验证仍可被新修改借用

```ts
interface MutationSet {
  task_id: string
  mutation_ids: string[]
  snapshot_ids: string[]
}
```

---

## 10. 上游契约修正

| 文档 | 修正 |
|---|---|
| `INTEGRATION-CONTRACT.md` §4 | "优先用 workspaceChanges" 已被 §10.3 实测证伪，标注修正 |
| `INTEGRATION-CONTRACT.md` §11 | Gate 自行收集信号（已确认） |

---

## 11. 对抗性测试（扩展）

| # | 场景 | 预期 |
|---|---|---|
| T10 | 读取期间外部修改 | `changed_during_capture` |
| T11 | 同 Task 同路径双 intent | 只一个首次基线 |
| T12 | 不同 Task 同文件 | 基线独立 |
| T14 | Task 未创建 | `pending` |
| T17 | mtime 不变但内容变 | 哈希为准 |
| T18 | 大小写/符号链接 | 不错误合并 |
| T19 | 先删后建 | 两个转换都记录 |
| T21 | stat 前后 size 同 mtime 变 | `changed_during_capture` |
| T22 | 读取权限不足 | `unverified` |
| **T23** | 文件句柄读取期间替换 | `path_replaced` |
| **T24** | pending 后 Task 永不创建 | `unknown`（Task 结束时） |
| **T25** | 两个 pending 绑同一 Task | 二次唯一性检查，冲突不静默覆盖 |
| **T26** | rename 一端不可捕获 | 整体 `incomplete` |

---

## 12. 剩余未决

| # | 问题 |
|---|---|
| 1 | 宿主是否提供 `fstat` 等价能力 |
| 2 | 符号链接策略（默认不跟随是否合理） |
| 3 | Task Registry 是否提供生命周期事件 |
| 4 | 存储容量与清理 |

---

## 13. 冻结条件

**v0.3 审查通过后，Capture Contract 冻结。**

**冻结后进入 Registry 实现 + 真实烟测**，不再继续纸面循环。
