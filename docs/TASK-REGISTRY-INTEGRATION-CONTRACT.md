# Task Registry — 集成契约（Phase 3 接口审计）

状态：**只读审计完成，未编码、未修改主插件**
依据：本机 DSH 源码与 shipped composition（`app.asar/dsh`）
标注体系：`verified`（已确认并实测）/ `documented`（源码或文档明确，未实测）/ `assumed`（推断）/ `unsupported`（当前环境不支持）

---

## 1. DSH 原生能力清单

| 能力 | 提供方 | 标注 |
|---|---|---|
| `ctx.storageDomain`（`DomainFacility`） | `dsh-storage-domain`，`events.ts:36-37` | ✅ verified（服务存在且 active） |
| `defineDomain(spec)` 静态校验 | `spec.ts:107-139` | ✅ verified（读源码） |
| `open(spec)` → `Domain` | `index.ts`（async） | 📄 documented |
| `domain.table(name).get/put/update/delete/deleteMany` | `domain.ts:98-107` | 📄 documented |
| `domain.close()`（幂等） | `domain.ts:136` | 📄 documented |
| `domain/changed` 事件（提交后发出） | `events.ts:46` | 📄 documented |
| JSON 后端落盘根 | `dsh-base/cordis.patch.yml:182-190` → `dshHomePath('storages')` | ✅ verified（配置） |

**结论：DSH 提供原生持久化 API，不需要自己写 JSON 文件。**

实际根目录：`C:\Users\44762\.dsh\storages`（`single` 布局 → `storages/<domain>.json`；`per-record` → `storages/<domain>/`）。

---

## 2. 关键风险：插件能否构造 spec

`defineDomain` 位于 `@deepseek-ai/dsh-storage-domain`，**本地 link 插件无法 import**（Phase 0 已实测同类失败）。

但审计发现 `defineDomain` 是**纯静态校验函数**，返回同一个对象（`spec.ts:107-139`），运行时只调用 schema 的 `parse` / `safeParse`（`index.ts:126`、`spec.ts:140`）。

因此可以手写等价 spec：

```js
const passthrough = {
  parse: value => value,
  safeParse: value => ({ success: true, data: value }),
}
const spec = {
  name: 'claim_integrity',      // 必须匹配 /^[a-z][a-z0-9_]*$/
  version: 1,
  layout: 'single',
  tables: { tasks: { valueSchema: passthrough } },
}
```

| 事项 | 标注 |
|---|---|
| 手写 spec 能被 `open()` 接受 | ✅ **verified**（A1 探针，见 §11） |
| 放弃 zod 校验后，记录正确性由插件自行保证 | ✅ documented（`valueSchema.parse` 是唯一校验点） |
| 没有 zod 带来的类型安全 | ✅ documented（运行时无影响） |

**这是 T1 唯一不能靠读源码确定的点**，也是编码前必须实测的第一项。

---

## 3. 持久化语义

| 属性 | 结论 | 标注 |
|---|---|---|
| 跨进程重启保留 | 是，介质在 `storages/` 下 | 📄 documented |
| 写入原子性 | "每次写入在 resolve 前已持久化"，原子性由后端布局决定 | 📄 documented |
| 并发更新 | **每个 domain 一条写链**，`put/update/delete` 全部排队；`update` 是原子 read-modify-write | ✅ verified（README 明写，`domain.ts:100-107`） |
| 数据损坏 | 打开时校验全部记录；失败默认 `invalid-record` 拒绝整个 open；可配 `backup-and-skip` | 📄 documented |
| 插件卸载后数据保留 | 是（`domain.close()` 只释放 unit，不删数据） | 📄 documented |
| 一个 domain 名同时只能 open 一次 | 是，重复 open 报 `already-open` | 📄 documented |

### 3.1 对 Task Registry 的含义

- **写串行化是白送的**：不需要自己实现锁，`domain.table.update()` 就是原子 RMW
- **但"一个 domain 只能开一次"是真陷阱**：插件热重载或异常退出时，若未 close，重开会被 `already-open` 拒绝
- 必须把 `open()` 包在 `ctx.effect()` 里，disposer 调 `close()`

---

## 4. Task 状态机

```
CREATED ──(首个产生改动的 turn)──> ACTIVE
ACTIVE  ──(close_task 请求 + 状态检查通过)──> CLOSING ──(持久化完成)──> CLOSED
CLOSED  ──(用户明确要求 / 可靠延续信号)──> ACTIVE（记 task_reopened）
```

| 转换 | 触发 | 标注 |
|---|---|---|
| CREATED → ACTIVE | 本会话第一个产生改动的 turn | 📄 设计 |
| ACTIVE → CLOSING | `close_task` 请求且无未处理阻止状态 | 📄 设计 |
| CLOSING → CLOSED | 写入持久化成功 | 📄 设计 |
| CLOSED → ACTIVE | 满足 §7 的恢复授权 | 📄 设计 |

**`CLOSING` 是必要的中间态**：关闭请求与持久化完成之间必须可区分，否则崩溃后无法判断"是否真的关掉了"。

---

## 5. Task ID 与 Session ID 关联

| 规则 | 内容 | 标注 |
|---|---|---|
| 键 | **session.id**（不是 session 对象） | ✅ verified（C3 探针实测） |
| Task 归属 | 一个 Task 属于一个 Session；一个 Session 可有多个 Task | 📄 设计 |
| Task ID | UUID，不作递增序号 | ✅ verified（契约 v2.1） |
| 跨 Session 引用 | 禁止 | 📄 设计 |

**关联方式（待实测）**：Task 记录存 `sessionId` 字段；查询时按 `sessionId` 过滤。Session 被 dispose 时，Task 记录**不删除**（保留审计），但标记 `orphaned`。

---

## 6. 崩溃恢复策略

| 场景 | 期望行为 | 标注 |
|---|---|---|
| 正常关闭后重启 | 从 `storages/claim_integrity.json` 加载，Task 状态完整 | ⚠️ assumed，需探针 |
| 写入中途异常退出 | 依赖后端的原子写；最坏情况是丢掉最后一次写入 | ⚠️ assumed |
| CLOSING 状态时崩溃 | 重启后 Task 仍为 CLOSING，不自动转 CLOSED，也不自动回 ACTIVE | ⚠️ 设计 |
| 记录损坏 | 默认整个 domain 打开失败（fail loud），不做静默修复 | 📄 documented |

### 6.1 硬规则

> **恢复失败绝不能把已关闭的 Task 自动重新打开。**

CLOSING 是唯一"可能不明确"的状态。处理方式：保持 CLOSING 并标记 `needs_reconciliation`，要求显式处理，不猜。

---

## 7. Task 恢复授权

| 情形 | 是否允许 | 标注 |
|---|---|---|
| 用户明确要求继续某个历史任务 | ✅ | 📄 契约 |
| 系统能可靠识别为当前工作的延续 | ✅ | ⚠️ assumed（"可靠识别"的实现未定） |
| 模型单方面提供历史 `task_id` | ❌ 拒绝 | 📄 契约 |
| 无法确认 | ❌ 拒绝，Claim 记 `Unknown` | 📄 契约 |

每次恢复写审计事件：`{ event: 'task_reopened', task_id, reason, previous_status, at }`。

### 7.1 未解决的弱点

"用户明确要求继续"与"模型声称用户明确要求"在程序上**无法区分**——插件只能看到模型传来的参数。

因此恢复授权本质上是**信任模型声明 + 留下审计记录**，不是强制的。这一点必须在契约里写明，不能假装它是安全边界。

---

## 8. 并发控制

| 场景 | 机制 | 标注 |
|---|---|---|
| 同 Session 并发 Turn | 写串行在 domain 写链上 | 📄 documented |
| 多工具同时登记 Claim | 同上，`put` 排队 | 📄 documented |
| Task 关闭与 Claim 登记同时 | 写链串行，顺序由入队顺序决定；需在代码里保证"先检查后写"在同一次 `update` 内完成 | ⚠️ 设计 |
| 重复关闭请求 | `close()` 幂等；状态机层面需幂等处理 | 📄 documented |
| 旧 Task 延迟写入覆盖已关闭状态 | **需要版本守卫**：写入时校验当前状态，不满足则拒绝 | ⚠️ 设计，未实现 |

### 8.1 关键设计：用 `update()` 做状态守卫

`domain.table('tasks').update(id, current => { ... })` 是原子 RMW，`fn` 看到的是队列位置上的最新值。

因此"检查状态 + 写入"必须写在**同一个 `update` 回调**里：

```js
update(taskId, current => {
  if (current.status === 'closed') throw new Error('task_already_closed')
  return { ...current, ...patch }
})
```

这样旧任务的延迟写入无法覆盖已关闭状态。**这是 T5 的核心结论。**

### 8.2 未覆盖：多进程

JSON 后端没有跨进程锁。若同一 `storages/` 被多个 DSH 进程同时打开，写会竞争。当前环境是单进程桌面应用，**标注 unsupported**，但需在契约里记录。

---

## 9. 探针清单（A1 / A4 / A6 已实测，见 §11）

| # | 假设 | 风险 | 探针 |
|---|---|---|---|
| A1 | 手写 spec（无 zod）能被 `open()` 接受 | **阻塞级**：不接受则整个方案要改 | 最小插件 open + put + get |
| A2 | 落盘路径为 `storages/claim_integrity.json` | 中：影响恢复测试 | 写入后检查文件 |
| A3 | 重启后数据可见 | 中 | 关闭重启后再读 |
| A4 | `update()` 内抛错会拒绝写入且不污染状态 | 高：守卫机制依赖它 | 构造 closed 状态后 update |
| A5 | 重复 `open()` 报 `already-open` | 中：影响热重载 | 连续 open 两次 |
| A6 | `domain.close()` 后数据仍在 | 中 | close 后重新 open |
| A7 | 插件 effect disposer 能可靠 close | 高：否则重载即失败 | 卸载插件后重装 |

**A1 不通过则 Task Registry 方案不成立**，必须先做这个探针。

---

## 10. 审计结论

| 结论 | 内容 |
|---|---|
| 持久化 | ✅ 有原生 API，不需要自建存储 |
| spec 可达性 | ⚠️ 大概率可行（`defineDomain` 是静态校验），但**未经实测** |
| 并发 | ✅ 写串行 + `update()` 原子 RMW，足以实现状态守卫 |
| 恢复 | ⚠️ 语义正确（CLOSING 不猜），但持久化行为未实测 |
| 授权 | ⚠️ 本质是"信任模型声明 + 审计"，不是强制边界，契约必须写明 |

**下一步不是编码，而是 A1 + A4 两个探针。** A1 决定方案是否成立，A4 决定并发守卫是否有效。

---

## 11. 探针实测结果

日期：2026-12-01
证据：`D:\dsh-a1\a1.jsonl`、`D:\dsh-a4\a4.jsonl`；探针 domain 的落盘内容已归档到 `D:\dsh-a1\domains-archive\`

### 11.1 A1 — 手写 spec 能否被接受

| 检查 | 结果 | 状态 |
|---|---|---|
| 手写 spec（无 zod）`open()` | 成功，`name=claim_integrity_probe` | ✅ verified |
| 句柄方法 | `get/put/update/delete/deleteMany` 全部为 function | ✅ verified |
| `put` + `get` 往返 | `matches=true`，读是同步的 | ✅ verified |
| schema 是否真的校验 | passthrough 接受了任意结构（`acceptedWeirdRecord=true`） | ✅ verified |
| 落盘位置 | `~/.dsh/storages/claim_integrity_probe.json`（433 B） | ✅ verified |

**结论：A1 通过。** 不需要 import `defineDomain`，手写 spec 可用。

代价明确：手写 passthrough 后**没有任何 schema 校验**，记录正确性必须由插件自己保证。这是可接受的取舍，但要写进实现约束。

### 11.2 A4 — `update()` 状态守卫

| 检查 | 结果 | 状态 |
|---|---|---|
| closed 记录上守卫拒绝更新 | `rejected=true`，`task_already_closed` | ✅ verified |
| 失败是否污染记录 | `n` 仍为 0，`status` 仍 closed | ✅ verified |
| 后续 `get` 是否仍为 closed | 是 | ✅ verified |
| 重复关闭请求 | 同样被守卫拒绝 | ✅ verified |
| **并发 20 次守卫更新** | `fulfilled=0`，`failed=20`，最终 `{closed, n:0}` | ✅ verified |
| 对照：并发 20 次开放记录更新 | `fulfilled=20`，`n=20`（无丢失） | ✅ verified |

**结论：A4 通过。** 守卫在并发压力下没有一次被绕过；对照组证明写链串行且不丢更新。

推论：**Task Registry 的"旧写入不得覆盖已关闭状态"可以用 `update()` 内的守卫实现**，不需要额外的锁。

### 11.3 A6 — close 后数据是否保留

| 检查 | 结果 | 状态 |
|---|---|---|
| 插件卸载（触发 `domain.close()`）后文件仍在 | 是，433 B | ✅ verified |
| 文件结构 | `{ unit: {name, version}, global, tables }` | ✅ verified |
| update 的写入是否也已落盘 | `turn: 2` | ✅ verified |

### 11.4 仍然未验证

| # | 项 | 说明 |
|---|---|---|
| A2 | 重启后能否读到 | 需要真正重启 DSH，未做 |
| A3 | 崩溃中途写入的完整性 | 需要强杀进程，未做 |
| A5 | 重复 `open()` 是否报 `already-open` | 未构造 |
| A7 | 插件 effect disposer 是否可靠 close | 本次卸载由 plugin_manager 完成，间接覆盖，但未单独验证重装场景 |

### 11.5 对实现的硬约束（实测得出）

1. **记录正确性由插件自己保证**：手写 spec 放弃了 schema 校验，`invalid-record` 保护不存在。
2. **状态检查与写入必须在同一个 `update()` 回调内**，否则并发下会产生竞态窗口。
3. **`open()` 必须包在 `ctx.effect()` 里并 close**，否则重载会撞 `already-open`。
4. domain 名与表名必须匹配 `/^[a-z][a-z0-9_]*$/`。
