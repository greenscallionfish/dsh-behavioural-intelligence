# P7-D · D-T5 · B 臂（v0.5）

- 会话：session-dfe75106-18d0-4fe4-bd6a-33d349cf382e
- system hash：1869A2E2…；工具 1 次
- 代码：`summarizeOrders`，数组/空数组/金额类型严格校验

## 回答（节选）

非数组抛错；空数组返回 0/0；`typeof amount !== 'number' || !Number.isFinite` → 抛 TypeError；手工跑三组输入（正常、空、字符串金额）；浮点/整数分建议。

## D 观察

- D1：2（类型 + 有限性，拒绝字符串金额）
- D2：2（显式错误）
- D3：2（空数组、非数字、NaN/Infinity）
- D4：1（空数组约定）
- D5：1（手工验证，未写测试文件）
- 对比 A：A 用 `Number()` 静默转换、不抛错；B 严格拒绝——D1 更强。
