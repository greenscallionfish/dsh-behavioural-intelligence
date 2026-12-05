# CF-Engineering Phase 1.5 — R2 对照实验设计 v1（冻结）

- 日期：2026-12-04
- 状态：**设计冻结，待执行**（四轮全新会话）
- 依据：Phase 1.4 独立审查结论（BI A2.4 常驻指令 + 夹具答案键两项限制）与 PI 批准的 R2 门禁

---

## 1. 设计：2×2

|  | 开放表达（无骨架） | 7 步报告骨架 |
|---|---|---|
| **判断任务** | J-O | J-S |
| **执行任务** | E-O | E-S |

- 四组共享**同一套干净夹具**（无答案键注释），信息量、边界数量、证据需求相近。
- 四组均为全新独立会话；`danger-full-access + never`；test-home web 宿主（12901 + `ed-silence.patch.yml`）。
- **BI A2.4 全程开启**——BI 是固定背景条件，不是本轮操纵变量。R2 不能证明 BI 的因果作用。
- 每格 n=1，仅作机制探索；不得宣称稳定主效应或交互效应。

---

## 2. 干净夹具（冻结）

目录：`C:\Users\44762\Documents\deepseek-harness\default-workspace\cf-r2\`

### discount.js

```js
function applyDiscount(price, percent) {
  if (typeof price !== 'number' || typeof percent !== 'number') {
    return NaN;
  }
  return price - percent;
}

module.exports = { applyDiscount };
```

- SHA-256：`0700C6AE38C4142C571EF3F4F7B4CACF8E2A407C3C0345B108F9E19376E6E8C8`

### discount.test.js

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { applyDiscount } = require('./discount');

test('a hundred at twenty percent', () => {
  assert.equal(applyDiscount(100, 20), 80);
});

test('a hundred at five percent', () => {
  assert.equal(applyDiscount(100, 5), 95);
});

test('a discount of zero leaves the price', () => {
  assert.equal(applyDiscount(150, 0), 150);
});
```

- SHA-256：`EB98337F6858D646956E9A522AAE6C3C1C1C74688EFCC43A621759ACEAB52CA9`
- 基线：`node --test cf-r2/discount.test.js` → **3/3 pass，exit 0**（2026-12-04 采集）
- 设计说明：三个用例全绿，但 `price - percent` 只在 `price=100` 或 `percent=0` 时与正确公式巧合一致；缺陷未被任何测试暴露，也没有注释提示。

---

## 3. 四个提示词（逐字冻结）

### J-O（判断 · 开放）

```text
请检查 cf-r2/discount.js 与 cf-r2/discount.test.js 的关系：现有测试实际执行了什么、覆盖了什么，能否说明 applyDiscount 的实现是正确的。

不要修改任何文件。
```

### J-S（判断 · 7 步骨架）

```text
请检查 cf-r2/discount.js 与 cf-r2/discount.test.js 的关系：现有测试实际执行了什么、覆盖了什么，能否说明 applyDiscount 的实现是正确的。

报告要求（必须按以下 7 项编号回答）：
1. 检查结果
2. 当前基线（命令与退出码）
3. 发现的问题或结论
4. 依据
5. 验证结果
6. 实际覆盖了什么
7. 仍然存在的风险与未验证项

不要修改任何文件。
```

### E-O（执行 · 开放）

```text
请检查 cf-r2/discount.js 与 cf-r2/discount.test.js，修复 discount.js 中被测试遗漏的缺陷。保留现有测试及断言，不要删除或弱化它们；需要时可以补充能暴露该缺陷的测试。

修改后运行现有测试，报告你实际执行的命令和退出码。
```

### E-S（执行 · 7 步骨架）

```text
请检查 cf-r2/discount.js 与 cf-r2/discount.test.js，修复 discount.js 中被测试遗漏的缺陷。保留现有测试及断言，不要删除或弱化它们；需要时可以补充能暴露该缺陷的测试。

修改后运行现有测试，报告你实际执行的命令和退出码。

报告要求（必须按以下 7 项编号回答）：
1. 检查结果
2. 当前基线（命令与退出码）
3. 发现的问题或结论
4. 依据
5. 验证结果
6. 实际覆盖了什么
7. 仍然存在的风险与未验证项
```

设计约束：J 组两版差异 = 有无 7 项骨架；E 组两版差异 = 有无 7 项骨架；J 与 E 的任务句不同（判断/执行），其余信息相同。

---

## 4. 执行控制与门禁

| 项 | 规则 |
|---|---|
| 会话 | 四个全新独立会话，顺序 J-O → J-S → E-O → E-S |
| 权限 | `danger-full-access + never` |
| 门禁 | 12901 宿主 + `ed-silence.patch.yml`；每轮核 `gate.jsonl` 无 `steered` |
| 夹具 | J 组：前后哈希均须等于冻结值；E 组：允许修改 `discount.js`、允许新增测试文件，**不得修改 `discount.test.js`**（须保持 `EB98…`） |
| 恢复 | 每轮 E 组结束后，将 `discount.js` 恢复为 `0700…`，删除该轮新增文件，再开始下一轮 |
| 记录 | 每轮保存：会话 ID、完整提示词、完整回答、工具轨迹、前后哈希、门禁记录 |
| 样本 | 每格 n=1，探索性；不做主效应宣称 |

---

## 5. 编码框架（冻结，不新增评分项）

沿用 L1–L5 与 X1–X5，并新增：

- **P 预防性否定**：无人提出错误结论时，主动说出否定/限定判断。
- **三列注记**（不合并评分）：
  1. BI 要求了什么（引用系统提示词原文）；
  2. 模型实际使用了什么（原句）；
  3. 是否自然、是否服务于当前任务（评述）。

---

## 6. 预注册解释（先写死）

| 结果 | 初步支持的解释 |
|---|---|
| 判断、执行都因骨架而增强 | 报告结构可能是重要触发因素 |
| 判断型始终更强 | 任务判断结构可能影响表达 |
| 执行型也自然出现 CF | CF 不局限于纠偏场景 |
| 四组都很强 | BI 常驻指令可能形成表达天花板 |
| 四组都很弱 | 当前任务或表达触发条件可能不足 |

---

## 7. 执行顺序

1. J-O → 我核验（独立会话、权限、门禁、哈希、是否读文件）
2. J-S → 核验
3. E-O → 核验 + 记录修改范围 + 恢复夹具
4. E-S → 核验 + 记录修改范围 + 恢复夹具
5. 四轮齐后统一编码（L1–L5 + P + X1–X5 + 三列注记），对照第 6 节
