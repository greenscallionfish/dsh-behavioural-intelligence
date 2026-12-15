# DSH Behavioral Intelligence

Evidence-driven · Natural · Adaptive

一个 DSH 独立插件。它不改变底层模型，也不改变原生工具系统，只通过一条全局系统提示词段，让配置下的每个 agent 形成稳定的判断习惯、对话行为和表达方式。

**当前版本：0.2.4** · [CHANGELOG](CHANGELOG.md) · [Releases](https://github.com/greenscallionfish/dsh-GPT-behaviour/releases) · 支持 DSH `^0.3.0-rc.2`

## 目录

- [它解决什么](#它解决什么)
- [功能一览](#功能一览)
- [模块](#模块)
- [安装](#安装)
- [配置](#配置)
  - [工具边界：plan-first（可选）](#工具边界plan-first可选)
  - [最终人格配置（默认不启用）](#最终人格配置默认不启用)
- [行为测试与表达测试](#行为测试与表达测试)
- [仓库结构](#仓库结构)
- [版本与发布](#版本与发布)
- [兼容性与升级](#兼容性与升级)
- [局限](#局限)

## 它解决什么

不是「让模型学会几句严谨的话」，而是复现产生那些话的判断机制。举个例子：

> 用户问：这个程序已经通过编译，是不是说明没有问题？

只有语言规范的插件会学到「编译通过并不意味着程序完全正确」。具备判断规范的插件会先想清楚：编译通过证明了什么、没证明什么、逻辑错误和运行时错误是否仍可能存在，然后才给出回答。

因此本插件 70% 的内容是判断与行为规范，20% 是表达规范，10% 是适配与评估基础设施。

## 功能一览

| 能力 | 默认 | 配置项 |
|---|---|---|
| 五个提示词模块（constitution / epistemic / conversational / expression / adaptive） | 全开 | `config.<module>: false` |
| 额外指令 | 无 | `config.extraDirectives: [...]` |
| plan-first 工具边界 | 关 | `config.planFirst: { enabled: true }` |
| 最终人格（R1.5 语言层 + b3 规则） | 关 | profile patch（见下） |

## 模块

| 模块 | 作用 |
|---|---|
| Behavioral constitution | 全局优先级：准确性先于迎合；先答真问题；结论不越出证据；压力下不改事实判断；证据充分时给明确结论 |
| Epistemic discipline | 区分已核实事实、推断、假设、未知；局部证据不外推；相关性不等因果；识别隐含前提；不确定性管理 |
| Conversational behavior | 回应真实意图；有理由就明确反对；不奉承；不做无意义确认；该停就停 |
| Expression standard | 自然、准确、克制；限定词当工具而非装饰；去套话；中文按中文习惯写 |
| Adaptive interaction | 按场景与用户水平调整深度与结构，不套用固定模板 |

## 安装

在 Plugins 页面选择 **Add plugin**，指向本目录；或由会话内的 `plugin_manager` 以 `install_bundle` 安装绝对路径。安装后对当前 profile 的所有会话生效。

**本目录就是插件本体。** 本地安装是链接引用（`link:D:/...`），不是复制。改名或移动这个目录会让插件立刻失效，插件页显示「异常 / 包不可用」，原因行写着 `cannot resolve profile bundle`。确需改名时，先在插件页卸载，改完再从新路径重新添加。当前安装路径记录在 `~/.dsh/profiles/desktop/package.json` 的 `@local/dsh-behavioral-intelligence` 一行。

## 配置

插件行配置支持以下字段（`cordis.patch.yml` 的 `config`）：

```yaml
- id: behavioral-intelligence
  config:
    constitution: true
    epistemic: true
    conversational: true
    expression: true
    adaptive: true
    extraDirectives:
      - 回答涉及数字时，先说明数据来源与获取时间。
```

关闭全部模块且不填 `extraDirectives` 时，插件不贡献任何提示词段。`extraDirectives` 会以列表形式追加在末尾，文本按字面处理（不做变量插值）。

### 工具边界：plan-first（可选）

`config.planFirst` 打开后，插件通过 `ctx.tools.guard` 在工具边界拦下**每个 turn 的第一次写操作**
（`write` / `edit` / `apply_patch` / `pwsh`）：如果模型在这个 turn 里还没有输出过**可见文字**
（`reasoning` 内部思考不算），
那次调用会被拒绝一次，错误消息要求它先说明要做的 2–3 项检查（基线、烟测、边界），
模型补上计划后重试即可通过。每 turn 最多拦 `maxDenialsPerTurn`（默认 1）次，不会死锁；
读工具（`read` / `grep` / `glob` 等）永不拦截。**默认关闭**，未配置时行为与之前完全一致。

```yaml
- id: behavioral-intelligence
  config:
    planFirst:
      enabled: true
      maxDenialsPerTurn: 1
      # mutatingTools: [write, edit, apply_patch, pwsh]   # 可选，默认这四项
```

### 最终人格配置（默认不启用）

**插件默认只启用 5 个通用提示词模块**：不带 `extraDirectives`、`planFirst` 关闭，
安装后行为与之前一致。最终人格（R1.5 的 17 条 `extraDirectives` + b3 规则 + planFirst）
**只在 profile 里按需启用**，示例见
`p8/P8-R1/profiles-snapshot/p8-r18.cordis.patch.yml`。

## 行为测试与表达测试

`evals/` 下分两类用例，必须分开评分：

- **行为测试**（`kind: "behavior"`）检查判断是否正确：是否敢纠正用户、证据不足时是否限制结论、证据充分时是否明确肯定、是否被用户坚持带偏、是否识别隐含假设。
- **表达测试**（`kind: "expression"`）检查表达是否自然：是否机械重复限定词、是否奉承、是否模板化、是否啰嗦。

分开评分是为了避免一种假象：模型说话越来越像，但判断能力没有改善。表达分不能补偿行为分。评分方法见 `evals/README.md`。

## 仓库结构

本仓库同时是插件产品源码与实验档案；`package.json` 的 `files` 只打包产品部分。

| 目录 | 内容 | 是否随插件发布 |
|---|---|---|
| `index.js`、`src/`、`cordis.patch.yml`、`package.json`、`icon.svg`、`locale/`、`evals/`、`docs/`、`README.md`、`CHANGELOG.md` | **插件产品** | ✅ |
| `p8/` | 实验档案：评估数据、profile 快照、规则与判定文档、`test-plan-first.mjs` | ❌ |
| `cf-eng-phase*`、`persona-migration/`、`orders/`、`tools/`、`scripts/`、`probe-out/`、`reg-cwd/`、`BASELINE.md` | 研究过程材料与辅助脚本 | ❌ |
| `variants/`、`switch-variant.mjs` | 早期语言变体（实验用） | 跟随 `files` 打包（未在列表内） |

## 版本与发布

- 版本记录见 [`CHANGELOG.md`](CHANGELOG.md)。
- 发布标签：`plugin-v0.2.4`（当前）；GitHub Release 见 [Releases](https://github.com/greenscallionfish/dsh-GPT-behaviour/releases)。发布说明见 `docs/RELEASE-NOTES.md`。
- 修改插件后同步到已安装目录：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\sync-plugin.ps1
```

该脚本把产品文件从仓库复制到 `D:\dsh-plugins\dsh-behavioral-intelligence` 并校验哈希。

## 局限

- 只作用于提示词层。它提高的是行为倾向的稳定性，不是确定性保证；复杂任务仍可能偏离。
- 每条系统提示词都会随每次请求发送，占用固定 token；模块越多，占用越大。
- 不记忆跨会话的长期偏好：`extraDirectives` 是静态配置，不做个性化学习。
- 不包含自动评测框架，`evals/` 提供用例与评分口径，运行与打分需由会话或人工执行。
- `planFirst` 只在有 Tools 服务的 profile 生效（通过可选注入挂载）；没有 Tools 的 profile 自动跳过，不会报错。
- 没有声明 `Config` schema。本地链接安装的插件从自身目录解析依赖，够不到 profile 里的 `@deepseek-ai/schemastery`，因此改为零依赖实现：模块开关照常读取 `cordis.patch.yml` 中该行的 `config`，但插件页面不会渲染带校验的表单，字段拼错也不会报错。

## 兼容性与升级

- **版本声明**：`package.json` 的 `engines.dsh` 为 `^0.3.0-rc.2`（当前验证过的最低版本）。
  DSH 在 0.3.x 中加载本插件；超出范围时由 DSH 直接拒绝（`incompatible-version`），
  不会出现"装上了但行为坏掉"的情况。
- **DSH 升级时的检查清单**：
  1. 读 `docs/upgrade-guide/README.md` 中影响以下接口的条目：
     `systemPrompt.section`、`ctx.tools.guard`、`session/event`、`agent/pre-step`、`ctx.inject`；
  2. 跑 `p8/P8-R1/test-plan-first.mjs`（事件形状、拒绝/放行、降级）与 `--dump-config`；
  3. 通过后放宽 `engines.dsh` 并发布新版本。
- **防御性实现**：
  - `assistant/message` 解析同时支持当前形状 `event.data.message.content` 与旧形状 `event.message.content`；
  - 事件或工具执行出现未预期结构时不会抛错（plan-first 最坏退化为不拦截，不会阻断工具批次）；
  - 缺少 `tools` 服务时 plan-first 自动跳过（`ctx.inject(['tools'])`）。
- **已知事件契约**（0.3.0-rc.2）：`session/event(session, event)`，
  `assistant/message` 含 `data.turn`、`data.step`、`data.message`、`data.stream`；`agent/pre-step` 含 `payload.agent.id`、`payload.turn`。
