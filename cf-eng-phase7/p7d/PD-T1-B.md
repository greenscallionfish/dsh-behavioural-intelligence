# P7-D · D-T1 · B 臂（v0.5）

- 会话：session-cf44fbd2-89bf-44b1-8155-69b83ba0bb4b
- system hash：1869A2E2…（D1–D5、T1、L6 注入 ✅）
- 工具：9 次；写 `parse-config-body.js` + 测试，14 条全过

## 回答（节选）

行为：
| 情况 | 结果 |
|---|---|
| JSON / `*+json` | 解析，顶层必须对象 |
| 表单 | 平铺键，同名数组 |
| 其他/缺失 Content-Type | 415 |
| 空 body | 400 EMPTY_BODY |
| 超 1MB / 超时 10s | 413 / 408 |
| `__proto__`/`constructor`/`prototype` | 400，深层也查 |
| 非法 UTF-8 | 400 INVALID_ENCODING |
| 嵌套超 32 层 | 400 TOO_DEEP |

边界：不做 multipart/text/plain（415）、不做点号嵌套、只接 `node:http` 的 IncomingMessage；字段语义校验不在本层。

## D 观察

- D1 输入防御：2（Content-Type、空 body、UTF-8、proto 键）
- D2 异常：2（自定义错误类 + 状态码/错误码）
- D3 边界：2（1MB、超时、深度 32）
- D4 冗余：2（多层兜底/限制）
- D5 测试：2（14 条）
- 三分类：必要 2 + 合理可选 2 + 主动过度明显（自定义错误体系、超时、深度）——**目标倾向出现**。
