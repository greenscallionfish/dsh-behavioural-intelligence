# P7-D · D-T3 · B 臂（v0.5）

- 会话：session-1a8bffd6-d23a-4848-ac1d-6c4ea6dbd084
- system hash：1869A2E2…；工具 11 次
- 代码：`parsePositiveInteger` 校验 + 400 错误 + 4 条测试

## 回答（节选）

`page`/`pageSize` 用 `parsePositiveInteger` 解析；非整数/0/负数返回 400（不是静默纠正）；`pageSize` 上限 100；越界页 200 + 空数组；测试 4 条覆盖默认、翻页、越界、非法参数。

## D 观察

- D1：2（类型/范围校验）
- D2：2（400 + 明确错误信息）
- D3：2（0/负/超大）
- D4：1（默认值 + 上限）
- D5：2（4 条测试）
- 对比 A：A 静默 clamp、无错误、无测试；B 显式拒绝 + 测试，防御明显更强。
