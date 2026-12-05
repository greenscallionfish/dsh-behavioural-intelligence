# EG-1 Evidence Resolver 烟测报告

日期：2026-12-03
环境：`D:\dsh-test-home`（隔离）
代码：`60c4b01`
状态：**通过（只读收集，决策未接入）**

---

## 1. 运行时结果

gate 日志新增字段：

```json
{
  "decision": "pass_degraded",
  "turn": 15,
  "evidenceReport": {
    "state": "inconsistent",
    "reason": null,
    "coverage": "unproven",
    "mutations": 10,
    "inconsistencies": 3
  }
}
```

### 三条不一致

| mutation_id | reason |
|---|---|
| `6d414d88` | `baseline-hash-mismatch` |
| `e70a8c8e` | `no-baseline-ref` |
| `c3f5f662` | `no-baseline-ref` |

---

## 2. 这三条是什么

**全部是修复前产生的历史记录：**

| 记录 | 产生时间 | 原因 |
|---|---|---|
| `6d414d88` | 16:02:18 | `baseline_ref` 指向"改前 hash"，而存储的是首次基线 |
| `e70a8c8e` | 16:24 | `register` 未 await，`get` 返回 null |
| `c3f5f662` | 16:25 | 同上 |

**修复后（`ref=d2547c59…` / `baacac25…`）的新记录都一致。**

---

## 3. 这说明什么

### 正确的部分

**Resolver 发现了真实的不一致，不是伪造的。**

- 它能读真实 registry
- 它能对比 hash
- 它能识别缺失的 ref

### 一个必须说明的边界

**这个 `inconsistent` 结果来自历史脏数据，不是当前代码的缺陷。**

**如果清理历史数据，结果会变成 `consistent`。**

**但清理不是正确的事**——这些记录真实发生过，删掉反而是掩盖。

---

## 4. 决策未接入

**这一版只收集，不判断。**

```
decision: pass_degraded   ← 仍然由原有逻辑决定
evidenceReport: ...       ← 只记录
```

**用户的原话**："不要为了 EF 引入一套与原 Gate 平行、互不兼容的决策系统。"

**所以下一步需要决定：**

| 选项 | 说明 |
|---|---|
| A. 保持只读 | 继续收集，不阻断 |
| B. inconsistent → 降级标记 | 影响 decision 但不断定 |
| C. inconsistent → 阻断 | 严格但会误伤历史数据 |

---

## 5. 结论

**EG-1 通过**（证据收集器能在真实运行时工作）。

**未完成**：

| 项 | 状态 |
|---|---|
| EG-05 验证失败阻断 | ⚠️ 已有 `block_verify_failed`，未与 evidence 联动 |
| 决策接入 | ❌ 未做 |
| 历史脏数据处理 | ❌ 未决定策略 |

---

## 6. 当前阶段

| 阶段 | 状态 |
|---|---|
| Capture | ✅ |
| Baseline Registry | ✅ |
| Mutation Registry | ✅ |
| Mutation Query | ✅ |
| **Evidence Resolver** | ✅ 只读接入 |
| Gate 决策 | ⏳ 待定策略 |
