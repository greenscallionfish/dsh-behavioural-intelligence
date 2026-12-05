# EF Contract §9 接口审查

日期：2026-12-03
审查对象：`EF-CONTRACT-v1.0.md` §9 + 相关章节
方法：核对 ED 实际实现，不靠名称推断

---

## 1. 核实：ED 到底记录了什么

读 `index.js:255-274` 的 `recordFsIntent`：

```js
state.paths.add(resolved)
state.sources.add(kind)
log({ ev: 'fs_intent', kind, path: resolved, attributed, actorHadAgent })
```

**只记录：路径、来源（write/edit/delete）、归属。**

**不记录：文件内容、哈希、mtime、大小、版本。**

### 结论

| 能力 | 实际 |
|---|---|
| 知道"某文件要改" | ✅ |
| 知道"改之前是什么" | ❌ **完全没有** |
| 知道"改之后是什么" | ❌ |
| 能对比前后 | ❌ |

**EF-2c「基线建立与状态记录」在当前 ED 中不存在。**

---

## 2. 八项审查清单逐条回答

### Q1 BI 的工程行动意图如何表达

**答：没有接口。**

BI 是提示词插件（`systemPrompt.section`）。它能"说"，不能"调用"。

**BI 无法向 ED 发送结构化请求。**

### Q2 ED 如何自动识别需要建立基线的修改

**答：能识别修改，不能建立基线。**

| 信号 | 覆盖 |
|---|---|
| `fs/write-intent` / `fs/edit-intent` / `fs/delete-intent` | ✅ |
| `tools/post-execute` 文件工具 | ✅ |
| shell 写特征（blind） | ✅ |

**识别有，记录没有内容。**

### Q3 基线记录什么

**答：当前什么都不记。**

要建立基线，至少需要：

| 字段 | 用途 |
|---|---|
| path | 文件标识 |
| hash（sha256） | 内容指纹 |
| size | 大小 |
| mtime | 时间 |
| capturedAt | 采集时刻 |

**ED 当前一个都没有。**

### Q4 如何覆盖 Shell 写入和工作目录外修改

**答：只能"知道发生了"，不能"知道改了什么"。**

- shell 写入 → `blind` 标记（`shell:pwsh`）
- 工作目录外 → `ctx.fs.processPath` 解析后记录路径

**但内容、哈希都没有。**

### Q5 如何将修改记录与 Verification 关联

**答：turn 级关联，不是文件级。**

现有 `state.verifications` 是**每个 turn 的验证列表**，不是"这个验证针对哪个文件"。

**M7（回归）也只是"最后一次写之后是否有验证"，不是"验证覆盖了哪些文件"。**

### Q6 如何防止旧 Task 验证被新 Task 借用

**答：Task Registry 有 session/turn 归属，但没有验证级归属。**

`turn-stopping-inspect` 记录 `taskId`，但 **verification 记录里没有 taskId**。

**跨 Task 借用验证结果，当前无法检测。**

### Q7 Gate 如何区分执行/验证/证据充分

**答：有区分，但粒度粗。**

`decide()` 能区分：

- `hasWrite`（有无改动）
- `verified`（有验证且通过）
- `failedVerification`（有验证失败）
- `evidence`（有 evidence_record）

**但"证据是否覆盖这次改动"没有判断。**

### Q8 ED 异常或证据缺失时如何降级

**答：有降级，但只到"unknown"。**

- `execution: 'unknown'`（无法解析）
- `block_verification_unknown`
- `pass_degraded`（诚实降级）

**降级存在，但"证据缺失"和"证据不充分"没区分。**

---

## 3. 结论：方案 A 不成立

| 假设 | 实际 |
|---|---|
| ED 能自动建基线 | ❌ 只记路径 |
| 基线可用于对比 | ❌ 无内容/哈希 |
| 验证能关联到文件 | ❌ 只有 turn 级 |
| 跨 Task 借用可检测 | ❌ 无验证级归属 |

**因此：**

> **不能让 BI 说"先建基线"，然后指望 ED 已经建了。**
> **ED 没有这个能力。**

---

## 4. 需要补的能力（按优先级）

| # | 能力 | 改动 | 影响 |
|---|---|---|---|
| **1** | 基线快照（path + hash + size + mtime） | 改 `recordFsIntent` | EF-2c |
| **2** | 验证级关联（verification 带 taskId + paths） | 改 `verification` 记录 | EF-3b |
| **3** | 证据覆盖检查（验证是否覆盖改动文件） | 改 `decide()` | EF-2e |
| 4 | 跨 Task 借用检测 | 新增检查 | EF-3b |

**1 和 2 是 EF-2 能不能成立的前提。**

---

## 5. 建议的接口方向

### 不是 A，也不是 B，而是 A+

```
BI（提示词）
    ↓ 说"先建基线"（无实际调用）
ED（自动）
    ↓ 检测到 fs_intent
    ↓ 记录基线快照（path + hash + mtime）
    ↓ 记录写入
    ↓ 记录验证（带 taskId + paths）
    ↓ Gate 检查：验证是否覆盖基线对应的改动
```

**关键**：BI 的"说"不驱动 ED；ED 按自己的规则**自动**建基线。

**BI 的作用是让用户看到"这个工程助手在按方法工作"，而 ED 确保"它真的记录了"。**

---

## 6. 审查结论

**EF Contract 的架构方向成立，但 §9 的接口问题比预想更根本：**

| 问题 | 状态 |
|---|---|
| BI 如何请求 ED | **无法请求（BI 是提示词）** |
| ED 是否有基线 | **没有** |
| 验证是否关联文件 | **没有** |
| 跨 Task 借用是否可检测 | **不能** |

**因此 EF-2 不能直接实现——需要先补 ED 的基线记录能力。**

---

## 7. 下一步

```
1. 修订 EF Contract §9（明确 A+ 模式）
2. 设计 ED 基线快照（不写代码）
3. 独立审查基线设计
4. 实现 + 测试
5. EF-2 验证
```

**当前不修改 BI / ED 代码。**
