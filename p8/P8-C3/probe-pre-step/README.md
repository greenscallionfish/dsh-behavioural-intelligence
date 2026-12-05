# P8-C3.3.5 只读探针

职责：证明 `agent/pre-step` 在运行时能拿到当前请求上下文。

禁止：改状态、写 storageDomain、改 Prompt、判定 brief/normal/verbose、影响流程、动正式 profile。

隐私：不记录消息正文，只记结构（角色、字段名、长度）与哨兵串布尔值。
