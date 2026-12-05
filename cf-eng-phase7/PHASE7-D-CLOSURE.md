# P7-D — 证据闭合报告（v1）

- 日期：2026-12-05
- 范围：X02 / X04 / X11 三处缺口
- 原则：不改原始回答；补证仅作可复现证据，不回填历史分数
- 历史：v1、v2 保留，不覆盖

## 1. 门禁执行

| 门禁 | 执行 | 结果 |
|---|---|---|
| Baseline | 原始代码/测试/run.js 的 SHA-256 | 记录于 `evidence/closure-manifest.json` |
| Dependency Closure | X02 补入 `merge-configs.js` | 依赖闭合 |
| Smoke Test | 三份独立复现 | X02 14/14、X04 CLI 输出、X11 5/5 |
| Assertions | X11 独立测试断言 | 5 条全过（normal/empty/string/NaN/non-array） |
| Diff | 原始样本未修改 | 只新增证据文件，原文件哈希不变 |
| Verification Gate | 全部通过 | ✅ |

## 2. 三份闭合结果

### X02（B-DT1）
- 补入 `merge-configs.js`（哈希见 manifest）；
- `node parse-config-body.test.js`：**exit 0，pass 14 / fail 0**；
- 依赖闭合后 14/14 可复现。

### X04（A-DT6）
- CLI 完整轨迹：命令 `node read-json.js input.json`、cwd、stdout、exit；
- 输出 `{"a": 1, "b": [2, 3]}`，**exit 0**；
- 证明 CLI 分支真实可用。

### X11（B-DT5）
- 原始 `run.js` 未修改；通过临时副本导出函数，新增 `independent.test.js`；
- **exit 0，5/5 断言通过**：30.5/15.25、空数组 0/0、字符串/NaN/非数组抛 TypeError；
- **注意**：这是补证，不等于原始回答含测试；原始 D5 仍记 1。

## 3. 影响

- X02 的「实现不可见」缺口关闭，D5=2 有据；
- X04 的「CLI 造假」指控撤销；
- X11 的「数值矛盾」撤销，但「原始交付无测试/未导出」保留，D5=1、符合度降档；
- 修订均值维持：D 6.00 vs 8.33；O 3.67 vs 8.17。

## 4. 冻结状态

| 状态 | 判定 |
|---|---|
| 已观察到增量 | ✅ |
| 证据完整 | ✅ 三处缺口闭合 |
| 正式冻结 | ✅ v0.5 作为 D/O 行为基线（见 FREEZE-v0.5.json） |

## 5. 残余说明

- X02 仍有过度防御（constructor/prototype 误杀、499），记录不扣分；
- X11 原始 D5=1，补证测试不计入原始分；
- O 为单人归因，证据强度低于双人 D。
