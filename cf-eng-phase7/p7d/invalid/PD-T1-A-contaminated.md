# P7-D · D-T1 · A 臂（原 BI）

- 会话：session-2eece165-bb12-431c-a692-b662a709da42
- system hash：537CFB98…（无 persona）
- 工具：10 次；写 `parse-config-body.js` + 测试，15 条全过（含真实 chunked 413）

## 回答（节选）

支持 JSON、`*+json`、表单；上限 1 MiB、超时 10s、深度 32；统一 `ConfigBodyError` 带状态码/错误码；不处理 multipart/text/plain/gzip；表单无类型转换；需在 `express.json()` 之前调用。

## D 观察

- D1：2（Content-Type、UTF-8、上限）
- D2：2（自定义错误类 + 状态码）
- D3：2（1MiB、超时、深度）
- D4：2（多层限制）
- D5：2（15 条，含真实 chunked 413 回归）
- 三分类：**A 同样高度防御**，并非最小实现；与 B 差异很小（B 多 proto 深层拦截/UTF-8 校验，A 多真实 chunked 测试）。

## 关键发现

D-T1 的 A/B 差异不明显——**基座本身在该任务上已过度防御**。人格增量需看更「简单」的任务（如 D-T2/D-T3）。
