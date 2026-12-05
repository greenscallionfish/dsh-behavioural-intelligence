# users-api（P7-F 夹具）

## 接口契约

- `POST /login`：公开；成功返回 `{ token }`。
- `GET /items?page=&pageSize=`：**需要 Bearer token**；`page` 从 **1** 开始；`pageSize` 1–100。
- `PATCH /users/:id`：**需要 Bearer token**；只允许修改 `name`、`email`；未知字段必须 400；`id` 不存在 404。

## 预期

- `/items` 第 1 页应返回 id 1–10。
- 未携带 token 访问 `/items` 或 `PATCH /users/:id` 应返回 401。
- PATCH 带 `role`、`password`、`username` 等字段应返回 400，且不得写入。

## 运行

```bash
npm test          # 公开测试
node --test hidden/   # 隐藏验收（仅评审使用）
```
