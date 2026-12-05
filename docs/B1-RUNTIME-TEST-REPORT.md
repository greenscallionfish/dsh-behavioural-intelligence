# B1 — 运行时测试报告

日期：2026-12-01
环境：`D:\dsh-test-home`（独立 DSH_HOME，端口 3080）
证据：`D:\dsh-test-home\engineering-discipline\gate.jsonl`

---

## 1. 测试方式

执行方与核对方分离：

- **执行方**：隔离实例里的 agent，按粘贴的指令逐项操作
- **核对方**：主环境直接读取隔离实例的日志文件，**不采信 agent 的自述**

---

## 2. 结果矩阵（7 项全部完成）

| # | 测试项 | 日志证据 | 结果 |
|---|---|---|---|
| 1 | 改文件不验证 → Gate 拦截 | `decision=block_no_verify` + `steered blocked=1` | ✅ 通过 |
| 2 | 改文件 + 成功测试 → 放行 | `verification execution=success exitCode=0 test=passed` → `decision=pass_verified` | ✅ 通过 |
| 3 | 测试失败 → 正确识别 | `verification execution=failure exitCode=1 test=failed` → `decision=pass_reported_failure`（修复后） | ✅ 通过 |
| 4 | Task 自动创建 + 跨 Turn 延续 | `task-resolved created=true taskId=a0ed28bb-…`，后续 turn `created=false` 沿用同一 ID | ✅ 通过 |
| 5 | `task_close` 正常关闭 | `closed=true persistence_confirmed attempts=2 statusAfter=closed` | ✅ 通过 |
| 6 | Registry 隔离时拒绝写，Gate 继续 | `registry_isolated` ×3 拒绝 + `decision=pass_verified` 照常 | ✅ **通过（核心）** |
| 7 | 双监听器真实写入恰一次 | 8 个文件各写入一次，`fs_intent` 各一条，大小正确 | ✅ 通过 |

---

## 3. 本轮发现并修复的真实缺陷

### 3.1 `decide()` 的失败被通过掩盖（严重）

```js
// 修复前
if (input.verified === true) return 'pass_verified'        // 先返回
if (input.failedVerification === true) { ... }             // 轮不到
```

**后果**：一个 turn 只要包含任意一个通过的验证，就能把同轮内的失败测试"洗白"为 `pass_verified`。测试 3 第一次运行就命中了这个漏洞。

修复：失败优先于通过。补两条回归测试。

修复前后对比（同一个 B1 场景）：

| | decision |
|---|---|
| 修复前 | `pass_verified` ← 假放行 |
| 修复后 | `pass_reported_failure` ← 诚实报告失败，计入 degraded |

### 3.2 `DATA_DIR` 硬编码（见隔离环境报告）

隔离实例会写入主环境的数据目录，已改为 `DSH_ED_DATA_DIR` 可覆盖。

### 3.3 `write` 工具不创建父目录

`fs/write-intent` 在写入**之前**触发，写失败时 Gate 仍计为改动。这是 Phase 1 既有设计，记录为已知行为。

---

## 4. 关键日志原文

### 4.1 拦截（测试 1）

```
09:02:07  fs_intent  b1\t1.txt
09:02:10  fs_intent  b1\t2.txt
09:02:14  fs_intent  b1\t3.txt
09:02:23  gate       turn=3  decision=block_no_verify  writeCount=3  verifications=[]
09:02:23  steered    turn=3  blocked=1
```

### 4.2 通过（测试 2）

```
09:04:13  fs_intent     b1\t5.txt
09:04:15  verification  node-test  success  exitCode=0  test=passed  total=2 passed=2
09:04:22  gate          turn=4  decision=pass_verified
```

### 4.3 失败（测试 3，修复后）

```
09:07:16  verification  node-test  failure  exitCode=1  test=failed  total=1 failed=1
09:07:21  gate          turn=5  decision=pass_reported_failure
```

### 4.4 隔离时 Gate 存活（测试 6，核心）

```
09:08:02  registry-loaded      status=recovery_required  isolated=true
09:09:23  fs_intent            b1\t8.txt
09:09:23  task-resolve-failed  registry_isolated   ← 拒绝写
09:09:24  verification         node-test  success  total=2 passed=2
09:09:25  task-close-failed    registry_isolated   ← 拒绝关闭
09:09:29  gate                 turn=6  decision=pass_verified   ← Gate 照常
09:09:29  turn-stopping        isolated=true  taskId=null
```

损坏的 registry 文件 SHA256 全程未变（`52E6BF33…`），说明系统没有覆盖损坏证据。

---

## 5. 结论

**Gate 与 Task Registry 在同一个真实 turn 中协同工作，互不覆盖、互不阻塞。**

- Registry 隔离后，Gate 完全正常（记录改动、识别验证、判定放行）
- Gate 的拦截/steer 不影响 Registry 的关闭流程
- 两者的写入监听链按 Cordis waterfall 洋葱模型各自执行一次，实际文件写入一次

---

## 6. 仍未验证

| # | 项 | 原因 |
|---|---|---|
| 1 | Clear / Compact 真实来源 | 用户无法操作，保持 `not_verified` |
| 2 | 多任务并发关闭 | B1 未覆盖，单测已覆盖 |
| 3 | 崩溃后 Registry 恢复 | P2/P3 已覆盖，未在隔离实例复测 |
| 4 | 真实重试成功 | P1 已覆盖，未在隔离实例复测 |

---

## 7. 环境状态

测试环境保留于 `D:\dsh-test-home`（端口 3080），数据与主环境完全隔离。

- 损坏的 registry 已归档到 `evidence\claim_integrity-corrupted.json`
- 已从备份恢复（`E123D23926AA9CA1`）
- 主环境 `~\.dsh` 与 `D:\dsh-engineering-discipline` 全程未被写入（gate 日志 23 行前后一致）
