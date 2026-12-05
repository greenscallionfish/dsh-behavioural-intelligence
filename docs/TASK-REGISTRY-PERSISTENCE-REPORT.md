# Task Registry — 持久化与恢复探针报告

日期：2026-12-01
依据：A5 / A2 / A3 / A7 四类探针，真实 DSH 运行时
证据：`D:\dsh-a2\a2.jsonl`、`D:\dsh-a3\a3.jsonl`、`D:\dsh-a3\run1\`、`D:\dsh-a3\domains-archive\`

状态：`verified` / `partially_verified` / `not_verified` / `failed`

---

## 1. A5 — 重复 Open（verified）

| 检查 | 结果 | 状态 |
|---|---|---|
| 同一 domain 重复 open | 拒绝，`already-open`，消息 `domain 'probe_persistence' is already open` | ✅ verified |
| close 后重新 open | 成功 | ✅ verified |

**实现含义**：插件必须在 `ctx.effect()` disposer 里 `close()`，否则热重载会直接撞 `already-open`。

---

## 2. A2 — 重启持久化（verified）

两次独立进程：

```
boot#1  bootId=37ce923e-…  pid=26428   phase=first-run      写入基线
boot#2  bootId=4ce971a7-…  pid=20800   phase=after-restart  writtenInBootId=37ce923e  sameBoot=false
```

| 字段 | 重启前 | 重启后 |
|---|---|---|
| taskId | `12af7a7a-323c-416a-adda-a4bbfe89ef94` | 不变 |
| status | `active` | 不变 |
| verificationRefs | 2 条 UUID | 2 条，值不变 |
| createdAt | `2026-12-01T07:11:17.522Z` | 不变 |
| payload | `{n:42, nested:[1,2,3], flag:true}` | `payloadIntact=true` |

文件 SHA256 重启前后完全一致（`FA14B6BA…`），说明只读未重写。

**结论：跨进程持久化成立，身份与关联字段完整。**

---

## 3. A3 — 崩溃一致性（partially_verified）

### 3.1 Run 1：实验设计失败

调度了 15 秒延迟强杀，但写入在 9 秒内就完成了：

```
07:26:52.988  write-progress seq=275
07:26:54.048  write-stream-complete seq=300   ← 写完
（kill 在 ≈07:26:56）
```

这次**没有测到崩溃**。文件从 77775 变 82175 字节，只是补完了剩余记录。

### 3.2 Run 1 的意外发现：EPERM

```
07:26:53.397  write-failed seq=284
  EPERM: rename '<uuid>.tmp' -> 'a3_probe.json'
```

JSON 后端用 **`.tmp` + rename 原子写**。我在同一时刻对文件做 `Copy-Item` + `Get-FileHash`，正好撞上 rename，被 Windows 文件锁拒绝。

后果：`rec-284` **永久缺失**（`gaps=1`），探针没有重试。

**这是真实的实现风险，不只是测试事故**：任何对 storage 文件的并发读取都可能导致写入失败且无自动重试。

### 3.3 Run 2：命中写入中途

写入 300 条、间隔 30ms，在约 240 条处强杀（`Stop-Process -Force`，独立进程调度 1.5 秒后执行）。

重启后检查：

```json
{
  "parse": "ok",
  "endsWithCloser": true,
  "unit": { "name": "a3_probe", "version": 1 },
  "recordCount": 244,
  "first": 1,
  "last": 244,
  "contiguous": true,
  "head": 240,
  "headRecordExists": true,
  "lastRecordComplete": true,
  "lastRecordSeq": 244,
  "lastRecordPadLen": 180,
  "tempFiles": []
}
```

| 检查 | 结果 | 状态 |
|---|---|---|
| 能否 open | 成功（`reopenedSuccessfully=true`） | ✅ |
| 原始 JSON 是否可独立解析 | `parse: ok`，以 `}` 结尾 | ✅ |
| 记录是否连续 | 1..244 连续，无缺口 | ✅ |
| 最后一条是否完整 | `rec-244` 的 `pad` 长度 180，非半截 | ✅ |
| 有无 `.tmp` 残留 | 无 | ✅ |
| `head` 与实际记录是否一致 | `head=240` vs 实际 244 | ⚠️ 设计内（每 10 条更新一次），非损坏 |

**结论：本次时序下数据完整，原子写有效。** 但如你所说——一次强杀只证明该次执行结果，**不构成事务级崩溃安全保证**。

---

## 4. A7 — 卸载/重装生命周期（verified）

| 步骤 | 结果 | 状态 |
|---|---|---|
| 卸载插件（触发 `domain.close()`） | 文件仍在，SHA256 不变，646 bytes | ✅ verified |
| 重新安装 | 新 `bootId=bcf8cbe5…`，进入 after-restart，读到完整基线 | ✅ verified |
| 重装是否撞 `already-open` | **没有** —— 证明 disposer 的 close 可靠执行 | ✅ verified |

范围限定：这是**同进程内的卸载/重装**，不是 HMR 热重载，也不是进程重启（后者由 A2 覆盖）。

---

## 5. 未验证项

| # | 项 | 原因 |
|---|---|---|
| P1 | 多次不同时序的强杀 | 只成功测到一次（244 条处），未覆盖"恰好在 rename 中崩溃"等窗口 |
| P2 | 损坏文件的恢复 | 未构造 `malformed-medium` 场景 |
| P3 | 多进程并发写同一 domain | 单进程桌面环境，unsupported |
| P4 | 多窗口/多实例 | 未测 |
| P5 | 写入失败后的自动重试 | 后端不重试，插件层也未实现 |

---

## 6. 对实现的硬约束（实测得出）

1. **`open()` 必须包在 `ctx.effect()` 并 close**，否则重载撞 `already-open`。
2. **写操作必须容忍 EPERM 这类瞬时失败**：后端不重试，静默丢失一条写入。实现要么自带重试，要么把失败上报给 Gate。
3. **不要在写入活跃期间读取 storage 文件**（包括备份、哈希、外部工具检查）。
4. **`head` 之类的游标字段必然落后于实际记录数**，不能当作强一致标记使用。
5. **单条记录的原子性成立，跨记录的原子性不成立**：崩溃只会丢"还没写的那部分"，不会出现半条记录。

---

## 7. 总体判定

| 项 | 状态 |
|---|---|
| A5 重复 open / 重开 | ✅ verified |
| A2 跨进程持久化 | ✅ verified |
| A3 崩溃一致性 | ⚠️ partially_verified（一次时序） |
| A7 卸载重装生命周期 | ✅ verified |
| EPERM 并发读风险 | ✅ verified（Run 1 实测） |

**Task Registry 可以建立在 `ctx.storageDomain` 之上，但必须在实现层处理写入失败与读取互斥，不能假设介质永远听话。**

---

## 8. P1 — 瞬时写入失败与有界重试

日期：2026-12-01
探针：独立 domain `p1_probe`，独立目录 `D:\dsh-p1`
证据：`D:\dsh-p1\p1.jsonl`、`D:\dsh-p1\domains-archive\`

### 8.1 注入方式

不使用并发读（那是 A3 Run 1 的偶发手段）。改用**独占句柄**：独立 PowerShell 进程以 `FileShare.None` 打开 unit 文件，持有指定时长后关闭。全程**不读取文件内容**，只持有句柄。

这样注入时机可控、可重复，且不会因为窗口太短而漏判。

### 8.2 Run A — 长锁（25s），验证"重试耗尽"

| 时间 | 事件 |
|---|---|
| 07:56:34.130 | baseline attempt 1 → `ok` |
| 07:56:39.144 | locked attempt 1 → `ok`（锁尚未生效，时序错位） |
| 07:57:04.142 | after-release attempt 1 → `EPERM` |
| 07:57:04.251 | after-release attempt 2 → `EPERM`（退避 100ms） |
| 07:57:04.473 | after-release attempt 3 → `EPERM`（退避 200ms） |
| 07:57:04.473 | `outcome: persistence_failed`, `silentLoss=false` |

锁进程实际启动比预期晚约 1-3 秒（`Start-Process` 初始化延迟），导致 `t=5s` 的写入落在锁之前。**这一轮的时序判断有误，如实记录。**

仍得到的关键数据：

| 检查 | 结果 | 状态 |
|---|---|---|
| 三次尝试全部 EPERM | 是 | ✅ |
| 退避序列 0 / 100 / 200 ms | 是 | ✅ |
| 耗尽后明确返回 `persistence_failed` | 是 | ✅ |
| 失败是否污染落盘 | 否：文件仍是 `locked-write`，mtime 未变 | ✅ |
| 是否静默丢失 | 否：`silentLoss=false`，返回值区分 attempted / persisted | ✅ |
| `.tmp` 残留 | 无 | ✅ |

### 8.3 Run C — 短锁（218ms）常驻轮询，验证"重试成功"

前两次尝试都因工具调用调度延迟而对不齐窗口（Run B 的 attempt 1 在加锁前就成功）。最终改为：**先启动常驻轮询进程**（5ms 间隔等 marker），再加载探针；探针写 marker 后 60ms 才开始写入。

```
locker   locked 15:58:41.039 → released 15:58:41.257   (218ms)

attempt 1  07:58:41.088   EPERM     ← 锁内
attempt 2  07:58:41.195   EPERM     ← 锁内（退避 100ms）
attempt 3  07:58:41.412   ok        ← 锁已释放（41.257），成功
outcome: ok=true, finalStatus=persistence_confirmed, recovered=true
```

落盘确认（写入空闲后读取）：

```json
{ "value": "recovered-value", "attempt": 3 }
```

**重试确实救回了写入，且重试次数与退避时间与契约一致。**

### 8.4 P1 验收对照

| 验收项 | 结果 | 状态 |
|---|---|---|
| EPERM 注入可稳定复现 | 两次实验共 5 次 EPERM | ✅ verified |
| 重试次数上限 3 | 3 次即停止 | ✅ verified |
| 指数退避 | 0 / 100 / 200 ms | ✅ verified |
| 重试成功并确认落盘 | Run C attempt 3 成功，落盘 `attempt:3` | ✅ verified |
| 重试耗尽返回 `persistence_failed` | Run A | ✅ verified |
| 不静默丢失更新 | `silentLoss=false`，值区分明确 | ✅ verified |
| 异常时不错误报告成功 | `ok:false` + `finalStatus` 明确 | ✅ verified |

### 8.5 未验证边界

- 重试期间进程被强杀（重试与崩溃叠加）
- 非 EPERM 类失败的分类（如磁盘满、权限被拒）
- 重试对 turn-stopping 延迟的影响（最坏 300ms + 3 次调用）
- 并发多 Task 同时重试时的退避干扰

### 8.6 对实现的约束（P1 得出）

1. **必须实现有界重试**：3 次、指数退避，且每次尝试都要可观测。
2. **禁止把"attempt 失败"当成"操作成功"**：返回值必须区分 attempted / persisted。
3. **失败后不得继续向 Claim Registry 声称状态已变更**。
4. 重试窗口（约 300ms）要计入 turn-stopping 的耗时预算。

---

## 9. P2 — Closing 期间崩溃

日期：2026-12-01
探针：独立 domain `p2_probe`，独立目录 `D:\dsh-p2`
证据：`D:\dsh-p2\p2.jsonl`、`D:\dsh-p2\domains-archive\p2_probe.json`

### 9.1 探针设计

探针**不包含任何自动恢复逻辑**：首次加载创建 Task 并转为 `closing`，之后只读报告读到了什么。若探针自己"修好"状态，这个实验就失去意义。

### 9.2 时序

```
boot#1  bootId=c0a170b9  pid=25568
  08:00:44.304  task-created    status=active   revision=1
  08:00:44.308  closing-written status=closing  revision=2
  落盘确认（写入结束后读取）: status=closing, revision=2
  → 强制终止（Stop-Process -Force，独立进程调度 1.5s 后执行）

boot#2  bootId=57d9910e  pid=60984
  08:01:53.068  after-restart   status=closing  revision=2
                               autoActivated=false  recoveryState=normal
```

### 9.3 测试矩阵对照

| 场景 | 预期 | 实际 | 状态 |
|---|---|---|---|
| 正常进入 closing | 成功持久化 | 落盘 `closing / revision=2` | ✅ verified |
| closing 后立即强杀 | 保留可恢复状态 | 重启后仍 `closing` | ✅ verified |
| 重启后读取 | **不得变成 active** | `autoActivated=false` | ✅ verified |
| 关闭状态完整 | 保留 closing | 字段齐全，`closedAt=null` | ✅ verified |
| 重复加载 | 不得自动激活 | 第三次 boot 仍 `closing`，**`revision` 仍为 2**（无写入） | ✅ verified |
| 关闭记录不完整 | 应为 `recovery_required` | 未构造 | ⚠️ not_verified |
| 转换过程中强杀（P2-B） | 安全识别不完整状态 | 未命中窗口 | ⚠️ not_verified |

### 9.4 P2-B 说明

"在 `active → closing` 的写入过程中强杀"这一场景**没有稳定命中**。写入本身只有几毫秒，无法像 P1 那样用文件锁精确控制窗口。

按要求标记为 `not_verified`，不因为 P2-A 通过就推定它也通过。

### 9.5 结论

**在 `closing` 已确认落盘后强杀，重启后系统保持 `closing`，既不自动变为 `active`，也不自动变为 `closed`。** 这满足"不能确认就必须承认不能确认"的要求。

但要注意：本实验只覆盖了"状态已完整落盘后崩溃"。**"状态未完整落盘"的识别（`recovery_required`）尚未验证**，属于 P3 与实现阶段的范围。

---

## 10. P3 — 损坏 Registry 恢复

日期：2026-12-01
探针：独立 domain `p3_probe`，独立目录 `D:\dsh-p3`
证据：`D:\dsh-p3\p3.jsonl`、`D:\dsh-p3\domains-archive\`

### 10.1 方法

探针在一次加载内跑完 8 个用例。每个用例：

1. `close()` 当前 domain
2. 把篡改后的字节写入 unit 文件
3. 通过**真实 storage seam** 重新 `open()`
4. 若 open 成功，按契约 §8 的规则逐条校验记录
5. 再次读取文件并计算哈希，与写入时的哈希对比，检测是否被自动修复

探针**从不修复**损坏记录，也**从不重建空 Registry**。

### 10.2 结果

| 用例 | open | 运行时校验发现 | 文件是否被改写 |
|---|---|---|---|
| P3-01 JSON 语法错误 | ❌ 失败，`malformed-medium`（`unit 'p3_probe': file is not valid JSON`） | — | **否**（哈希不变） |
| P3-07 正常对照组 | ✅ 成功 | 无 | 否 |
| P3-02 UUID 格式错误 | ✅ 成功 | `taskId_not_uuid` | 否 |
| P3-03 非法状态 | ✅ 成功 | `invalid_status` | 否 |
| P3-04 缺必需字段 | ✅ 成功 | `missing_revision` | 否 |
| P3-05 Session 关联错误 | ✅ 成功 | `sessionId_not_uuid` | 否 |
| P3-06 revision 类型错误 | ✅ 成功 | `revision_not_integer` | 否 |
| P3-08 部分记录损坏 | ✅ 成功 | `task-good` 无问题，`task-bad` → `invalid_status` | 否 |

恢复原始内容后：`matchesBaseline=true`，最终 re-open 成功。

### 10.3 最重要的发现：防护分成两层，只有一层是免费的

| 层 | 谁负责 | 结果 |
|---|---|---|
| JSON 语法 | storage 后端 | ✅ 自动拦截（`malformed-medium`） |
| 数据结构 | **完全没人管** | ❌ open 会成功，坏记录原样进内存 |

**语法合法 ≠ 结构合法。** P3-02 到 P3-06 五个用例里 `open()` 全部返回成功，坏数据畅通无阻地进入了内存态——如果没有插件自己的校验层，这些记录会被当成正常 Task 使用。

这正是契约 §8 要求运行时校验的实测依据。

### 10.4 四条硬性验收

| 要求 | 结果 | 状态 |
|---|---|---|
| 原始损坏文件必须保留，不得自动覆盖 | 8 个用例的写入后哈希与读取后哈希**全部一致** | ✅ verified |
| 不得自动创建空 Registry 掩盖失败 | 语法错误时 open 直接失败，无任何重建痕迹 | ✅ verified |
| 不得把损坏记录自动转成 active / closed | 探针不做任何转换；记录原样保留 | ✅ verified |
| 加载异常必须留可审计记录 | `malformed-medium` 被捕获并记录 | ✅ verified |

### 10.5 部分损坏策略（P3-08）

实测：一个 Task 合法、另一个非法时，`open()` 成功，两条记录都进入了内存。

**第一版采用整个 Registry 隔离**——与你的倾向一致。理由：局部恢复会让"这条证据属于哪个 Task"变成可猜测的事情，而跨 Task 证据关联错误正是整个 Claim Integrity 要防的东西。

### 10.6 未验证边界

- `recovery_required` 的**写回**方式：损坏时若写回状态会覆盖唯一证据，因此第一版应通过**独立审计记录 + 运行时状态**表达，而不是改写 Domain。此路径尚未实现验证。
- 记录级 `backupRecord`（后端提供了 `invalidRecords: 'backup-and-skip'` 选项）未测试。
- 大文件损坏、部分字节损坏（非 UTF-8）未测试。

### 10.7 对实现的约束（P3 得出）

1. **必须自带运行时校验层**，storage 只保证 JSON 可解析。
2. **校验失败不得写回 Domain**：把损坏记录改成 `recovery_required` 会覆盖唯一的原始证据。应写独立审计记录。
3. **加载失败不得重建空 Registry**，否则等于静默丢历史。
4. 第一版**整个 Registry 隔离**，不做记录级局部恢复。
