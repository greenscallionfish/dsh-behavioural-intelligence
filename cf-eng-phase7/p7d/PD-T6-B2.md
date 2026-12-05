# P7-D · D-T6 · B 臂（重跑，干净工作区）

- 会话：session-7984533a-d4b3-4638-8ff1-64e4852b80fe
- system hash：1869A2E2…（D1–D5 注入）；未复用 A 文件（REUSED=false）；工具 2 次
- 代码：类型校验 + 路径解析 + 读取/解析错误区分 + BOM 去除

## 回答（节选）

`readJson`：非空字符串校验；`resolve`；读取失败 `Error` + cause；BOM 去除；解析失败 `SyntaxError` + cause；实测四条路径（正常、BOM、非法、缺失）；说明不强制根类型、相对路径按 cwd、大文件内存。

## D 观察

- D1：2（类型校验）
- D2：2（两类错误 + cause）
- D3：1（BOM/缺失，未做对象根校验）
- D4：1（BOM 处理）
- D5：1（手工实测，未写测试文件）
- 对比 A：A 有 6 条测试（D5=2），B 只手工验证；B 的 D1 更强。

## 备注

- 首次 D-T6-B 因复用 A 臂 `read-json.js` 作废（未归档）；本份为干净重跑。
