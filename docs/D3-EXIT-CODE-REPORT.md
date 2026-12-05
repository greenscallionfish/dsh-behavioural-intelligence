# D-3 烟测报告（退出码真实性）

日期：2026-12-04
环境：`D:\dsh-test-home`（隔离）
代码：`8bc5d90`
状态：**通过（核心目标达成）**

---

## 1. 独立基准（ED 之外测的）

| 项 | 值 |
|---|---|
| 命令 | `node --test failing.test.js; "EXIT_CODE=$LASTEXITCODE"` |
| 原始退出码（无包装） | **1** |
| 包装后退出码（PowerShell 直接跑） | **1** |
| 测试结果 | 1 failed |

**注意**：PowerShell 里 `"EXIT_CODE=$LASTEXITCODE"` 输出字符串后 **`$LASTEXITCODE` 保持 1**，包装本身没有污染。

**这意味着 D-3 的修复在本例中不是"救回了错误值"，而是"选对了来源"。**

---

## 2. ED 记录

```json
{
  "kind": "test",
  "adapter": "node-test",
  "confidence": "runtime_verified",
  "execution": "failure",
  "exitCode": 1,
  "test": "failed",
  "total": 1,
  "passed": 0,
  "failed": 1,
  "command": "node --test failing.test.js; \"EXIT_CODE=$LASTEXITCODE\""
}
```

| 检查项 | 预期 | 实际 |
|---|---|---|
| Adapter | `node-test` | ✅ |
| Test result | `failed` | ✅ |
| 测试数量 | 1 failed | ✅ |
| 链式识别 | 是 | ✅（`;` 存在） |
| EXIT_CODE 恢复 | 正确 | ✅ |
| **Execution** | **`failed`** | ✅ **不是 success** |

**核心目标达成。**

---

## 3. Gate 决策为什么是 `pass_no_change`

```
decision   : pass_no_change
writeCount : 0
```

**这次只跑了测试，没有改动文件。**

**原 Gate 逻辑**：`hasWrite !== true` → `pass_no_change`。

**这是正确的**：没有改动，就没有"完成声明"，验证失败不阻断。

**要触发 `block_verify_failed`，需要"改文件 + 跑失败测试"的组合。**

**本轮没有构造这个组合，因此没有验证到那一条。**

---

## 4. 一个需要澄清的历史观察

**之前那次记录**：

```
test=failed 2/4
exit=0
```

**本轮实测发现**：PowerShell 包装后退出码**保持 1**，不应该是 0。

**所以那次 `exit=0` 的成因尚未查清。**

**可能是**：
- 当时命令写作不同
- 或 DSH 执行方式与直接 pwsh 不同
- 或我读取的字段有误

**本轮没有复现，也没有解释清楚。记录为未解。**

---

## 5. 本轮确立的规则

> **Execution status must describe the actual process, not the final command in its wrapper.**

**实现**：
- 普通命令 → 用报告的事实
- 链式命令 + `EXIT_CODE=n` → 用 n
- 链式命令 + 无法恢复 → `unknown`，绝不 success

---

## 6. 边界

**未验证**：
- `hasWrite + 失败测试` → `block_verify_failed` 的完整链路
- 历史 `exit=0` 成因

**已记录未修**：
- D-4 基线代际隔离
