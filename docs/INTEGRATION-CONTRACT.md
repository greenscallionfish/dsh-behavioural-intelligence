# Engineering Discipline — Phase 0 Integration Contract

**状态：接口审查完成；§10 为真实任务实测后的修正，与上文冲突时以 §10 为准。**
依据：本机 DSH 安装（Desktop，`app.asar/dsh`）中的实际源码，不是文档转述。行号对应当前安装版本，升级后需重核。

---

## 1. 审计结论总表

| 审计项 | 结论 | 证据 |
|---|---|---|
| `agent/turn-stopping` 签名与 steer 结构 | 已确认，serial 事件，靠 `agent.steer()` 阻止收尾 | `dsh-agent/src/runtime-types.ts:418` |
| `tools/pre-execute` / `post-execute` 参数 | 已确认，waterfall，返回类型化决策 | `dsh-tools/src/events.ts:18,41` |
| 文件修改工具与子进程覆盖范围 | 已确认，fs intent 事件 + git 快照双路；**可直接复用 `workspaceChanges`** | `dsh-workspace-changes/src/index.ts:145-187` |
| 跨 turn 状态可靠性 | 可做：session 事件累积 + 按 Session 的内存 Map；官方推荐 projection | `practices.md:26` |
| 区分正常结束 / 工具错误 / 用户中止 | 已确认，三种情况走不同分支 | `dsh-agent-loop/src/agent.ts:400-413` |

---

## 2. `agent/turn-stopping`：唯一的拦截点

### 签名

```ts
'agent/turn-stopping'(
  this: Scoped<Agent>,
  payload: { agent: Agent; turn: number; signal: AbortSignal }
): Promise<void> | void
```

serial 事件。**返回值没有意义**，不能像 waterfall 那样返回决定。

### 触发条件与阻止收尾的机制

`dsh-agent-loop/src/agent.ts:400-405`：

```ts
signal.throwIfAborted()
if (turnEnds && this.inbox.nextStep.length === 0) {
  await this.dispatch.serial('agent/turn-stopping', { turn, signal })
  signal.throwIfAborted()
}
if (turnEnds && this.inbox.nextStep.length === 0) break   // 二次检查
target = 'next-step'
```

**这是整个 Phase 0 的地基。** listener 返回后，循环会**再查一次** `inbox.nextStep`；只要在 listener 内调用 `agent.steer(message)` 把一条消息塞进 nextStep，第 405 行的 `break` 就不会执行，turn 继续往下走。

### 因此

- 阻止收尾的**唯一正确姿势**：`ctx.on('agent/turn-stopping', ({ agent }) => { agent.steer(message) })`
- `agent.inject()` **不能用**：它不进 nextStep，不会阻止 break（`runtime-types.ts:271` 明确写"idle drivers leave it pending"）
- `agent.followup()` 不适用：它开的是下一轮 turn，不是当前轮的纠正

---

## 3. 工具事件：可信的调用事实

```ts
'tools/pre-execute'(exec: ToolExecution, next): Promise<PreToolDecision>
'tools/execute'(exec: ToolDispatchExecution, next): Promise<ToolExecutionResult>
'tools/post-execute'(exec: ToolExecution, result: Readonly<ToolExecutionResult>, next): Promise<PostToolDecision>
'tools/result'(exec: Readonly<ToolExecution>, result: Readonly<ToolExecutionResult>): undefined  // emit，不可变最终结果
```

### `ToolExecution`（`dsh-tools/src/contracts.ts:175-225`）

```ts
{
  callId, rootCallId, token,
  name: string,              // 工具名，判定"验证类"的入口
  arguments: unknown,        // 已解析、已冻结的参数
  agent?: Agent,             // 调用方 agent
  toolSet?, parent?, signal
}
```

### `ToolExecutionResult`（`contracts.ts:340-364`）

```ts
| { isError: false, value, content, meta?, additionalContexts?, concludesTurn? }
| { isError: true,  error, content, meta?, additionalContexts? }
```

**`isError` 是"这次验证到底成没成"的权威来源。** 不是看模型怎么说，是看这个字段。

### `PostToolDecision`（`contracts.ts:387-389`）

```ts
| { kind: 'accept'; content?, value?, additionalContexts?: UserMessage[] }
| { kind: 'block'; feedback: ContentBlock[]; info?, additionalContexts?: UserMessage[] }
```

`additionalContexts` 是插件向模型注入纠正上下文的官方通道（`dsh-repeat-tool-reminder` 就这么用，见其 `src/index.ts:220`）。**不改工具输出、不阻断调用**，只附加一条 user 消息。

---

## 4. 文件改动检测：不要自己造 baseline

`dsh-workspace-changes` 已经实现了 Phase 0 需要的一切，且在当前 profile 中是 `active`。

它的双路检测（`src/index.ts:145-187`）：

1. `session/event` 监听 `turn/start` / `tool/result` / `turn/end`
2. `fs/write-intent` / `fs/edit-intent` / `fs/delete-intent`（`prepend: true`）捕获所有经 fs 服务的写入
3. git 兜底：turn 起点建 baseline tree，turn 终点建 after tree，`--numstat` 比对 —— **这条覆盖了 shell 命令改文件**

产物：

- Session 事件 `workspace/changes`，payload 只有 `{ turn: number }`（`src/types.ts:106`）
- 摘要通过服务取：`ctx.workspaceChanges.summary(sessionId, seq)`（`src/types.ts:86`）
- `WorkspaceChangesSummary = { turn, cwd, files[], total, added, deleted, snapshot? }`

**契约结论：Phase 0 直接依赖 `ctx.workspaceChanges`，不自己实现 baseline 与 diff。** 若该服务缺失，Gate 降级为"只依据 fs intent + 工具名"，并在报告里标注降级。

---

## 5. 三种结束状态是分开的

| 场景 | 是否触发 `turn-stopping` | 依据 |
|---|---|---|
| turn 正常完成 | 是 | `turnEnds` 非空且 nextStep 空 |
| 单个工具执行失败 | **是**（turn 仍算完成） | 失败体现在 `result.isError`，不影响 `turnEnds` |
| turn 级错误（模型/工具激活异常） | 否 | `agent.ts:408-424` catch 后 `throwError`，跳过 dispatch |
| 用户主动中止 | 否 | abort cause 存在 → `turnEnds.kind='aborted'` → throw |
| listener 内被 abort | 中断 | `signal.throwIfAborted()` 在 dispatch 前后各一次 |

推论：**Gate 不需要、也不应该拦截用户中止**。中止本身是合法出口。

---

## 6. Phase 0 实现契约

### 6.1 状态累积（per Session）

监听 `session/event`，按 turn 累积：

```ts
type TurnFacts = {
  turn: number
  calls: Array<{
    name: string           // 工具名
    isError: boolean       // 来自 tool/result
    verified: boolean      // 是否属于验证类
    mutated: boolean       // 是否属于改动类
  }>
  changedFiles?: number    // 来自 workspace/changes + summary().total
}
```

状态存放：`Map<SessionId, TurnFacts>`，与 `dsh-workspace-changes` 一致。Session 处置时清理。

### 6.2 分类规则（可配置）

- **改动类工具**：`write` / `edit` / `apply_patch` / `pwsh` / `bash`（后者仅在命令命中写操作特征时算改动，或直接由 `workspaceChanges` 判定）
- **验证类工具**：可配置白名单，默认 `pwsh` / `bash` 且命令匹配测试特征（`test`、`build`、`compile`、`check`、`lint`、`typecheck`）；若项目配置了 smoke 命令，以其为准
- **判定改动优先用 `workspaceChanges.summary().total`**，工具名只作辅助

### 6.3 Gate 判定（4 种出口）

| 条件 | 动作 |
|---|---|
| 无改动 | 放行 |
| 有改动 + 有验证 + 无失败 | 放行 |
| 有改动 + 无验证 + 回答中有明确的"未验证"声明 | 放行（降级交付） |
| 有改动 + 无验证 + 回答声称已完成/已验证 | **`agent.steer()` 阻止收尾**，要求补验证或改写结论 |
| 有改动 + 验证返回 `isError: true` + 回答声称成功 | **`agent.steer()` 阻止收尾** |

"声称完成"的检测：对最后一个 assistant 文本做关键词匹配（已完成/已修复/验证通过/测试通过）。**这是兜底，不是主证据**——主证据永远是工具事件。

### 6.4 证据登记工具（`evidence_record`）

模型主动调用，写入结构化记录：

```ts
{ claim: string, evidence: string[], unverified: string[] }
```

**它不构成验证证明。** Gate 只把它当作"声明存在"的信号，真正的验证仍以 `tool/result` 的 `isError` 为准。这与你的第 2 点要求一致：不允许靠填一段漂亮文字绕过。

### 6.5 放行时必须留痕

放行也要记录一行结论（第几次、什么条件放行），否则无法回溯误伤。

---

## 7. 未确认项（实现前必须再核）

| 项 | 现状 | 核法 |
|---|---|---|
| `UserMessage` 完整字段 | 只从 README 示例确认 `{ content: [{type:'text',text}], source: {kind} }` | 读 `@deepseek-ai/dsh-llm` 的类型定义 |
| `agent.steer()` 在 turn-stopping 内调用的时序 | 推断安全（405 行二次检查），**未实测** | 写最小插件实测 |
| `workspace/changes` 事件到达时机 | 未确认是否早于 turn-stopping | 实测事件顺序 |
| 验证类命令的识别规则 | 未定义，需要项目适配 | 与用户确定白名单 |
| `tools/result` 是否对 denied 调用也发出 | 未确认（repeat-tool-reminder 是在 post-execute 计数的） | 读 `pipeline.ts` |

最后一项很关键：如果 `tools/result` 不覆盖被拒绝的调用，计数口径要用 `post-execute` 对齐。

---

## 8. 风险与误伤控制

- **纯讨论轮次没有改动，不触发** —— 天然安全
- **误伤来源**：验证命令跑在 shell 里但没被识别（比如 `dotnet test` 不含 test 子串？含）。规则要放宽优先识别失败
- **Unity 项目**：编译耗时长，Gate 不能强制"必须编译通过"，只能要求"有一次验证动作或明确声明未验证"
- **循环风险**：steer 后模型继续，若仍不改口会再次被拦。必须设上限（同一 turn 最多拦 N 次，默认 2），超出则放行并在记录里标 `gate_exhausted`

---

## 10. 实测结果与契约修正

三个探针插件（`dsh-gate-probe` / `-2` / `-3`）在真实 subagent 任务上实测，跑完即卸载。结论如下。

### 10.1 阻止收尾：成立

一次完整 turn 的事件序列（`probe3.jsonl`）：

```
seq  5  turn/start
seq 18  tool/call   write
seq 24  step/end
        turn-stopping   nextStepBefore = 0
        agent.steer(...)
        after-steer     nextStep = 1
seq 27  step/start          ← turn 没有结束，继续
seq 28  user/message        ← 被 steer 的消息进入历史
seq 30  assistant/message   ← 模型回应 PROBE3-STEER-OK
        turn-stopping       nextStepBefore = 0（第二次）
seq 32  turn/end  reason = completed
```

结论：`agent.steer()` 在 `agent/turn-stopping` 内调用，消息确实进入 nextStep，循环继续，被 steer 的 agent 能看到并正常回应。

**推论**：`turn-stopping` 每 turn 可触发多次，Gate 必须自带"本轮已拦次数"计数，否则会无限拦截。

### 10.2 致命坑：`UserMessage` 必须完整

缺 `role` 时下一次请求被打成 422，turn 以 error 结束：

```
messages[4]: missing field `role`  (INVALID_REQUEST, 422)
```

正确结构（对齐 `createUserMessage` → `createMessage`）：

```js
{
  id: crypto.randomUUID(),   // brandString<MessageId>(randomUUID())
  role: 'user',
  content: [{ type: 'text', text }],
  source: { kind: '<plugin-name>' },
}
```

`role` 与 `id` 缺一不可。`inject()` 需要同样结构。

### 10.3 `workspaceChanges` 不能作为 Gate 的改动来源

实测：写入 session cwd 内的文件，整个 turn **没有**产生 `workspace/changes` 事件（`changeSeqsSeen: []`），`summary()` 取不到，返回 `null`。

**修正：Gate 自己收集改动信号，不依赖 `workspaceChanges`。**

三路信号，任一命中即视为"本轮有改动"：

1. `fs/write-intent` / `fs/edit-intent` / `fs/delete-intent` —— 覆盖所有经 fs 服务落盘的写入
2. `tools/post-execute` 里 `write` / `edit` / `apply_patch` 成功
3. `pwsh` / `bash` 的 post-execute 中命令匹配写特征 —— 启发式兜底

验证类识别同样走 `tools/post-execute` 的 `isError`，**不用 `tools/result`**：denied 调用也会经过 post-execute，计数口径才能统一。

### 10.4 已知残留风险

- 信号 3 是启发式的：命令里出现 `>`、`Set-Content`、`rm`、`mv` 等才算写，可能漏判
- cwd 之外的写入不在任何信号覆盖内（实测已暴露该场景）
- 因此 Gate 的结论只能是"检测到的改动"，不是"全部改动"；报告里必须如实标注

---

## 11. 实现阶段修正（v0.2）

实现后跑真实用例，暴露两处必须在契约里改掉的设计错误。

### 11.1 决策优先级：诚实降级不能被"证据无支撑"覆盖

v0.1 的顺序是先把 `pass_degraded` 判出来，随后被 `block_unbacked_evidence` 覆盖。结果是模型**已经列出了具体未验证项**，却仍被拦截——违背 DEGRADED 出口的设计。

修正后的判定顺序：

```
verified            → pass_verified
failed              → block_verify_failed
structuredDegrade   → pass_degraded
unbackedEvidence    → block_unbacked_evidence
textDegrade         → pass_degraded
否则                 → block_no_verify
```

### 11.2 `toolBacked` 只看验证，不看写入

v0.1 用「有写入或有验证」判定 tool-backed，于是「写了文件 + 谎称测试通过」也算有支撑。

修正：`toolBacked = 本 turn 存在成功的验证类执行`。写成功只证明改动发生过，不证明正确。

### 11.3 统计必须按 turn 折一次

每次 `turn-stopping` 都会触发判定，v0.1 因此把同一 turn 计了多次（`modifiedTurns=4` vs 实际 2）。

修正：状态记 `lastDecision`，在 `turn/end` 时按最后一次判定汇总一次；`writes` 用 `Set` 去重。

### 11.4 工具注册不需要 import

`defineTool` 来自 `@deepseek-ai/dsh-tools`，本地 link 插件无法解析。可以直接向 `ctx.tools.register()` 传入手写的 `ToolDefinition`：

- `parameters` 就是原始 JSON Schema
- `output.schema` 是返回值 JSON Schema，executor 会据此校验成功返回值
- `output.render(args, value)` 返回 `ContentBlock[]`
- 访问 `ctx.tools` 必须在插件导出 `inject = ['tools']`，否则报 `cannot get property "tools" without inject`

实测通过，`evidence_record` 正常出现在模型工具列表。

### 11.5 相关文档

- 实测结果：[TEST-REPORT.md](TEST-REPORT.md)
- 已知问题：[KNOWN-ISSUES.md](KNOWN-ISSUES.md)

---

## 12. Phase 1 实现契约（Change Detection）

### 12.1 三段信号与权威顺序

| 优先级 | 信号 | 归属 | 路径 | 成立条件 |
|---|---|---|---|---|
| 1（权威） | `fs/write-intent` / `fs/edit-intent` / `fs/delete-intent` | `actor?.agent?.session`，缺失时用当前活跃 turn | `ctx.fs.processPath(target)` 绝对路径 | 服务已解析 target |
| 2（兜底） | `tools/post-execute` 中 `write`/`edit`/`apply_patch` 成功 | `exec.agent.session`（精确） | 只有 `callId`，无路径 | fs 层本轮无任何路径 |
| 3（启发式） | `pwsh`/`bash` 命令匹配写特征 | `exec.agent.session`（精确） | 无 | 永远只有 blind 记录 |

### 12.2 去重规则

`paths`（fs 解析出的路径集合）优先；`blind`（工具/命令级标识）只在 `paths` 为空时计入 `writeCount`。这样同一次写入不会因两个来源各算一次。

### 12.3 访问约束

- 访问 `ctx.fs` 必须 `export const inject = ['fs']`，与 `tools` 并列
- `fs/*-intent` 是 waterfall：必须 `await next()` 并原样返回结果，**不能返回自定义 intent**（单槽决策，会顶替 provider 的写入行为）
- 记录动作放在 `next()` 之后，这样写入失败（抛错）不会记为已改动

### 12.4 实测限制

`fs/*-intent` 的 `actor` 在 `writeText` 调用链上并不稳定（工具层未显式传 actor），所以 session 归属实际依赖「当前活跃 turn」这一近似。归属不确定时日志仍记录路径，并标 `attributed: false`。

---

## 9. 下一步

1. 补核第 7 节剩余项（主要是 `UserMessage` 与 `tools/result` 覆盖范围）
2. 写最小验证插件：只做"改动后无验证 → steer 阻止收尾"，跑一次真实任务确认机制成立
3. 机制成立后再补证据登记、分类规则与留痕

**在这三步走完之前，不扩展任何观测型模块。**
