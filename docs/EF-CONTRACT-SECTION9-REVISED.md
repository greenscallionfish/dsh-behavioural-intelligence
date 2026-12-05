# EF Contract §9 修订（A+ 接口契约）

日期：2026-12-03
状态：**契约修订草案，待独立审查**
依据：`EF-SECTION9-REVIEW.md` + 用户复核意见（PASS WITH REFINEMENT）

---

## 0. 修订要点

| # | 修订 |
|---|---|
| 1 | A+ 架构确立：BI 不调用 ED，ED 按事件自动执行 |
| 2 | 承认已有 Claim Integrity 设计（VerificationRef），不重复设计 |
| 3 | 三层关联：L1 身份 / L2 执行 / L3 范围声明 |
| 4 | 基线三态：captured / unavailable / incomplete |
| 5 | 时序约束：fs intent 可用，Shell 写入不可靠 |
| 6 | FileSnapshot 独立证据对象 |

---

## 1. A+ 架构（最终）

```
BI（提示词层）
    │ 表达：识别工程任务、说明基线/验证意图
    │ 不调用、不驱动
    ▼
ED（事件驱动）
    │ 检测 fs_intent / post-execute / shell 特征
    │ 按自身规则自动执行
    ▼
Evidence Gate
    │ 检查身份、时序、完整性、降级
    ▼
Claim Integrity
    │ 检查引用合法性、状态一致、声明范围
```

**铁律**：BI 的"说"不驱动 ED；ED 按自己的规则独立工作。

---

## 2. 三层关联（关键修正）

现有审查混淆了三件事，必须分开：

| 层 | 可以证明什么 | 责任 |
|---|---|---|
| **L1 身份关联** | 验证属于当前 Task | ED |
| **L2 执行关联** | 验证发生在对应修改之后，结果可追溯 | ED |
| **L3 范围声明** | 验证声称覆盖哪些功能/文件/行为 | Claim Integrity / 模型声明 |

### 关键边界

> **文件路径匹配 ≠ 测试覆盖。**

例：

```
修改：src/auth.js, src/login.js
验证：npm test
```

ED 能记录：

- Task = T001
- Verification = V001
- ChangedFiles = [auth.js, login.js]

**但不能生成**："V001 覆盖了 auth.js 和 login.js" —— 这是未经证明的推断。

**原因**：测试可能通过导入间接覆盖，也可能测了文件但没覆盖关键分支。

**这与 Claim Integrity 的 C 类边界一致：引用完整性、状态一致性可程序化检查；语义范围充分性不能假装自动判断。**

---

## 3. 已有设计（不重复）

`CLAIM-INTEGRITY-CONTRACT.md` 已定义：

```
VerificationRef {
  verification_id, task_id, turn_id,
  kind, execution, test, command
}
```

已明确的规则：

- 同一 Task 可跨 Turn 引用验证
- 不同 Task 禁止直接引用
- Task 归属不明 → 证据引用视为空
- Claim 与 Verification 多对多

**但这些是设计，未证明运行实现已完成。**

**修正 Q6**：

> 当前运行中的 ED 尚未证明 Verification Registry 能可靠绑定 Task。
> 既有契约已定义 task_id 约束，**实现与运行验证待补**。

---

## 4. 基线三态（新增）

**绝不能把后两种伪装成第一种。**

| 状态 | 含义 |
|---|---|
| `baseline_captured` | 成功捕获修改前状态 |
| `baseline_unavailable` | 无法取得可信的修改前状态 |
| `baseline_incomplete` | 只覆盖部分目标文件 |

---

## 5. FileSnapshot 对象（新增）

```ts
FileSnapshot {
  snapshot_id: string

  task_id: string
  turn_id: string

  path: string

  state: 'present' | 'absent' | 'unreadable'

  sha256: string | null
  size: number | null
  mtime: number | null

  captured_at: string
}
```

### 字段用途

| 字段 | 用途 |
|---|---|
| sha256 | 判断内容是否变化 |
| size | 辅助识别状态 |
| mtime | 审计时间 |
| **state** | **区分不存在/存在/不可读** |
| task_id | 基线归属 |
| turn_id | 发生时间 |

### 新建文件也要基线

```
修改前：文件不存在
修改后：文件存在
```

**`state: 'absent'` 是合法基线。**

### 首次基线 vs 最终状态

```
Initial Baseline
    ↓ Mutation 1
    ↓ Mutation 2
    ↓ Mutation 3
Final State
```

**同一 Task 多次修改同一文件：保留首次基线，不覆盖。**

---

## 6. 五个必答问题

### Q1 时序：三种写入如何取得修改前状态

| 渠道 | 时序 | 能否取得 |
|---|---|---|
| `fs/write-intent` | 写入**之前**触发 | ✅ **能** |
| `fs/edit-intent` | 编辑前触发 | ✅ 能 |
| `fs/delete-intent` | 删除前触发 | ✅ 能（state=absent） |
| Shell 写入 | `post-execute` 时**已改** | ❌ **不能** |
| 工作目录外 | 可能漏检 | ⚠️ 不可靠 |

**结论**：

- **fs intent 渠道可建立真实基线**
- **Shell 渠道只能 `baseline_unavailable`**
- **不能统一处理**

### Q2 完整性：新建/删除/重命名/重复修改

| 情况 | 记录 |
|---|---|
| 新建 | `state: 'absent'` 基线 |
| 删除 | 删除前 `present` + 删除后 `absent` |
| 重命名 | 旧路径 `absent` + 新路径 `present` |
| 重复修改 | 保留首次基线，记录每次 mutation |

### Q3 归属：如何绑定 Task

**已有 Claim Integrity 设计（VerificationRef.task_id），待实现。**

当前 `fs_intent` 日志**没有 taskId**——只记 path。

**需要**：fs_intent 时查当前 Task，写入 `task_id`。

**Task 切换处理**：若 fs_intent 时 Task 未解析，记 `task_id: null`，不猜。

### Q4 关联：不虚构覆盖

| 能关联 | 不能关联 |
|---|---|
| 验证属于哪个 Task（L1） | 验证覆盖哪些文件（L3） |
| 验证在修改之后（L2） | 测试充分性 |
| 执行结果 | 分支覆盖 |

**L3 只能由模型声明 + 人工判断，ED 不自动生成。**

### Q5 降级：Gate 如何处理

| 情况 | Gate 行为 |
|---|---|
| `baseline_captured` | 正常检查 |
| `baseline_unavailable`（Shell） | **标记证据不完整，不阻止但记录** |
| `baseline_incomplete` | 标记部分覆盖 |
| 基线完全缺失 | `block_verification_unknown` 或降级 |

**关键**：不能让 Gate 把"没有基线"当成"基线正确"。

---

## 7. 修订后的 EF-2 分工

| 模块 | 内容 | 状态 |
|---|---|---|
| EF-2a Mutation Detection | 识别文件修改事件 | ✅ 已有 |
| **EF-2b Baseline Capture** | 捕获修改前状态 | ❌ **需新增** |
| EF-2c Mutation Tracking | 记录修改后状态 | ❌ 需新增 |
| EF-2d Verification Registry | 关联 Task/Turn/执行结果 | ⚠️ 设计有，实现待补 |
| EF-2e Evidence Gate | 检查身份/时序/完整性/降级 | ⚠️ 部分有 |

---

## 8. 实施顺序（不跳过）

```
1. EF Contract §9 修订（本文档）← 当前
2. Baseline Capture 设计（独立文档）
3. 对抗性审查
4. Verification Registry 实现
5. Baseline Capture 实现
6. Evidence Gate 扩展
7. 烟测
```

**每一步都需独立审查，不合并。**
