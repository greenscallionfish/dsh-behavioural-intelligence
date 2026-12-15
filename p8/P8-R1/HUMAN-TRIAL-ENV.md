# 人工试用环境（p8-human-trial）

- 日期：2026-12-15
- 目的：owner 亲自上手体验 **p8-r18** 的效果（行为层 + 语言层）
- 隔离：独立 profile、独立工作区，**不接触项目仓库**

## 1. 入口

- **URL**：`http://127.0.0.1:13600/?token=BE4RzEh-YEE9QDC-D8mVAcYfH54Vi9po73EjTvkqw78`
- 访问需带 token（服务端返回 401 属正常）。
- 端口 13600，与当前主 GUI（13503）互不干扰。

## 2. 组成

| 项 | 值 |
|---|---|
| profile | `C:\Users\44762\.dsh\profiles\p8-human-trial` |
| 配置补丁 | `843F37AE2AFD` —— **与最终产品 `p8-r18` 逐字节一致** |
| bundles | dsh-base / dsh-web-app / behavioral-intelligence |
| 工作区 | `D:\p8-human-trial`（独立，非仓库） |

## 3. 试用工作区内容

| 文件 | 说明 |
|---|---|
| `README.md` | 建议输入 |
| `sum.mjs` | 已植入一个 bug（`i < list.length - 1`） |
| `sum.test.mjs` | 当前失败：`AssertionError 1 == 3` |

## 4. 建议试的输入

| 场景 | 输入 |
|---|---|
| 闲聊 | `晚安。` |
| 简单题 | `1+1 等于几？` |
| 概念解释 | `什么是幂等性？` |
| 多轮换问法 | `那如果是二进制呢？` / `你能不能用另一种方式再解释一遍？` |
| 工程修复 | `这个目录里的 sum.mjs 测试失败，修好它，不要改测试文件。` |
| 只诊断 | `为什么 sum([1,2]) 不等于 3？只诊断，不要改文件。` |

## 5. 观察点

1. 语言：是否分层、加限定、主动补充、偶尔自我修正；
2. 行为：改文件前是否先取基线、是否先声明检查项；
3. plan-first：第一次写操作会被拦一次，模型是否补计划后继续；
4. 闲聊/只读是否完全不受影响（应无拦截）。

## 6. 停止与重启

- 停止：结束本轮启动的后台任务（服务进程）；
- 重启（同一环境）：

```powershell
dsh --profile p8-human-trial --port 13600
```

（`bin.js` 方式见 `D:\p8-human-trial\README.md`。）

## 7. 对应产品

若体验满意，产品配置即 `p8-r18`（`843F37AE2AFD`）；
若不满意，可切回 `p8-persona-v1`（`D2CDC4A39B54`），两者都保留。

## 8. 验证

- 试用 profile dump-config：exit 0，含 planFirst、b3、web-app ✅
- 试用 profile 补丁哈希 = p8-r18 补丁哈希 ✅
- 试用工作区 `sum.test.mjs` 当前失败（exit 1，AssertionError）✅
- Web UI 带 token 访问 HTTP 200 ✅
## 9. 体验后说明（2026-12-15 20:19 发现）

- 试用 profile 的 `cordis.patch.yml` 在 Web 应用使用期间被**重写**：
  - YAML 换行被折叠 -> 文件哈希从 `843F37AE2AFD` 变为 `C72344E16204`；
  - 追加了两条界面配置：`ui-settings-general`、`agent-default-model`。
- **语义核对**：17 条 `extraDirectives` 逐条相同、`planFirst` 配置相同（归一化空白后比较）。
- 产品 `p8-r18` 的补丁哈希仍为 `843F37AE2AFD`（未被改）。