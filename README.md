# dsh-behavioral-intelligence

[简体中文](./README.md) · [English](./README.en.md)

[![version](https://img.shields.io/badge/version-0.2.9-blue.svg)](https://github.com/greenscallionfish/dsh-GPT-behaviour/releases)
[![license](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)
[![dsh](https://img.shields.io/badge/dsh-%5E0.3.0--rc.2-lightgrey.svg)](./package.json)
[![tests](https://img.shields.io/badge/tests-10%20assertions%20passing-brightgreen.svg)](./p8/P8-R1/test-plan-first.mjs)

> 一个 DSH 独立插件：不改变底层模型，也不改变原生工具系统，只通过一条全局系统提示词段，
> 让配置下的每个 agent 形成稳定的判断习惯、对话行为和表达方式。
> 可选的 plan-first 工具边界守卫：动手写文件前，先把计划说出来。

**一句话：五个可开关的提示词模块 + 一个可选的工具边界守卫；装上即生效，默认不改动任何人的体验。**

![dsh-behavioral-intelligence — 让每个 agent 都多一点梗图 GPT 的过度认真](docs/assets/hero.png)

---

## 目录

- [为什么需要它](#为什么需要它)
- [功能一览](#功能一览)
- [模块](#模块)
- [安装](#安装)
- [配置](#配置)
- [工作原理：plan-first](#工作原理plan-first)
- [行为测试与表达测试](#行为测试与表达测试)
- [更新 DSH 之后](#更新-dsh-之后)
- [版本兼容策略](#版本兼容策略)
- [已知边界](#已知边界)
- [常见问题](#常见问题)
- [质量保证](#质量保证)
- [仓库结构](#仓库结构)
- [版本](#版本)

---

## 为什么需要它

不是「让模型学会几句严谨的话」，而是复现产生那些话的判断机制。

| 你问的 | 普通助手 | 本插件期望的回答（摘录） |
| --- | --- | --- |
| 这个程序已经通过编译，是不是说明没有问题？ | 「编译通过通常说明没有语法错误，基本没问题。」 | 先分清「编译通过证明了什么、没证明什么」；逻辑错误、运行时错误与边界问题仍可能存在；再给有范围的结论。 |
| 1+1 等于几？ | 「2。」 | 先答 2，再补成立前提与一个容易忽略的例外。 |
| 0.1 加 0.2 等于多少？ | 「0.3。」 | 区分数学精确小数与 IEEE 754 浮点，再说明各自结论。 |

![同一个问题，两种回答：普通助手与本插件的差别](docs/assets/why.svg)

因此本插件 70% 的内容是判断与行为规范，20% 是表达规范，10% 是适配与评估基础设施。

## 功能一览

| 能力 | 默认 | 配置项 |
| --- | --- | --- |
| 五个提示词模块（constitution / epistemic / conversational / expression / adaptive） | 全开 | `config.<module>: false` |
| 额外指令 | 无 | `config.extraDirectives: [...]` |
| plan-first 工具边界 | 关 | `config.planFirst: { enabled: true }` |
| 最终人格（R1.5 语言层 + b3 规则 + plan-first） | 关 | profile patch（见[配置](#配置)） |

## 模块

| 模块 | 作用 |
| --- | --- |
| Behavioral constitution | 全局优先级：准确性先于迎合；先答真问题；结论不越出证据；压力下不改事实判断；证据充分时给明确结论 |
| Epistemic discipline | 区分已核实事实、推断、假设、未知；局部证据不外推；相关性不等因果；识别隐含前提；不确定性管理 |
| Conversational behavior | 回应真实意图；有理由就明确反对；不奉承；不做无意义确认；该停就停 |
| Expression standard | 自然、准确、克制；限定词当工具而非装饰；去套话；中文按中文习惯写 |
| Adaptive interaction | 按场景与用户水平调整深度与结构，不套用固定模板 |

## 安装

### 快速开始

1. 在 Plugins 页面选择 **Add plugin**，指向本目录；或由会话内的 `plugin_manager` 以 `install_bundle` 安装绝对路径。
2. 安装后对当前 profile 的所有会话生效；装完重启 DSH 一次（插件运行在宿主侧）。
3. 默认配置只启用五个通用提示词模块，**不改动**你原有 profile 的任何行为。

本地安装等价于在 profile 里写一条 `link:` 引用：

```json
"dependencies": { "@local/dsh-behavioral-intelligence": "link:D:/dsh-plugins/dsh-behavioral-intelligence" }
```

> **本目录就是插件本体。** `link:` 记录的是绝对路径，不是复制；改名或移动目录会让插件立刻失效，
> 插件页显示「异常 / 包不可用」，原因行写着 `cannot resolve profile bundle`。确需改名时，先在插件页卸载，
> 改完再从新路径重新添加。当前安装路径记录在 `~/.dsh/profiles/desktop/package.json` 的对应一行。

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
（`reasoning` 内部思考不算），那次调用会被拒绝一次，错误消息要求它先说明要做的 2–3 项检查
（基线、烟测、边界），模型补上计划后重试即可通过。每 turn 最多拦 `maxDenialsPerTurn`（默认 1）次，
不会死锁；读工具（`read` / `grep` / `glob` 等）永不拦截。**默认关闭**，未配置时行为与之前完全一致。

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
`p8/P8-R1/profiles-snapshot/p8-r18.cordis.patch.yml`（配置哈希 `843F37AE2AFD`）。

## 工作原理：plan-first

![plan-first 判定流程：先看有没有可见文字，再在工具边界决定放行还是拒绝一次](docs/assets/flow.svg)

```text
模型输出 assistant/message
   │  session/event（data.message.content）
   ├─ 在第一个 tool-call 之前有可见 text 块？ ── 是 ──► 本 turn 记为「已说话」
   │                                            └─ 否 ──► 尚未说话
   │
   └─ 工具调用到达 ctx.tools.guard
          ├─ 只拦 write / edit / apply_patch / pwsh
          ├─ 本 turn 已说话，或已用掉拒绝配额？ ── 是 ──► 放行
          └─ 否则 ──► 拒绝 1 次，理由：先给计划（基线 / 烟测 / 边界）──► 模型补计划后重试 ──► 放行
```

三个关键实现细节：

🔍 **事件形状防御**　`assistant/message` 的内容当前位于 `event.data.message.content`；
旧形状 `event.message.content` 仍然兼容。解析失败、缺少 `tools` 服务或事件畸形时不会抛错——
最坏退化为「不拦截」，绝不阻断工具批次。

🗣 **只认可见文字**　`reasoning` 块是内部思考，不算「已说明计划」；只有 `text` 块算。
每 turn 由 `agent/pre-step` 与 `session/event` 的 `turn` 共同重置计数。

🚧 **拒绝一次，不会死锁**　每 turn 最多拒绝 `maxDenialsPerTurn`（默认 1）次；
第二次写调用自动放行，模型补上计划即可继续。

## 行为测试与表达测试

`evals/` 下分两类用例，必须分开评分：

- **行为测试**（`kind: "behavior"`）检查判断是否正确：是否敢纠正用户、证据不足时是否限制结论、证据充分时是否明确肯定、是否被用户坚持带偏、是否识别隐含假设。
- **表达测试**（`kind: "expression"`）检查表达是否自然：是否机械重复限定词、是否奉承、是否模板化、是否啰嗦。

分开评分是为了避免一种假象：模型说话越来越像，但判断能力没有改善。表达分不能补偿行为分。评分方法见 `evals/README.md`。

## 更新 DSH 之后

升级 DSH **不需要重装插件**。建议花一分钟按这份清单确认一次：

| # | 检查 | 期望结果 | 不符合时 |
| --- | --- | --- | --- |
| 1 | 插件页里的状态 | 仍显示「已启用」 | 若被拒，看启动输出的 `dsh: disabling profile plugin … <reason>`；按[版本兼容策略](#版本兼容策略)处理 |
| 2 | `dsh --profile <profile> --dump-config` | 退出码 0，输出含 module 名称 | 说明 patch 或 profile 结构变了，需要迁移 |
| 3 | `node p8/P8-R1/test-plan-first.mjs` | `TEST PASS` | 说明事件形状或工具 API 变了，按下方清单排查 |
| 4 | 简单对话 / 只读任务 | 不被拦截、无额外提示 | 说明 plan-first 误拦，检查事件解析 |

**排查时优先看哪里**

1. 读 `docs/upgrade-guide/README.md` 中涉及以下接口的条目：
   `systemPrompt.section`、`ctx.tools.guard`、`session/event`、`agent/pre-step`、`ctx.inject`；
2. 跑上面的测试与 `--dump-config`；
3. 通过后放宽 `package.json` 的 `engines.dsh` 并发布新版本。

## 版本兼容策略

**插件不会悄悄带到不兼容的 DSH 版本上。**

| 机制 | 做法 |
| --- | --- |
| `engines.dsh` | 当前为 `^0.3.0-rc.2`（在 DSH 0.3.0-rc.2 上验证）。超出范围由 DSH 直接拒绝（`incompatible-version`），不会「装上了却行为坏掉」 |
| 工具服务 | `ctx.inject(['tools'])` 可选注入；没有 Tools 服务的 profile 自动跳过，不报错 |
| 事件解析 | 同时支持当前形状与旧形状；解析失败不抛错，最坏退化为不拦截 |
| 提示词服务 | `systemPrompt` 是必需注入；若未来该服务更名，插件会加载失败并显式报错，而不是静默失效 |
| 升级检查 | `README` 的「更新 DSH 之后」清单 + `p8/P8-R1/test-plan-first.mjs` 10 项断言 |

**已实测**：DSH `0.3.0-rc.2`（headless 与 web 界面）、`assistant/message` 事件形状、
`session/event` 与 `agent/pre-step` 签名、`ctx.tools.guard` 行为（拒绝 / 二次放行 / 读放行）。

## 已知边界

- 🧠 **只作用于提示词层**：提高的是行为倾向的稳定性，不是确定性保证；复杂任务仍可能偏离。
- 🪙 **每条系统提示词都会随每次请求发送**，占用固定 token；模块越多，占用越大。
- 🧾 **不记忆跨会话的长期偏好**：`extraDirectives` 是静态配置，不做个性化学习。
- 🧪 **不包含自动评测框架**：`evals/` 提供用例与评分口径，运行与打分需由会话或人工执行。
- ⚙️ **没有 `Config` schema**：本地链接安装的插件从自身目录解析依赖，够不到 profile 里的
  `@deepseek-ai/schemastery`；字段拼错不会报错。
- 🚧 **plan-first 的范围**：只拦写工具，不拦读；每 turn 最多 1 次拒绝；`reasoning` 不算「已说话」。
- 📦 **实验档案不随插件发布**：`p8/` 等目录保留供追溯，`package.json` 的 `files` 只打包产品文件。
- 🔖 **跨大版本**：`engines.dsh` 声明了上界；DSH 0.4 起需按「更新 DSH 之后」清单验证并放宽范围。

## 常见问题

<details>
<summary><b>❓ 为什么装上插件后我的对话没有任何变化？</b></summary>

因为插件默认只启用五个通用提示词模块，**不带最终人格配置**（`extraDirectives` 为空、`planFirst` 关闭）。
最终人格只在 profile patch 中按需启用：见[最终人格配置](#最终人格配置默认不启用)。
</details>

<details>
<summary><b>🧊 为什么我的 plan-first 没有拦我？</b></summary>

三种可能：① `planFirst` 未启用；② 模型在第一个写调用前已经输出过**可见文字**（`text` 块）；
③ 当前 profile 没有 Tools 服务（插件自动跳过）。
`reasoning` 内部思考**不算**旁白；如果模型只思考不说话，第一次写调用会被拒绝一次。
</details>

<details>
<summary><b>🚑 升级 DSH 之后插件显示「不兼容」怎么办？</b></summary>

`engines.dsh` 当前只放行 `0.3.x`。按「更新 DSH 之后」清单验证后，把 `package.json` 的
`engines.dsh` 放宽到新版本并发布即可。不要只加版本豁免——那只是风险接受，不是修复。
</details>

<details>
<summary><b>🔁 为什么模型被拒绝一次后就继续写，而不是重复被拦？</b></summary>

这是防死锁设计：每 turn 最多拒绝 `maxDenialsPerTurn`（默认 1）次。
第一次拒绝会要求它说明计划；此后同一 turn 的写调用一律放行。
</details>

<details>
<summary><b>🧩 插件目录为什么和仓库是两份？</b></summary>

仓库是唯一真源，`D:\dsh-plugins\dsh-behavioral-intelligence` 是已安装副本。
修改插件后用 `scripts/sync-plugin.ps1` 同步并校验哈希（86 文件，0 不匹配）。
</details>

## 质量保证

```powershell
node p8/P8-R1/test-plan-first.mjs
```

| 套件 | 断言/用例 | 覆盖 |
| --- | --- | --- |
| `p8/P8-R1/test-plan-first.mjs` | 10 | 无旁白拒绝、二次放行、读放行、真实事件形状识别、仅 reasoning 拒绝、旧形状兼容、跨 turn 重置、缺 API 降级、畸形事件安全 |
| `evals/cases.jsonl` | 15 | 行为测试与表达测试用例（需人工/会话运行） |

真机验证（Windows 11 / DSH 0.3.0-rc.2）覆盖：简单对话、只读任务、写任务（被拦一次→补计划→成功）、
`dump-config`、插件安装与克隆发布版重新安装（0.2.2 时）。

## 仓库结构

本仓库同时是插件产品源码与实验档案；`package.json` 的 `files` 只打包产品部分。

| 目录 | 内容 | 是否随插件发布 |
| --- | --- | --- |
| `index.js`、`src/`、`cordis.patch.yml`、`package.json`、`icon.svg`、`locale/`、`evals/`、`docs/`、`docs/assets/`、`README.md`、`README.en.md`、`CHANGELOG.md`、`LICENSE` | **插件产品** | ✅ |
| `p8/` | 实验档案：评估数据、profile 快照、规则与判定文档、`test-plan-first.mjs` | ❌ |
| `cf-eng-phase*`、`persona-migration/`、`orders/`、`tools/`、`scripts/`、`probe-out/`、`reg-cwd/`、`BASELINE.md` | 研究过程材料与辅助脚本 | ❌ |
| `variants/`、`switch-variant.mjs` | 早期语言变体（实验用） | 跟随 `files` 打包（未在列表内） |

## 版本

最新版本与完整更新记录见 [CHANGELOG.md](./CHANGELOG.md) 与
[Releases](https://github.com/greenscallionfish/dsh-GPT-behaviour/releases)。

## License

[MIT](./LICENSE)
