# Engineering Discipline — 已知问题与限制（Phase 0）

版本：0.1.0（代码含 v0.2 修正）
状态：**Experimental — Not for Global Activation**
最后更新：2026-12-01

---

## A. 检测覆盖不足（最高优先级）

| # | 问题 | 影响 | 现状 |
|---|---|---|---|
| A1 | ~~会话工作目录之外的写入检测不到~~ | — | ✅ **已解决（Phase 1）**：`fs/write-intent` 捕获 cwd 外路径，实测 `D:\dsh-p1-outside\out.txt`。注：Phase 0 实现本已绕过该问题，早先记录有误 |
| A2 | shell 写入靠关键词启发式 | `pwsh`/`bash` 命令只有命中 `Set-Content`、`>`、`rm ` 等模式才算改动；`[IO.File]::WriteAllText`、`Copy-Item` 变体等会漏判 | 未修复 |
| A3 | ~~未监听 `fs/write-intent` 等文件系统事件~~ | — | ✅ **已实现（Phase 1）**：三个 intent 事件全部接入，路径去重 |
| A4 | 只识别 `write`/`edit`/`apply_patch` 三个写工具 | 其他会改文件的工具（如自定义工具）不计入 | 可通过配置 `writeTools` 扩展 |
| A5 | shell 写入只知道"发生了"，不知道"改了哪个文件" | 日志中 `paths=[]`，无法审计具体文件 | Phase 1 遗留，需要补命令解析 |

## B. 验证质量：只有一个维度

| # | 问题 | 说明 |
|---|---|---|
| B1 | ~~命令成功 ≠ 测试通过~~ | ✅ **已修（Phase 2）**：`execution` 改以 `exitCode === 0` 判定；`isError` 只反映流水线错误 |
| B2 | 测试通过 ≠ 断言覆盖充分 | 没有任何机制判断"这次验证覆盖了改动的行为"（Level 3，Phase 3） |
| B3 | ~~`verifyPatterns` 关键词匹配过宽~~ | ✅ **已替换**：改为命令级分类（`node --test` / `dotnet test` / `pytest`）+ 项目可配置 `commandTypes` 覆盖 |
| B4 | 未区分"验证失败"与"验证命令本身写错" | 两者都表现为 `exitCode !== 0`；目前统一归为 `failure` |
| B5 | 适配器只做文本解析 | 框架改版即失效；`unknown` 是兜底，但频繁 unknown 会退化为"无验证" |
| B6 | pytest / dotnet 适配器仅 `fixture_verified` | 未在真实环境运行过，不能宣称兼容所有 Windows 环境 |
| B7 | `pass_reported_failure` 依赖文本关键词 | 模型只要在回答里出现"失败/报错"就可能被当作诚实报告而放行。**Phase 2 之后的首要遗留风险** |
| B8 | node --test 摘要格式耦合 | 依赖 `ℹ tests/pass/fail` 行；换 reporter（tap/dot）即解析失败 |

**Phase 2 后的结论**：现在能保证"有一次**可判定**的验证"——测试类必须解析出可信摘要，构建类以 exitCode 为准，其余命令不构成验证。但仍不能保证"这次验证覆盖了改动的行为"（Level 3 全空），也不能保证解析器在框架改版后继续有效。

### B7 缓解方向（尚未实现）

关键词检测只能当兼容兜底，不能当长期机制。替代方案是一个结构化失败报告接口：

```json
{
  "status": "reported_failure",
  "verification_id": "VER-001",
  "failure_summary": "2 tests failed",
  "remaining_risks": ["integration tests not executed"]
}
```

约束：`verification_id` 必须指向本轮**真实存在且失败**的验证记录，否则拒绝。这样模型无法靠一句"测试失败"获得放行资格。

在实现之前，`pass_reported_failure` 的风险由两项措施部分对冲：它只在**确实存在失败验证**时才会被考虑；且每次触发都计入 `degradedTurns`，可从 `stats.json` 的 `degradedRate` 观察到异常上升。

## C. 降级出口可被泛化

| # | 问题 | 说明 |
|---|---|---|
| C1 | 文本降级靠关键词 | 回答里出现「未验证」三个字就可能 `pass_degraded`，无法判断是否具体 |
| C2 | 结构化降级的"具体性"未校验 | `unverified: ["可能有问题"]` 这种泛化声明目前也能通过 |
| C3 | 降级率只统计不告警 | 按你的决定，第一版不设阈值；模型若长期走降级出口，需要人工看 `stats.json` |

缓解方向（未实现）：要求 `unverified` 每项包含「未验证什么 + 为什么 + 影响」，否则拒绝。

## D. 未实测的分支

| # | 分支 | 状态 |
|---|---|---|
| D1 | `block_verify_failed` | 未构造真实失败的验证命令 |
| D2 | handler 抛异常时的放行 | 只有代码防护，未造异常 |
| D3 | 用户主动中止 | 仅源码推断（abort 不触发 turn-stopping） |
| D4 | 中断恢复后状态一致 | 仅代码路径推断 |

## E. 运行时与运维

| # | 问题 | 说明 |
|---|---|---|
| E1 | 改代码后需重启 DSH | link 包的 ESM 模块按 URL 缓存；替换 index.js 不会热重载。这是本地开发的实际摩擦 |
| E2 | 状态在内存，重启即丢 | `turn` 状态随进程消失；`stats.json` 落盘但可被直接删除或篡改 |
| E3 | 统计没有 UI | 只能读 `D:\dsh-engineering-discipline\stats.json` 与 `gate.jsonl` |
| E4 | 工具注册失败只记日志 | `evidence_record` 注册失败不会禁用 Gate，Gate 仍会要求验证 |
| E5 | 显示资源需重启后才在插件页生效 | 本次补的 locale/icon/detail 需要重启才能看到 |

## F. 设计层面的已知取舍
- **不做"必须编译通过"**：Unity 等项目编译成本高，Gate 只要求"有一次验证动作或明确降级"
- **不替代 git**：Checkpoint / Rollback 属于 Phase 3，不在本插件范围
- **不跨会话记忆**：每个 session 独立状态，不做项目级基线
- **拦截上限为全局值**：`maxBlocksPerTurn` 不区分拦截原因

---

## 启用前的必要条件

1. 补 A3（fs intent 事件），至少覆盖 cwd 内的直接写入
2. 补 D1（真实失败验证用例）
3. 明确"降级声明具体性"校验，堵住 C1/C2
4. 至少在两个真实项目（含非 git 工作区）上各跑一轮完整任务
5. E5 重启并确认插件页显示正常

---

## B1 阶段发现（2026-12-01，隔离环境实测）

| # | 问题 | 状态 |
|---|---|---|
| B1-1 | `decide()` 中 `verified` 判断先于 `failedVerification`，导致同轮内"一个通过 + 一个失败"被判为 `pass_verified`，失败被洗白 | ✅ **已修复**（失败优先），补回归测试 |
| B1-2 | `DATA_DIR` 硬编码 `D:\dsh-engineering-discipline`，隔离实例会污染主环境日志 | ✅ **已修复**（`DSH_ED_DATA_DIR` 可覆盖） |
| B1-3 | `write` 工具不创建父目录；`fs/write-intent` 在写入前触发，写失败时 Gate 仍计为改动 | 📄 已知行为（Phase 1 设计），未修改 |
| B1-4 | `node -e` 等一次性命令不被识别为验证，`verifications` 为空 | 📄 已知约束：验证必须是测试框架命令 |

## B1 仍未验证

| # | 项 |
|---|---|
| B1-5 | Clear / Compact 的真实 `SessionStartSource` 值（用户无法操作，保持 `not_verified`） |
| B1-6 | 隔离实例中的崩溃恢复（P2/P3 已在主环境覆盖，未在隔离实例复测） |
| B1-7 | 隔离实例中的 EPERM 重试（P1 已覆盖，未在隔离实例复测） |

---

## 上线准备阶段的约束（2026-12-01）

| # | 约束 | 说明 |
|---|---|---|
| L1 | **插件启用是 Profile 级，不是 Workspace 级** | DSH 无更细粒度。启用即对 profile 内所有会话生效，不能宣传成单 workspace 隔离 |
| L2 | 回退演练尚未执行 | `ENABLEMENT-AND-ROLLBACK.md` §4 要求启用前在隔离环境完整演练一次，尚未做 |
| L3 | 观察期指标含两项人工复核 | False Block Reports / Unverified Completion Claims 必须人工判定，**不能用模型自报成功率替代** |
| L4 | 回退判据中的"错误放行"是立即回退项 | 不接受"比例上还好"的辩解；一次错误放行的严重性高于一百次正确放行 |

---

## G. 工程工作流问题：验证命令输出包装（2026-12-03）

### KI-1: Verification Command Output Wrapping

| 字段 | 值 |
|---|---|
| **Category** | Verification Observability / Command Shape |
| **Severity** | Medium |
| **Status** | **Observed pattern; root cause partially unknown** |
| **代码影响** | 无（未修改任何分类规则） |

**描述**

验证命令可能执行成功，但 Engineering Discipline 无法识别其结果，因为命令分类或输出解析被额外的包装层干扰。

**已观察的四种形态**

| 命令形态 | 观察到的后果 |
|---|---|
| PowerShell `ProcessStartInfo` 包装（多行脚本） | 分类为 `other` |
| 多行 PowerShell 脚本 | 测试命令未被可靠识别 |
| `node --test ... \| Select-String` | **疑似**丢失可识别的测试摘要 |
| `node -e "..."` | 不被认定为测试框架 |

**最新观察**

- 直接执行 `node --test tests/*.test.mjs`（无过滤）→ **122/122 通过，输出干净**
- 前一回合 `writeCount=3` 但 `verifications=[]` → `block_no_verify`

**根因未确认**：

`Select-String` 的输出转换**尚未被独立验证**。turn 边界时序是另一个可能解释。

**不修改规则的声明**：本条目仅记录观察，不据此调整分类规则或阈值。

### 运维建议

1. 验证命令优先直接执行
2. 避免不必要的输出管道与过滤
3. 调查识别失败时保留原始 stdout/stderr
4. **绝不从 agent 自述推断验证成功**
5. 分别记录：命令分类 / 执行结果 / 解析摘要 / turn 归属

### 必须区分的一件事

> **测试执行成功 ≠ Gate 识别并接受了这个验证。**

---

## H. 长期工程原则：验证必须同时满足三条件

| # | 条件 | 含义 |
|---|---|---|
| 1 | **Execution** | 测试确实执行了 |
| 2 | **Recognition** | Gate 能识别并解析结果 |
| 3 | **Association** | 验证结果属于当前需要验证的修改 turn |

**三者互不可替代。**

- 执行成功但未识别 → 不构成验证（本条目 KI-1）
- 识别成功但归属错误 turn → 不构成验证
- 归属正确但没有执行 → 更不构成验证

这条原则解释了为什么 B1 要分 `execution` / `test` 两层，也解释了为什么配置失效（F2）如此严重——它同时破坏了 Recognition 和 Association。

### 后续调查方向（未执行）

- PowerShell 管道输出与 `stdout` 归一化的关系
- 适配器解析在截断/重排输出下的行为
- turn 生命周期与验证记录时序

---

### KI-2: Intentional Negative Verification Contamination

| 字段 | 内容 |
|---|---|
| **Category** | Verification Lifecycle |
| **Severity** | Medium |
| **Status** | Observed |
| **Root Cause** | Turn-level `failedVerification` precedence |
| **Reproducibility** | 已有真实 Turn 日志（turn 120） |
| **Functional Defect** | 未确认 |
| **Workflow Impact** | 负向测试污染同一 Turn 的最终验证状态 |

**场景**

```
Turn 内执行故意失败的负向测试
    → Gate 设置 failedVerification = true
    → 后续正向验证成功
    → Gate 仍然 block_verify_failed
```

**实例**（2026-12-03，turn 120）

篡改测试：故意改 `verify.mjs` 使 integrity check 返回 exit 1，然后恢复并确认 exit 0。

```
turn 120  decision=block_verify_failed  writeCount=3  verCount=3/4
```

恢复后的通过**没有挽回**这个 Turn。

**Gate 正确行为**

> 失败验证不得被后续成功验证静默抹除。

**运维后果**

> 故意的负向测试应与正向验证分离到不同 Turn。

---

### 为什么不修改 Gate

**不能为了让测试流程方便，就让 Gate 相信模型声称的"这是故意失败"。**

这会产生危险的逃逸路径：

```
真实测试失败
    ↓
模型声称是故意失败
    ↓
Gate 忽略失败
    ↓
后续随便一个成功测试
    ↓
pass_verified
```

**这会重新引入 B1 曾经发现的假放行问题。**

因此：

1. 保留 `failedVerification` 优先级
2. 负向测试与正向验证分离到不同 Turn
3. 保留原始失败记录，不做事后抵消
4. 不修改观察期冻结数据
5. 后续再研究是否需要隔离测试机制

---

### 未来研究方向（未执行）

三个概念需要区分，但**现在不能合并成一个可覆盖的状态**：

| 概念 | 含义 |
|---|---|
| **Verification Failure** | 真实验证失败 |
| **Intentional Negative Test** | 预期失败的测试 |
| **Verification Recovery** | 失败后修复并重新验证 |

---

### 与 KI-1 的关系

两者都属于「验证可观测性与状态管理」大类，但技术问题不同：

| 对比 | KI-1 | KI-2 |
|---|---|---|
| 问题 | 验证成功但未识别 | 故意失败被当成真实失败 |
| 方向 | False Negative | 预期失败与真实失败不可区分 |
| Gate 行为 | 漏识别 | **正确**保留失败状态 |
| 是否应改 Gate | 需评估识别能力 | **暂不应该** |

---

### 一条工程纪律教训

**工程纪律不只是"知道如何运行测试"。**

还包括：

- 合理安排验证阶段
- 隔离负向实验
- 理解工具状态的生命周期

这也正是 Behavioral Intelligence 后续需要验证的工程行为——**不能靠写一份规范就宣称已经形成习惯。**
