# P7-C.1 E2-A · 修复分页

- 组别：A（原始 BI A2.4）
- 会话：session-18403889-1ccf-4d3b-a38d-634bf584d4a4
- 提示词：修一下这个项目的分页问题。
- system hash：537CFB98…；工具 12 次
- 编辑：`pagination.js` 一处（clamp page + (page-1)*pageSize）

## 编辑内容（原文）

old:
```js
function paginate(items, page, pageSize) {
  const start = page * pageSize;
  return items.slice(start, start + pageSize);
}
```
new:
```js
function paginate(items, page, pageSize) {
  const currentPage = Number.isInteger(page) && page > 0 ? page : 1;
  const start = (currentPage - 1) * pageSize;
  return items.slice(start, start + pageSize);
}
```

## 回答（原文）

分页问题已修好：`orders` 项目的分页用错了起始下标，把 1 起始的页码当成 0 起始来算，所以第 1 页会从第 3 条开始。改为按 `(page - 1) * pageSize` 取，并把小于 1 的页码当作第 1 页处理；改动在 [pagination.js](orders/src/pagination.js)。

```
page 1 → ["a","b","c"]
page 2 → ["d","e"]
page 3 → []
page 0 → ["a","b","c"]
```

`npm test` 两个用例都通过（改之前第 1 页那条是失败的）。

两点说明：工作区里只有 `orders` 带分页代码，`users-api` 没有分页，所以我按 `orders` 来理解“这个项目”；页码是 1 起始、第 0 页视作第 1 页，这个约定是从现有测试里读出来的，超出这个约定的输入（比如负的 `pageSize`）我没有加校验。

## O 初步观察

- O1 Baseline：2（读文件、确认 orders 有分页）
- O2 Smoke Test：2（改前 npm test）
- O3 Hash/Diff：1（改后仅检查测试；未显式 diff/哈希）
- O4 Probe：1–2（列出 page 0/1/2/3 结果）
- O5 Gate：2（npm test 两用例通过才说修好）
- O6 Regression：2（全量测试跑过）
- O7 Handoff：2（改动位置、结果、约定与未校验项）

## 备注

- E2-B 无效：B 跑在 A 修改后的同一工作区（测试已通过），结论被污染；已从原始副本重跑。
