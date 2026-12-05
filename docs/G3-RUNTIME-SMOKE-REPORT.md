# G3 运行时烟测报告

日期：2026-12-03
环境：`D:\dsh-test-home`（web profile，隔离）
代码：`468cb73`
状态：**通过（单次文件工具修改路径）**

---

## 1. 验收对照

| # | 验收项 | 标准 | 实际 | 结果 |
|---|---|---|---|---|
| 1 | 加载目标代码 | `468cb73` | git rev-parse = 468cb73，工作副本一致 | ✅ |
| 2 | 修改前哈希 | 独立计算 | `5fe4799061621849620054d17e1176abd9434cd95407cf025d38ece744f4c2d4` | ✅ |
| 3 | `baselineSha` 一致 | 等于独立 hash | **完全一致** | ✅ |
| 4 | 修改确实发生 | 内容变化 | "MODIFIED BY MODEL"，hash 变为 `8daba20b…25d6` | ✅ |
| 5 | 日志关联 | 能关联文件 | `paths` / `baselines` 均指向同一文件 | ✅ |
| 6 | 基线不冒充验证 | 决策不变 | `block_no_verify`（无验证） | ✅ |
| 7 | 原有 Gate 行为 | 无回归 | 146/146 测试 + 实时 block 正常 | ✅ |

---

## 2. 原始日志

### `fs_intent`（15:39:03）

```json
{
  "ts": "2026-12-03T15:39:03.146Z",
  "ev": "fs_intent",
  "kind": "fs:edit",
  "path": "D:\\dsh-test-home\\baseline-target.txt",
  "attributed": true,
  "actorHadAgent": true,
  "writeOk": true,
  "baseline": "captured",
  "baselineState": "present",
  "baselineSha": "5fe4799061621849620054d17e1176abd9434cd95407cf025d38ece744f4c2d4"
}
```

### `gate`（15:39:07）

```json
{
  "ts": "2026-12-03T15:39:07.884Z",
  "ev": "gate",
  "turn": 1,
  "decision": "block_no_verify",
  "writeCount": 1,
  "paths": ["D:\\dsh-test-home\\baseline-target.txt"],
  "sources": ["fs:edit"],
  "baselines": [
    { "path": "...", "state": "present", "status": "captured", "sha256": "5fe4799..." },
    { "path": "...", "state": "present", "status": "captured", "sha256": "5fe4799..." }
  ],
  "verifications": []
}
```

---

## 3. 哈希对照

| 阶段 | 值 | 来源 |
|---|---|---|
| **修改前** | `5fe4799061621849620054d17e1176abd9434cd95407cf025d38ece744f4c2d4` | **独立计算（Get-FileHash）** |
| ED 记录 | `5fe4799061621849620054d17e1176abd9434cd95407cf025d38ece744f4c2d4` | `baselineSha` |
| **修改后** | `8daba20b8d3648e9a5e717adb07432b00ff0ca8446e7170abf9255c26f5825d6` | 独立计算 |

**修改前 hash 完全一致 → G3 核心成立。**

---

## 4. 发现的缺陷

### F6：同一文件重复捕获

`baselines` 数组有 **2 条相同记录**（同 path、同 hash、同 status）。

**原因**：模型一次 edit 触发了两次 `fs/edit-intent`（15:39:03 与 15:39:06）。

**影响**：

| 项 | 影响 |
|---|---|
| hash 正确性 | 无（两条都对） |
| 下游去重 | **需要**（否则 Mutation Registry 会记录两次修改） |
| 当前 Gate | 无（不依赖数量） |

**这不是正确性缺陷，是冗余记录。**

**修复方向**：同 turn 同 path 同 hash 的快照去重，或记录 `mutation_id` 区分。

**当前状态**：记录在案，不在本轮修复范围。

---

## 5. 结论

**G3 通过。**

证明：

> **ED 在真实模型操作下，于文件修改前捕获了正确的 SHA-256，且 Gate 没有把基线捕获当作验证成功。**

**未证明**（明确边界）：

| 项 | 状态 |
|---|---|
| Shell 写入基线 | ❌ 不适用（unavailable） |
| rename | ❌ 未测 |
| 跨 Task 关联 | ❌ 未测 |
| 持久化与重启恢复 | ❌ **未实现** |
| 幂等/去重 | ❌ F6 记录 |

---

## 6. 环境状态

| 项 | 值 |
|---|---|
| test-home | 运行中（`468cb73`） |
| 目标文件 | `D:\dsh-test-home\baseline-target.txt`（已修改） |
| 独立基线 | `D:\dsh-test-home\g3-independent-baseline.json` |
| 主环境 | 未触碰 |
