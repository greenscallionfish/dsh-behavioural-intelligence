# EF Baseline Capture — Design v0.1

日期：2026-12-03
状态：**设计草案，待对抗性审查**
前置决策：BD-01 / BD-02 / BD-03 已冻结

---

## 能力标记约定

| 标记 | 含义 |
|---|---|
| 🟢 **实测** | 已有运行证据 |
| 🟡 **可实现** | 设计上可完成，未实现 |
| 🔴 **待验证** | 依赖未确认的宿主能力 |

---

## 1. Scope & Non-Goals

### Scope

- 记录文件修改**前**的状态（hash + metadata）
- 支持 Task 归属
- 持久化与重启恢复
- 与 Gate 的降级集成

### Non-Goals

| 不做 | 原因 |
|---|---|
| 保存完整文件内容 | 只存 hash/size/mtime |
| 判断测试覆盖范围 | L3 属于 Claim Integrity |
| 保证 Shell 基线 | 🔴 当前不可靠 |
| 跨工作目录全量监控 | 宿主能力未确认 |

---

## 2. Baseline Data Model

```ts
type BaselineStatus =
  | 'captured'      // 成功捕获
  | 'unavailable'   // 无法取得可信前状态
  | 'incomplete'    // 部分目标未捕获
  | 'unknown'       // 记录损坏或无法判定

interface FileSnapshot {
  snapshot_id: string
  task_id: string | null
  turn_id: string | null

  path: string

  state: 'present' | 'absent' | 'unreadable'

  sha256: string | null
  size: number | null
  mtime: number | null

  captured_at: string
  capture_source: 'fs_intent' | 'post_execute' | 'manual'
  status: BaselineStatus
}
```

### 关键约束

- `state: 'absent'` 是**合法基线**（新建文件）
- `sha256` 仅在 `state: 'present'` 且可读时非空
- **首次基线不覆盖**

---

## 3. Snapshot Capture Lifecycle

```
fs/write-intent
      ↓
读取当前文件
      ↓
计算 sha256 + size + mtime
      ↓
写入 FileSnapshot
      ↓
文件真正写入（事件 next()）
```

**关键**：捕获在 `next()` **之前**完成。🟡 可实现（事件在写入前触发，已由 `recordFsIntent` 的 `await next()` 位置确认）。

---

## 4. fs Intent Integration

| 事件 | 时机 | 可捕获 | 标记 |
|---|---|---|---|
| `fs/write-intent` | 写入前 | ✅ | 🟢 已验证事件存在 |
| `fs/edit-intent` | 编辑前 | ✅ | 🟢 |
| `fs/delete-intent` | 删除前 | ✅（state=present） | 🟢 |
| `fs/write-complete` | 写入后 | 可记录终态 | 🔴 是否提供未确认 |

### 实现要点

现有 `recordFsIntent` 已 `await next()` 后再记录（**时序正确**，但当前只记路径）。

**改造点**：在 `next()` **之前**读取文件并快照。

---

## 5. Shell Mutation Handling

### 当前（BD-01）

| 情况 | 基线 |
|---|---|
| 只有 post-execute | `unavailable` |
| 能识别路径但无前快照 | `unavailable` |
| 无法解析路径 | 记录检测信号 + 未知范围 |

**不做**：从 post-execute 读取文件当基线。

### 未来（待验证）

```
Shell pre-execute（🔴 宿主是否提供未确认）
      ↓
解析命令目标路径（🔴 静态分析不可靠）
      ↓
尝试快照
```

**约束**：解析出路径 ≠ 取得基线。

---

## 6. File Operation Coverage

| 操作 | 记录方式 |
|---|---|
| 创建 | `state: 'absent'` 基线 → 写入后 `present` |
| 修改 | `present` 基线 → 终态 |
| 删除 | `present` 基线 → `absent` |
| 重命名 | 旧路径 `absent` + 新路径 `present` |
| 重复修改 | 保留**首次**基线，记录多次 mutation |

### 重命名

🔴 **宿主是否提供 rename 事件未确认**。若无，只能看到 `delete + create`，`baseline_incomplete`。

---

## 7. Task Association

```
fs_intent 触发
      ↓
查询当前 Task（Task Registry）
      ↓
有 → task_id = 当前
无 → task_id = null（不猜）
```

**复用**：`installTaskRegistry` 已有 `currentTask()`。

**约束**：`task_id: null` 的基线**不参与 Gate 判断**。

---

## 8. Persistence & Recovery（BD-02）

| 项 | 决策 |
|---|---|
| 存储 | DSH `storageDomain`（与 Task Registry 一致） |
| 原子性 | `update()` RMW |
| 生命周期 | 随 Task |
| 重启恢复 | 必须支持 🟡 |
| Task 关闭 | 转只读 |
| 清理 | 后续设计 |

### 存储结构

```
storageDomain: baseline_registry
{
  tasks: {
    "T001": { snapshots: [FileSnapshot...] },
    ...
  }
}
```

---

## 9. Failure & Degradation（BD-03）

| 情况 | 状态 | Gate |
|---|---|---|
| `captured` | 正常 | 正常检查 |
| `unavailable` | 降级 | **放行基线检查，标记降级** |
| `incomplete` | 降级 | 放行，标记 |
| `unknown` | 未知 | 标记，不伪造成功 |
| 记录损坏 | `unknown` | 不通过 |

### 关键

> **基线失败 ≠ 验证失败。**

基线降级不绕过 `block_no_verify` / `block_verify_failed`。

---

## 10. Gate Integration

```
Gate 检查顺序：
1. 原有：hasWrite / verified / failedVerification / evidence
2. 新增：baselineStatus
   ├── captured    → 继续
   ├── unavailable → 放行 + 标记
   ├── incomplete  → 放行 + 标记
   └── unknown     → 标记 unknown
3. 基线降级不改变原有阻断条件
```

---

## 11. Observability & Audit

| 事件 | 内容 |
|---|---|
| `baseline-captured` | snapshot_id, path, status |
| `baseline-degraded` | reason, channel |
| `baseline-corrupt` | task_id, error |

**日志必须可复核**（与 `gate.jsonl` 同风格）。

---

## 12. Adversarial Test Requirements

| # | 测试 | 预期 |
|---|---|---|
| T1 | 修改前快照 | sha256 = 修改前内容 |
| T2 | 新建文件 | `state: 'absent'` |
| T3 | 删除文件 | 基线 `present`，终态 `absent` |
| T4 | 重复修改 | 首次基线不被覆盖 |
| T5 | Shell 写入 | `unavailable`，不冒充 |
| T6 | Task 归属 | task_id 正确 |
| T7 | 重启恢复 | 基线仍可读 |
| T8 | 记录损坏 | `unknown`，不通过 |
| T9 | 基线降级不绕过验证 | 无验证仍 block |

---

## 13. 能力状态总表

| 能力 | 状态 |
|---|---|
| fs intent 事件存在 | 🟢 实测 |
| fs intent 早于写入 | 🟢 实测（`await next()` 位置） |
| 读取文件 + 计算 sha256 | 🟡 可实现 |
| 快照持久化 | 🟡 可实现（storageDomain） |
| 重启恢复 | 🟡 可实现 |
| Shell pre-execute | 🔴 宿主未确认 |
| rename 事件 | 🔴 未确认 |
| 工作目录外监控 | 🔴 未确认 |

---

## 14. 未决问题

| # | 问题 |
|---|---|
| 1 | `fs/write-complete` 事件是否存在 |
| 2 | rename 是否可识别 |
| 3 | storageDomain 是否有容量限制 |
| 4 | 快照清理策略 |
| 5 | 并发写入同一文件时快照顺序 |
