# EG-3 Turn 隔离烟测报告

日期：2026-12-04
环境：`D:\dsh-test-home`（隔离）
代码：`a9a9603`
状态：**通过**

---

## 1. 运行时结果

```
证据链（三阶段）

第 1 次尝试（9ef9d52）
  decision       : pass_degraded
  evidence.state : inconsistent
  legacyExcluded : 10
  in-scope       : 1   ref=NULL  sha=null
  → 新建文件无 hash → 被判定为"无基线"

第 2 次尝试（a9a9603，ref 改为 registry key）
  decision       : pass_degraded（原有 textDegrade 导致，非证据）
  evidence.state : consistent      ✅
  legacyExcluded : 10              ✅
  in-scope       : 1   ref=KEY:962d286a...  sha=null(create)  ✅
  inconsistencies: 0               ✅
```

---

## 2. 三项验收

| # | 检查 | 预期 | 实际 |
|---|---|---|---|
| 1 | `evidenceReport.state` | `consistent` | ✅ |
| 2 | `legacyExcluded` | 10 | ✅ |
| 3 | 当前 mutation 关联当前 Turn | turn=17 | ✅ |
| 4 | Baseline 指向真实存储记录 | KEY 存在 | ✅ |
| 5 | Gate 不因历史脏记录降级 | 证据状态一致 | ✅ |

**`pass_degraded` 来自 `textDegrade: true` + `evidence.unverified=4`，是原有 Gate 行为，与证据链无关。**

---

## 3. 本轮暴露的模式

**三次同型错误**：

| 轮次 | 错误 | 根因 |
|---|---|---|
| M-G3 | `baseline_ref` 指向 registry 从未存储的 hash | 用 hash 当引用 |
| MQ-4 | `baseline_ref` 为 null（异步竞态） | 用 hash 当引用 |
| EG-3 | `baseline_ref` 为 null（新建文件无 hash） | 用 hash 当引用 |

**契约一直写的是 `BaselineReference { snapshot_id }`，我三次都用了 hash。**

**根因**：把"内容指纹"和"实体身份"混为一谈。

**修复**：`baseline_ref` = registry key（`task|path`），hash 单独放 `baseline_sha`。

---

## 4. 一个诚实的边界

**这次验证的是**：

> 历史记录（无 turn_id）不参与当前决策。

**没有验证**：

| 项 | 状态 |
|---|---|
| 跨 Turn 真实隔离（Turn 1 坏 / Turn 2 好） | ❌ 旧记录无 turn_id，无法构造 |
| 两 Turn 都带 turn_id 的对照 | ❌ 未做 |
| 异步丢失（mutation 未落盘） | ❌ 只有单元测试 |

**"Turn 隔离"的完整证明需要两个都带 turn_id 的 Turn，且一个坏一个好。这轮做不到，因为历史数据没有 turn_id。**

---

## 5. 当前阶段

| 阶段 | 状态 |
|---|---|
| Capture | ✅ |
| Baseline Registry | ✅ |
| Mutation Registry | ✅ |
| Mutation Query | ✅ |
| Evidence Resolver | ✅ |
| **Turn 作用域** | ✅ 历史排除生效 |
| **跨 Turn 隔离** | ⚠️ 单元测试覆盖，真实未验证 |
| Gate 决策接入 | ✅ |
