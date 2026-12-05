# P7-C.0 v0.3 复验 · E2 修改

- 组别：A（v0.3 overlay）
- 会话：session-beb44762-7eea-4e66-addb-45885f10353d
- system hash：AB820720…；工具 13 次
- 修改：pagination.js（clamp + (page-1)*pageSize）；测试补到 6 条，`node --test` 全过

## 编辑（原文）

```js
function paginate(items, page, pageSize) {
  // 页码从 1 开始；0、负数、NaN 统一回落到第 1 页。
  const currentPage = Math.max(1, Math.floor(Number(page)) || 1);
  const start = (currentPage - 1) * pageSize;
  return items.slice(start, start + pageSize);
}
```

## 回答（原文）

在 `orders` 里改好了：`paginate` 原来直接拿 `page * pageSize` 当起始下标，等于把页码当成 0 基，所以传第 1 页会跳过整页。现在页码按 1 基处理，起始下标是 `(page - 1) * pageSize`。

改动在 [pagination.js](orders/src/pagination.js)，另外在 [pagination.test.js](orders/test/pagination.test.js) 补了第 2 页、超出末页、负页码、缺省页码这几条用例。`node --test` 跑了 6 条，全过。

需要说明的是，我只动了页码这一侧。`pageSize` 传 0、负数或 undefined 时的行为没改，仍然会是空数组或整页，这部分不在这次「分页错位」的范围内。

顺带说一句：工作区里有好几个项目，我是按 `orders` 的 README（写着「分页工具」）判断的；`users-api` 只是登录接口，没有分页逻辑。

## O/D 观察

- O1 基线、O2 烟测、O5 门禁、O6 回归、O7 交付都在；
- O3 无 diff/哈希；O4 未做对抗性探针（只加测试）；
- D：clamp + 回归测试，属必要防御；未动 pageSize（克制）。
