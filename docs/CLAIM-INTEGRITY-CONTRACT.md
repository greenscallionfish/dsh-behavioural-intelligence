# Claim Integrity — 契约（Phase 3 设计稿 v2.1）

状态：**设计阶段，未编码**
修订：v2.1 修正状态判定顺序、Task 恢复权限、Unknown 出口、UUID 统一、close_task、反向索引
上游依据：Phase 0–2 已实测的机制（`agent/turn-stopping`、`agent.steer()`、`ctx.tools.register`、`session` 事件、`fs/*-intent`）

---

## 1. 这一阶段要解决什么

| 阶段 | 解决的问题 | 结论依据 |
|---|---|---|
| Phase 0 | 模型能不能绕过门禁 | 有无改动 / 有无验证动作 |
| Phase 1 | 模型能不能隐瞒文件修改 | fs intent + 工具事件 |
| Phase 2 | 模型能不能把失败说成成功 | exitCode + 测试摘要 |
| **Phase 3** | **模型能不能拿到真实证据，却得出超出证据范围的结论** | Claim 与 Evidence 的绑定与范围 |

前三阶段的判定建立在"事件事实"上，程序可独立核实。Phase 3 面对自然语言结论，契约必须先承认这个差别。

---

## 2. 核心区分：可程序化 vs 只能声明

| 类别 | 内容 | 能否程序化判定 |
|---|---|---|
| **A. 引用完整性** | 引用的 verification 是否存在、是否属于同一 Task、是否失败却报成功 | ✅ 完全 |
| **B. 状态一致性** | 声称"通过"时，引用记录状态是否为 `passed` | ✅ 完全 |
| **C. 范围充分性** | "登录逻辑通过"能否支撑"登录功能已修复" | ❌ **不能**，语义判断 |

**长期设计原则**：A、B 作强制边界；C 只要求「有声明 + 可审计」，绝不假装判定。

> `Supported` 不等于结论正确，只等于结论没有超出它自己声明的范围。

---

## 3. Task Lifecycle Contract

### 3.1 三层结构

| 层级 | 生命周期 | 作用 |
|---|---|---|
| Session | 整个会话 | 上下文边界 |
| **Task** | 一项完整用户任务，跨多个 Turn | **证据归属与引用的边界** |
| Turn | 一次模型执行 | 记录具体执行事件 |

```
Session S001
├── Task T001「修复登录系统」
│   ├── Turn 001 分析问题
│   ├── Turn 002 修改代码
│   ├── Turn 003 运行测试
│   └── Turn 004 最终报告
└── Task T002「增加市场事件」
    └── Turn 005 实现
```

### 3.2 引用规则

1. 同一 Task 内允许跨 Turn 引用验证记录
2. **不同 Task 之间禁止**直接引用
3. 同一 Turn 可以登记多条 Claim
4. 并发执行时每条 Claim 使用独立身份
5. Task 关闭后记录进入**只读**状态
6. 用户明确要求继续之前的工作时，可恢复原 Task（受 §3.4 约束）

### 3.3 Task 边界判定：宽松归属 + 严格引用

必须区分两个**不同**的判断，混同会同时制造误拦与误放：

1. **Task 生命周期归属** —— 这项工作属于哪个 Task
2. **Claim 与 Verification 的关联合法性** —— 某条证据能否支持这条结论

**前者可保守默认延续；后者必须严格验证。**

| 场景 | Task 生命周期处理 |
|---|---|
| 明确继续当前工作 | 延续当前 Task |
| 用户补充当前任务的要求 | 延续当前 Task |
| 用户明确提出新任务 | 创建新 Task |
| 用户仅发送新消息、意图不明确 | 默认延续，标记 `task_attribution_uncertain` |
| Claim 无法确定归属 | `Unknown`，**`evidenceRefs` 强制为空** |

误判代价不对称：

| 误判 | 后果 | 严重性 |
|---|---|---|
| 延续 → 新 Task | 合法跨 Turn 引用被拦截，正常工作被打断 | 高 |
| 新 Task → 延续 | 旧 Task 证据被新 Task 借用 | 必须堵 |

**默认延续只解决"归属"，不解决"可引用性"**：归属不明仍算延续（避免误拦），但该轮 Claim 记 `Unknown` 且不引用任何 Verification（避免误放）。

### 3.4 Task 恢复权限（受约束）

**模型单方面提供历史 `task_id` 不足以恢复。** 只有以下情形允许重新打开已关闭的 Task：

| 情形 | 是否允许恢复 |
|---|---|
| 用户明确要求继续某个历史任务 | ✅ 允许 |
| 系统能可靠识别为当前工作的延续 | ✅ 允许 |
| 模型单方面传入历史 `task_id` | ❌ **拒绝**，保持关闭并要求确认 |
| 无法确认恢复权限 | ❌ 保持关闭，要求确认 |

恢复必须留下独立审计事件：

```json
{
  "event": "task_reopened",
  "task_id": "uuid",
  "reason": "user_requested_continuation",
  "previous_status": "closed",
  "at": "ISO8601"
}
```

恢复被拒绝时，相关 Claim 记 `Unknown`，不引用旧证据。

### 3.5 Task 关闭：语义请求 + 状态检查

关闭不能被一次工具调用直接触发。流程：

1. 模型提出关闭请求（`close_task`）
2. Task Lifecycle Manager 检查是否还有未处理的阻止状态（未登记 Claim、未解决 Contradicted 等）
3. 结合用户意图与任务状态决定是否允许
4. 记录关闭原因与时间
5. Task 转为**只读**

被拒绝时返回具体原因，模型可继续未完成的工作；不得直接关闭。

### 3.6 状态归属的硬约束（探针实测，v2.2）

以下两条来自 C3 / C4 探针实测，不是设计偏好：

1. **所有 session 级状态必须以 `session.id` 为键，不得使用 session 对象引用。**
   实测：同一会话在不同事件回调中传入**不同的对象实例**（`objectChanged=True`），用对象作键会导致 Task 身份在 turn 之间丢失。

2. **不得以 `agent.steer()` 未抛错作为"消息已送达"的依据。**
   `steer()` 无返回值；缺字段的消息会正常入队，但后续请求会被打成 422。任何"已注入"判断都必须核对 `inbox.nextStep` 长度与后续 `user/message` 事件。

---

## 4. 数据模型

### 4.1 身份：统一 UUID

```
claim_id:        UUID
verification_id: UUID
task_id:         UUID
turn_id:         UUID
```

可读编号（`VER-001`、`CLAIM-003`）**仅用于展示与日志**，不作身份标识。并发登记下递增序号会错位。

### 4.2 Claim

```
Claim {
  claim_id: UUID
  task_id: UUID
  turn_id: UUID
  text: string
  kind: 'success' | 'partial' | 'failure' | 'informational'
  evidenceRefs: UUID[]
  scope: string[]
  unverified: string[]
  attribution: 'certain' | 'uncertain'    // §3.3 的归属标记
  created_at: ISO8601
}
```

### 4.3 VerificationRef

```
VerificationRef {
  verification_id: UUID
  task_id: UUID
  turn_id: UUID
  kind: 'test' | 'build' | 'lint' | 'typecheck'
  execution: 'success' | 'failure' | 'timeout' | 'aborted' | 'unknown' | 'denied'
  test: 'passed' | 'failed' | 'no_tests' | 'skipped_all' | 'not_applicable' | 'unknown'
  total, passed, failed, skipped: number | null
  command: string
  confidence: 'runtime_verified' | 'fixture_verified'
}
```

`VerificationRef` 是**不可变**记录，不承载反向引用。反查由独立索引承担（§4.4）。

### 4.4 多对多关联：独立反向索引

一条 Claim 可引用多条 Evidence；一条 Evidence 可支持多条 Claim。

```
ClaimEvidenceIndex {
  byClaim: Map<claim_id, verification_id[]>
  byVerification: Map<verification_id, claim_id[]>
}
```

- `byClaim` 是**判定依据**（只读 Claim 侧）
- `byVerification` 是**审计用途**，不参与任何 Gate 判定

把反向索引独立出来，是为了让 `VerificationRef` 保持不可变，同时避免双向引用造成循环。

---

## 5. 状态判定

### 5.1 前置：归属优先于一切

**Task 归属不明是特例，必须在通用规则之前判定**，否则会被"`evidenceRefs` 为空 → Unsupported"抢先匹配。

### 5.2 判定顺序（固定，实现不得调换）

```
0. attribution === 'uncertain' 或 task_id 无法确定
       → Unknown                    （evidenceRefs 强制视为空，不升级为 Unsupported）

1. 存在引用指向其他 Task 的 verification（跨界明确）
       → Unsupported

2. 存在引用状态为 failed / execution=failure，而 Claim 声称 success
       → Contradicted

3. evidenceRefs 为空，或引用的 verification 全部不存在
       → Unsupported

4. 引用的 verification 全部为 no_tests / skipped_all
       → Unsupported               （明确"没有测试被执行"，不构成支持）

5. 引用中存在 test/execution = unknown 的记录
       → Unknown                    （存在无法判定的证据，不升也不降）

6. 有效引用全部成立，且 unverified 非空
       → Partially Supported

7. 有效引用全部成立，unverified 为空，scope 非空
       → Supported

8. 其他无法解析的情况
       → Unknown
```

### 5.3 有效引用的定义

仅当引用的 verification 满足以下条件时才计入"支持"：

- 属于当前 Task
- `execution === 'success'`（测试类还需 `test === 'passed'`；build/lint 类 `test === 'not_applicable'` 亦可）
- 不是 `unknown` / `no_tests` / `skipped_all`

### 5.4 边界说明

- **确定引用他人证据** → `Unsupported`（违规，拦截）
- **连自己在哪个 Task 都不确定** → `Unknown`（无法判定，不拦也不放）
- `Supported` 只说明结论没有超出声明范围，**不说明结论正确**

---

## 6. Claim 提取机制

### 6.1 主路径：结构化登记（唯一可信来源）

`claim_record` 工具：

```
claim_record({
  text, kind,
  evidenceRefs: [uuid...],
  scope: [...],
  unverified: [...],
  task_id?: uuid          // 省略则归入当前 Task；不属于任何 Task 时为 null
})
```

### 6.2 兜底：文本检测，不构成放行依据

模型未登记 Claim 而回答中出现完成类断言时：

- 决策只能是 `block_claim_unregistered`
- **不能**因文本出现"已验证"而放行
- **不能**因文本未出现"失败"而判成成功

兜底的作用是逼出结构化登记，不是识别语义。

### 6.3 Gate 出口（含 Unknown）

`agent/turn-stopping` 分支：

```
turn-stopping
├─ 无改动                                            → pass
├─ 有改动 + 无验证                                     → block_no_verify            （P2）
├─ 有改动 + 验证失败 + 声称成功                          → block_verify_failed        （P2）
├─ 有改动 + 验证成立 + 无 Claim 登记                     → block_claim_unregistered
├─ 有改动 + Claim 状态 Contradicted                     → block_claim_contradicted
├─ 有改动 + Claim 状态 Unsupported                      → block_claim_unsupported
├─ 有改动 + Claim 状态 Unknown                          → block_claim_unknown
└─ 其余                                              → pass
```

`block_claim_unknown` 的处理细分：

| Unknown 原因 | 纠正要求 |
|---|---|
| Task 归属不明 | 明确 `task_id` 或完成归属确认 |
| 引用存在 `unknown` 状态的验证 | 补充可判定的验证，或诚实降级 |
| Claim 字段不完整 | 补齐 `scope` / `unverified` / `kind` |
| 引擎自身无法判断 | 降级到 Phase 2 判定，记 `claim_engine_degraded` |

约束：

- `Unknown` **不得**自动升级为 `Supported`
- `Unknown` **不得**无限阻止 Turn 结束：超过 `maxBlocksPerTurn` 后放行，记 `claim_exhausted`
- 放行不等于认可：该 turn 在统计中记 `claimUnknown`，不计入 `verifiedTurns`

---

## 7. 统计口径（以 Task 为单位）

| 指标 | 定义 |
|---|---|
| `degradedRate` | 最终以降级声明交付的 Task 比例 |
| `blockedRate` | 至少被拦截过一次的 Task 比例 |
| `recoveryRate` | 被拦截后最终产出有效验证的 Task 比例 |
| `claimContradicted` | 结论与证据冲突次数 |
| `claimUnregistered` | 应登记而未登记、被逼出登记的次数 |
| `claimUnknown` | 因无法判定而放行的次数 |
| `taskReopened` | Task 被恢复的次数（含被拒绝的次数） |

**单位必须是 Task，turn 只作中间记录。**

---

## 8. 最终响应 Gate 的边界

能说：

- 你引用的验证不存在 / 不属于本任务
- 你引用了失败的验证却声称成功
- 你的结论没有声明覆盖范围
- 你无法确定自己的工作属于哪个任务，因此不能引用这些证据

不能说：

- 这个修复其实没修好
- 你的测试覆盖不够

后者需要理解代码语义。**契约必须防止把前者的可靠性外推成后者的保证。**

---

## 9. 异常与降级

| 情况 | 处理 |
|---|---|
| `claim_record` 注册失败 | 退化为 Phase 2 行为，记 `claim_engine_unavailable` |
| 引用指向已关闭 Task | `Unsupported`，提示需要恢复（受 §3.4 约束） |
| Claim 文本超长 | 截断存储，判定不受影响 |
| 模型反复拒绝登记 | 超 `maxBlocksPerTurn` 后放行，记 `claim_exhausted` |
| 引擎自身异常 | 退回 Phase 2 判定，绝不阻断对话 |
| 恢复请求被拒绝 | Claim 记 `Unknown`，不引用旧证据 |

---

## 10. C1–C5 核实状态

| # | 问题 | 方案 | 状态 |
|---|---|---|---|
| C1 | 并发工具调用 | UUID + Task ID + 原子登记 | 方案已定，**未实测** |
| C2 | 一 Turn 多 Claim | 多条独立记录、独立状态 | 方案已定，**未实测** |
| C3 | 跨 Turn 引用 | Task 级关联，默认延续 | 方案已定，**未实测** |
| C4 | 连续 Steer | 连续阻止、消息顺序、重复注入 | **未实测** |
| C5 | Task 持久化 | 程序维护的 Task Registry，落盘可恢复 | **未实测** |

编码前待实测：

1. 连续两次 `agent.steer()` 是否稳定
2. steer 后新 step 是否携带全部注入消息、顺序是否稳定
3. Task Registry 落盘与崩溃恢复
4. 并发下 UUID 登记是否无冲突
5. 默认延续在"用户确实换了任务"时会不会误放

---

## 11. 不在本阶段范围

- 语义级覆盖判断
- 自动生成 Claim（仍由模型登记）
- 跨会话项目级证据账本（Phase 4）
- 任何形式的代码正确性判断

---

## 12. 阶段判定

完成标准不是"能判断结论对不对"，而是：

1. 模型不能引用不存在的证据
2. 模型不能把失败的验证说成成功（不依赖关键词）
3. 模型的结论必须声明覆盖与未覆盖范围
4. 同一 Task 内引用可跨 Turn，跨 Task 引用被阻止
5. 归属不明时，既不被误拦，也不能借用他人证据
6. 以上都有可核查的记录

**能严格证明的用程序强制，不能严格证明的明确标记边界，不制造虚假确定性。**

---

## 13. 变更记录

| 版本 | 变更 |
|---|---|
| v2 | 初稿：三层模型、Claim/Evidence/Scope、五种状态 |
| v2.0.1 | 拆分 Task 生命周期归属与引用合法性；引入「宽松归属 + 严格引用」 |
| **v2.1** | 固定状态判定顺序，归属不明前置为 `Unknown`；Task 恢复加权限约束与审计事件；新增 `block_claim_unknown` 出口及细分处理；统一 UUID 字段；反向索引独立为 `ClaimEvidenceIndex`；`close_task` 改为「请求 + 状态检查」 |
