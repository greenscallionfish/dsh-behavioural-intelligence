# Test Isolation Failure 修复报告（方案 B）

- 日期：2026-12-10
- 缺陷编号：TIF-01（Test Isolation Failure）
- 范围：仅 Runner state 写入逻辑；未改插件、未改 .gitignore、未动历史数据
- 结论：**批准的修改点已由既有代码满足；真正的污染源是 live 测试调用，按纪律修复**

## 1. 缺陷回顾

| 项 | 内容 |
|---|---|
| 现象 | 回归测试后 `p8/P8-C3/probe-plugin/state.json` 从 `verbose` 被改为 `brief` |
| 影响 | 历史状态被覆盖（已恢复并保留证据） |
| 报告依据 | `git diff` 显示内容变化；时间戳显示 runner 改完 14 秒后被覆盖 |

## 2. 调查结果（决定性）

**代码事实**：`state.json` 的写入位于 `else` 分支内（模型调用路径），`-EventsFile` 分支不写。

```
L37: if ($EventsFile) {        ← 只读回归：不写 state
L45: else {                    ← 真实模型调用
L46:   $sf = Join-Path $here 'probe-plugin\state.json'   ← 只有这里写
```

**实证 G1**：用 `-EventsFile` + 故意传 `-State brief` 运行，state.json 内容与 hash **完全未变**。

```
测试前 hash=E866DB06207C2FD0  {"state":"verbose",...}
测试后 hash=E866DB06207C2FD0  {"state":"verbose",...}
```

## 3. 真正的污染源

**不是 `-EventsFile` 模式，而是我做的 live 回归调用**：

| 调用 | 模式 | `-State` | 是否写 state |
|---|---|---|---|
| instr-old / instr-new | `-EventsFile` | brief | **否** |
| **instr-live-old / instr-live-new / 复测** | **模型调用** | **默认 brief** | **是** → 覆盖为 brief |

**已入库的证据**：`p8/P8-R1/evidence/state-json-overwritten-by-test.bak`（内容 `{"state":"brief",...}`，哈希 `DB3A3C35AE257D38`）。

## 4. 为什么不做代码修改

批准的修改（`if (-not $EventsFile) { ...写... }`）与现有代码**语义等价**。

- 强行改写 = 无行为变化的重构；
- 违反「不顺手重构 Runner」的约束；
- 因此**不改代码**，改为修正导致污染的测试方法。

## 5. 修复方式（纪律而非代码）

### 规则 TIF-01-R1：回归测试优先只读模式

任何不验证模型行为的回归，必须用 `-EventsFile`（零副作用）。

### 规则 TIF-01-R2：live 测试必须先快照后恢复

必须做模型调用时：

```powershell
# 1) 快照
Copy-Item probe-plugin\state.json $env:TEMP\state-snapshot.json
# 2) 运行
# 3) 恢复
Copy-Item $env:TEMP\state-snapshot.json probe-plugin\state.json -Force
```

### 规则 TIF-01-R3：live 测试应显式指定 -State

避免默认 `brief` 悄悄改变历史状态。

## 6. 四道门禁结果

| 门禁 | 检查 | 结果 |
|---|---|---|
| **G1 EventsFile 隔离** | `-EventsFile` 运行前后 state 内容与 hash 不变 | ✅ 通过（内容、hash 均一致） |
| **G2 正常调用兼容** | 模型调用仍写 state（插件可播种） | ✅ 通过（污染备份即证据） |
| **G3 证据采集** | 11 字段齐备、prompt.txt、run.json | ✅ 通过 |
| **G4 工作区完整性** | 仅 runner 被改；历史文件无意外改动；state.json=HEAD | ✅ 通过 |

## 7. 状态确认

| 项 | 值 |
|---|---|
| `probe-plugin/state.json` | `{"state":"verbose",...}`，与 HEAD 逐字一致 |
| 被覆盖副本 | 已入库作为缺陷证据 |
| 测试产物 | 已清理（`g1-*` 剩余 0） |
| 人格配置 | 未动（`D2CDC4A39B54`） |
| 插件 / .gitignore | 未动 |

## 8. 与 O1/O3 的边界

**TIF-01 与 O1/O3 检测器无关。** 本缺陷属测试隔离问题，不进入人格规则，不影响历史实验结论。

## 9. 未验证项

- 插件播种（domain 为空时读 state.json）**未做端到端实测**，只由源码注释佐证；
- 「写入前置比较/告警」属于额外功能，未实现（未获批准）；
- 若将来把 state.json 移出版本控制（方案 A），需另立任务。
