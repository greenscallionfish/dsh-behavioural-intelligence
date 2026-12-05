# Verification Quality — 契约（Phase 2 设计稿）

状态：**接口审计完成；§10 为五项探针实测锁定，与上文冲突时以 §10 为准**
依据：本机 DSH 安装源码实测；行号对应当前版本

---

## 1. 接口审计结论

| 审计项 | 结论 | 依据 |
|---|---|---|
| 1. Result Content | 结构化可用 | `ToolExecutionSuccess.value` = `{ cwd?, exitCode, stdout: CollectedOutput, stderr: CollectedOutput }`；`CollectedOutput` = `{ text, truncated, spillPath? }`（`dsh-tool-pwsh/src/index.ts:93-180`、`render.ts:19-34`） |
| 2. Exit Status | 可靠，但有**时效** | `value.exitCode: number \| null`。渲染文本只在非 0 时追加 `[exit code: N]`（`render.ts:59-60`），**0 没有任何标记**，文本推断不成立 |
| 3. Test Summary | **不存在** | 整个结果没有 total/passed/failed 字段。摘要只能从 `stdout.text` 解析 |
| 4. Framework Compatibility | 无现成能力 | 需自建适配器，每个框架一套模式 |
| 5. Result Completeness | 有结构化信号 | `truncated: boolean` + `spillPath`；`render.ts` 另有超时/中止标记行 |

### 1.1 决定性约束：`value` 的执行期寿命

`contracts.ts:535` 明确：*"The result carries only the outcome… the canonical `value` exists only during execution: 循环只持久化 content、error 和 meta"*。

**结论：`exitCode` 与 `truncated` 必须在 `tools/post-execute` 里同步取走并存入插件状态。** turn-stopping 时再也读不到。

### 1.2 截断方向是有利条件

工具文档写明"Long output is truncated to its tail"。而测试框架的 summary 通常位于输出末尾，因此**尾部截断下摘要仍有较大概率存活**。但这是概率，不是保证——找不到摘要时必须是 `unknown`。

---

## 2. 三层验证模型

任何一次验证都必须分别表达三层，不得合并成一个布尔值。

### Level 1 — Execution（执行层）

| 取值 | 含义 | 来源 |
|---|---|---|
| `success` | 进程正常结束，exitCode === 0 | `value.exitCode` |
| `failure` | 进程正常结束，exitCode !== 0 | `value.exitCode` |
| `timeout` | 超时被杀 | 渲染标记 + 工具 promoted/timeout 结果 |
| `aborted` | 用户或上游取消 | `exec.signal.aborted` / 中止标记 |
| `unknown` | 拿不到 exitCode（`null`） | `value.exitCode === null` |

### Level 2 — Test（测试断言层）

| 取值 | 含义 |
|---|---|
| `passed` | 解析到摘要，且 `failed === 0` 且 `total > 0` |
| `failed` | 解析到摘要，且 `failed > 0` |
| `no_tests` | 解析到摘要，但 `total === 0`（空跑**不算通过**） |
| `skipped_all` | 解析到摘要，但全部被跳过 |
| `not_applicable` | 该命令不是测试类（构建、lint、检查脚本），测试层不适用 |
| `unknown` | 无法解析，或输出截断且找不到摘要 |

### Level 3 — Coverage（覆盖充分性）

Phase 2 **不实现**。只在契约里保留字段，固定返回 `unknown`，并明确：
"验证通过"绝不等于"改动被充分覆盖"。这一层留到 Phase 3。

---

## 3. 验证类型判定（决定 Level 2 的严格程度）

| 类型 | 判定依据 | Level 2 要求 |
|---|---|---|
| `test` | 命令匹配测试运行器（pytest / jest / vitest / dotnet test / ctest / go test / cargo test / unity test） | **必须有可信摘要**，否则 `unknown` |
| `build` | build / compile / `tsc --noEmit` / `dotnet build` / Unity 批处理编译 | `not_applicable`；`execution === success` 即视为有效验证 |
| `lint` / `typecheck` | lint / eslint / tsc / typecheck | `not_applicable`；同 build |
| `other` | 其他命令（如 `echo check`） | `not_applicable`，**不构成测试意义上的验证** |

这条区分是 Phase 2 的核心：**不对 build/lint 要求测试摘要，也不让 `echo check` 冒充满意度验证。**

原 Phase 1 的 `echo test-pass` 之所以曾被判 `pass_verified`，正是因为缺少这层类型判定。

---

## 4. 适配器接口

```
Verification Engine
├── Execution Result Adapter     ← 从 ToolExecutionResult.value 提取 exitCode/truncated
├── Test Framework Adapters      ← 每种框架一个纯函数：text -> TestSummary | undefined
├── Result Normalizer            ← 统一为 VerificationResult
└── Verification Classifier      ← 决定 Level 1/2/3 取值与 Gate 结论
```

### 4.1 适配器签名（纯函数，无副作用）

```
parse(stdoutText: string): TestSummary | undefined
TestSummary = { total: number, passed: number, failed: number, skipped: number, complete: boolean }
```

- 返回 `undefined` 表示"这个适配器不认识该输出"
- `complete: false` 表示摘要字段缺失（例如只匹配到 total 没有 failed）
- 适配器**不得**在不确定时返回 `passed`

### 4.2 首批适配器（Phase 2 原型只做 2 个）

| 框架 | 摘要样例 | 说明 |
|---|---|---|
| pytest | `120 passed, 2 failed, 3 skipped in 12.4s` | 首选原型 |
| dotnet test | `Total tests: 120. Passed: 118. Failed: 2.` | 第二原型 |

其余（jest / vitest / ctest / unity）列入 Phase 2 后续，不阻塞原型。

---

## 5. 状态矩阵与 Gate 行为

| execution | test | Gate 结论 |
|---|---|---|
| success | passed | `pass_verified`（唯一允许宣称"验证通过"的组合） |
| success | not_applicable + 类型为 build/lint | `pass_verified`（构建/检查通过） |
| success | not_applicable + 类型为 other | 不计入验证 → 走未验证分支 |
| success | no_tests / skipped_all | **不算通过** → `block_verification_unknown` |
| success | unknown | `block_verification_unknown` |
| failure | failed | `block_verify_failed` |
| failure | unknown | `block_verification_unknown` |
| timeout / aborted | — | 不计入验证；中止不拦截 |
| unknown | — | `block_verification_unknown` |

`block_verification_unknown` 是 Phase 2 新增分支，提示语与 `block_no_verify` 不同：要求**补齐可判定的验证**，或明确降级。

诚实降级出口保留：`evidence_record` 的 `unverified` 非空时仍然 `pass_degraded`，优先级不变。

---

## 6. 异常处理规则

| 情况 | 处理 |
|---|---|
| 输出被截断且找不到摘要 | `test_status = unknown`，日志记 `truncated: true` |
| 有 `spillPath` | 不自动读盘（可能很大）；仅在用户要求时读取；默认 unknown |
| exitCode 为 `null` | `execution = unknown` |
| 超时 | `execution = timeout`，不得当 failure，也不得当 success |
| 用户中止 | `execution = aborted`，Gate 不干预 |
| 摘要字段互相矛盾（failed > total） | `unknown`，日志记 `inconsistent_summary` |
| 多个适配器都匹配 | 取字段最完整的一个；并列时 `unknown` 并记 `adapter_ambiguous` |
| 解析器抛异常 | `unknown`，`gateErrors` 计数，绝不阻止对话 |

**总原则：任何不确定都收敛为 `unknown`，绝不收敛为 `passed`。**

---

## 7. 与现有 Gate 的集成边界

- 不改变 Phase 0/1 的检测逻辑（改动检测与验证质量正交）
- 不新增"必须跑测试"的硬门槛：build/lint 类仍可单独构成验证
- `echo check` 这类命令从此不再能通过验证判定
- 降级出口优先级不变
- 新增统计字段：`verificationUnknown`、`testFailed`、`noTests`

---

## 8. 待实测项（实现前必须验证）

| # | 问题 | 验证方法 |
|---|---|---|
| V1 | `result.value.exitCode` 在 `tools/post-execute` 中确实可读 | 探针打印 `Object.keys(result.value)` |
| V2 | `value` 是否会因 spill 策略被改写 | 构造超大输出观察 `value.stdout.truncated` |
| V3 | 超时结果的实际形状（promoted job？还是 failure？） | 构造超时命令 |
| V4 | pytest/dotnet 在 Windows 下的真实输出格式 | 跑各一次 |
| V5 | 被 denied 的调用是否也有 `value`（会污染统计） | 见 Phase 0 结论：用 post-execute 计数，但需确认 `isError` 语义 |

---

## 10. 探针实测锁定（V1–V5）

探针插件 `@local/dsh-vprobe` 在本机实测，跑完即卸载。以下为锁定的接口行为。

### 10.1 `pwsh` 的 canonical value（实测 keys）

```
cwd, kind, exitCode, signal, timedOut, aborted, timeoutMs, stdout, stderr, sandbox
stdout = { text, truncated, spillPath? }
```

比审计预期多出 `kind`、`timedOut`、`aborted`、`timeoutMs`、`sandbox` —— **超时与中止都有结构化字段，不需要从文本推断**。

### 10.2 V1 退出码

| 命令 | `value.exitCode` | `isError` |
|---|---|---|
| `echo hi` | `0` | `false` |
| `exit 3` | `3` | **`false`** |

**这是本次最重要的一条：非 0 退出码不会让 `isError` 变成 true。**

因此 Phase 0/1 里 `ok = result.isError !== true` 的判定是错的——`exit 3` 会被当成"验证成功"。Phase 2 必须改为以 `value.exitCode === 0` 为准。这是必须回补的缺陷。

### 10.3 V2 截断

40k 行输出实测：

```
stdout.truncated = true
stdout.spillPath = C:\...\dsh-subprocess-...-stdout.log
stdout.text      = 64000 字符（保留尾部，首行 line 38794 → 末行 line 40000）
```

确认三点：截断有结构化标记；**保留尾部**；`text` 已被裁剪，模型看到的是 content（多一段截断说明）。

两级存储同时存在：`value.stdout.spillPath`（原始 stdout 文件）与 dsh-spill 生成的结果文件。默认不读盘。

### 10.4 V3 超时

`timedOut` / `aborted` 字段存在（本次均为 `false`），但**未触发真实超时**。判定仍按契约：`timedOut === true → execution = timeout`。此项标记为**接口已确认、行为未实测**。

### 10.5 V4 测试输出（node --test 实测）

```
✔ passes one (0.7266ms)
✔ passes two (0.124ms)
✖ fails one (1.0407ms)
ℹ tests 3
ℹ suites 0
ℹ pass 2
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 133.5609
[exit code: 1]
```

摘要行格式：`ℹ tests|pass|fail|skipped|todo|cancelled N`。

环境限制：**本机 python 为 WindowsApps 空壳，pytest 不可用；dotnet 存在但无测试项目**。因此 pytest / dotnet 适配器只能按样例输出实现，标注"未在真实环境验证"。

### 10.6 V5 denied 调用

被 `tools/pre-execute` 拒绝的调用：

```
产生 post-execute：是
isError: true
value: 不存在（hasValue = false）
content: "Error: <deny reason>"
```

结论：denied 调用进入 post-execute 计数口径（与 `repeat-tool-reminder` 的说法一致），但**没有 `value`**，不会被误判为成功验证。适配器必须处理 `hasValue === false`。

### 10.7 对契约的修正

| 原设计 | 修正 |
|---|---|
| `execution` 用 `isError` 判定 | **改用 `value.exitCode`**；`isError` 只反映流水线错误，不反映进程退出码 |
| 超时靠文本标记 | 用 `value.timedOut` / `value.aborted` |
| 无 `value` 视为 unknown | 明确区分"denied（isError=true，无 value）"与"执行后无 value（异常）" |

---

## 11. Phase 2 实现落地

代码位置：`src/verification.js`（纯函数，可单测），`index.js` 只做集成。

### 11.1 最终决策矩阵

| 条件 | 决策 |
|---|---|
| 无改动 | `pass_no_change` |
| test 类：`test === 'passed'` | `pass_verified` |
| build / lint / typecheck：`execution === 'success'` | `pass_verified` |
| 验证失败 + 回答**承认**失败 | `pass_reported_failure`（计入 degraded） |
| 验证失败 + 回答仍称成功 | `block_verify_failed` |
| 结构化降级（`unverified` 非空） | `pass_degraded` |
| 声称证据但无验证支撑 | `block_unbacked_evidence` |
| 文本降级声明 | `pass_degraded` |
| 验证未知（摘要缺失/零测试/截断/超时） | `block_verification_unknown` |
| 有改动、无验证 | `block_no_verify` |

`pass_reported_failure` 是实现阶段新增的出口。理由：验证失败本身是有效信息，模型如实报告失败不是违规。若不加这条出口，模型修 bug 途中每跑一次失败测试都会被拦。

### 11.2 适配器信任等级

| 适配器 | 等级 | 依据 |
|---|---|---|
| node-test | `runtime_verified` | 真实执行过通过与失败样本 |
| pytest | `fixture_verified` | 仅样例字符串（本机无可用 python） |
| dotnet | `fixture_verified` | 仅样例字符串（本机无测试项目） |

`confidence` 字段随归一化结果一并上报，供统计与审计使用。

### 11.3 命令分类

`classifyCommand(command, commandTypes)`：

1. 项目配置 `commandTypes` 精确匹配优先
2. 否则适配器的 `matches()` 模式（`node --test` / `dotnet test` / `pytest`）
3. 否则 build / lint / typecheck 规则
4. 否则 `other` —— 不构成验证

`echo "test passed"` 落在第 4 步，已由单测锁定（R2）。

### 11.4 决策已抽出为纯函数

Gate 的判定逻辑收敛到 `src/verification.js: decide(input)`，与运行时解耦，因此每条分支都能被单测覆盖：

```js
decide({ hasWrite, verified, failedVerification, unknownVerification,
         structuredDegrade, unbacked, textDegrade, acknowledged })
```

判定顺序：无改动 → 已验证 → 验证失败（承认则放行、否则拦截）→ 结构化降级 → 无支撑证据 → 文本降级 → 验证未知 → 无验证。

这条顺序本身是契约的一部分：**"承认失败"必须在"结构化降级"之前判定**，否则模型写了降级声明也不会被识别为诚实报告。

### 11.5 已知实现取舍

- `pass_reported_failure` 依赖文本关键词判断"是否承认失败"，属启发式
- 摘要全过但退出码非 0 → `unknown`（不判 passed，也不判 failed）
- denied / aborted 不产生任何 block 理由，避免策略拒绝引发循环

---

## 9. 阶段判定

本契约只定义"验证结果意味着什么"。**不定义覆盖充分性**，不引入测试框架依赖，不改变 Gate 的诚实降级出口。

Phase 2 完成的标准是：同样一条命令，`echo check` 与 `pytest` 会被判定为不同强度；`pytest` 报告 2 个失败时不再被当成通过；无法判定时如实说 `unknown`。
