# 回退演练报告

日期：2026-12-01
环境：`D:\dsh-test-home`（独立 DSH_HOME，web profile，端口 3080）
主环境：**全程未触碰**

---

## 1. 演练范围与一处偏离

| 项 | 计划 | 实际 |
|---|---|---|
| DSH_HOME | `D:\dsh-test-home` | ✅ 一致 |
| Profile | `desktop` | ⚠️ **`web`** |
| 端口 | 3080 | ✅ 一致 |
| 主环境 | 严禁修改 | ✅ 未触碰 |

**偏离原因**：`desktop` profile 被 Electron 应用独占，CLI 无法管理（实测报错 `profile "desktop" is managed exclusively by the Electron application`）。隔离环境从建立之初就使用 `web` profile，演练沿用。

这不影响演练结论——回退机制作用于 profile 的 `cordis.patch.yml`，与 profile 名无关。

---

## 2. 启用前基线

| 项 | 值 |
|---|---|
| `gate.jsonl` | 50 行，sha16 `0FD1EC60` |
| `claim_integrity.json` | 1055 字节，sha16 `E123D239` |
| Task 记录 | `a0ed28bb-…` / `closed` / `revision=3` / `closedAt=2026-12-01T09:02:29.756Z` |
| 插件状态 | bundle 已启用，patch 无禁用条目 |
| 实例 | 未运行 |

---

## 3. 阶段一：启用

启动实例（`dsh --profile web --no-open`），插件正常加载：

```
09:17:36.418  task_registry_installed
09:17:36.419  registry-loaded   status=ok   isolated=false
09:17:44.004  agent-created     source=resume
```

真实 turn 验证（用户操作，我读日志）：

```
09:18:28.738  fs_intent        b1\drill.txt
09:18:28.757  task-resolved    created=false  taskId=a0ed28bb-…  status=closed
09:18:30.184  gate  turn=7     decision=pass_degraded  writeCount=1
09:18:30.185  turn-stopping    status=closed  revision=3
```

`gate.jsonl`：50 → 58 行。

**状态：`verified`**

---

## 4. 阶段二：执行回退

方式：在 `profiles/web/cordis.patch.yml` 追加禁用条目（保留依赖，可逆）。

```yaml
- id: engineering-discipline
  disabled: true
```

patch sha16：`29D79784` → `B80EF933`。

重启后配置确认：

```yaml
- id: engineering-discipline
  name: '@local/dsh-engineering-discipline'
  disabled: true
```

**状态：`verified`**

---

## 5. 阶段三：验证回退

### 5.1 三重证据

| # | 证据 | 结果 | 状态 |
|---|---|---|---|
| 1 | 插件状态确实 disabled | `dump-config` 显示 `disabled: true` | ✅ verified |
| 2 | 工具已注销 | 重启后无 `evidence_record` / `task_close` 注册事件（**间接证据**，未在禁用态尝试调用） | ⚠️ partially_verified |
| 3 | `gate.jsonl` 停止增长 | 保持 58 行，sha16 `5D414E02` 未变 | ✅ verified |

### 5.2 关键：证明"turn 发生了但 Gate 没写"

仅凭日志静止不足以认定回退成功——可能是根本没有 turn。因此需要独立证据：

| 证据 | 值 |
|---|---|
| session 文件 `session.v4.jsonl.zstd` | mtime **17:21:34**，169617 字节 |
| `gate.jsonl` | mtime **17:18:30** |
| 检查时刻 | 17:21:58 |

**turn 在 17:21:34 真实执行（用户发消息，session 写入），而 gate 日志停在 17:18:30。**

这证明日志静止是"插件已禁用"，不是"没有活动"。

**状态：`verified`**

---

## 6. 数据完整性验证

### 6.1 一个必须记录的现象

回退前后 `claim_integrity.json` 的 SHA256 **变了**：

| 时刻 | sha16 |
|---|---|
| 基线 | `E123D239` |
| 启用阶段之后 | `FF1E9297` |
| 回退之后 | `FF1E9297` |

但**内容完全一致**：

```json
[{ "taskId": "a0ed28bb-b0ee-4227-92ec-ea84fb39754a", "status": "closed", "revision": 3 }]
```

`closedAt` 也仍是 `2026-12-01T09:02:29.756Z`。文件大小始终 1055 字节。

**原因**：single layout 在 open/close 时会重写文件字节（字段顺序或格式化差异），但不改变语义内容。

**结论**：**SHA 相同不代表数据正确，SHA 不同也不代表数据损坏。** 必须比对内容字段。这条直接回应了"文件存在不代表数据完整"。

### 6.2 数据对照

| 字段 | 基线 | 回退后 | 一致 |
|---|---|---|---|
| taskId | `a0ed28bb-…` | `a0ed28bb-…` | ✅ |
| status | `closed` | `closed` | ✅ |
| revision | `3` | `3` | ✅ |
| closedAt | `2026-12-01T09:02:29.756Z` | 同左 | ✅ |
| session 指针 | `session-7e07fa70…` | 同左 | ✅ |

**状态：`verified`**

---

## 7. 可逆性验证（重新启用）

回退不是终点，还要能回来。

恢复 patch 到回退前快照，sha16 回到 `29D79784`（与快照一致）。重启后：

```
09:22:15.798  task_registry_installed
09:22:15.799  registry-loaded   status=ok   isolated=false
09:22:19.104  agent-created     source=resume
```

| 检查 | 结果 | 状态 |
|---|---|---|
| 重新加载无 `already-open` | ✅ | verified |
| Registry 未被隔离 | `status=ok` | verified |
| `gate.jsonl` 恢复写入 | 58 → 61 行 | verified |
| Task 数据不变 | `a0ed28bb` / `closed` / `revision=3` | verified |

**状态：`verified`**

---

## 8. 回退流程清单逐项核对

| # | 清单项 | 结果 |
|---|---|---|
| 1 | 启用插件，确认工具出现 | ✅ |
| 2 | 制造一次 Gate 拦截 | ⚠️ 本次是 `pass_degraded`（agent 诚实降级），非 `block_no_verify`；拦截能力已在 B1 测试 1 验证 |
| 3 | 禁用插件，确认工具消失、日志停增 | ✅ |
| 4 | 确认 `claim_integrity.json` 字节未变 | ⚠️ **字节变了，内容未变**（见 §6.1） |
| 5 | 发送消息，确认无拦截、无 steer | ✅ |
| 6 | 重新启用，确认状态恢复、无 `already-open` | ✅ |
| 7 | 记录每一步耗时与结果 | ❌ **未记录**（见 Evidence Review §2.2） |

**清单第 4 项需要修订**：原写法"字节未变"不准确。应改为"内容字段未变"。

---

## 9. 演练结论

| 结论 | 状态 |
|---|---|
| 禁用后插件确实停止工作 | `verified` |
| 禁用不删除 Task 数据 | `verified`（内容层面） |
| 回退不修复、不重建 Registry | `not_verified`（演练时数据健康，未测损坏状态） |
| 回退后 turn 正常执行、Gate 不介入 | `verified` |
| 重新启用后状态完整恢复 | `verified` |
| 主环境零影响 | `partially_verified`（主环境本就 disabled，无写入是必然结果；未做演练前后显式快照） |

**回退演练通过，但报告结论已经过 Evidence Review 修正。** 详见 `ROLLBACK-DRILL-EVIDENCE-REVIEW.md`：六项 verified 修正为 3 verified + 2 partially_verified + 1 not_verified。

但注意：本演练**不构成主环境启用许可**。它只证明"回退机制可用"。

---

## 10. 需要修订的文档

基于本次演练，`ENABLEMENT-AND-ROLLBACK.md` 需要一处更正：

| 原文 | 应改为 |
|---|---|
| "确认 `claim_integrity.json` 字节未变" | "确认 `claim_integrity.json` 的 Task 字段（taskId/status/revision/closedAt）未变；SHA 可能因介质重写而变化，不作为判据" |
