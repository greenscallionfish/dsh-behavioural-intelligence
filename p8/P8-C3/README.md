# P8-C3 隔离最小验证载体

- 日期：2026-12-05
- 授权：owner 批准建立隔离载体并验证语言注入；**不授权**修改正式 profile、不启动完整工程实验、不做正式集成
- 位置：载体源文件在 `p8/P8-C3/carrier/`，运行时安装到 `C:\Users\44762\.dsh\profiles\p8-carrier\`

## 1. 四道安全边界（逐条落点）

| # | 边界 | 如何保证 | 现状 |
|---|---|---|---|
| 1 | 不改正式 DSH Profile | 只用独立 profile `p8-carrier`；desktop 三个配置文件 mtime 未变 | 已核验 |
| 2 | 不覆盖 v0.5 / v0.6.x / v0.7.0 | 未触碰 `cf-eng-phase7/persona/` | 已核验（零写入） |
| 3 | 不改 P7 历史文件 | 同上，只读引用 | 已核验 |
| 4 | 载体独立、可销毁 | 独立 profile 目录 + 独立日志目录 `runs/`；删除目录即清除 | 已就位 |

**额外发现**：`dsh --profile desktop --dump-config` 返回
`error: profile "desktop" is managed exclusively by the Electron application`（exit 1）。
正式 profile 根本无法由 CLI 合成——这构成比 mtime 更硬的隔离证据。

## 2. 载体构成

| 文件 | 作用 |
|---|---|
| `package.json` | profile 描述，bundles = `dsh-base` + `dsh-headless` |
| `cordis.patch.yml` | **唯一实质改动**：给 `system-prompt` 行的 `personaPrefix` 注入人格文本 |
| `cordis.yml` | 空入口列表（与官方模板一致） |
| `pnpm-workspace.yaml` | 与官方模板一致 |

对照载体 `p8-carrier-base`：同结构，`personaPrefix: ''`，其余完全一致。

## 3. C3.1 已验证 / 未验证

| 项 | 结论 | 证据 |
|---|---|---|
| 载体能被 CLI 合成 | **已验证** | `--dump-config` 输出 12885 字符，含注入文本 |
| 注入文本确实进入合成配置 | **已验证** | dump 中 `system-prompt.config.personaPrefix` 完整出现 |
| 对照载体不含注入文本 | **已验证** | dump 12678 字符，匹配 `GPT 式刻板习惯` = False |
| 正式 profile 不受影响 | **已验证** | CLI 拒绝合成 desktop；配置文件 mtime 未变 |
| **注入是否改变模型输出** | **未验证** | 首次 headless 运行 150s 超时，无输出 |

## 4. 运行与销毁

```powershell
# 运行（隔离 profile，任务作为 app-arg 传入）
$env:ELECTRON_RUN_AS_NODE='1'
$env:DSH_PROFILE='p8-carrier'
$env:DSH_PROFILE_DIR='C:\Users\44762\.dsh\profiles\p8-carrier'
$env:DSH_HOME='C:\Users\44762\.dsh'
& $env:DSH_NODE_EXECUTABLE "<install>\lib\bin.js" --profile p8-carrier "任务文本"

# 销毁（只删这两个目录）
Remove-Item 'C:\Users\44762\.dsh\profiles\p8-carrier' -Recurse -Force
Remove-Item 'C:\Users\44762\.dsh\profiles\p8-carrier-base' -Recurse -Force
```

## 5. 必须分开计的三件事

| 项 | 含义 | 不能混淆成 |
|---|---|---|
| Prompt 生效 | 合成配置里有注入文本 | 模型说话变像 |
| 状态机生效 | 状态被写入、恢复 | 人格出现 |
| 工具执行 | 真实文件操作发生 | 融合成立 |

任何一项成功都不等于混合架构成功（owner 明确要求）。

## 6. 新增判据：分阶段密度

语言密度**不得只统计最终回答**，必须分五段计：操作前 / 读取后 / 修改中 / 测试与失败诊断 / 最终交付。

工具：`measure-density.ps1`（见同目录），对一份转录按阶段标记切分并统计锚点密度。
