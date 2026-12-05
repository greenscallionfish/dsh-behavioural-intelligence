# B1 — 隔离环境报告

日期：2026-12-01
证据：`D:\dsh-test-home\`

---

## 1. 为什么需要独立 DSH_HOME

Profile 审计结论：`dsh --profile <name>` 只隔离**插件与配置**，`storages/`、`sessions/` 都在 `$DSH_HOME` 根目录，多个 profile 共享。

因此真正的隔离必须更换 `DSH_HOME`，启用第二个完整实例。

---

## 2. 环境搭建

```powershell
$env:DSH_HOME = 'D:\dsh-test-home'
$env:DSH_ED_DATA_DIR = 'D:\dsh-test-home\engineering-discipline'
dsh --profile web --no-open
```

- `desktop` profile 被 Electron 独占，CLI 无法管理；改用 `web` profile（模板 `@deepseek-ai/dsh-base` + `@deepseek-ai/dsh-web-app`）
- 插件通过 `dsh plugin --profile web add D:\dsh-plugins\dsh-engineering-discipline` 安装，作为 bundle 自动启用
- 服务端口 `3080`，主环境 `7743`

---

## 3. 隔离验收（7 项）

| 检查 | 主环境 | 测试环境 | 状态 |
|---|---|---|---|
| Home 路径 | `~\.dsh` | `D:\dsh-test-home` | ✅ 完全不同 |
| Storage Domain | `~\.dsh\storages`（3 文件，未变） | `D:\dsh-test-home\storages` | ✅ 独立 |
| Profile | `desktop` | `web` | ✅ 独立 |
| Session | 主环境会话 | `session-7e07fa70-…` | ✅ 不复用 |
| 插件状态 | **disabled** | 已装且运行 | ✅ 不影响 |
| Web 端口 | 7743 | 3080 | ✅ 无冲突 |
| 数据目录 | `D:\dsh-engineering-discipline`（23 行，未变） | `D:\dsh-test-home\engineering-discipline` | ✅ 已隔离 |

**七项全部通过。**

---

## 4. 搭建过程中发现并修复的缺陷

### 4.1 `DATA_DIR` 硬编码

```js
// 修复前
const DATA_DIR = 'D:\\dsh-engineering-discipline'
```

隔离实例同样写这个目录，直接污染主环境日志。

修复：

```js
const DATA_DIR = process.env.DSH_ED_DATA_DIR ?? 'D:\\dsh-engineering-discipline'
```

默认值保持主环境行为不变；隔离实例通过环境变量重定向。

**这是第四次"真实环境暴露假数据/硬编码问题"**（前三次：Adapter 错误包装丢失 TaskError、`session.id` 的 `session-` 前缀、代理对象无条件读取 `ctx.fs`）。

### 4.2 `write` 工具不会自动创建父目录

第一次测试时 `D:\dsh-test-home\b1` 不存在，`write` 失败，但 `fs/write-intent` **仍然触发**并被 Gate 计为改动（`writeCount=1`）。

这条独立成立：**Gate 的改动检测基于意图事件，无法区分"写成功"和"写失败"**。属于 Phase 1 的既有设计，本轮不修改，但记录为已知行为。

---

## 5. 环境保留说明

测试环境保留于 `D:\dsh-test-home`（端口 3080），可用于后续回归。

**其数据与主环境完全隔离**：独立的 `storages/`、`sessions/`、`profiles/`、`engineering-discipline/`。

主环境 `~\.dsh` 与 `D:\dsh-engineering-discipline` 在 B1 全程未被写入（已验证：gate 日志行数 23 前后一致）。
