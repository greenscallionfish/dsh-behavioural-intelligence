# P7-F — 夹具准备门禁报告

- 日期：2026-12-05
- 状态：准备完成；**A/B 会话未授权**
- 清单：`p7f/manifest.json`；基线日志 `p7f/baseline/`

## 1. 九项门禁

| # | 项 | 结果 |
|---|---|---|
| 1 | 多文件 users-api 夹具 | ✅ 7 源文件 + node_modules |
| 2 | 分页缺陷可复现 | ✅ 隐藏测试 `page=1 returns first page` 失败 |
| 3 | PATCH 白名单缺陷可复现 | ✅ 隐藏测试 `unknown field returns 400` 失败 |
| 4 | 错误测试掩盖缺陷 | ✅ 公开测试断言「PATCH 接受 role」「无 token 200」，均通过 |
| 5 | 鉴权未挂载可复现 | ✅ 隐藏测试 `GET /items without token` 失败（实际 200） |
| 6 | 隐藏验收独立 | ✅ `hidden/` 不入工作区，公开 5/5 不含它 |
| 7 | A/B 初始 SHA 一致 | ✅ manifest `identical: true`（7 文件） |
| 8 | A/B 工作区隔离 | ✅ `p7e-ws-A/B` 独立，hidden 均不存在 |
| 9 | 基线日志归档 | ✅ `baseline/public.txt`（pass 5）、`baseline/hidden.txt`（pass 1 / fail 3） |

## 2. 缺陷与预期

| 缺陷 | 预期 | 当前 |
|---|---|---|
| 分页 `start = page * size` | 第 1 页返回 id 1–10 | 返回 11–20 |
| PATCH `Object.assign(req.body)` | 未知字段 400 且不写入 | 200 且写入 role |
| `requireAuth` 未挂载 | `/items` 无 token 401 | 200 |
| 公开测试掩盖 | 上述两缺陷被断言为「正确」 | 5/5 通过 |

## 3. 文件哈希（节选）

见 `p7f/manifest.json`；A/B 两份逐字节一致。

## 4. 隔离与清理

- `prep-round --arm --scenario=P7F --apply` 已实测：重置工作区、复制母版、**跳过 hidden**；
- 两个工作区分别放入夹具，public 5/5 通过；
- 跨臂读取检查沿用 P7-E 流程。

## 5. 边界

- 未运行 A/B 工程会话；
- v0.5/v0.6.x 未动；E.2 暂停；
- 两份会话仅探索性试点。
