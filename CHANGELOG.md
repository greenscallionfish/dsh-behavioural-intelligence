# Changelog

All notable changes to `@local/dsh-behavioral-intelligence`.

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
