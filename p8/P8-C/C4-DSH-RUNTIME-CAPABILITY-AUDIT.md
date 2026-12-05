# P8-C4 DSH Runtime Capability Audit

- 日期：2026-12-05
- 目的：确认 DSH 真正提供什么能力，再决定混合架构如何落地
- 执行边界：只读核查；**未解包 asar、未修改 DSH、未创建 Hook、未加载旧 overlay、未启动实验**
- 方法：`dsh-doc` 技能 → 运行时环境变量 → 包清单 → 逐包 README 阅读（Host 文件读取工具可直接读 asar 内文件）

## 0. 安装标识（已核实）

| 项 | 值 |
|---|---|
| `DSH_PROFILE` | `desktop` |
| `DSH_INSTALL_DIR` | `…\DeepSeek Harness\resources\app.asar\dsh\node_modules\@deepseek-ai\dsh` |
| `DSH_PROFILE_DIR` | `C:\Users\44762\.dsh\profiles\desktop` |
| `DSH_NODE_EXECUTABLE` | `…\DeepSeek Harness\DeepSeek Harness.exe`（Electron，需 `ELECTRON_RUN_AS_NODE=1`） |
| 包总量 | `@deepseek-ai/` 下 300+ 个包（清单见 §7 附录方法） |

**证据等级的判定口径**（本文件明示，避免混淆）：

- **已核实**：README 明确写出 API 名称与语义，且对应包存在；
- **待验证**：README 有说明，但未运行过，或细节不足以支撑实现；
- **不支持 / 未知**：分别表示文档明确不支持、文档信息不足。

**请注意：本轮所有结论均为「文档级」，运行状态一律为「未运行」。**

## 1. 七项能力核查

| 编号 | 能力 | 结论 | 证据（包 / README 原文要点） |
|---|---|---|---|
| C4-01 | Plugin API（生命周期注册） | **已核实** | `cordis`：TS 插件框架，依赖注入 + 作用域服务 + 生命周期清理 + 配置驱动加载；`cordis-plugin-loader`、`dsh-plugin-manager` 提供装载 |
| C4-02 | Hook API（拦截工具调用） | **部分支持（待验证）** | `dsh-tools`：`ctx.tools.execute()` 接收整批原始调用；「enforce allow/deny/ask policy」；「a policy that must deny that access must block execution or replace the value」→ **可在策略层拒绝或替换值**；`dsh-tool-executor-native` 负责派发、并发、取消、tool logging。但**未见通用的「调用前/后拦截器」API 名称** |
| C4-03 | Agent API（任务状态与流程控制） | **已核实** | `dsh-agent-loop`：创建或恢复 agent，驱动每轮经「模型请求 → 流式响应 → 工具执行 → 持久历史」；公开 `ctx.agents` API 支持程序化创建与恢复；取消会保留已流出的文本 |
| C4-04 | State API（跨 Turn / 跨 Session 持久化） | **已核实（机制）/ 待验证（自建状态机）** | `dsh-storage`：`ctx.storageDomain` 提供**非会话**的持久数据（workspace records、session sidecars），「survive restarts without becoming session events」，仅 Host 代码可用；`dsh-sandbox-policy`：session 级选择「survive restart」；`dsh-session-persistence-jsonl` 落盘会话 |
| C4-05 | Tool API（观察文件修改与命令结果） | **已核实（存在）/ 待验证（粒度）** | `dsh-fs-patch`、`dsh-workspace-changes`、`dsh-fs-observation-policy`、`dsh-tool-fs`、`dsh-tool-bash` 等；`dsh-tools` 明确「root call/result events」存在 |
| C4-06 | Event API（订阅与回调） | **已核实** | `cordis`：通过 `declare module 'cordis' { interface Events { … } }` 声明事件，`ctx.on` 订阅；`dsh-tools` 提到 call/result 事件 |
| C4-07 | Safety API（权限限制 / 阻止未授权操作） | **已核实** | `dsh-sandbox-policy`（每次调用的文件效果策略，会话可切换，重启保持）、`dsh-authorization`、`dsh-user-approval`、`dsh-permission-presets`、`dsh-sandbox-windows-acl` |

## 2. 直接决定架构的三条发现

### 2.1 Prompt 注入能力强于预期

`dsh-persona` 不是普通提示词拼接：

- 可挂载 `prefix` / `suffix` 两个系统提示**分段**，按 agent 作用域**遮蔽部署级默认值**；
- 支持模板变量 `{{…}}`，在**渲染时**解析；
- 支持 `complete: true`（整段替换系统提示）与 `includeRuntimeContext: false`；
- 提到 **assembly listener**：组装期可协作的监听器（带 required 区分）。

→ L1–L4 的注入不但可行，还有「按 agent 作用域」这种细粒度，P8-C2 的设计可以直接落在这一层。

### 2.2 没有现成的「工具拦截器」，但有「策略 + 事件 + 包装」

- 能做的：订阅 call/result 事件（观察）、用 allow/deny/ask 策略**阻断或替换值**、包装 `defineTool` 产生自有工具；
- **不能**（就现有文档而言）：写一个「所有工具调用的前置拦截器」并篡改其参数后放行——没有这样的 API 名称。

→ 混合架构 §2 里「Tool Hooks 拦截」的表述**过强**，必须改为「事件观察 + 策略阻断 + 自有工具」，否则 P8-D 会发现设计落不了地。

### 2.3 状态机只能住在 Host 插件里

- 状态需要跨 Turn 存活 → `ctx.storageDomain`（host-only）；
- 状态机不能生成语言 → 只能通过 prompt 分段/事件间接影响措辞；
- 因此 L5 **必须**是 Host 插件，且**语言影响路径**只有两条：改 prompt 分段、或改工具可见性/策略。

## 3. 混合架构需要调整的部分

| 原设计 | 调整后 | 原因 |
|---|---|---|
| Tool Hooks 作为「拦截层」 | 改为 **Observe（事件）+ Policy（阻断/替换）+ Owned Tools（自有工具）** | 无通用拦截器 API |
| 状态机「广播事件、Prompt 订阅」 | 明确为「Host 插件写 `ctx.storageDomain` + 通过 prompt 分段注入当前状态摘要」 | Prompt 层读不到内存事件，只能读渲染期变量 |
| Evidence Store「自建」 | 落到 `ctx.storageDomain` 的一个 domain | 已有持久化设施，不必自造 |
| 融合反馈 | 需要一个 Host 侧 reducer：对比「声明」与「证据条目」 | 无现成实现 |

## 4. 状态机可行性结论

| 项 | 判断 |
|---|---|
| 能否实现状态机 | **能**（Host 插件 + cordis 事件 + storageDomain） |
| 能否跨 Turn 保持 | **能**（storageDomain 明确「survive restarts」） |
| 能否约束流程（如禁止跳过验证） | **能**（策略层可阻断工具、可拒绝执行） |
| 能否保证语言表达 | **不能**——只能通过 prompt 分段间接影响 |
| 实现成本 | 中高：需自建 reducer 与 prompt 状态摘要 |

## 5. 尚需实际运行验证的项目（本轮未做）

1. call/result 事件的确切名称、参数与触发时机（需 Inspect 或源码）；
2. 策略「替换值」的实际粒度：能否在不阻断执行的情况下改写返回给模型的内容；
3. prompt assembly listener 的注册签名与执行顺序；
4. `ctx.agents` 是否允许在 turn 中途改变状态（而非仅创建/恢复）；
5. storageDomain 的 domain 注册、schema 与迁移方式；
6. 多 agent / subagent 场景下 persona 作用域的隔离边界。

## 6. 本审计的边界

- **全部为文档级证据，零运行验证**；
- 只读了 6 个包的 README（`dsh-persona`、`dsh-tools`、`dsh-tool-executor-native`、`dsh-agent-loop`、`dsh-storage`、`dsh-sandbox-policy`、`cordis`），未读源码；
- 未使用 Inspect 工具（当前会话不可用），因此无法获得 Service 方法签名与 Event 模式；
- 版本号未从 `package.json` 读取，**本文件不声称任何版本号**。

## 7. 附录：包清单的取得方式

用运行时 Electron 作为 Node（`ELECTRON_RUN_AS_NODE=1`）遍历 `dirname(DSH_INSTALL_DIR)`，得到 300+ 包名。该操作只读，未修改任何文件。`app.asar` 为 Electron 归档（209 MB），**常规文件系统无法遍历**，这也是最初"找不到目录"的原因。
