# 正式启用审批

状态：**待批准**
日期：2026-12-01
审批对象：`@local/dsh-engineering-discipline`

> 本文档**不执行任何启用操作**。它只陈述将被批准的事实、影响与限制。
> 在用户明确批准之前，主环境保持 `DISABLED`。

---

## 1. 审批事项

| 事项 | 内容 |
|---|---|
| **启用对象** | `@local/dsh-engineering-discipline`（v0.2.0） |
| **影响范围** | **Profile 级**，影响该 Profile 内**所有会话** |
| **启用方式** | `DISABLED` → `ENABLED — OBSERVATION` |
| **观察期限** | **48 小时**，分三阶段（受控启用 2h / 实际工作 22h / 最终复核） |
| **最低有效样本** | 见 §5.3，**未达标不得宣布通过** |
| **回退方式** | 已演练的禁用流程（R2–R5 verified） |
| **R1 状态** | `partially_verified`，**保留，不得升级** |
| **重大故障** | 一次**错误放行**立即回退 |
| **数据保护** | 不删除、不自动修复 Registry |

---

## 2. 两种授权，必须分开

**本次审批只覆盖第一项。**

| # | 授权 | 范围 | 状态 |
|---|---|---|---|
| **A** | 批准启用观察期 | 进入 `ENABLED — OBSERVATION`，**48 小时**只观察不调整，需达到最低样本量 | ⏳ **待批准（本次）** |
| **B** | 批准进入稳定运行 | 观察期通过后，进入 `STABLE`，允许调整参数 | ❌ **未申请** |

**A 通过不等于 B 通过。** B 需要在观察期结束后单独提交。

---

## 3. 影响范围的确切含义

### 3.1 DSH 没有 Workspace 级启用

实测（`TASK-REGISTRY-INTEGRATION-AUDIT.md` §Profile 审计）：

- 插件启用写在 `$DSH_HOME/profiles/<name>/cordis.patch.yml`
- 一个 profile 内的**所有会话**共享该状态
- `storages/` 在 `$DSH_HOME` 根目录，不按 workspace 分离

**因此本次审批不提供"只在一个项目启用"的选项。** 启用即对该 profile 内所有对话生效。

### 3.2 具体会发生什么

启用后，**每一个产生文件改动的 turn** 都会：

1. 被检查是否有可核实的验证
2. 无验证且无诚实降级 → 被拦截并经 `steer` 要求补验证
3. 最多拦截 2 次/turn（`maxBlocksPerTurn`），之后放行但计入 `exhaustedTurns`

**这是有代价的**：它会拖慢"改完就走"的习惯，也会在误判时打断正常流程。

---

## 4. 启用步骤（批准后执行）

```
1. 快照
   ├─ plugin_manager list_plugins
   ├─ cordis.patch.yml sha256
   └─ gate.jsonl 行数 / sha256

2. 启用
   plugin_manager set_plugin { target: "@local/dsh-engineering-discipline", enabled: true }

3. 立即验证（同一分钟）
   ├─ list_plugins 显示 enabled: true
   ├─ 工具列表出现 evidence_record 与 task_close
   └─ 发一条普通消息，确认无异常、无拦截

4. 记录观察期开始时间
```

**任一步不符合预期即停止，不继续。**

---

## 5. 观察期定义（48 小时，分三阶段，只观察不调整）

期间**不修改**：阈值、模式串、重试次数、`commandTypes`、任何配置。

### 5.1 三阶段

| 阶段 | 时长 | 内容 |
|---|---|---|
| **一：受控启用** | 前 2 小时 | 启用后立即完成三重验证；执行真实文件修改任务；检查 Gate 与 Task Registry 共存；检查日志、工具调用与 Task 归属 |
| **二：实际工作观察** | 随后 22 小时 | 正常使用，**不刻意制造大量测试任务**；记录每次拦截、验证、降级；不调整阈值与策略 |
| **三：最终复核** | 48 小时内 | 汇总真实运行数据；检查错误放行、误拦截、Task 关联与异常；形成独立观察报告 |

**阶段二的关键约束**：不得为了凑样本而刻意制造行为。样本量是观察结果，不是生产目标。

### 5.2 回退红线（任一触发立即回退）

| # | 触发条件 | 处置 |
|---|---|---|
| 1 | **一次错误放行** | 立即回退 |
| 2 | **一次 Task 证据关联错误** | 立即回退 |
| 3 | 同一 Turn 内 Gate handler 异常 ≥2 次 | 立即回退 |
| 4 | 发现 Registry 数据损坏或意外覆盖 | 立即回退 |
| 5 | 误拦截 ≥3 次/天 | **暂停验收**，调查原因（不直接回退） |

红线不因观察期长短而改变。**不接受"比例上还好"的辩护。**

### 5.3 最低有效样本量（比时间更硬的条件）

| 指标 | 最低要求 |
|---|---|
| 文件修改 Turn | **≥ 10** |
| 涉及 Session | **≥ 3** |
| 成功验证案例 | **≥ 3** |
| 诚实降级案例 | **≥ 2** |
| Task 跨 Turn 延续 | **≥ 2** |

**样本不足的处置**：

- 48 小时内未达到上述样本量 → **不能宣布观察通过**
- **不能自动延长观察期**
- **不能自动升级到 STABLE**
- 只能：继续观察并重新申请，或回退

### 5.4 自动指标

| 指标 | 来源 | 关注点 |
|---|---|---|
| Gate Decisions | `gate.jsonl` 的 `ev: gate` | 各类决策分布 |
| Blocked Turns | `ev: steered` | 拦截频率 |
| Degraded Rate | `stats.json` | 趋势，不看绝对值 |
| Gate Errors | `ev: handler_error` | **必须为 0** |
| Registry Errors | `task_registry_*`、`registry-loaded` | 应全为 `ok` |
| Task Lifecycle | `task-resolved`、`task-close` | 创建/关闭是否成对 |
| Recovery Events | `registry-loaded status=recovery_required` | 出现即调查 |

### 5.5 必须人工判定的两项

| 指标 | 判定方式 |
|---|---|
| **False Block Reports** | 你确认属于误拦截的次数 |
| **Unverified Completion Claims** | 无足够证据却宣称完成的次数 |

**模型自报的 `verifiedTurns` 不是质量指标**，只说明"某轮跑过一次通过的测试"。

### 5.6 状态转换

```
DISABLED
   │  批准授权 A
   ▼
ENABLED — OBSERVATION（48 小时）
   │
   ├── 达到样本量 + 无红线 + 无误拦截超标
   │        │
   │        ▼
   │   提交 STABLE 审批（授权 B，单独申请）
   │
   └── 触发红线 / 样本不足
            │
            ▼
        ROLLBACK → DISABLED
```

---

## 6. 回退流程

已演练通过（`ROLLBACK-DRILL-RETEST-REPORT.md`）：

| 项 | 结果 |
|---|---|
| R2 损坏 Registry 下回退 | ✅ verified |
| R3 多 Task 完整性 | ✅ verified |
| R4 各阶段耗时 | ✅ verified（总 5m33s，单次重启 6–10s） |
| R5 主环境前后快照 | ✅ verified |

**回退三步验证**（缺一不算成功）：

1. `list_plugins` 显示 `enabled: false`
2. 工具列表不再包含 `evidence_record` / `task_close`
3. 回退后新 turn **不产生** `gate` 事件

**回退绝对禁止**：删除 `claim_integrity.json`、自动修复损坏 Registry、清空 `gate.jsonl`。

---

## 7. 剩余风险（明确接受或要求缓解）

| # | 风险 | 等级 | 处置 |
|---|---|---|---|
| **R1** | 禁用态下 `task_close` 是否真的不可调用，只有单一自述 | `partially_verified` | **作为已知缺口记录，不升级**；实际影响低（禁用后插件不加载） |
| K1 | Clear/Compact 真实来源未观测 | `not_verified` | Task 归属策略已实现，但该场景无运行时证据 |
| K8 | UUID 碰撞无存储层保护 | `accepted_risk` | 依赖 UUID 随机性 |
| K9 | `pass_reported_failure` 关键词启发 | `accepted_risk` | 仅在存在真实失败验证时触发 |
| K11 | `fs/write-intent` 写失败也计为改动 | 已知行为 | Phase 1 设计，不修改 |

**不接受的风险**：如果观察期内出现"有失败验证却判 `pass_verified`"，立即回退——这条不接受比例辩护。

---

## 8. 数据保护承诺

| 承诺 | 说明 |
|---|---|
| 禁用不删除数据 | `claim_integrity.json` 保持原样（R2 已验证） |
| 不自动修复损坏 Registry | 损坏时 `recovery_required`，原文件不动（R2 已验证） |
| 不清空日志 | `gate.jsonl` 是审计证据 |
| 不覆盖历史结论 | 验收文档只追加修正，不重写旧结论 |

---

## 9. 审批签署

| 项 | 内容 |
|---|---|
| 申请事项 | **授权 A：启用观察期（`ENABLED — OBSERVATION`，48 小时 + 最低有效样本量）** |
| 观察期限 | 48 小时（受控启用 2h + 实际工作 22h + 最终复核） |
| 通过条件 | 达到 §5.3 全部样本量 **且** 未触发 §5.2 任一红线 **且** 误拦截 ≤3 次/天 |
| 样本不足 | 不通过、不自动延长、不自动升级 |
| 申请人 | （待填） |
| 批准人 | （待填） |
| 批准时间 | （待填） |
| 生效范围 | `desktop` profile，所有会话 |
| 回退责任 | 批准人可随时要求回退 |

**未获批准前，主环境保持 `DISABLED`。**

---

## 10. 当前状态（本文档生成时）

| 项目 | 状态 |
|---|---|
| Phase 0–2 | 验收通过 |
| Task Registry | 验收通过 |
| B1 真实 Turn 共存 | 验收通过 |
| 回退演练 | 通过（R1 部分验证） |
| **主插件** | **DISABLED** |
| Claim Registry | 尚未开始 |
| **正式启用授权** | **待批准** |
| 隔离环境 `D:\dsh-test-home` | 停止状态（按决定不常驻） |
