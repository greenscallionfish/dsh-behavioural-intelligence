# Changelog

All notable changes to `@local/dsh-behavioral-intelligence`.

## [0.2.9] — 2026-12-15

- README hero 换成带 Q 版鲸鱼娘的实图：`hero.png`（中文）与 `hero-en.png`（英文）；裁掉白边并移除预留区字样。

## [0.2.8] — 2026-12-15

- README 图解：新增 `why.svg` / `why-en.svg`（同一问题的两种回答）；hero 改为无角色版，右侧预留角色插画区（x 820–1150）。

## [0.2.7] — 2026-12-15

- README 增加图示：中英文主视觉 hero（Q 版鲸鱼娘）与 plan-first 判定流程图（SVG）。
- 新增 `docs/assets/`：`hero.svg`、`hero-en.svg`、`flow.svg`、`flow-en.svg`。

## [0.2.6] — 2026-12-15

- 添加 `LICENSE`（MIT）与 README 的 License 徽章/章节。
- `package.json` 增加 `"license": "MIT"`，`files` 包含 `LICENSE`。

## [0.2.5] — 2026-12-15

- README 按同系列仓库（dsh-workspace-identity）风格重写：徽章、目录、一句话总结、对照表、工作原理图、
  升级检查清单、版本兼容策略、已知边界、FAQ、质量保证、仓库结构。
- 新增 `README.en.md`（英文版，顶部语言切换）。
- `package.json` 的 `files` 增加 `README.en.md` 与 `CHANGELOG.md`。

## [0.2.4] — 2026-12-15

- README 完善：增加当前版本状态行、目录、功能一览表；更新发布标签至 `plugin-v0.2.4`。
- 兼容性说明补充 plan-first 修复（0.2.3）与升级检查步骤。

## [0.2.3] — 2026-12-15

- **修复 plan-first 在 DSH 事件结构上的兼容问题**：`session/event` 的 `assistant/message` 现在从 `event.data.message.content` 解析（兼容旧的 `event.message.content`）；此前解析不到内容导致"已说话"恒为假，每个 turn 的第一次写操作都会被拒绝。
- **旁白判定改为仅可见 `text` 块**：`reasoning` 内部思考不算"已说明计划"。
- **防御性**：事件/工具执行遇异常不抛出；缺少 `tools` 服务时 plan-first 静默跳过；`session/event`/`agent/pre-step` 的 turn 重置更稳健。
- **版本声明**：`package.json` 增加 `engines.dsh: ^0.3.0-rc.2`，超出范围由 DSH 明确拒绝。
- 测试扩展：真实事件形状、仅 reasoning 拒绝、旧形状兼容、跨 turn 重置、缺 API 降级、畸形事件安全。
- README 增加「兼容性与升级」章节。

## [0.2.2] — 2026-12-15

- `planFirst` 拒绝理由改为中英双语（保留英文开头以满足既有测试）。
- 新增 `scripts/sync-plugin.ps1`：把仓库产品文件同步到已安装插件目录并校验哈希。
- 新增 `CHANGELOG.md`。
- README 增加仓库结构、版本与发布说明。

## [0.2.1] — 2026-12-14

- README 明确：**插件默认不启用最终人格**；最终人格（R1.5 语言层 + b3 规则 + planFirst）
  只在 profile patch 中按需启用（示例：`p8/P8-R1/profiles-snapshot/p8-r18.cordis.patch.yml`）。

## [0.2.0] — 2026-12-14

- 新增 `src/plan-first.js`：可选的工具边界守卫（写操作前须先输出计划，读工具不拦，每 turn 最多 1 次拒绝）。
- `index.js` 通过 `ctx.inject(['tools'])` 可选接入；无 Tools 服务时不报错。
- README 增补 plan-first 章节与配置示例；locale 中英说明同步。
- 仓库与已安装插件目录完成同步。

## [0.1.0] — 初始版本

- 五个提示词模块：constitution、epistemic、conversational、expression、adaptive。
- `extraDirectives` 配置、行为/表达测试用例（`evals/`）。
