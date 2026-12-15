# Release notes — plugin v0.2.9

- 日期：2026-12-15
- 标签：`plugin-v0.2.9`
- 包：`@local/dsh-behavioral-intelligence`

## v0.2.9 更新（2026-12-15）

- README hero 使用带 Q 版鲸鱼娘的实图（中英文）：`docs/assets/hero.png`、`hero-en.png`。

## v0.2.8 更新（2026-12-15）

- 新增「为什么需要它」对比图（why.svg / why-en.svg）。
- hero 去掉角色，右侧留出角色插画预留区。

## v0.2.7 更新（2026-12-15）

- README 增加 hero（Q 版鲸鱼娘，中英双语 SVG）与 plan-first 判定流程图。

## v0.2.6 更新（2026-12-15）

- 添加 MIT `LICENSE`；README 中英文增加 License 徽章与章节；`package.json` 增加 `license` 字段。

## v0.2.5 更新（2026-12-15）

- README 风格与同系列仓库对齐（徽章 / 目录 / 对照表 / 工作原理 / 升级清单 / FAQ / 质量保证）。
- 新增 `README.en.md` 英文版与语言切换。

## v0.2.4 更新（2026-12-15）

- README 完善：当前版本状态行、目录、功能一览表。

## v0.2.3 更新（2026-12-15）

- 修复 plan-first 与 DSH 0.3 事件结构的兼容：`assistant/message` 的 `data.message.content` 被正确解析。
- 旁白判定只认可见 `text`（`reasoning` 不算），事件/工具异常不再阻断调用。
- 增加 `engines.dsh: ^0.3.0-rc.2` 版本声明与「兼容性与升级」文档。

## v0.2.2

## 亮点

- **行为智能插件**：五个可开关的提示词模块（constitution / epistemic / conversational / expression / adaptive）+ `extraDirectives`。
- **plan-first（可选，默认关）**：通过 `ctx.tools.guard` 在工具边界拦每个 turn 的第一次写操作（write/edit/apply_patch/pwsh），
  要求模型先说明 2–3 项检查（基线、烟测、边界）再重试；每 turn 最多拒绝 1 次（不会死锁）；读工具永不拦截。
- **最终人格默认不入插件**：R1.5 语言层 + b3 规则 + planFirst 只在 profile patch 中按需启用，示例见
  `p8/P8-R1/profiles-snapshot/p8-r18.cordis.patch.yml`（`843F37AE2AFD`）。
- **双语文案**：plan-first 拒绝理由中英双语；locale 中英文说明已含 planFirst。
- **测试**：`evals/`（提示词行为与表达）+ `p8/P8-R1/test-plan-first.mjs`（工具边界逻辑自测）。

## 安装

在 Plugins 页面选择 **Add plugin** 指向仓库根；或按 README 的 profile 配置方式挂载。

## 兼容性

- DSH 运行环境：见 `package.json`（无 engines 声明）。
- 无第三方运行时依赖。
- 没有 `Config` schema（本地链接安装限制，README 已说明）。

## 证据

- 行为层：`p8/P8-R1/FINAL-ACCEPTANCE-R1.8.md`（H7 100%、H3 75%，7 项中 6 项达标）
- 语言层：`p8/P8-R1/R1.7-V-VERDICT.md`、`R1.7-V-BLIND-REVIEW.md`（密度 +48%，辨识度 +0.18 未过门槛 → 不采用）
- 收尾：`p8/P8-R1/PROJECT-CLOSEOUT-2026-12-15.md`
