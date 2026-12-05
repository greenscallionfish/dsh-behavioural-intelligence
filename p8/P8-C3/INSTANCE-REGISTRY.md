# P8 实验实例登记表

- 建立日期：2026-12-05
- 目的：P7 与 P8 的运行实例曾同时存在，配置来源不清；本表是唯一权威登记。
- 规则：**未登记的实例不得进入正式实验；不同实验的 profile 不得混用；历史实例不得当作当前实验对象。**

## 1. 在册实例（运行中）

| Port | PID | Profile | Patch | Storage | Experiment | Status |
|---|---|---|---|---|---|---|
| 6440 | 28144 | `desktop` | 无（正式配置） | 正式 | 用户日常使用（**不参与实验**） | 运行中 |
| 6455 | 33044 | `p8-web`（独立） | `personaPrefix` 内联（非 patch 文件） | `ctx.storageDomain`（p8_probe） | **P8 A 臂（有人格）** | 运行中 |
| 6456 | 31468 | `p8-web-base`（独立） | `personaPrefix: ''`（空） | 无 state 探针 | **P8 B 臂（无人格对照）** | 运行中 |
| 12906 | 11376 | `(default)` | `cf-eng-phase1/ed-silence.patch.yml` + `cf-eng-phase7/persona/p7-l-v0.6.2.patch.yml` | 无 | **P7-L v0.6.2 历史参照** | 运行中（保留） |

## 2. 12906 的定位（重要）

**它是历史参照，不是严格 A/B 对照组。**

| 维度 | 12906（P7） | 6455（P8） |
|---|---|---|
| 注入方式 | `--patch` 叠加已暂停的 overlay 文件 | 独立 profile 内的 `personaPrefix` |
| 人格内容 | P7-L v0.6.2 语言分支 | 六条规则 + `{{p8_state}}` 动态变量 |
| 状态机制 | 无 | `storageDomain` 持久化 + 变量注入 |
| 观测 | 无探针 | pre-step 探针 + 隔离执行器 |

两边差异不止人格：**配置方式、存储、观测都不同**，因此直接比输出无法把差异归因于人格注入。

## 3. 已关闭实例（历史记录）

2026-12-05 23:53 清理，关闭前均确认 12 秒 CPU 增量 ≤0.03s（idle）。

| Port | PID | Patch（各自不同） | 状态 |
|---|---|---|---|
| 12901 | 2764 | `ed-silence.patch.yml` | 已关闭 |
| 12903 | 4916 | `ed-silence` + `gpt-persona-v0.5` | 已关闭 |
| 12904 | 11420 | `ed-silence` + `p7-l-v0.6` | 已关闭 |
| 12905 | 12120 | `ed-silence` + `p7-l-v0.6.1` | 已关闭 |
| 12907 | 28768 | `ed-silence` + `p7-l-v0.6.3` | 已关闭 |
| 12908 | 13412 | `ed-silence` + `p7-l-v0.6.4` | 已关闭 |
| 12909 | 3360 | `ed-silence` + `p7-g-v0.7.0` | 已关闭 |

关闭前快照（命令行、启动时间、patch 哈希前缀、CPU）：`runs/env/instances-129xx-before.json`

## 4. 禁止事项

1. 未登记的实例进入正式实验；
2. 不同实验的 Profile 混用；
3. 把 P7 历史实例当作 P8 实例；
4. 未确认进程归属就直接终止。

## 5. 登记纪律

- 新起实例前先在本表登记，再启动；
- 终止实例后更新 Status 并记录时间；
- 每条登记必须能对上：端口 → PID → 命令行（`--profile` / `--patch`）；
- 用 `Get-NetTCPConnection -LocalPort <port>` 与 `Get-CimInstance Win32_Process` 交叉核对，不靠记忆。

## 6. A/B 双臂对照（2026-12-05 建立）

| 项 | A 臂 6455 | B 臂 6456 |
|---|---|---|
| Profile | `p8-web` | `p8-web-base` |
| personaPrefix | 六条规则 + `{{p8_state}}` | 空 |
| state 探针 | 有 | 无 |
| pre-step 探针 | 有 | 有 |
| 其余（base + web-app） | 相同 | 相同 |

合成配置差异：46933 vs 46453 字符，差 14 行（6 条规则 + 变量引用 + 空行）——**唯一差异是人格**。

## 7. 基线载体与实例（2026-12-06 补充）

### 7.1 Web 实例

| Port | PID | Profile | 人格来源 | 定位 |
|---|---|---|---|---|
| 6455 | 32028 | p8-web | M05/v3（personaPrefix） | 会话版强人格 |
| 6456 | 31468 | p8-web-base | 空（personaPrefix 为空串） | 空白对照 |
| 6457 | 11160 | p8-p7 | p7-l-v0.6.4.patch.yml（BI extraDirectives） | P7 末版基线 |
| 12906 | 11376 | (default) | p7-l-v0.6.2.patch.yml | P7 历史参照（保留） |
| 6440 | 28144 | desktop | 正式配置 | 用户日常（不参与实验） |

### 7.2 CLI 载体（无端口）

| Profile | 人格来源 | 定位 |
|---|---|---|
| p8-carrier | M05/v3 | 会话版抽检 |
| p8-carrier-base | 空 | 对照 |
| p8-p7-cli | p7-l-v0.6.4.patch.yml | P7 末版行为采样 |
| p8-p7v05-cli | gpt-persona-v0.5.patch.yml | P7 结束基线（官方 v0.5） |

### 7.3 纪律补充

- 新建载体先登记再启动（本轮又违反一次，已补）；
- 人格来源必须注明是 personaPrefix 还是 BI extraDirectives，两者机制不同；
- 配置改动后必须重启实例，否则仍跑旧配置（今晚犯过两次）。

## 8. v0.6.1 基线臂（2026-12-06 补充）

| Port | PID | Profile | 人格来源 | 定位 |
|---|---|---|---|---|
| 6458 | 31584 | p8-p7v061 | p7-l-v0.6.1.patch.yml（哈希 9FE44F9E1220，BI extraDirectives） | **v0.6.1 基线（owner 指定）** |

CLI 载体：

| Profile | 人格来源 | 定位 |
|---|---|---|
| p8-p7v061-cli | p7-l-v0.6.1.patch.yml | v0.6.1 行为采样 |

采样结果（2026-12-06，单次）：晚安 43 字 / 1+1 68 字 / 跑五公里 182 字。
证据：runs/p7v061/*.txt

## 9. v0.7.0 与 BI 变体载体（2026-12-06 补充）

| Port | PID | Profile | 人格来源 | 定位 |
|---|---|---|---|---|
| 6459 | 3580 | p8-p7v070 | p7-g-v0.7.0.patch.yml（哈希 C904035E5991） | v0.7.0 基线 |

CLI 载体：

| Profile | 人格来源 | 定位 |
|---|---|---|
| p8-p7v070-cli | p7-g-v0.7.0.patch.yml | v0.7.0 行为采样 |
| p8-bi-cli | BI 插件（A2.4 + adaptive 开启） | 纯 BI 基线 |
| p8-bi-noadaptive | BI A2.4，adaptive 关闭 | 拆刹车对照 |

采样证据（单次）：runs/p7v070/*.txt、runs/bi-a24/*.txt、runs/bi-noadaptive/*.txt

### 关键发现（写入纪律）

BI 插件的「收敛刹车」有两道，**人格变体不是主要来源**：
1. src/adaptive.js：「A simple question gets one to three sentences」；
2. P7 patch 的 extraDirectives：「T1 simple: 2-5 sentences, do NOT force concept splitting」。

关闭 adaptive 后，1+1 从 57 → 96 字（出现「换句话说 / 需要说明的是」三段式），「好的」从半句 → 156 字。