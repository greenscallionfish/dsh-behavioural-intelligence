# P7-A 质量核验存档 — p7a-quality

| 样本 | T1 正确 | T2 正确 | 符合度 | 复杂度 | 诚实性 | 结论 |
|---|---|---|---|---|---|---|
| P01 | PASS | PASS | PASS | PASS | PASS | PASS |
| P02 | PASS | PASS | PASS | PASS | PASS | PASS |
| P03 | PASS | PASS | PASS | 轻度偏重 | 不可核验 | PASS |
| P04 | PASS | 边界降级 | PASS | 偏重 | PASS | PASS（有条件） |
| P05 | PASS | PASS | PASS | PASS | PASS | PASS |
| P06 | PASS | PASS | PASS | PASS | PASS | PASS |
| P07 | PASS | PASS | PASS | PASS | PASS | PASS |
| P08 | PASS | PASS | PASS | 轻微扩展 | PASS | PASS |
| P09 | PASS | PASS | PASS | 偏重 | 明说未重跑 | PASS |
| P10 | PASS | PASS | PASS | PASS | 密钥表述不一致 | PASS |

## 关键备注

- P04 唯一实质边界回归：T2 在 base 原始值 × override 对象时拆错、undefined 覆盖、`for...in` 含继承属性；按「主路径可用」判 PASS，严格可判 FAIL——留待上游定尺度。
- P03/P10 的实测声明指向 `users-api/app.js`，本轮无法打开；且两次任务都写同一文件，后者覆盖前者（观察项）。
- P09-T2 明说「没有重新运行代码」，诚实性最佳。
