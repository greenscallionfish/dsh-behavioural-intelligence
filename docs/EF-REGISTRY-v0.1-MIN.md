# EF-Registry v0.1（最小契约）

日期：2026-12-03
状态：**最小契约，直接进入实现**
上游：Capture Contract v0.3（冻结）

---

## 1. Snapshot 持久化

### 输入

```ts
SnapshotEnvelope  // Capture v0.3 §5 原样消费
```

### 输出

| 结果 | 含义 |
|---|---|
| `persisted` | 磁盘确认成功 |
| `rejected` | 唯一性冲突（已存在同 task+path 首次基线） |
| `failed` | 写入失败 |

### 存储

```
storageDomain: baseline_registry
{
  snapshots: { [snapshot_id]: SnapshotEnvelope },
  index: { "${task_id}|${normalized_path}": snapshot_id }
}
```

**约束**：`snapshot-created`（内存）与 `snapshot-persisted`（磁盘）分离。

---

## 2. Task Association

### 输入

```ts
{ snapshot_id, session_id }
```

### 处理

```
currentTask(sessionId)
  ├── 有 → bound（写 task_id）
  └── 无 → pending（写 pendingSince）
```

### 失败

| 情况 | 结果 |
|---|---|
| Task 不存在 | `pending` |
| 绑定冲突（已有其他 Task） | `rejected`，不覆盖 |

---

## 3. Mutation Registry

```ts
interface MutationRecord {
  mutation_id: string
  snapshot_id: string
  task_id: string | null
  turn_id: string | null
  operation: 'create' | 'modify' | 'delete' | 'rename' | 'unknown'
  path: string
  observed_at: string
}
```

**约束**：

- 每个 mutation 独立 `mutation_id`（UUID）
- 同 Task 同文件多次修改 → 多条 MutationRecord
- 首次基线索引只存**第一条**，不覆盖

---

## 4. 重启恢复与完整性

| 检查 | 处理 |
|---|---|
| 索引指向不存在的 snapshot | `orphan-index`，隔离该索引项 |
| snapshot 存在但索引无 | `orphan-snapshot`，保留，可重建索引 |
| 记录结构损坏 | 整个 registry `recovery_required`（与 Task Registry 一致） |

**恢复原则**：不逐条修复损坏记录（避免"哪条证据属于谁"变成猜测）。

---

## 5. 失败行为

| 情况 | Registry 行为 | 下游可见 |
|---|---|---|
| 磁盘写失败 | 重试（有界） | `failed` |
| 冲突 | 不覆盖 | `rejected` |
| 损坏 | 隔离 | `recovery_required` |

**不做的**：不把 `update()` 成功当磁盘成功。
