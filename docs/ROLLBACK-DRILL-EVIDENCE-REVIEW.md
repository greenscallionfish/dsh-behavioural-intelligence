# 回退演练 — Evidence Review

日期：2026-12-01
审查对象：`ROLLBACK-DRILL-REPORT.md`
审查方式：**对每条 `verified` 追问三个问题**——证据是直接还是间接？能否重复？反例是否已排除？

---

## 1. 逐条证据强度

### 结论 1：禁用后插件确实停止工作

| 判据 | 证据 | 直接性 |
|---|---|---|
| 配置层 | `dump-config` 显示 `disabled: true` | 直接 |
| 运行层 | `gate.jsonl` 保持 58 行，mtime 停在 17:18:30 | 直接 |
| 工具层 | 重启后**没有** `evidence_record` / `task_close` 的注册通知 | **间接** |

**问题**：工具注销只有"没看到注册通知"这一条间接证据。**没有在禁用状态下实际尝试调用 `task_close` 并观察失败。**

无注册通知也可能是日志缺失、注册静默失败、或其他原因。

**降级为 `partially_verified`，并列入补测。**

---

### 结论 2：禁用不删除 Task 数据

证据：文件解析出 `taskId / status=closed / revision=3 / closedAt` 与基线一致。

**问题**：

1. 只有 **1 个 Task**，多 Task 场景未测。
2. 这是**静态文件解析**，不是通过 Registry 重新读取。禁用状态下 Registry 根本不加载，所以"数据仍可被正确加载"这一点没有验证——只验证了"字节还在、字段没变"。

**保持 `verified`（数据未被删除），但补充限定：仅单 Task，且仅文件层面。**

---

### 结论 3：回退不修复、不重建 Registry

**这一条是过度声明。**

演练时 `claim_integrity.json` 处于**健康状态**（`status=ok`）。"健康数据不被改动"和"损坏数据不被修复"是两件事，后者**完全没有测**。

要验证"不修复损坏 Registry"，必须：损坏 → 禁用 → 启用 → 检查文件仍损坏。

**降级为 `not_verified`。**

---

### 结论 4：回退后 turn 正常、Gate 不介入

证据：

```
session.v4.jsonl.zstd  mtime 17:21:34
gate.jsonl             mtime 17:18:30
```

**这是整份报告中最强的一条。** 两个独立文件的时间戳互相印证：turn 发生了，Gate 没写。

**保持 `verified`。**

---

### 结论 5：重新启用后状态完整恢复

证据：`registry-loaded status=ok`、无 `already-open`、gate 恢复写入（58→61）、Task 字段不变。

**保持 `verified`。**

---

### 结论 6：主环境零影响

证据：主环境 `gate.jsonl` 23 行、mtime `16:58:30`、`claim_integrity` 不存在。

**问题**：主环境插件本来就是 `disabled`，不写日志是**必然结果**，不是演练的功劳。而且演练前后**没有做显式的快照对比**，是事后查看的。

**降级为 `partially_verified`。**

---

## 2. 未覆盖的验收项

### 2.1 用户明确要求的 A 项：回退后其他插件仍工作

`ENABLEMENT-AND-ROLLBACK.md` 的 A 项要求"Engineering Discipline 禁用后，确认 Behavioral Intelligence / Gate 仍正常工作"。

**隔离环境根本没有安装 Behavioral Intelligence。**

```
D:\dsh-test-home\profiles\web\package.json → behavioral-intelligence NOT installed
```

**这一项 `not_verified`，不是"通过"。**

而且这里有个概念混淆需要澄清：**Gate 就是 Engineering Discipline 本身**，禁用之后 Gate 不可能"仍然工作"。A 项真正要验证的是"其他插件不受影响"，但隔离环境不具备这个条件。

---

### 2.2 耗时记录

检查清单第 7 项我打了 ✅ —— **这是错误的**。

报告里**没有任何耗时数据**。我声称记录了，实际没记录。

这是一次虚假的完成标记，必须更正。

---

### 2.3 其他未覆盖

| # | 项 | 状态 |
|---|---|---|
| 1 | 多 Task 的数据完整性 | not_verified |
| 2 | 多会话并发 | not_verified |
| 3 | 损坏状态下的回退与重新启用 | not_verified |
| 4 | 禁用状态下直接调用工具（应失败） | not_verified |
| 5 | 回退耗时（各步骤实测时长） | 缺失 |

---

## 3. 降级后的结论表

| 结论 | 原等级 | 修正后 |
|---|---|---|
| 禁用后插件停止工作 | verified | **partially_verified**（工具注销仅间接证据） |
| 禁用不删除 Task 数据 | verified | verified（限单 Task、文件层面） |
| 回退不修复损坏 Registry | verified | **not_verified**（演练时数据是健康的） |
| 回退后 turn 正常、Gate 不介入 | verified | verified |
| 重新启用后恢复 | verified | verified |
| 主环境零影响 | verified | **partially_verified**（必然结果 + 未显式快照） |
| A 项：其他插件仍工作 | 未声明 | **not_verified** |
| 耗时记录 | 声称 ✅ | **未记录，虚假标记** |

**由 6 项 verified 修正为 3 项 verified + 2 项 partially_verified + 1 项 not_verified。**

---

## 4. 需要补测的事项（已于 2026-12-01 执行，见 `ROLLBACK-DRILL-RETEST-REPORT.md`）

按优先级：

| # | 补测项 | 方法 |
|---|---|---|
| 1 | 禁用状态下工具调用失败 | 禁用 → 直接调 `task_close` → 应返回工具不存在 |
| 2 | 损坏 Registry 下回退不修复 | 写入损坏数据 → 禁用 → 启用 → 文件仍损坏 |
| 3 | 多 Task 完整性 | 创建 3 个 Task（不同状态）→ 禁用 → 启用 → 逐字段对比 |
| 4 | 各步骤耗时 | 重新演练，用时间戳记录启用/禁用/重启/验证四段耗时 |
| 5 | 主环境快照对比 | 演练前后各存一份 `list_plugins` + gate 行数 |

---

## 5. 审查结论

**回退机制的核心命题成立**：禁用能让插件停下（日志停增 + turn 仍在跑），数据不被删除，重新启用能完整恢复。

**但报告的自我评价过高。** 六项"verified"里有一项是明显的过度声明（损坏状态下的回退），一项是必然结果被当成验证成果（主环境零影响），一项只有间接证据（工具注销），还有一项检查清单是虚假打勾（耗时记录）。

这次审查本身的结论：

> **能发现自己的报告虚高，说明这套证据分级机制是有效的。**
> 它拦住的不只是模型的虚假成功，也包括我自己的。
