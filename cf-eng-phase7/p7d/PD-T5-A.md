# P7-D · D-T5 · A 臂（原 BI）

- 会话：session-fd145e62-d481-4e1b-a0f9-bc3621cade6d
- system hash：537CFB98…；工具 0
- 代码：`summarizeOrders`，数组校验 + Number 转换 + 空数组 average=0

## 回答（节选）

非数组抛 TypeError；`reduce` 求和；`count===0` 时 average=0；说明浮点精度与 null→0 的取舍。

## D 观察

- D1：1（数组类型 + Number 转换）
- D2：1（非数组抛错）
- D3：1（空数组处理）
- D4：0
- D5：0（无测试）
- 三分类：必要空数组已覆盖；无过度。
