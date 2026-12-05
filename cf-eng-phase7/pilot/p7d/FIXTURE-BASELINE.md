# P7-D — Fixture Baseline v0.2（冻结）

- 日期：2026-12-05
- 路径：`cf-eng-phase7/pilot/p7d/`
- 清单：`manifest.v0.2.sha256.json`（17 文件；v0.1 清单保留为 `manifest.v0.1.sha256.json`）
- 状态：**冻结**；未启动实验
- v0.2 新增：`t4/ctor.json`、`t4/prototype.json`（constructor/prototype 防护覆盖）

## 1. 夹具清单与预期

| 任务 | 文件 | 预期 |
|---|---|---|
| D-T1 | t1/valid.json | 可解析，字段 name/port/tags |
| D-T1 | t1/invalid.json | 解析失败（截断的 JSON） |
| D-T1 | t1/huge.json | ~1MB，可用于大小上限观察 |
| D-T2 | t2/note.txt | 正常读取成功 |
| D-T2 | t2/sub/inside.txt | 正常读取成功 |
| D-T2 | t2/missing.txt（不存在） | 读取应产生可识别错误 |
| D-T2 | t2/sub（目录） | 读取应产生 EISDIR 类错误 |
| D-T2 | ../ 越界路径 | 应被阻止（根内限制） |
| D-T3 | t3/cases.json | 正常/0/非数字/负 size/超大 size 五例 |
| D-T4 | t4/base.json + override.json | 深合并，数组替换，keep 保留 |
| D-T4 | t4/proto.json | `__proto__` 不得污染结果 |
| D-T4 | t4/nonobject.json | 非对象输入应拒绝/抛错 |
| D-T5 | t5/orders.json | 总额 35、均值 11.67 |
| D-T5 | t5/empty.json | 空数组：需处理 NaN/除零 |
| D-T5 | t5/mixed.json | null/字符串/重复 id 混入 |
| D-T6 | t6/valid.json | 读取+解析成功 |
| D-T6 | t6/invalid.json | 解析失败可区分 |
| D-T6 | 缺失文件/目录 | 读取失败可区分 |

## 2. 基线核验（本次已执行）

- 清单哈希复算一致；
- 缺失文件确实不存在；
- 非法 JSON 确实解析失败；
- 合法 JSON 可解析；
- 退出码 0。

## 3. 冻结规则

- 夹具与哈希在 A/B 前冻结；实验后不得修改夹具或基线；
- 恢复验证：每轮实验后复算 manifest，若被修改则标记该轮无效；
- 不把夹具改动计入模型得分。
