# P8 原始素材清单（P8-SOURCE-CORPUS）

- 更新：2026-12-05（晚）——owner 补齐 4 张梗图；owner 同日确认「我发的就是新的，这就是剩下的」，即六张到此为止，无更多待补
- 原则：**只登记实体文件**；无实体、只有记忆的，一律进 §4 缺口

## 1. 关键事实

1. 梗图原图 **6 张齐备**（S001、S002 + M01–M04），全部带 sha256；
2. **真实 GPT 输出语料仍为 0 条**——本仓库所有对话文本，要么是 Harness 自己的输出，要么是 owner 撰写的样例，要么是梗图里的二次创作；
3. 因此「GPT 语言/行为特征」的证据级别是**定义级（梗图）**，不是观察级（真实样本）。

## 2. 已有素材

| id | 类型 | 名称 | 路径 | 可信度 | 用途 |
|---|---|---|---|---|---|
| S001 | L1 梗图 | GPT 刻板免责语言词云（56 条） | `../../persona-migration/R0/sources/S001-gpt-meme-wordcloud-zh.jpg` | high | 词汇类特征 |
| S002 | L1 梗图 | 多 agent 拉手链 | `../../persona-migration/R0/sources/S002-agent-handshake-meme.jpg` | high | 仅背景 |
| M01 | L1 梗图 | 考古 / 终极自我审查 | `sources/M01-daily-defense-archaeology-selfaudit.jpg` | high | 结构类 + 行为（过度防御） |
| M02 | L1 梗图 | 跑步 / 数学 / 苹果 / 交通 | `sources/M02-daily-run-math-apple-traffic.jpg` | high | 结构类（单次/长期、体系限定、前提穷举） |
| M03 | L1 梗图 | 天气 / 睡觉 / 夸奖 / 生日 | `sources/M03-daily-weather-sleep-praise-birthday.jpg` | high | 结构类（开场、主客区分、拒绝整体评价） |
| M04 | L1 梗图 | 工程清单气泡 | `sources/M04-engineering-checklist-meme.jpg` | high | **行为/工程维度的唯一支撑** |
| T001 | 目标样例 | owner 手写合格线 | `../../persona-migration/R1/target-samples/T001-pagination-fix.md` | 规范级 | 校准，禁作 GPT 证据 |
| H001 | 历史对话 | P5-A 九条互动模式 | `../../cf-eng-phase5/PHASE5-A-PATTERNS.md` | medium（非 GPT 来源） | 交互维度 |
| H002 | 历史评测 | P6-C 12 份盲评 | `../../cf-eng-phase6/PHASE6-C-RESULTS.md` | medium（评自家输出） | 评测口径 |
| H003 | 历史诊断 | P7 暂停 + L 诊断 | `../../cf-eng-phase7/PHASE7-PAUSE-DECISION.md` | high | 失败边界 |
| H004 | 本项目产出 | R1.1 表达库 v1.2 | `../../persona-migration/R1.1/library-daily-v1.2.md` | 产出级 | 实现素材，非语料 |

哈希：

```
S001  FBBA827213284FA2225288276A95B212F1FDA765D4A68EF2127FAD73AFD1E14C
S002  085DB71B10621F7A84EE6EC83B64BB8C7B3B5AC8E05D85679F1BE27E6FBD4049
M01   06fe74800e087b192cb4b956d7ab9a36af26f78f7c37ac973155cb7c364a6632
M02   2ba54288cd0c5333d7b57e8087d4dd372c219110eb6141bced691ab29661ac17
M03   1cb514509fb7f73699b9df8db3612d308c80e24ec7df727d832b59cb8f96b631
M04   8c03da3c8777171f54b4c35f65ab88a9d1f4fb7f14a57808afb120f09e6066fa
```

转录：`P8-TRANSCRIPTS-M01-M04.md`（人眼 + 读图工具双读一致）。

## 3. 可信度分层

| 层 | 含义 | 能否进特征库 |
|---|---|---|
| 定义级 | 梗图原图 + 逐字转录 | 能（定义目标，不等于实证） |
| 规范级 | owner 撰写样例 | 能作合格线，禁作证据 |
| 验证级 | 真实对话 / 真实工程实验 | 能（证伪材料） |
| 产出级 | 本项目自写表达库 | 不能 |
| 记忆级 | 「我记得 GPT 说过」 | 禁止 |

## 4. 剩余缺口

| # | 缺口 | 影响 | 解除方式 |
|---|---|---|---|
| ~~M01–M04~~ | ~~4 张梗图缺失~~ | — | **已解除（2026-12-05）** |
| G01 | **零条真实 GPT 输出** | 「梗图定义 → 真实样本证伪」链路断开；所有特征停在定义级 | owner 提供真实回答原文 |
| G02 | 梗图无出处/时间 | 无法判断是否指向同一模型版本 | owner 提供来源 |
| G03 | C-13（多层归因）零素材 | 行为维度仍有一条无支撑 | 需新图或样本 |
| G04 | 工程维度 7 条全靠 M04 单图 | 单图撑整维，可能只反映「过度工程」一个侧面 | 需更多工程类梗图 |

## 5. 边界

- 本清单只证明「文件存在且哈希不变」，不证明特征成立；
- G01 未解除前，P8-A 的特征只能用于**定义目标**，不能用于宣称「GPT 确实如此」。
