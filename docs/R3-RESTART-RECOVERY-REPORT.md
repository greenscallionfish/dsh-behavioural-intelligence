# R3 重启恢复验证报告

日期：2026-12-03
环境：`D:\dsh-test-home`（隔离）
代码：`8c221a3` + put 修复
状态：**通过**

---

## 1. 四阶段证据

### 阶段 1：旧进程注册

```
15:51:08  baseline-registered  status=registered
```

`baselines` 表写入：

```json
{
  "962d286a-...|D:\\dsh-test-home\\r3-target.txt": {
    "sha256": "56fe9a66c8e4f468352142c1d721b0c72e499aebe735057d10c5413e5122c0c4",
    "first_seen_at": "2026-12-03T15:51:08.656Z",
    "task_id": "962d286a-...",
    "size": 32
  }
}
```

### 阶段 2：完全停止（不是 reload）

```
killing pid 58100
port 3080 confirmed stopped
storage file sha256 BEFORE: 7ae54cfc...
storage file sha256 AFTER kill: 7ae54cfc...
unchanged by shutdown
```

### 阶段 3：新进程启动

新 token、新进程。

### 阶段 4：第二次修改触发查询

```
15:54:16  baseline-registered  status=existing
```

**不是 `registered`，是 `existing`。**

---

## 2. 两个探针的结果

### 探针 A：持久化真实性

| 检查 | 结果 |
|---|---|
| 旧进程注册成功 | ✅ `registered` |
| 停止后存储文件未变 | ✅ sha256 一致 |
| 新进程读到旧记录 | ✅ `existing` |
| 不依赖旧内存缓存 | ✅ 进程已 kill |

**持久化成立。**

### 探针 B：首次基线不可覆盖

| 检查 | 结果 |
|---|---|
| 第二次注册返回 | `existing` |
| 基线 sha256 | **仍是 `56fe9a66…`**（未变） |
| `first_seen_at` | **仍是 `15:51:08.656Z`**（未变） |
| 文件内容确实改了 | ✅ "SECOND MUTATION" |

**首次基线没有被覆盖。**

---

## 3. 一个必须记录的过程失败

**第一次 R3 尝试失败**：

```
15:47:07  baseline-register-failed
message: table 'baselines' has no record '...' to update
```

**原因**：`update()` 只能修改已存在记录，**不能创建**。

**修复**：改用 `put()` 创建（与 Task Registry 的 `createTask` 一致）。

**这是运行时才暴露的问题——单元测试的 fake domain 的 `update` 支持创建，掩盖了它。**

---

## 4. 已知限制

### CAS 缺失

`get` → `put` 之间**不是原子的**。

storageDomain 没有 compare-and-swap。

**并发同 key 注册时，first-wins 不严格保证。**

代码注释已标注：

> The read-then-put window is not atomic; the domain offers no compare-and-swap... Recorded as a known limit.

**这不是已解决，是已知边界。**

---

## 5. 结论

**R3 通过。**

证明：

> 旧进程死掉以后，新进程仍然记得那条基线，且没有覆盖它。

**未证明**（明确边界）：

| 项 | 状态 |
|---|---|
| 并发同 key 的严格 first-wins | ❌ CAS 缺失 |
| Shell 写入基线 | ❌ 不适用 |
| rename | ❌ 未测 |
| 跨 Task 关联 | ❌ 未测 |
| Mutation Registry | ❌ 未实现 |
| Gate 根据基线缺失阻断 | ❌ 未实现 |

---

## 6. 阶段状态

| 阶段 | 状态 |
|---|---|
| Capture (G1/G2/G3) | ✅ 通过 |
| Baseline Registry | ✅ 155 测试 |
| R2 原子登记 | ⚠️ 有 CAS 限制 |
| **R3 重启恢复** | ✅ **通过** |
| Mutation Registry | ⏳ 未实现 |
| Evidence Gate | ⏳ 未集成 |
