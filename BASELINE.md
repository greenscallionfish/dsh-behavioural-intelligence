# P8 基线（正式确认）

- 确认日期：2026-12-06
- 确认人：owner
- 结论：**人格基线 = P7-L v0.6.1 原字节**；该版本经 owner 实测「最接近预期」

## 1. 人格基线（唯一可执行物）

| 项 | 值 |
|---|---|
| 文件 | `cf-eng-phase7/persona/p7-l-v0.6.1.patch.yml` |
| 大小 | 2568 B |
| SHA256 | `9FE44F9E1220…`（完整哈希见下） |
| 机制 | BI 插件 `extraDirectives`（**不是** personaPrefix） |
| 运行验证 | profile `p8-p7v061` 的 patch 与原件逐字节一致；web 臂 6455 |

实测行为（2026-12-06，单次采样）：
- `晚安。` → 45 字：以「今天讲到这儿就可以了」收束，补边界声明
- `1+1 等于几？` → 79 字：「按通常的十进制加法」+ 前提限定

## 2. 规范文档（五份，缺一不可）

| # | 文档 | 管什么 | 为什么必须在基线里 |
|---|---|---|---|
| 1 | `cf-eng-phase5/PHASE5-B-ENGINEERING-PERSONA-MAPPING-v0.1.md` | 七阶段工程工作流 × 九项日常模式 + 护栏 | 「工作方式」的映射表；缺它只剩语言 |
| 2 | `docs/ENGINEERING-FINGERPRINT-v1.0.md` | EF 规范：基线 / 烟测 / 探针 / 门禁 / 哈希 / 证据 | 梗图 S002 的落地规范；**说没做 = 表演** |
| 3 | `cf-eng-phase7/PHASE7-C0-PERSONA-SPEC-v0.4.md` | 语言侧规格 T1/T2/T3 + L6 否决 + D/O/C | 语言验收的判据 |
| 4 | `persona-migration/R1.1/engineering-workflow.md` | WF-01～WF-08 流程条目 | 明确「流程不是人格表达」，防止误判 |
| 5 | `docs/BEHAVIORAL-PROTOCOL-v2.md` + `docs/BEHAVIORAL-SCORE-CONTRACT.md` | A/B/C/D 判定 + 两层评分 | **「措辞改善但工作方式没变」= A 类，不算通过** |

## 3. 环境与证据

| 项 | 文件 |
|---|---|
| 实例登记 | `p8/P8-C3/INSTANCE-REGISTRY.md` |
| 文档索引（372 份） | `p8/P8-C3/BASELINE-DOC-INDEX.md` |
| 基线采样证据 | `p8/P8-C3/runs/p7v061-clean/*.txt` |
| 版本横向对比 | `p8/P8-C3/P7-BASELINE-COMPARISON.md` |

## 4. 禁止事项（写进基线，防止再次跑偏）

1. **不得**把「更长/更啰嗦」当作唯一成功标准——v0.6.1 是 owner 实测最接近预期的版本，长度不是它的强项；
2. **不得**在没有字节级校验的情况下宣称某 profile 跑的是某版本（2026-12-06 已发生一次：profile patch 被追加了额外插件行，哈希不符）；
3. **不得**在只验证语言的情况下宣布人格验收通过（属 A 类结果）；
4. **不得**忽略「说了没做」——EF-1 明确：术语必须对应真实动作。

## 5. 变更流程

1. 改动前：提交当前状态（git）；
2. 一次只改一个变量；
3. 改后：字节级哈希校验 + 行为采样；
4. 达标才更新本文件。

## 6. 版本血缘（供追溯）

```
gpt-persona.patch.yml (v0.3/0.4/0.5)  →  P7-L v0.6 → v0.6.1(基线) → v0.6.2 → v0.6.3 → v0.6.4
                                                         └→ P7-G v0.7.0
BI 插件变体：expression-a24（A2.4，过度限定） + adaptive.js（收敛刹车，可关）
```

## 7. 环境约束（2026-12-06 实测）

| 约束 | 现象 | 应对 |
|---|---|---|
| **`tools\` 下的 .ps1 无法直接执行** | `& .\tools\x.ps1` 报「未对文件进行数字签名 / UnauthorizedAccess」；同一份脚本放到 `p8\P8-C3\` 可正常运行 | 脚本不放在 `tools\`；统一用 `powershell -NoProfile -ExecutionPolicy Bypass -File <路径>` 调用 |
| 仓库根定位 | 脚本用 `Split-Path -Parent $PSScriptRoot` 在移动后会算错根目录（表现为「基线 patch 缺失」exit=3） | 脚本必须**向上查找 `.git`** 定位根目录 |
| 执行策略 | `CurrentUser = RemoteSigned`，但上述拦截发生在未签名脚本上，成因未查明 | 一律 Bypass 调用，不依赖策略推理 |
| 运行日志 | web 实例持续写 `p8/P8-C3/runs/env/*.log*`，会让工作区长期变脏 | 已在 `.gitignore` 排除 |

## 8. 提交与推送

- 本地仓库已建立：`main` 分支，基线提交 `c0df8be`；
- 推送脚本：`p8/P8-C3/push-baseline.ps1`（内置四道前置检查：工作区干净 / 基线存在 / 哈希 = 9FE44F9E1220 / 推后核对远端 HEAD）；
- 调用方式：
  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File .\p8\P8-C3\push-baseline.ps1 -Remote "<repo-url>"
  ```
- 远端仓库：**尚未连接**。`github.com/greenscallionfish/dsh-codex-experience` 是插件产品仓库（192 文件，无本实验内容），强推会毁掉它，已排除。
## 9. 最终采用（2026-12-15）

- 最终产品：`p8-r18`（`843F37AE2AFD`）= `p8-persona-v1`（`D2CDC4A39B54`）+ b3 基线规则 + plan-first 插件
- 语言层：R1.5 FUSION，owner 体验确认达到预期
- 行为层：H7 门禁 100%、H3 写前基线 75%（7 项中 6 项达标）
- 收尾文档：`p8/P8-R1/PROJECT-CLOSEOUT-2026-12-15.md`
- 回退：使用 `p8-persona-v1`（`D2CDC4A39B54`），原配置未改动