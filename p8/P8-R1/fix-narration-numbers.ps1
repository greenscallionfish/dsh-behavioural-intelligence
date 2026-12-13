# 修正两处文档中的零旁白数字（7/12 → 实测 8/12，并补 v3 的 10/12）
$ErrorActionPreference = 'Stop'
$root = 'D:\dsh-codex-behavioural-intelligence'

$v = Join-Path $root 'p8\P8-R1\R1.4-V4-VERDICT.md'
$t = Get-Content -Raw -Encoding UTF8 $v

$old1 = '> 12 份中 7 份在首次修改前没有任何 `text` 事件——它直接调工具，做完再总结。'
$new1 = '> 12 份中 **8 份**在首次修改前没有任何 `text` 事件——它直接调工具，做完再总结（v3 无规则时为 **10/12**）。'
if (-not $t.Contains($old1)) { Write-Output 'ANCHOR1-MISS' } else { $t = $t.Replace($old1, $new1) }

$old2 = '**规则让 1 份样本明确说出了基线，其余 11 份不变。**'
$add2 = @'
**规则让 1 份样本明确说出了基线，其余 11 份不变。**

**补充实测（2026-12-13 复核）**：首次修改前零旁白的比例，v3 为 **10/12（83%）**，v4 为 **8/12（67%）**；规则把“开口”的比例从 A 组 1/6 提到 B 组 3/6，仍远低于门槛。
'@
if (-not $t.Contains($old2)) { Write-Output 'ANCHOR2-MISS' } else { $t = $t.Replace($old2, $add2.Trim()) }
[System.IO.File]::WriteAllText($v, $t, (New-Object System.Text.UTF8Encoding($false)))

$o = Join-Path $root 'p8\P8-R1\OPTIMIZATION-LIMIT.md'
$t2 = Get-Content -Raw -Encoding UTF8 $o
$old3 = '12 份 v4 轨迹中 **7 份在首次修改前没有任何旁白**。模型的行为是「先调工具 → 后写总结」。任何「先说再做」的规则都无法改变这一点。'
$new3 = '12 份 v4 轨迹中 **8 份在首次修改前没有任何旁白**（v3 为 **10/12**）。模型的行为是「先调工具 → 后写总结」。任何「先说再做」的规则都无法改变这一点；b2 规则只把 B 组开口比例从 1/6 提到 3/6，仍不足。'
if (-not $t2.Contains($old3)) { Write-Output 'ANCHOR3-MISS' } else { $t2 = $t2.Replace($old3, $new3) }
[System.IO.File]::WriteAllText($o, $t2, (New-Object System.Text.UTF8Encoding($false)))

$fail = 0
$v2 = Get-Content -Raw -Encoding UTF8 $v
$o2 = Get-Content -Raw -Encoding UTF8 $o
Write-Output '=== 修正校验 ==='
Write-Output ('  v4 文档含 8 份=' + $v2.Contains('**8 份**') + '  含 10/12=' + $v2.Contains('10/12') + '  已无「中 7 份」=' + (-not ($v2 -match '中 7 份')))
if (-not $v2.Contains('**8 份**')) { $fail++ }
if (-not $v2.Contains('10/12')) { $fail++ }
if ($v2 -match '中 7 份') { $fail++ }
Write-Output ('  极限文档含 8 份=' + $o2.Contains('8 份在首次修改前') + '  含 10/12=' + $o2.Contains('10/12'))
if (-not $o2.Contains('8 份在首次修改前')) { $fail++ }
if (-not $o2.Contains('10/12')) { $fail++ }

Write-Output ''
Write-Output ('RESULT: ' + $(if ($fail -eq 0) { 'PASS  数字已按实测修正' } else { "FAIL ($fail 项)" }))
exit $fail
