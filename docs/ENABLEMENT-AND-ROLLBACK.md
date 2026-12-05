# 启用、观察与回退 — 操作规范

日期：2026-12-01
状态：**规范已定义，尚未执行启用**

本文件回答一个工程问题：**怎么安全地把它打开，又怎么在必要时安全地关掉。**

---

## 0. 先纠正一个容易说错的事

**DSH 的插件启用是 Profile 级，不是 Workspace 级。**

实测依据（`TASK-REGISTRY-INTEGRATION-AUDIT.md` §Profile 审计）：

- 插件安装在 `$DSH_HOME/profiles/<name>/package.json` 并写进 `cordis.patch.yml`
- 启用状态对整个 profile 生效，profile 内的**所有会话**共享
- `storages/` 在 `$DSH_HOME` 根目录，不按 workspace 或 profile 分离

因此：

| 说法 | 是否成立 |
|---|---|
| "只在某一个 workspace 启用" | ❌ **不成立**，DSH 没有这个粒度 |
| "在 desktop profile 内启用（影响所有会话）" | ✅ 成立 |
| "在独立 `DSH_HOME` 实例内启用（完全隔离）" | ✅ 成立 |

**本规范只描述后两种，不承诺 Workspace 级隔离。**

---

## 1. 状态定义

### DISABLED（当前正式状态）

- `cordis.patch.yml` 中没有启用条目
- `plugin_manager` 显示 `enabled: false`
- 证据：主环境 `gate.jsonl` 停止增长

### ENABLED — OBSERVATION（受控启用）

- 已启用，观察期开始
- **只观察，不调整任何策略参数**（阈值、模式串、重试次数都不动）
- 观察期建议 7 天
- 期间如触发 §5 任一判据，立即进入回退

### STABLE（观察期通过）

- 观察期结束，指标无异常
- 仍然**不等于获批上线**，需单独审批
- 进入 STABLE 后可以开始考虑调整参数，但每次调整都要单独记录

### ROLLBACK → DISABLED

- 执行回退后的状态
- 保留全部审计证据（日志、存储、配置快照）
- 回退不是"删除"，是"停止"

---

## 2. 启用流程

```
1. 快照当前状态
   ├─ plugin_manager list_plugins（记录 enabled 状态）
   ├─ 记录 ~/.dsh/profiles/desktop/cordis.patch.yml 的 SHA256
   └─ 记录 D:\dsh-engineering-discipline\gate.jsonl 当前行数

2. 启用
   plugin_manager set_plugin { target: "@local/dsh-engineering-discipline", enabled: true }

3. 立即验证（同一分钟内）
   ├─ list_plugins 显示 enabled: true
   ├─ 工具列表出现 evidence_record 与 task_close
   └─ 发一条普通消息，确认无异常、无拦截

4. 观察期开始
   └─ 记录开始时间、首次 gate 决策时间
```

**启用前必须确认**（任一不满足则不启用）：

- [ ] 81 项测试在工作副本与仓库副本都通过
- [ ] 主环境 `storages/claim_integrity.json` 不存在或内容合法
- [ ] 回退流程已在隔离环境演练过一次（见 §4）

---

## 3. 回退流程

### 3.1 触发条件

见 §5。**任一条件成立即回退，不需要等观察期结束。**

### 3.2 步骤

```
1. 快照回退前状态
   ├─ gate.jsonl 当前行数与 SHA256
   ├─ storages/claim_integrity.json 的 SHA256（若存在）
   ├─ 当前 stats.json 内容
   └─ 记录回退原因（必须写，事后审计依赖它）

2. 禁用
   plugin_manager set_plugin { target: "@local/dsh-engineering-discipline", enabled: false }

3. 验证禁用生效
   ├─ list_plugins 显示 enabled: false
   ├─ 工具列表中 evidence_record / task_close 消失
   └─ 发一条消息，确认 gate.jsonl 不再增长

4. 检查 Gate 是否恢复正常
   ├─ 新的 turn 不再产生 gate 决策
   ├─ 不再收到 steer 消息
   └─ 若仍被拦截 → 说明禁用未生效，立即升级

5. 数据保留确认
   ├─ storages/claim_integrity.json 仍存在且字节未变
   └─ 不清空、不删除、不"修复"任何 Task 记录

6. 记录回退结果
   └─ 追加到 ROLLBACK-LOG.md：时间、原因、触发条件、恢复验证结果
```

### 3.3 回退时绝对禁止的操作

| 禁止 | 原因 |
|---|---|
| 删除 `storages/claim_integrity.json` | Task 历史是审计证据 |
| 自动"修复"损坏的 registry | 覆盖唯一证据 |
| 为了让 Gate 停下来而清空 `gate.jsonl` | 丢失现场 |
| 回退后立即重新启用 | 未分析原因前的重启会掩盖问题 |

---

## 4. 回退演练清单（启用前必做）

在**隔离环境**（`D:\dsh-test-home`）完整走一遍：

- [ ] 启用插件，确认工具出现
- [ ] 制造一次 Gate 拦截（改文件不验证）
- [ ] 禁用插件，确认工具消失、gate 日志停增
- [ ] 确认 `claim_integrity.json` 的 Task 字段（taskId/status/revision/closedAt）未变（**SHA 可能因介质重写变化，不作判据**）
- [ ] 发送消息，确认无拦截、无 steer
- [ ] 重新启用，确认状态恢复、无 `already-open`
- [ ] 记录每一步的实际耗时与结果

**任一步失败，禁止在主环境启用。**

---

## 5. 回退判据（量化）

| 事件 | 判定 | 处理 |
|---|---|---|
| Gate handler 异常 | `gate.jsonl` 出现 `handler_error` | 立即调查；同一 turn 内出现 ≥2 次则回退 |
| **错误放行** | 有失败验证却判 `pass_verified` | **立即回退**，不观察、不等待 |
| Registry 数据损坏 | `registry-loaded status=recovery_required` | 隔离 Registry，禁止写入；Gate 可继续 |
| 误拦截反复出现 | 用户确认的误拦截 ≥3 次/天 | 暂停启用，分析原因 |
| **Task 关联错误** | 证据归属到错误 Task | **立即回退** |
| 日志统计异常 | stats.json 数值与日志不符 | 暂停验收，不得宣布稳定 |

### 底线

> **不能因为系统总体运行正常，就忽略一次证据归属错误或错误放行。**

一次错误放行的严重性高于一百次正确放行。这不接受"比例上还好"的辩解。

---

## 6. 观察期指标（首周，只观察不调整）

| 指标 | 来源 | 观察内容 |
|---|---|---|
| Gate Decisions | `gate.jsonl` 的 `ev: gate` | 各类决策计数：pass_verified / pass_degraded / block_* |
| Blocked Turns | `ev: steered` | 拦截次数与 turn 分布 |
| Degraded Rate | `stats.json` 的 `degradedRate` | 趋势，不看绝对值 |
| Gate Errors | `ev: handler_error` | **必须为 0** |
| Registry Errors | `ev: task_registry_*`、`registry-loaded` | 应全为 `status: ok` |
| Task Lifecycle | `ev: task-resolved`、`task-close` | 创建/延续/关闭是否成对出现 |
| Recovery Events | `registry-loaded status=recovery_required` | 出现即调查 |
| **False Block Reports** | 用户人工确认 | 你判定为误拦截的次数，**单独记录，不进 stats** |
| **Unverified Completion Claims** | 人工复核 | 无足够证据却宣称完成的次数 |

### 特别说明

**不要把模型自报的成功率当作质量指标。** `verifiedTurns` 只能说明"某一轮跑过一次通过的测试"，不能说明"这个任务真的做对了"。

人工复核的那两项（False Block / Unverified Completion）才是真正的质量信号。

---

## 7. 三个必答问题

### Q1：能否在不删除任何 Task 数据的情况下禁用？

**能。** 禁用是 `plugin_manager set_plugin enabled: false`，不触碰文件系统。`storages/claim_integrity.json` 保持原样。证据：A7 已验证"卸载插件后数据仍在，SHA256 不变"。

### Q2：能否在禁用后恢复原有 Gate 行为？

**能，且是确定的。** Phase 0–2 的 Gate 逻辑与 Task Registry 完全独立，禁用只移除插件加载，不改变任何已有代码。

但要注意**反向**：如果 Gate 本身出了问题，禁用是让它停下的手段，不是"恢复"——因为 Gate 就是 Phase 0–2 的主体。

### Q3：能否通过日志证明回退确实生效？

**能。** 三重证据：

1. `plugin_manager list_plugins` 显示 `enabled: false`
2. 工具列表不再包含 `evidence_record` / `task_close`
3. 回退后新 turn **不产生** `gate` 事件（`gate.jsonl` 行数停止增长）

三条同时成立才算回退成功。任何一条不成立都要升级处理。

---

## 8. 当前状态

| 项 | 状态 |
|---|---|
| 本规范 | ✅ 已定义 |
| 回退演练 | ❌ 未执行（启用前必做） |
| 主插件 | **DISABLED** |
| 启用审批 | ❌ 未提交 |

**本文件不授权启用。启用需单独审批。**

---

## 附录：演练状态（2026-12-01 已执行）

回退演练已在隔离环境完成并通过，详见 `ROLLBACK-DRILL-REPORT.md`。

| 结论 | 状态 |
|---|---|
| 禁用生效、工具注销、日志停增 | verified |
| 禁用不删数据（内容层面） | verified |
| 回退后 turn 正常、Gate 不介入 | verified |
| 重新启用后状态完整恢复 | verified |

**演练通过不等于获批启用。** 主环境启用仍需单独审批。
