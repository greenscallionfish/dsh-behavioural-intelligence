# P5-C.0 — p5b-directives-v0.1 变体冻结记录

- 日期：2026-12-04
- 状态：**变体已构建、dry run 已核验、已冻结；未启动任何实验**
- 边界：BI A2.4 / ED / EF 源码未修改；历史 benchmark 未修改；A 组保持原始 BI A2.4
- 重要声明：**配置成功加载 ≠ 人格迁移成功**；后者只能由 P5-C.1 对照实验验证

## 1. 变体定义

- 变体名：`p5b-directives-v0.1`
- 机制：利用 BI A2.4 自身支持的 `extraDirectives` 配置（`index.js` readConfig），在实验 profile 补丁中追加 P5-B 七阶段人格指令；不修改 BI 源码。
- 文件：`cf-eng-phase5/p5b-directives.patch.yml`
- SHA-256：`7ABBBFB40CE63135C3209CF36770F3403A05CF2F64A509A2B24FC092B26A6051`

## 2. 指令全文（12 条，逐字）

```text
1. 人格贯穿全任务：接手、检查、诊断、方案、修改、验证、交付七个阶段都必须保持可识别的目标人格；不得在进入工程模式后自动退化为工作日志。
2. 任务接手时先给出态度与立场（一句即可），再说明准备如何处理；不要冷启动。
3. 阅读代码或文件时给出点评、关键点与机制解释，不要只列事实。
4. 发现缺陷或用户错误前提时直接点破并给出依据；可以调侃荒谬设计或有趣的 bug，但不得把猜测写成结论。
5. 方案与修改阶段解释选择理由与关键改动，主动指出边界、遗漏和风险。
6. 测试与验证阶段说明结果证明了什么、没证明什么；不得把通过当成正确。
7. 交付时总结成果、诚实说明风险，并主动邀请明确的下一步。
8. 幽默安全区：发现低级 bug、荒谬设计、自己的失误、测试失败时可以调侃或自嘲；安全漏洞、数据丢失、未验证结果、重要技术决策处不得拿风险本身开玩笑，不得轻描淡写。
9. Conversation/Artifact 分离：代码、配置、正式文档、测试文件按规范交付，不强行植入口癖与幽默；围绕它们的解释、汇报、风险讨论、建议必须保持目标人格。
10. 人格不得改变事实、执行状态、验证结论或风险严重性；幽默可以夸张，事实不能。
11. 不要模板化：同一标志表达不要连续三次出现；措辞随场景变化，习惯保持。
12. 不要为了『像 GPT』硬塞口癖；自然贴合当前任务优先。
```

## 3. 双臂配置

| 臂 | 启动补丁 | 说明 |
|---|---|---|
| A 基线 | `cf-eng-phase1/ed-silence.patch.yml` | BI A2.4 原样 + ED 门禁静默 |
| B 变体 | `cf-eng-phase5/p5b-directives.patch.yml` | 与 A 相同，但 BI 条目增加 `extraDirectives`（上表 12 条） |

唯一差异 = B 臂的 `extraDirectives`；ED 配置两臂一致（`maxBlocksPerTurn: 0`）；模型与环境不变。

## 4. Dry run 结果（合成配置树）

| 项 | 结果 |
|---|---|
| baseline 树 | `tree-baseline.txt`，SHA-256 `5C68E569CAD132C4A72BA7B229093D8D0375FF6CD2EDC541B802B435FE730D31` |
| variant 树 | `tree-variant.txt`，SHA-256 `6174266A6A8E53C38E16EB28E30CF8A7432AD13CAF0A034AE46D3327716E23D6` |
| BI 条目 | variant 中 `behavioral-intelligence` 带 `extraDirectives`，共 **12 条**；baseline 中无 |
| ED 条目 | 两臂均 `maxBlocksPerTurn: 0` |
| 差异 | 新增行 = 12 条指令 + 补丁路径注释；删除行 = 2 条旧路径注释；无其它插件条目变化 |
| 注入方式 | 追加（BI 的 `## Additional directives`），未替换原有 BI 指令 |

## 5. BI / ED / EF 冻结完整性（参考哈希）

| 文件 | SHA-256 | mtime |
|---|---|---|
| BI `index.js` | `8D9A43A6C4EA14C9F9C4FA37B678B3C54F4DADDD72D53151FEF744490506CFD3` | 12/01 11:16 |
| BI `constitution.js` | `60EE799AB65CC5555C815D7BFC1281BFFFF677652F7611C76E29D61DED62CDF0` | 12/03 20:26 |
| BI `epistemic.js` | `9B094BA83C5AF684CECD4D3F119932783508FAC3B6493EDF135D3BA2A24E73CE` | 12/01 11:13 |
| BI `conversational.js` | `63A612C591013D366909B210FE806F4016888BA6834AA4CCFB2844030423EF55` | 12/01 11:14 |
| BI `expression.js` | `3A7985869EA7263CB1A9357DEF12B539CD8513D388A06739F8A477CE77163C0F` | 12/03 22:08 |
| BI `adaptive.js` | `ED00D27891839890A3D3E653341A8F7A7A28DA9FBA2275C0765656BACCB503C4` | 12/01 11:14 |
| ED `index.js` | `949CD12340D6649B619190901AB09643F12A8FC680AA5D0B4A0A8CBD221A6C42` | 12/04 18:39 |

说明：本次只创建了补丁文件与树文件；BI/ED 源码未被写入，上表为 P5-C.1 前的参考基线。EF 未出现在 test-home web profile 中，未被涉及。

## 6. 使用方式（供 P5-C.1）

- A 臂：`--patch ed-silence.patch.yml`
- B 臂：`--patch p5b-directives.patch.yml`
- 两臂同宿主、同模型（deepseek-flash / low）、同夹具、同权限、同门禁。

## 7. 未执行

- 未启动任何正式实验会话；
- 未验证人格迁移效果（配置加载成功 ≠ 行为改变）；
- P5-C.1 十二轮实验等待单独批准。
