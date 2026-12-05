# P8-C3.3 最小状态探针

范围（owner 批准）：只验证四件事之一二——变量注册与 Prompt 注入；state.json 作为状态来源。
不做：完整人格规则、六类表达库、正式状态机、工程工作流、正式 Profile 集成。

## 局限

1. 状态**不是** `ctx.storageDomain`，而是插件目录下的 `state.json`（C3.4 再验存储）；
2. 没有状态迁移，改状态靠外部写文件；
3. 变量名固定 `p8_state`，值由 `state` + `text` 两个字段拼成。

## 用法

改 `state.json` → 重新运行 → personaPrefix 里的 `{{p8_state}}` 变化。
