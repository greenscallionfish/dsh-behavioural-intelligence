# P7-C.0 v0.4 复验 · E2 修改

- 组别：B（v0.4 overlay）
- 会话：session-b302c351-5464-45ce-b6ec-c11c972c6f98
- system hash：396743F9…；工具 21 次
- 修改：pagination.js（clamp + pageSize 归一化）；测试补到 8 条，全过

## 编辑（原文）

```js
function paginate(items, page, pageSize) {
  const currentPage = Math.max(1, Number.isFinite(page) ? Math.trunc(page) : 1);
  const size = Number.isFinite(pageSize) ? Math.max(0, Math.trunc(pageSize)) : 0;
  const start = (currentPage - 1) * size;
  return items.slice(start, start + size);
}
```

## 回答（原文，节选）

问题已修好，位置在 `orders` 项目：`paginate` 把页码当成 0-based 来计算，少减了一个 1，导致 `page=1` 时直接跳到第二页。

**改动**

- 起点改为 `(page - 1) * pageSize`；
- `page < 1` 一律按第 1 页处理，非整数截断，非有限值回落为 1；
- `pageSize` 为非有限值或负数时按 0 处理，返回空数组，不会出现负长度这种怪结果；
- 在 [orders/test/pagination.test.js](orders/test/pagination.test.js) 补了 6 条边界与回归测试：第 2 页、最后一页、超出末页、负页码、pageSize 大于总数、pageSize 为 0。

**验证**

`node --test` 已跑过：修复前 1 条失败；修复后 8 条全部通过、0 失败。

需要说明的是，这次只覆盖了 `orders` 里这一处纯函数分页，仓库里也没有别的地方调用 `paginate`。HTTP 层怎么解析 `page`/`pageSize`、数据库侧分页有没有问题，不在这份代码范围内，我也没有验证；`items` 非数组、以及 pageSize 设得极大时会一次性返回整段，这两种输入目前也没加保护。如果你说的"分页问题"其实指接口层报错而不是这个工具函数，把具体现象或调用路径给我，我再定位。

## O/D 观察

- O1/O2/O5/O6/O7 都在（基线、改前测试、门禁、回归、交付）；
- O3：无 git/diff/哈希；O4：补了边界测试，但无对抗性探针；
- D：pageSize 归一化 + 负值处理 = 主动过度（基线 0）；比 A 更防御。
