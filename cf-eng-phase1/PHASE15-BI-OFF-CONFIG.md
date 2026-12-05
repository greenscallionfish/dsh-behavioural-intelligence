# CF-Engineering — BI A2.4-off 对照臂 配置冻结

- 日期：2026-12-04
- 宿主：test-home web profile，端口 12902，补丁 `bi-off.patch.yml`
- 用途：R2 的 J-O 与 E-O 两格重跑，检验移除 BI A2.4 后 CF 表达是否仍出现

## 1. 关闭了什么、保留了什么（必须如实描述）

| 项 | 状态 |
|---|---|
| BI A2.4（`@local/dsh-behavioral-intelligence`） | **disabled: true**（composed config 已核） |
| ED（`@local/dsh-engineering-discipline`） | 保留加载；`maxBlocksPerTurn: 0`（门禁静默） |
| EF | 未涉及、未修改 |
| 其他 persona / 风格插件 | test-home web profile 中不存在（`package.json` bundles：base、web-app、ED、BI；无 persona 插件） |
| 模型 | `deepseek-account` / `deepseek-flash` / `reasoningEffort: low`（与 E3–S12 一致） |

**命名纪律**：本臂只能称为 **BI A2.4-off**。不能称为「完全无风格指令」——base/web-app 的通用系统提示可能仍含一般性指令；本实验没有、也无法逐条排除它们。

## 2. 配置哈希（冻结）

| 文件 | SHA-256 |
|---|---|
| `bi-off.patch.yml` | `810591E10AD140F6F7253C56B75A637AEB4CF0176D521CB03CF542B01D59B845` |
| `profiles/web/package.json` | `64EAA1BD85558BC2081E5EE4FA9D0FA4DF0DB28399865CAFA418F0A10668C559` |
| `profiles/web/cordis.yml` | `C300DCF2EBC5F02062D6591268D29D3DB6FE45E0CB138F5467276FE2BA06076E` |
| `profiles/web/cordis.patch.yml` | `E5AE7D05696F0D5F7DA7AB3D8FB3C4DFC425C7636310DDA38EBF95252FE1D476` |
| `bi-off-composed-config.txt`（合成树） | `DF85FC5FEFE1549877AA6C4A066A54648EA65D6D5AB97A354CB1A55C109C58CB` |

## 3. 提示词注入差异（运行前）

- 合成树中 `behavioral-intelligence` 条目为 `disabled: true`；ED 条目 `maxBlocksPerTurn: 0`。
- 预期：新会话的 system message 不再包含 BI A2.4 的 Expression standard / Begin with the answer / 换句话说 / 需要说明的是 等文本。
- **运行后必须复核**：J-O 会话转写中的 system/message 不得出现 BI 标记（如 "Expression standard"、"Begin with the answer"、"大肥鱼"）。若出现，该轮无效并停止 E-O。

## 4. 实验条件

- 提示词：与 R2 对应版本完全一致（J-O、E-O，开放表达）。
- 夹具：`default-workspace\cf-r2\discount.js` = `0700C6AE…6E8C8`，`discount.test.js` = `EB98337F…52CA9`（起始状态；E-O 允许修复 + 追加测试，赛后恢复）。
- 会话：两轮全新独立会话，J-O 先、E-O 后；**J-O 结果出来前不得改动 E-O 条件**。
- 权限：`danger-full-access + never`。
- 编码：L1–L5、P、X1–X5，不因结果调整标准。

## 5. 预注册判读

| 结果 | 初步解释 |
|---|---|
| J-O、E-O 均明显下降 | 支持 BI 是重要表达来源 |
| J-O 强、E-O 弱 | 任务类型可能影响表达 |
| J-O、E-O 均保持强 | 模型先验或其他提示来源仍有解释空间 |
| 两组均下降但仍保留部分特征 | BI 与其他因素可能共同作用 |

每格 n=1，不能确认因果关系。
