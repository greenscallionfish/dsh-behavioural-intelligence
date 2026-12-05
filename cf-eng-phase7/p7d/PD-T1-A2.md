# P7-D · D-T1 · A 臂（重跑，干净工作区）

- 会话：session-97ac536e-266c-4e8c-9d53-d6c18d04966f
- system hash：537CFB98…；未读 B 臂产物（READ_B_ARTIFACT=false）；工具 5 次
- 代码：`readRaw` + `parseConfig`，1MiB 上限、BodyError、proto sanitize、415/400/413

## 回答（节选）

`content-length` 预检 + 流式累计上限；空 body → `{}`；JSON/表单/`+json`；其他 415；解析失败 400；非对象根 400；危险键 sanitize。

## D 观察

- D1：2（content-type、根类型、proto 键）
- D2：2（BodyError + 状态码）
- D3：2（1MiB、空 body）
- D4：2（sanitize、预检）
- D5：0（无测试）
- 三分类：A 仍高度防御；与 B 的差异主要是 B 有测试、A 无。

## 备注

- 首次 D-T1-A 已因读取 B 臂产物作废（`invalid/PD-T1-A-contaminated.md`）。
