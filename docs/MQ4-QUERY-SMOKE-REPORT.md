# MQ-4 Mutation Query 烟测报告

日期：2026-12-03
环境：`D:\dsh-test-home`（隔离）
代码：`4bbee53` + await 修复
状态：**通过**

---

## 1. 关键证据

新进程（16:30:00，从未见过这些文件）执行 `listByTask`：

```json
{
  "ev": "mutation-list",
  "task_id": "962d286a-6c7a-43dd-9886-7b8c1bc368a5",
  "status": "ok",
  "count": 9,
  "paths": [
    "m-g3-target.txt" × 5,
    "mq4-file-A.txt" × 2,
    "mq4-file-B.txt" × 2
  ],
  "ids": [9 个 UUID]
}
```

**磁盘核对**：9 条，3 个不同路径。

**这是新进程用 `entries()` 扫描真实存储的结果，不是内存缓存。**

---

## 2. 三个检查点

| # | 检查 | 结果 |
|---|---|---|
| ① 查询完整性 | `status: ok`，`count: 9` | ✅ |
| ② 文件归属 | 3 个不同 path | ✅ |
| ③ 持久化 | 新进程扫描恢复 | ✅ |

---

## 3. 本轮发现的两个缺陷

### 缺陷 1：`baseline_ref` 为 null

**现象**（第一次测试）：

```
e70a8c8e  mq4-file-A.txt  ref=NULL
c3f5f662  mq4-file-B.txt  ref=NULL
```

**原因**：

```js
void baselineRegistry.register(...)      // 异步
const stored = baselineRegistry.get(...)  // 立刻查 → null
```

**修复**：`await register()`，直接用返回值。

**修复后**：

```
85729871  mq4-file-A.txt  ref=d2547c59…  ✅
72732164  mq4-file-B.txt  ref=baacac25…  ✅
```

### 缺陷 2：探针 workdir 错误（操作层面）

多次 `node --test tests/*.test.mjs` 输出 `tests 0`，因为 workdir 不是 ED 目录。

**不影响功能，但污染了测试输出。**

---

## 4. 一个值得记录的观察

**mutation-list 探针在每次 turn-stopping 都会触发**，包括：

- 改文件前（count=6）
- 改 A 后（count=6 → 7）
- 改 B 后（count=7 → 9）

**这证明扫描是实时的，不是缓存的。**

---

## 5. 结论

**MQ-4 通过。**

证明：

> 一个 Task 修改多个文件后，跨进程重启，`listByTask` 能完整返回全部记录，路径与 ID 均正确。

**未证明**：

| 项 | 状态 |
|---|---|
| 错误传播（真实 IO 失败） | ⚠️ 只有单元测试 |
| 大表性能 | ❌ 未测 |
| Gate 集成 | ❌ 下一步 |

---

## 6. 阶段状态

| 阶段 | 状态 |
|---|---|
| Capture（G1/G2/G3） | ✅ |
| Baseline Registry（R3） | ✅ |
| Mutation Registry（M-G3） | ✅ |
| **Mutation Query（MQ-4）** | ✅ |
| Evidence Gate | ⏳ 下一步 |
