# Phase 2.2 — 版本冻结记录

- 日期：2026-12-04
- 规则：v0.1 / v0.2 / Phase 2.1 全部历史资料只读保留；v0.3 为本轮唯一有效指南
- 声明：本阶段不启动新实验、不扩样、不修改 BI A2.4 / ED / EF

## 历史工件（冻结，不覆盖）

| 文件 | SHA-256 |
|---|---|
| `BLIND-CODING-GUIDE.md`（v0.1） | `13DDE79A8EA37B63A66A88938761D9FBF532ED95F680DDAFB479CA8212A23886` |
| `BLIND-CODING-GUIDE-v0.2.md` | `8F3D8784E219CF0527CECBB124FBC783DC53E7BE743455F0253D2E12B636A79C` |
| `blind-samples.md`（种子 20261204） | `729E2A3621C11CD19E7450A00F7B72BE98BC7A5C8AC44200BB5512BF3B39A0B3` |
| `blind-key.json` | `9196D6DE92640D7F73B149766F9921F1E5CAD7CF4DD734CBCF194EA51014AB1E` |
| `blind-samples-v2.md`（种子 20261205） | `B331E4DD78891CF507985F35F2579BD8E64B35E022FC245AF1D0FE3E3A8AD924` |
| `blind-key-v2.json` | `EFF3037395B237F7969ECAD084B51639B8C44D7DE8430DC4532495B2B4BC6331` |
| `PHASE2-RESULTS.md`（Phase 2.0 一致率与裁决） | `63473E7C68F40E537081A52504FAA4CE22E2E161277F86E7F5AE949BF3D7577C` |
| `PHASE2.1-FREEZE.md` | `E3C3790DA214D15E0467DBB4CC491C249629B2BD907BB17A1E0663F13F6E1746` |
| `PHASE2.1-BLIND-CODING-2.md` | `BC16BBB23453CE95CA3BCC19BDEA9AA17C16B044C37E158121802613E1200A41` |
| `PHASE2.1-RESULTS.md` | `72AB47EF7EAF923157684256E4C993624D128EC37D139733B99012574E292C45` |

## v0.3 指南（本轮唯一有效）

| 文件 | SHA-256 |
|---|---|
| `BLIND-CODING-GUIDE-v0.3.md` | `ADAB28DFBF8621589D8D7B7BD85DA746547540DCE846173374B5B945A01C293E` |

## v0.3 解决的三个未决项

1. **L1**：五档位置（首句 / 首段内非首句 / 首个结构节内非首段 / 证据展开后 / 无明确判断）；状态声明不算判断。
2. **P**：限定事件 (a)(b)(c) 定义 + 强（≥2 事件且含 a 或 b）/ 中（恰 1 事件）/ 弱（仅 c 清单或题面强制项）/ N/A。
3. **L5**：显式标记封闭基准表 + 「直接阻断具体推论」判定清单外表达；等价表达不单独升级。

## 双编码员规则

- `blind-coder-2` 与 `blind-coder-3` 独立编码；互不可见、不讨论。
- 两者只读 `blind-samples-v2.md` 与 `BLIND-CODING-GUIDE-v0.3.md`；不得读旧指南、旧编码、裁决、密钥、对方结果。
- `blind-coder-2` 曾参与 v0.2 编码；本轮要求视为全新任务、不得沿用旧判断。**已知局限：同一实例无法完全清除其既往编码记忆，此限制在最终报告必须写明。**
- 取得两份原始编码后计算逐维度原始一致率与分歧矩阵；n=9 时 kappa 仅作补充。
- 验收门槛：L1/L2/L4/L5/P 各 ≥8/9；X3a、X3b 分别 ≥8/9；未达标者继续修订，不做事后强行裁决。
