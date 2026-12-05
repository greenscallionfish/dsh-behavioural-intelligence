# DSH Codex Experience — 正式验收报告

日期：2026-12-01
仓库：`github.com:greenscallionfish/dsh-codex-experience`
提交：`690b316`（B1 修复）及其前序

---

## 0. 证据等级说明

本报告不使用"通过/未通过"二分，而是区分证据强度：

| 等级 | 含义 |
|---|---|
| `unit_verified` | 单元测试验证，假数据 |
| `integration_verified` | 真实模块集成验证（真实 storage / 真实 DSH API） |
| `runtime_verified` | 真实 DSH Turn 验证 |
| `partially_verified` | 只覆盖部分场景 |
| `not_verified` | 尚无有效证据 |
| `accepted_risk` | 明确接受的风险，**不等于已验证** |

**81/81 单测全部通过，但这只是 `unit_verified`。** 本报告的全部结论以最高等级为限。

---

## 1. Executive Summary

**项目目标**：让 DSH 不只是"像 Codex 那样说话"，而是在真实执行过程中受到工程机制的约束——验收拦截、任务身份、证据归属、故障隔离都要由机制保证，而不是靠模型自觉。

**当前状态**：三个组件已建成，前两个在生产级验证，第三个在隔离环境通过真实 Turn 验收。

| 组件 | 状态 |
|---|---|
| Behavioral Intelligence | ✅ 已启用，长期运行 |
| Engineering Discipline（Phase 0–2 Gate） | ✅ 代码完整，**主环境仍 disabled** |
| Task Registry（Phase 3 Task 层） | ✅ 真实 Turn 验收通过 |

**总体结论**：

> **B1 验收通过，正式启用待审批。**

这不是"可以发布了"，而是"已经具备申请启用的证据基础"。剩余未验证项和已接受风险见 §9。

---

## 2. Architecture

```
DSH Lifecycle Events (session/event, agent/created, fs/*-intent, tools/post-execute)
        │
        ├──> Engineering Discipline Gate
        │       ├─ 改动检测（fs intent 权威）
        │       ├─ 验证分类（command → kind）
        │       ├─ 决策矩阵（decide，纯函数）
        │       └─ 拦截 / steer
        │
        └──> Task Registry
                ├─ Storage Adapter（错误分类边界）
                ├─ Runtime Validation（passthrough 靠不住）
                ├─ State Machine（允许表）
                ├─ Recovery / Isolation（整体隔离）
                └─ task_close Tool + turn-stopping（只读）
```

关键设计：**两个组件共用事件源，但决策完全独立**。Registry 隔离不影响 Gate 判定。

---

## 3. Phase 0–2 — Gate 与验证

| 机制 | 证据等级 |
|---|---|
| 改动检测（fs intent 权威路径） | `runtime_verified`（B1 测试 1/2/3） |
| 命令分类（test / build / lint / typecheck） | `runtime_verified`（B1 测试 2/3） |
| Node test adapter（ℹ tests/pass/fail 解析） | `runtime_verified` |
| 决策矩阵 `decide()` | `runtime_verified`（修复后） |
| steer 拦截 | `runtime_verified`（B1 测试 1，`steered blocked=1`） |
| evidence_record 工具 | `integration_verified`（多 subagent 调用） |
| `pass_reported_failure` 诚实降级 | `runtime_verified`（B1 测试 3） |

**已知边界**：只有测试框架命令构成验证；`node -e` 等临时命令被判为 `other`，不记录。

---

## 4. Task Registry

### 4.1 分层证据

| 层 | 内容 | 证据等级 |
|---|---|---|
| Prototype | 状态机、schema、转换、重试、恢复 | `unit_verified`（48 项） |
| Storage Adapter | 错误分类边界 | `integration_verified`（13 项） |
| Service | 会话归属、关闭序列、隔离 | `unit_verified`（12 项） |
| Integration | DSH 事件接线 | `runtime_verified`（B1 测试 4–6） |
| Persistence | 崩溃一致性 | `partially_verified`（A3 仅一次时序） |

### 4.2 前置门禁（P0–P3）

| 门禁 | 结果 | 等级 |
|---|---|---|
| P1 EPERM 重试 | 3 次指数退避、耗尽明确失败、失败不污染 | `runtime_verified` |
| P2 closing 崩溃 | 重启后保持 `closing`，不自动激活 | `runtime_verified` |
| P3 损坏恢复 | 语法层拦截、结构层无保护、不覆盖证据 | `runtime_verified` |

### 4.3 集成验收（P0）

| 项 | 结果 | 等级 |
|---|---|---|
| 跨进程 Resume 指针复用 | taskId 不变，`created=false`，`taskCount=1` | `runtime_verified` |
| 真实后端重试成功 | `attempts=3 recovered=true` | `runtime_verified` |
| 多 Task 并发 | 不同 Task 各自成功；同一 Task 一通过一拒绝 | `runtime_verified` |
| Domain 关闭行为 | 关闭后连 `get` 都抛 `closed`，重开数据完好 | `runtime_verified` |

---

## 5. Phase A — 入口接线

`index.js` 三处最小改动：import、`storageDomain` 注入、末尾 try/catch 包裹的 Registry 初始化。**Phase 0–2 逻辑一行未动。**

| 验收项 | 结果 | 等级 |
|---|---|---|
| Phase 0–2 行为不变 | 81 测试全绿 + `combined-apply-ok` | `integration_verified` |
| Registry 正常初始化 | `registry-loaded status=ok` | `integration_verified` |
| Domain 正确开关 | 卸载重装无 `already-open` | `integration_verified` |
| 异常初始化不破坏 Gate | 非法 JSON → `open_failed`，Gate 存活 | `integration_verified` |
| 隔离不导致崩溃 | `isolated=true`，Gate 存活 | `integration_verified` |

---

## 6. B0 — Listener Registration Audit

| 组件 | 监听器数 | 注册次数 |
|---|---|---|
| Gate | 8 | 全部 1 次 |
| Registry | 5 | 全部 1 次 |

**重复安装被显式拒绝**：`tool "task_close" is already registered`。不会被静默叠加。

**Cordis waterfall 语义**（补测）：洋葱模型，两个监听器各 `await next()` 时，下游写入**只执行一次**。等级：`integration_verified`。

---

## 7. B1 — 隔离环境真实 Turn 测试

环境：`D:\dsh-test-home`，独立 `DSH_HOME`，端口 3080，`DSH_ED_DATA_DIR` 重定向数据目录。

| # | 测试 | 证据 | 等级 |
|---|---|---|---|
| 1 | 改文件不验证 → 拦截 | `block_no_verify` + `steered` | `runtime_verified` |
| 2 | 改文件 + 成功测试 → 放行 | `pass_verified` | `runtime_verified` |
| 3 | 测试失败 → 识别 | `pass_reported_failure`（修复后） | `runtime_verified` |
| 4 | Task 创建 + 跨 Turn 延续 | 同一 taskId，`created=false` | `runtime_verified` |
| 5 | `task_close` | `persistence_confirmed attempts=2` | `runtime_verified` |
| 6 | **Registry 隔离，Gate 继续** | 写被拒 ×3，`pass_verified` 照常 | `runtime_verified` |
| 7 | 双监听器写入恰一次 | 8 文件各一次，`fs_intent` 各一条 | `runtime_verified` |

**主环境零污染**：`gate.jsonl` 全程 23 行，`claim_integrity` 从未创建。

---

## 8. Regression Findings — 真实缺陷与失败记录

这一节记录**曾经让我们失败的假设和错误判断**，因为这才是工程机制真正的价值。

### 8.1 假放行（最严重）

**现象**：B1 测试 3 第一次运行，同轮内"通过测试 + 失败测试"被判为 `pass_verified`。

**根因**：
```js
if (verified) return 'pass_verified'        // 先返回
if (failedVerification) { ... }             // 永远轮不到
```

**后果**：任何失败都可以被"顺手跑一个能过的命令"洗白。

**修复**：失败优先于通过。补 2 条回归测试。

**教训**：**多个验证结果不能采用 OR 逻辑决定最终状态。** 36 项单测跑过多轮未发现，只有真实 Turn 暴露。

### 8.2 错误包装丢失语义（集成发现）

Adapter 把所有异常包成 `StorageAdapterError`，导致 `TaskError` 的 `instanceof` 判断失效，语义拒绝被误分类为 `persistence_failed`。

**教训**：假表直接透传异常，真实 Adapter 引入包装层——**单测永远抓不到**。

### 8.3 `session-` 前缀（集成发现）

DSH 真实 `session.id` 是 `session-<uuid>`，schema 要求裸 UUID，导致真实会话下 `closeTask` 全部失败。

**教训**：**单元测试的假数据形状，本身就是需要审计的对象。**

### 8.4 `DATA_DIR` 硬编码（隔离环境发现）

隔离实例会写入主环境的数据目录，直接违反隔离约束。改为 `DSH_ED_DATA_DIR` 可覆盖。

### 8.5 测试装置自身的缺陷

- 代理对象无条件读取 `ctx.fs`，而 Registry 根本不使用它 → `cannot get property "fs" without inject`
- 探针 `results` 为模块级变量，跨 `apply` 累积 → `summary` 统计失真

**教训**：**测试装置引入的假设，和产品代码的假设一样危险。**

### 8.6 时序错位的实验

| 实验 | 失败原因 | 处理 |
|---|---|---|
| A3 Run 1 | kill 排在写入完成后 15 秒，未测到崩溃 | 重跑，Run 2 命中 |
| P1 Run A | `Start-Process` 延迟 1–3 秒，锁未生效 | 重跑 |
| P1 Run B | 工具调用调度延迟，attempt1 在加锁前成功 | 改为常驻轮询锁 |
| P1 Run C | 成功 | — |

**没有为了让实验"看起来通过"而修改结论**，全部如实记录为重跑。

---

## 9. Known Issues

### 9.1 未验证（`not_verified`）

| # | 项 | 影响 |
|---|---|---|
| K1 | Clear / Compact 的真实 `SessionStartSource` | 归属策略已实现但从未观测到真实事件 |
| K2 | 隔离环境中的崩溃恢复 | P2/P3 在主环境覆盖，隔离实例未复测 |
| K3 | 隔离环境中的 EPERM 重试 | P1 在主环境覆盖，隔离实例未复测 |
| K4 | 启用后的长期稳定性 | 无数据 |
| K5 | N1/N2/N3（Claim Integrity 负面测试） | Phase 3 未开始 |

### 9.2 部分验证（`partially_verified`）

| # | 项 | 缺口 |
|---|---|---|
| K6 | A3 崩溃一致性 | 仅一次成功时序，不构成事务级保证 |
| K7 | I1 Resume 信号 | 仅 `resume` 路径，`startup`/`clear`/`compact` 未全测 |

### 9.3 已接受风险（`accepted_risk`）

| # | 风险 | 缓解 |
|---|---|---|
| K8 | UUID 碰撞 | `put()` 是 upsert，无唯一性保护；依赖 UUID 随机性 |
| K9 | `pass_reported_failure` 关键词启发 | 仅在存在真实失败验证时触发，计入 degraded |
| K10 | 恢复授权无法验证用户身份 | 明确定义为"可审计声明"，不是身份认证 |
| K11 | `fs/write-intent` 提前触发 | 写失败也算改动 |
| K12 | 多监听器 `next()` | 已实测一次，但真实 Gate+Registry 组合依赖同一语义 |

### 9.4 已知行为（非缺陷）

- `node -e` 不构成验证
- `write` 工具不创建父目录
- 关闭后 `get` 抛 `closed`

---

## 10. Enablement Decision

### 10.1 当前结论

**B1 验收通过。正式启用待审批。**

B3 完成不自动意味着可以启用。

### 10.2 启用前必须完成的事项

| # | 条件 | 状态 |
|---|---|---|
| 1 | 最终代码与仓库副本一致 | ✅ 逐文件哈希核对，81 项两边都通过 |
| 2 | 主环境与测试环境配置差异清楚 | ✅ 已记录（B1 隔离环境报告） |
| 3 | 所有遗留问题有明确责任与处理计划 | ✅ 见 §9 |
| 4 | 启用 / 禁用 / 故障回退流程经审查 | ✅ 已定义**并已演练**（见 10.2.1） |
| 5 | 明确的启用范围与观察期 | ✅ 已定义（同上 §6/§7），**范围受限于 Profile 级** |

### 10.2.1 回退演练结果（2026-12-01 已执行）

演练在 `D:\dsh-test-home`（web profile，端口 3080）执行，主环境未触碰。

| 编号 | 项目 | 等级 |
|---|---|---|
| R1 | 禁用态工具调用 | ⚠️ `partially_verified` |
| R2 | 损坏 Registry 下的回退 | ✅ `verified` |
| R3 | 多 Task 完整性（3 状态 × 8 字段） | ✅ `verified` |
| R4 | 各阶段耗时（总 5m33s，单次重启 6–10s） | ✅ `verified` |
| R5 | 主环境前后快照 | ✅ `verified` |

**R1 的证据缺口（明确记录，不视为通过）**：

- **能证明**：禁用期间 turn 真实执行（session 文件 mtime `17:29:38`），而 `gate.jsonl` 停在 `17:27:46`——插件确实不再工作。
- **不能证明**："调用 `task_close` 被拒绝"只有执行方的单一自述，且原界面已崩溃无法复核；工具不存在时调用本身不产生日志，无法从日志侧独立验证。
- **结论：R1 保持 `partially_verified`，作为明确记录的剩余风险，不升级、不视为已通过。**

### 10.2.2 作用域诚实声明

DSH 的插件启用是 **Profile 级**，不存在 Workspace 级粒度。启用即对 profile 内所有会话生效。

因此本报告不提供"单 workspace 启用"方案，也不把 Profile 级启用描述成更细的隔离。

### 10.3 建议的启用路径

1. **先补 #4 回退流程**：`disabled` → 启用 → 观察 → 回退的完整步骤，包括数据清理
2. **确定观察期**：建议首周只观察 `gate.jsonl`，不调整阈值
3. **明确回退判据**：如出现误拦截或 Gate 错误，回退到 disabled 的判定标准
4. **启用范围**：先只在单一 workspace 启用，不上全局

### 10.4 不建议现在做的事

- 不要因为 B1 通过就直接全局启用
- 不要在未验证 K1（Clear/Compact）的情况下承诺 Task 归属在所有场景正确
- 不要开始 Claim Registry 编码——Task 层的边界尚未全部收口

---

## 附录：证据位置

| 内容 | 路径 |
|---|---|
| 主环境 Gate 日志 | `D:\dsh-engineering-discipline\gate.jsonl` |
| 隔离环境 Gate 日志 | `D:\dsh-test-home\engineering-discipline\gate.jsonl` |
| B1 损坏 registry 证据 | `D:\dsh-test-home\evidence\claim_integrity-corrupted.json` |
| 契约文档 | `docs/TASK-REGISTRY-CONTRACT.md` 等 8 份 |
| 探针证据归档 | `D:\dsh-gates\evidence\`、`D:\dsh-b0\evidence\`、`D:\dsh-next\evidence\` 等 |
