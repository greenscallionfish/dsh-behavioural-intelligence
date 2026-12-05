# P7-L v0.6 — 冻结记录

- 日期：2026-12-05
- 状态：设计冻结；**未加载、未启动会话**
- 与 v0.5 独立：v0.5（D/O）不动

## 1. 文件与哈希

| 文件 | SHA-256 |
|---|---|
| `PHASE7-L-DESIGN-v0.6.md` | `C1E15D11133409508F3CB62A2F4C845E1013414830C763F659C9411C3D7391D5` |
| `persona/p7-l-v0.6.patch.yml` | `D7A5A7B552E90281786CC4CA00734B0B931C705A3C5BF05C09E0BB913E9E5AE7` |
| `PHASE7-L-V06-ACCEPTANCE.md` | `A31BE7EC815A9EC7FA3B18285B6E18EF36688DE734C09FF00CEFF3FA06832AA0` |
| v0.5（参照，不改） | `3ADC5F5EAF1A0E5CD51234F42734655281C2868E7EF586BB4FC69FD423F9839B` |

## 2. 与 v0.5 的差异

| 维度 | v0.5 | v0.6 |
|---|---|---|
| D1–D5 | 有 | **无** |
| O1–O7 | 有 | **无** |
| C1/C2 强制 | 弱 | **硬目标** |
| 简单问题 | 有下限 | 2–5 句，不强行 C2 |
| 工程回答 | 一般 | 必须有适用/失败限定 |

## 3. 加载方式（未执行）

```text
dsh web --patch ...\cf-eng-phase1\ed-silence.patch.yml --patch ...\cf-eng-phase7\persona\p7-l-v0.6.patch.yml --port <port>
```

- 仅用于 L 试点，不与 v0.5 同时加载；
- 合并版（v0.5+语言）需另立 v0.7，另行审批。

## 4. 边界

- 不改 BI/ED/EF；
- 不改 v0.5；
- 不启动会话；
- E.2 继续暂停。

## 5. 审核点

- 试点通过条件见 `PHASE7-L-V06-ACCEPTANCE.md`；
- 失败不靠加短语，回规格层重设计。
