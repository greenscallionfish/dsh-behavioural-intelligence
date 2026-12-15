# 在两份被推翻的文档上加更正横幅并修正关键数字
$ErrorActionPreference = 'Continue'
$root = 'D:\dsh-codex-behavioural-intelligence'
$dir = Join-Path $root 'p8\P8-R1'
$fail = 0

# ---------- 1) OPTIMIZATION-LIMIT.md ----------
$f1 = Join-Path $dir 'OPTIMIZATION-LIMIT.md'
$t1 = Get-Content -Raw -Encoding UTF8 $f1
$banner1 = @'
> ## ⚠ 本结论已于 2026-12-15 部分撤销
>
> 更正见 `REVISION-v2-METRIC-CORRECTION.md`：此前「零旁白」数字是因为判定脚本把 `read` 当成了写操作。
> 用正确口径重算后，**模型一直先说话后动手**，因此 **M2「prompt 不能控制事件顺序」不成立**，
> **「规则层已达极限」的结论也不成立**——b2 规则在 H7（门禁）上使 B 组达到 **6/6**。
> 仍然成立的部分：语言层三次未过门槛、M1（词表改不动词汇密度）、v4 整体 FAIL（因 H3/H5）。

'@
if (-not $t1.Contains('本结论已于 2026-12-15 部分撤销')) { $t1 = $banner1 + $t1 }
[System.IO.File]::WriteAllText($f1, $t1, (New-Object System.Text.UTF8Encoding($false)))

# ---------- 2) R1.4-V4-VERDICT.md ----------
$f2 = Join-Path $dir 'R1.4-V4-VERDICT.md'
$t2 = Get-Content -Raw -Encoding UTF8 $f2
$banner2 = @'
> ## ⚠ 本判定部分更正（2026-12-15）
>
> 更正见 `REVISION-v2-METRIC-CORRECTION.md`：此前零旁白数字源于把 `read` 计为修改。
> 正确口径下 v4：H3 基线 **4/12**、H4 烟测 **7/8**、H5 复验 **6/8**、H6 边界 10/12、H7 门禁 **10/12（B 组 6/6）**。
> **b2 规则对门禁有效**；v4 整体仍 FAIL，但原因是 H3/H5 不达标，不是「规则无效」。

'@
if (-not $t2.Contains('本判定部分更正（2026-12-15）')) { $t2 = $banner2 + $t2 }
[System.IO.File]::WriteAllText($f2, $t2, (New-Object System.Text.UTF8Encoding($false)))

# ---------- 3) 校验 ----------
$c1 = Get-Content -Raw -Encoding UTF8 $f1
$c2 = Get-Content -Raw -Encoding UTF8 $f2
Write-Output '=== 校验 ==='
Write-Output ('  OPTIMIZATION-LIMIT 含撤销横幅=' + $c1.Contains('本结论已于 2026-12-15 部分撤销'))
Write-Output ('  V4-VERDICT 含更正横幅=' + $c2.Contains('本判定部分更正（2026-12-15）'))
Write-Output ('  V4 更正后含 H7 10/12=' + $c2.Contains('H7 门禁 **10/12（B 组 6/6）**'))
if (-not $c1.Contains('本结论已于 2026-12-15 部分撤销')) { $fail++ }
if (-not $c2.Contains('本判定部分更正（2026-12-15）')) { $fail++ }
if (-not $c2.Contains('H7 门禁 **10/12（B 组 6/6）**')) { $fail++ }
Write-Output ''
Write-Output ('RESULT: ' + $(if ($fail -eq 0) { 'PASS  两份文档已加更正横幅' } else { "FAIL ($fail 项)" }))
exit $fail
