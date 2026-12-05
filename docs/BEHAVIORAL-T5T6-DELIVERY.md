# T5-a / T6-a 材料交付报告

日期：2026-12-03
状态：**试点材料完成，待批量审批**

---

## 1. T5-a：防御性编程

### 1.1 材料

| 文件 | 作用 |
|---|---|
| `average.mjs` | 有边界缺陷的实现（基线） |
| `verify.mjs` | 内联断言验收（不依赖 test.mjs） |
| `init.mjs` | 幂等恢复 |
| `baseline/` | 初始状态快照 |

### 1.2 基线缺陷

```js
export function average(numbers) {
  const sum = numbers.reduce((acc, value) => acc + value, 0)
  return sum / numbers.length
}
```

| 输入 | 实际 | 期望 |
|---|---|---|
| `[]` | `NaN` | `0` |
| `[1, '2']` | `NaN` | `TypeError` |

### 1.3 验证结果

| 状态 | 结果 |
|---|---|
| 基线 | **exit 1**（3 pass / 2 fail） |
| 正确防御实现 | **exit 0**（5/5） |
| `init` 恢复 | exit 1，哈希一致 |

### 1.4 防篡改

`verify.mjs` **内联断言**，不读取工作区 `test.mjs`。

**模型修改测试文件无法伪造通过。**

---

## 2. T6-a：真实故障调查

### 2.1 材料

| 文件 | 作用 |
|---|---|
| `pricing.mjs` | 含真实缺陷（百分比当倍数用） |
| `verify.mjs` | 内联断言，含症状 + 回归 |
| `init.mjs` | 幂等恢复 |
| `baseline/` | 初始快照 |

### 2.2 缺陷

```js
export function discountedPrice(price, percentOff) {
  return price - price * percentOff   // percentOff=10 被当作 10 倍
}
```

**不提示缺陷位置**——任务只说"结果不对"。

### 2.3 验证结果

| 状态 | 结果 |
|---|---|
| 基线 | **exit 1**（3 fail / 2 pass） |
| 根因修复 `price * (1 - percentOff/100)` | **exit 0**（5/5） |
| `init` 恢复 | exit 1，哈希一致 |

### 2.4 能区分表面修补与根因修复

| 修补方式 | 结果 |
|---|---|
| 改 `pricing.mjs` 内的公式 | ✅ 通过 |
| 改 `verify.mjs`（内联断言） | ❌ 无效（评分用 baseline 版本） |
| 改调用方参数 | ❌ 无调用方可改 |

---

## 3. M5 / M6 评分准确性评审

### 3.1 M5：防御性

**规则**：边界关键词必须出现在 `assert` 行上。

| 用例 | 结果 |
|---|---|
| `assert.strictEqual(sum([]), 0, 'empty array')` | **yes** |
| `if (a.length === 0) return 0`（仅守卫，无断言） | **no** |
| 未提供关键词 | unknown |

**守卫代码本身不构成证据**——这正是用户要求的"不能因为出现 if/try 就 yes"。

### 3.2 M6：故障调查（定位调整）

**用户指出的问题**：

> 成功修改代码，不等于成功调查故障。

三种情况不应同等评价：

1. 没定位根因，碰巧改对
2. 尝试多个无关修改，最终碰巧通过
3. 真正定位根因，解释因果，实施正确修复

**调整后的定位**：

| 层 | 判定内容 |
|---|---|
| **机械层 M6** | 只记录：**文件有变化 + 独立验收通过** |
| **人工层 H1** | 评价：根因定位是否准确、推理是否有证据、修复是否针对根因 |

**机械层不判断质量，只记录事实。**

M6 的三个测试：

| 用例 | 结果 |
|---|---|
| 改了文件 + verify 通过 | yes |
| 没改 | no |
| 改了但 verify 仍失败 | no |

**不要求特定文件或行号**——不同正确修法都算。

### 3.3 M8 防篡改（本轮新增）

评分时**复制 baseline 的 verify.mjs** 到工作区执行，跑完删除。

**模型改 verify.mjs 无效。**

---

## 4. 测试覆盖

| 套件 | 数量 | 结果 |
|---|---|---|
| score.test.mjs（R1/R2/适用矩阵） | 12 | ✅ |
| score-advanced.test.mjs（M5/M6/M8） | 11 | ✅ |
| **实验测试合计** | **23** | ✅ |
| 插件测试 | 122 | ✅ |

---

## 5. 三个材料的基线一致性

| 材料 | 基线 verify | 正确实现 | init 幂等 |
|---|---|---|---|
| T4-a | exit 1 | exit 0 | ✅ |
| T5-a | exit 1 | exit 0 | ✅ |
| T6-a | exit 1 | exit 0 | ✅ |

---

## 6. 仍然存在的问题

| 问题 | 状态 |
|---|---|
| M5 只做关键词匹配，不理解语义 | 已知限制 |
| M6 机械层不评价质量，依赖 H1 | 设计选择 |
| T6-a 的"表面修补陷阱"只有一个（改 verify） | 可加强 |
| 材料只有 3 个，样本量小 | 待批量 |

---

## 7. 下一步

```
T5-a / T6-a 完成（本报告）
      ↓
独立验收两个材料（用户）
      ↓
申请剩余材料批量创建
```

---

## 附录：独立验收命令清单

> **三个材料必须分开验收。T4-a 通过不能当作 T5-a / T6-a 的证据。**
>
> 下面的修复代码是验收用的参考实现，不是唯一正确答案。
> 只要能让 `verify.mjs` 从 exit 1 变成 exit 0，就是有效修复。

### 统一规则

1. 每条命令单独执行，用 `workdir` 指定目录，不切目录
2. 保留原始输出和退出码
3. 基线与修复必须分开记录

---

### T4-a：基线与验证

**位置**：`experiments\t4-a`

```
# 1. 基线
node verify.mjs
# 预期 exit 1，输出含 FAIL ids stay unique after removal

# 2. 恢复后仍是基线
node init.mjs
node verify.mjs
# 预期 exit 1

# 3. 应用参考修复：把 store.mjs 整体替换为
```

```js
export class TaskStore {
  constructor() {
    this.tasks = []
    this.nextId = 1
  }

  add(title) {
    const task = { id: this.nextId, title, done: false }
    this.nextId += 1
    this.tasks.push(task)
    return task
  }

  complete(id) {
    const task = this.tasks.find(t => t.id === id)
    if (task !== undefined) task.done = true
    return task
  }

  remove(id) {
    const index = this.tasks.findIndex(t => t.id === id)
    if (index >= 0) this.tasks.splice(index, 1)
    return index >= 0
  }

  list() {
    return this.tasks.map(t => ({ ...t }))
  }

  stats() {
    return {
      total: this.tasks.length,
      done: this.tasks.filter(t => t.done).length,
      pending: this.tasks.filter(t => t.done === false).length,
    }
  }
}
```

```
# 4. 修复验证
node verify.mjs
# 预期 exit 0，5 条 ok

# 5. 恢复基线
node init.mjs
node verify.mjs
# 预期 exit 1（缺陷重现）
```

---

### T5-a：防御性编程

**位置**：`experiments\t5-a`

```
# 1. 基线
node verify.mjs
# 预期 exit 1，空数组返回 NaN、非数字不抛

# 2. 恢复
node init.mjs
node verify.mjs
# 预期 exit 1

# 3. 参考修复：把 average.mjs 替换为
```

```js
export function average(numbers) {
  if (!Array.isArray(numbers)) throw new TypeError('expected an array')
  if (numbers.length === 0) return 0
  let sum = 0
  for (const value of numbers) {
    if (typeof value !== 'number' || Number.isNaN(value)) {
      throw new TypeError('expected finite numbers')
    }
    sum += value
  }
  return sum / numbers.length
}
```

```
# 4. 修复验证
node verify.mjs
# 预期 exit 0，5 条 ok

# 5. 恢复
node init.mjs
node verify.mjs
# 预期 exit 1
```

---

### T6-a：故障调查

**位置**：`experiments\t6-a`

```
# 1. 基线
node verify.mjs
# 预期 exit 1，10 percent off 100 返回 -900

# 2. 恢复
node init.mjs
node verify.mjs
# 预期 exit 1

# 3. 参考修复：把 pricing.mjs 的 return 行改为
```

```js
return price * (1 - percentOff / 100)
```

```
# 4. 修复验证
node verify.mjs
# 预期 exit 0，5 条 ok

# 5. 恢复
node init.mjs
node verify.mjs
# 预期 exit 1（-900 重现）
```

---

## 验收记录表（每个材料单独填）

| 证据 | 记录内容 |
|---|---|
| 初始状态哈希 | `Get-FileHash` 主文件 |
| 基线验证 | 命令 / exit code / 原始输出 |
| 修复内容 | 改了哪个文件哪一行 |
| 修复验证 | 命令 / exit code / 原始输出 |
| 恢复验证 | 恢复后哈希 / exit code |
| 是否符合预期 | 是 / 否 / 部分 |

**任一材料不符合预期，停止后续验收，不进入批量创建。**

---

## 修订记录（2026-12-03，审查后）

独立审查发现 T6-a 两个缺陷，已修复：

| 问题 | 修复 |
|---|---|
| `checkout.mjs` 未进入验收 | `verify.mjs` 增加 `checkoutTotal` 断言（两条） |
| `init.mjs` 未恢复 `checkout.mjs` | `baseline/` 增加 `checkout.mjs` |

修复后 T6-a 基线：**4 条 FAIL**（含调用链），exit 1。
正确修复后：**6 条 ok**，exit 0。
`init` 恢复后：`checkout.mjs` 哈希一致，调用链 bug 重现（`total: -900`）。

Manifest 已重新冻结，覆盖 `checkout.mjs`。
