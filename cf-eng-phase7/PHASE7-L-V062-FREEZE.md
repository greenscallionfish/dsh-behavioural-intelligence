# P7-L v0.6.2 — 冻结记录

- 日期：2026-12-05
- 状态：设计冻结；**未加载、未启动会话**
- 基准：v0.6.1（保留，不覆盖）

## 1. 文件与哈希

| 文件 | SHA-256 |
|---|---|
| `PHASE7-L-DESIGN-v0.6.2.md` | `523C93D4BE4029E9065FD9A2B00AC564D586BBF7818FFD0CD8DF5C31B20ABC88` |
| `persona/p7-l-v0.6.2.patch.yml` | `55DDBB292FD1502D77AAD1981A93E534316B7947D854147768A197D977129AFA` |
| `PHASE7-L-V062-ACCEPTANCE.md` | `D565113B7581DC317DCFB303AF11E228932B9029F7BD1B1C96247A10DA333C0F` |
| v0.6.1（参照） | `9FE44F9E1220E38F8A1BE7F7CCF9E30932957E24DBE1BCD300A4F937BEDEE0F9` |
| v0.5（不动） | `3ADC5F5EAF1A0E5CD51234F42734655281C2868E7EF586BB4FC69FD423F9839B` |

## 2. 与 v0.6.1 差异

| 项 | v0.6.1 | v0.6.2 |
|---|---|---|
| 读码 | 区分位置/根因 | **加证据边界句 + 有据时不许拒绝判断** |
| 修改 | 落盘≠验证（弱） | **一行改动也必须保留该区分** |
| 其他阶段 | 不变 | 不变 |
| D/O | 无 | 无 |

## 3. 加载（未执行）

```text
dsh web --patch ...\ed-silence.patch.yml --patch ...\persona\p7-l-v0.6.2.patch.yml --port <port>
```

## 4. 边界

- 不改 v0.5/v0.6.1；
- 不恢复 E.2；
- 不合并 v0.6.2 与 v0.5。

## 5. 复测

4 会话（读码、修改 × A/v0.6.2）；验收见 `PHASE7-L-V062-ACCEPTANCE.md`。
