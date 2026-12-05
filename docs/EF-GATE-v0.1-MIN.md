# EF-Gate v0.1（最小契约）

日期：2026-12-03
状态：**最小契约，直接进入实现**
上游：Capture v0.3 / Registry v0.1

---

## 1. MutationSet 接收

```ts
interface MutationSet {
  task_id: string
  mutation_ids: string[]
  snapshot_ids: string[]
}
```

**来源**：Registry 按 Task 聚合。

**约束**：Verification 必须引用 MutationSet，不是"Task 下所有 snapshot"。

---

## 2. Verification 引用

```ts
interface BaselineReference {
  snapshot_id: string
  mutation_ids: string[]
}

interface VerificationRef {
  verification_id: string
  task_id: string
  turn_id: string
  baseline_refs: BaselineReference[]
  affected_paths: string[]
  created_at: string
}
```

**校验**：

| 检查 | 不通过时 |
|---|---|
| 引用存在 | 拒绝关联 |
| 同 Task | 拒绝 |
| 时间在修改之后 | 拒绝 |

---

## 3. Evidence Coverage（三层）

| 层 | 能证明 | Gate |
|---|---|---|
| L1 身份 | 验证属于当前 Task | 可检查 |
| L2 执行 | 验证在修改之后 | 可检查 |
| **L3 范围** | **测试覆盖哪些文件** | **不自动判断** |

**铁律**：路径交集 ≠ 测试覆盖。

**L3 只记录模型声明，不生成结论。**

---

## 4. Gate 状态转换

| baseline 状态 | Gate 行为 |
|---|---|
| `captured` | 正常检查 |
| `unavailable` | 放行 + 标记 |
| `incomplete` | 放行 + 标记 |
| `unknown` | **不宣称基线已确认** |
| `corrupt` | 不通过完整性检查 |

### 关键

> **基线降级不改变原有阻断条件。**

| 原有条件 | 仍然生效 |
|---|---|
| 无验证 | `block_no_verify` |
| 验证失败 | `block_verify_failed` |
| 虚假成功 | 阻止 |

### 决策顺序

```
1. 原有：hasWrite / verified / failedVerification / evidence
2. 若 base 判定为 block → 直接 block
3. 再有基线降级 → 附加标记，不改变结论
```

**unknown 不自动 pass，也不自动 block——由原有条件决定。**

---

## 5. 失败行为

| 情况 | 结果 |
|---|---|
| 引用不存在 | `rejected` |
| 跨 Task 引用 | `rejected` |
| 时间倒置 | `rejected` |
| 基线 unknown | 标记，不改变原判定 |

---

## 6. 审计

| 事件 | 内容 |
|---|---|
| `evidence-associated` | verification_id, mutation_ids |
| `evidence-rejected` | reason |
| `gate-decision` | 复用现有 gate 日志 |

**新增字段**：`baseline_status`、`evidence_coverage`、`degraded`。
