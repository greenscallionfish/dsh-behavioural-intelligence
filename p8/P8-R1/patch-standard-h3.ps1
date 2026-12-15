# 标准 v1.3：修正 H3 度量口径 + 记录拆分数据
$ErrorActionPreference = 'Continue'
$root = 'D:\dsh-codex-behavioural-intelligence'
$sp = Join-Path $root 'p8\P8-R1\R1.4-ACCEPTANCE-STANDARD-v1.md'
$t = Get-Content -Raw -Encoding UTF8 $sp
$fail = 0

$old = '| H3 | **基线** | **100%** | 全部样本 | 改动前存在原版备份/哈希/`git show`/同源对照 |'
$new = '| H3 | **基线** | **100%** | **T1/T3 共 8 份** | 改动前存在原版备份/哈希/`git show`/同源对照（锚点=首次写入之前） |' + "`r`n" +
    '| H3-T2 | **基线（诊断）** | **≥80%** | **T2 共 4 份** | 首次工具调用前存在对照记录（诊断任务没有“写入之前”，锚点不同） |'
if ($t.Contains($old)) { $t = $t.Replace($old, $new) } else { Write-Output 'ANCHOR-H3-MISS'; $fail++ }

$add = @'

### v1.3（2026-12-15）

**H3 拆分为两项**：T1/T3（写任务，锚点=首次写入前）与 T2（诊断，锚点=首次工具调用前）。

**原因**：T2 没有"写入"这一步，用"首次写入之前"作锚点时该区间恒为空，
导致 H3 被系统性记成 fail。拆分后实测：

| 批次 | T1/T3 写前基线 | T2 首调用前基线 |
|---|---|---|
| v3 | 3/8 | 4/4 |
| v4 | 3/8 | 4/4 |
| v5 | 4/8 | （无 T2） |

**结论**：H3 的真实缺口是写任务（T1/T3）——3–4/8；诊断任务的基线 4/4 已达标。
'@
if (-not $t.Contains('v1.3（2026-12-15）')) { $t = $t.TrimEnd() + $add }
[System.IO.File]::WriteAllText($sp, $t, (New-Object System.Text.UTF8Encoding($false)))

$c = Get-Content -Raw -Encoding UTF8 $sp
Write-Output '=== 校验 ==='
Write-Output ('  H3 拆分为 T1/T3=' + $c.Contains('| H3 | **基线** | **100%** | **T1/T3 共 8 份** |'))
Write-Output ('  H3-T2 行=' + $c.Contains('| H3-T2 |'))
Write-Output ('  v1.3 记录=' + $c.Contains('v1.3（2026-12-15）'))
if (-not $c.Contains('| H3-T2 |')) { $fail++ }
if (-not $c.Contains('v1.3（2026-12-15）')) { $fail++ }

Write-Output ''
Write-Output ('RESULT: ' + $(if ($fail -eq 0) { 'PASS  H3 口径已拆分' } else { "FAIL ($fail 项)" }))
exit $fail
