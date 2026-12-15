# 在 R1.7-V 判定文档补「逐题不均匀」限制
$ErrorActionPreference = 'Continue'
$root = 'D:\dsh-codex-behavioural-intelligence'
$p = Join-Path $root 'p8\P8-R1\R1.7-V-VERDICT.md'
$t = Get-Content -Raw -Encoding UTF8 $p
$fail = 0

$add = @'

## 6. 逐题不均匀（2026-12-15 补充）

分题型看，提升在两类题都存在：

| 题型 | A 密度 | B 密度 | 变化 |
|---|---|---|---|
| 短题（6 道） | 5.38 | 8.85 | +65% |
| 长题（E1/E2） | 2.05 | 3.13 | +53% |

但**逐题不均匀**：4 题升、2 题持平、2 题降。

| 题 | A 命中 | B 命中 | |
|---|---|---|---|
| D1 晚安 | 1 | 1 | 持平 |
| D2 跑步 | 1 | 2 | ↑ |
| M1 1+1 | 1 | 1 | 持平 |
| **M2 0.1+0.2** | **3** | **2** | **↓** |
| **K1 手机发烫** | **5** | **4** | **↓** |
| **K2 幂等性** | 1 | **8** | **↑** |
| E1 诊断 | 2 | **7** | **↑** |
| E2 代码 | 6 | **8** | **↑** |

**限制陈述**：
- 「规则提高平均密度」成立（总命中 20→33）；
- 「规则让每份回答都更刻板」**证据不足**（有 2 题反而降）。
'@
if (-not $t.Contains('逐题不均匀（2026-12-15 补充）')) { $t = $t.TrimEnd() + $add }
[System.IO.File]::WriteAllText($p, $t, (New-Object System.Text.UTF8Encoding($false)))

$c = Get-Content -Raw -Encoding UTF8 $p
Write-Output '=== 校验 ==='
Write-Output ('  含逐题限制=' + $c.Contains('逐题不均匀（2026-12-15 补充）'))
Write-Output ('  含 4 题升表述=' + $c.Contains('4 题升、2 题持平、2 题降'))
if (-not $c.Contains('逐题不均匀（2026-12-15 补充）')) { $fail++ }
if (-not $c.Contains('4 题升、2 题持平、2 题降')) { $fail++ }
Write-Output ''
Write-Output ('RESULT: ' + $(if ($fail -eq 0) { 'PASS  限制已写入判定' } else { "FAIL ($fail 项)" }))
exit $fail
