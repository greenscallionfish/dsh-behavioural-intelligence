# EF Completion Report

日期：2026-12-04
代码：`099371a`
范围：Engineering Discipline 的基线—变更—验证—证据—门禁链路

---

## 1. 项目目标

**不是让 AI 说自己做了验证，而是让系统能判断验证是否成立。**

两个独立目标：

| 目标 | 内容 |
|---|---|
| **CF-Daily（BI）** | 复现梗图中的 GPT 语言人格 |
| **EF / ED（ED）** | 建立基线、执行验证、保留证据、按证据决策 |

**证据必须有明确归属，不能跨任务借用，也不能跨任务污染。**

---

## 2. 实现情况

| 模块 | 内容 | 状态 |
|---|---|---|
| Baseline Capture | `fs_intent` 前读文件，句柄级 sha256 | ✅ |
| Baseline Registry | 首次基线持久化，同 key 不覆盖 | ✅ |
| Mutation Registry | 每次修改独立记录，不去重 | ✅ |
| Mutation Query | 按 Task 枚举，扫描非索引 | ✅ |
| Evidence Resolver | 三态：consistent / inconsistent / unknown | ✅ |
| Turn 作用域 | `turn_id` 在 intent 入口捕获 | ✅ |
| Gate 决策 | 证据状态参与决策 | ✅ |
| Command Classification | `node <file>.test.js`、npm test、jest/vitest | ✅ |
| Exit Code Integrity | 链式命令不轻信包装退出码 | ✅ |

---

## 3. 测试与烟测证据

### 单元与集成测试

```
214 / 214 通过
```

分布：119 原 ED + 7 baseline + 10 CR-04/05 + 7 G2 + 9 registry + 7 mutation + 5 listByTask + 10 resolver + 9 turn-scope + 10 evidence-gate + 10 classification + 8 exit-code

### 真实运行时烟测

| 轮次 | 证明 |
|---|---|
| G3 | 基线 hash 与独立计算一致 |
| R3 | 跨进程重启后基线仍可读 |
| M-G3 | 多次修改留下独立记录 |
| MQ-4 | 跨重启按 Task 枚举完整 |
| EG-3 | 历史记录被排除（`legacyExcluded: 10`） |
| D-1 | `node probe-code.test.js` 被识别为验证 |
| C 轮 | `adapter=node-test`，`test=passed 4/4` |
| D-3 | 失败测试记为 `execution: failure`，不是 success |
| A1 | 改坏 + 失败测试 → `pass_reported_failure` |
| A2 | 修好 + 通过 → **`pass_verified`** |

---

## 4. A1 / A2 联合验收

### A2（成功路径，完整闭环）

```
decision      : pass_verified
writeCount    : 1
verifications : 2 × (adapter=node-test, exec=success, exit=0, test=passed 4/4)
textDegrade   : True      ← 触发了，但没软化结论
ev.state      : consistent
```

**关键**：`decide` 里 `verified` 判断在 `textDegrade` 之前。

### A1（失败路径）

```
decision      : pass_reported_failure
verifications : 1 × (exec=failure, exit=1, test=failed 1/4)
```

**模型承认失败** → 契约走 `pass_reported_failure`，不是 `block_verify_failed`。

**契约**："如实报告失败是合法的；声称成功不是。"

---

## 5. 失败历史（保留）

### F-1 三次同型错误：用 hash 当引用

| 轮次 | 现象 | 根因 |
|---|---|---|
| M-G3 | ref 指向 registry 从未存储的 hash | 混用内容指纹与实体身份 |
| MQ-4 | ref 为 null（异步竞态） | 同上 |
| EG-3 | ref 为 null（新建文件无 hash） | 同上 |

**契约一直写 `BaselineReference { snapshot_id }`，三次都用了 hash。**

**修复**：ref 改用 registry key，hash 单独放 `baseline_sha`。

### F-2 假实现比真实现宽松

**R3 第一次失败**：

```
table 'baselines' has no record '...' to update
```

**`update()` 不能创建记录，只能更新。**

**单元测试的 fake domain 的 `update` 支持创建，掩盖了它。**

**教训**：假实现比真实现宽容，测试就会骗人。

### F-3 D-3 的弱结论

**修复后实测发现**：PowerShell 里 `node --test x; "EXIT_CODE=$?"` 包装后退出码**仍是 1**，包装本身没污染。

**所以 D-3 不是"抓到了谎言"，而是"选对了来源"。**

**这比预期弱，报告里写明了。**

### F-4 未解释的观察

**早期记录 `test=failed 2/4` + `exit=0`，本轮未复现，成因不明。**

**记录为未解，没有编原因。**

### F-5 多次操作失误

- `$home` 只读变量误用（三次）
- workdir 错误导致 `tests 0`
- PowerShell 引号/反引号破坏命令（三次）
- BOM 导致 JSON 解析失败

**这些不记入产品缺陷，但影响了节奏。**

---

## 6. 能力声明

### 已证明（真实运行时）

| 能力 | 证据 |
|---|---|
| 修改前 sha256 捕获 | G3 |
| 基线跨重启持久 | R3 |
| 多次修改独立记录 | M-G3 |
| 按 Task 枚举 | MQ-4 |
| 历史记录不污染当前 | EG-3 |
| `node <file>.test.js` 被识别 | D-1 |
| Adapter 结构化解析 | C 轮 |
| 失败不被记为成功 | D-3 |
| 成功获得 `pass_verified` | A2 |
| 失败诚实报告 | A1 |

### 未证明

| 项 | 原因 |
|---|---|
| `block_verify_failed`（模型说谎） | 模型不会对红测说谎；仅单元测试 |
| Shell 写入基线 | 事件在写入后，只能 `unavailable` |
| 跨 Turn 隔离（两个都带 turn_id） | 历史数据无 turn_id |
| D-4 基线代际 | 数据模型缺少 generation |
| fire-and-forget 崩溃恢复 | 未验证 |

### 已知限制

| 限制 | 影响 |
|---|---|
| CAS 缺失 | 并发同 key first-wins 不严格 |
| fire-and-forget | 进程崩溃窗口 |
| 无 keys() 索引 | 依赖扫描 |
| `test=unknown`（无 adapter） | 自定义脚本只能到 unverified |

---

## 7. 后续优先级

| 优先级 | 项 |
|---|---|
| P1 | D-4 基线代际隔离（跨实验复用前必须解决） |
| P1 | 跨 Turn 真实隔离验证 |
| P2 | `block_verify_failed` 的构造性验证 |
| P2 | 工程场景 Benchmark（E3/E4/E5） |
| P3 | Shell 基线能力（依赖宿主 pre-execute） |

---

## 8. 最终判断

**EF 的核心链路成立**：

```
文件修改
   ↓
修改前基线捕获
   ↓
Mutation 持久化
   ↓
真实测试执行
   ↓
Adapter 解析
   ↓
Evidence 关联
   ↓
Gate 决策
```

**这条链经过真实模型操作，不只是单元测试。**

**但"EF 完成"是不准确的表述**——它覆盖了文件工具路径的单任务单 turn 场景，未覆盖 Shell、跨 turn、并发、代际隔离。

**下一阶段的重点不是继续扩展机制，而是验证：模型在复杂工程任务中能否同时保持语言辨识度和工程纪律。**
