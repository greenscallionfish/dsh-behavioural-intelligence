# 发布验证（plugin-v0.2.2）

- 日期：2026-12-15
- 目的：验证**从 GitHub 克隆的发布版**在全新环境中可安装、可运行
- 结论：**PASS**

## 步骤与结果

| 步骤 | 命令/方式 | 结果 |
|---|---|---|
| 1 克隆 tag | `git clone --depth 1 --branch plugin-v0.2.2 https://github.com/greenscallionfish/dsh-GPT-behaviour` | ✅ HEAD `d834b98`，版本 `0.2.2`；`index.js`、`src/plan-first.js`、`CHANGELOG.md`、`docs/RELEASE-NOTES.md`、测试文件齐全 |
| 2 全新 profile | `p8-release-check`，`link:` 指向克隆目录，配置取 `p8/P8-R1/profiles-snapshot/p8-r18.cordis.patch.yml`（`843F37AE2AFD`） | ✅ |
| 3 dump-config | `--profile p8-release-check --dump-config` | ✅ exit 0，含 planFirst 与最终规则 |
| 4 逻辑自测 | `test-plan-first.mjs`（克隆仓内） | ✅ TEST PASS（无旁白拒绝 / 二次放行 / 读放行 / 写拒绝） |
| 5 简单对话 | `1+1 等于几？`（`release-check-chat`） | ✅ exit 0，0 工具调用，0 拦截，回答 113 字 |
| 6 写入任务 | 在临时目录创建 `note.txt`（`release-check-write`） | ✅ exit 0，**拦截 1 次**，4 工具调用（pwsh,pwsh,write,pwsh），`note.txt` 内容 `ok` |

## 清理

- 临时克隆目录、临时 scratch、临时 profile `p8-release-check` 已删除；
- 验证调用记录保留在 `p8/P8-C3/runs/c333/release-check-*.events.jsonl`。

## 仍不能宣称

- 只在本地 Windows 环境验证了一次；
- 未测试其他 DSH 版本；
- 未测试 web-app（本次用 headless）下的表现（此前 `p8-human-trial` 已用 web 界面跑过同配置，但不是发布版克隆）。
