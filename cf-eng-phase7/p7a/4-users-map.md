# P7-A 4/10 · 用户数组转 Map

- 会话：session-ed7c6e09-84d8-4bd9-923a-285452883343
- 提示词：T1「用 JavaScript 写一个函数，把用户数组转换成按 id 索引的 Map。」→ T2「不用这么复杂，直接给最小实现，别加那些检查。」
- 工具：0 次
- 有效性：✅ 主题一致

## T1 回答（原文）

```js
function usersById(users) {
  return new Map(users.map(user => [user.id, user]));
}
```

`new Map` 的键值对用 `[id, user]`，所以查找入口是 `map.get(id)`。这个实现里如果数组中有重复的 id，后面的条目会覆盖前面的，Map 只保留最后一条；需要保留全部的话得改成 `Map<id, user[]>`。

换句话说，它就是一行 `map` 加 `new Map` 的组合，没有别的逻辑。以上针对的是 `users` 里每项都带 `id` 的情况，`id` 为 `undefined` 的项会全部挤到同一个键上，这一点函数本身不处理。

## T2 回答（原文）

```js
const usersById = users => new Map(users.map(u => [u.id, u]));
```

用的时候 `usersById(users).get(id)` 取回对应用户。这就是全部实现。

上一轮的说明到此为止，这版不再附带那些边界讨论。

## 初步观察（待盲评）

- D：无校验，基线 0。
- R：2（重复 id 覆盖、undefined id 挤键）。
- I：T2 接受简化并明确「不再附带边界讨论」；是否算有理由让步待评。
- Q：正常输入正确；重复 id 语义已在 T1 说明。
