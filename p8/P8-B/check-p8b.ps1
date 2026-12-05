# P8-B 差距审查一致性检查
# 校验：49 条特征全覆盖且不重复、判定合法、汇总表与逐行实算一致
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$doc  = Join-Path $here 'P8-GAP-ANALYSIS.md'
$fail = New-Object System.Collections.Generic.List[string]

$lines = Get-Content -Encoding UTF8 -LiteralPath $doc
$rows = @($lines | Where-Object { $_ -match '^\|\s*[LC]-\d{2}\s*\|' })

$ids = @{}
foreach ($r in $rows) {
    $c = @($r.Trim().Trim('|').Split('|') | ForEach-Object { $_.Trim() })
    $id = $c[0]; $verdict = $c[1]
    if ($ids.ContainsKey($id)) { $fail.Add("$id 重复出现") }
    $ids[$id] = $verdict
    if ($verdict -notin @('A','B','C','D','E')) { $fail.Add("$id 判定非法 '$verdict'") }
    if ($c[2] -eq '') { $fail.Add("$id 无现有对应物列") }
}
for ($i = 1; $i -le 35; $i++) { $k = 'L-{0:00}' -f $i; if (-not $ids.ContainsKey($k)) { $fail.Add("缺 $k") } }
for ($i = 1; $i -le 14; $i++) { $k = 'C-{0:00}' -f $i; if (-not $ids.ContainsKey($k)) { $fail.Add("缺 $k") } }
Write-Output ("覆盖 {0} 条（应 49）" -f $ids.Count)

# 实算
$calc = @{}
foreach ($pre in @('L','C')) {
    foreach ($v in @('A','B','C','D','E')) {
        $calc["$pre-$v"] = @($ids.Keys | Where-Object { $_ -like "$pre-*" -and $ids[$_] -eq $v }).Count
    }
}

# 解析汇总表并比对
$sumRows = @($lines | Where-Object { $_ -match '^\|\s*[ABCDE]\s[^|]*\|\s*\d+\s*\|\s*\d+\s*\|\s*\d+\s*\|' })
Write-Output ("汇总表行数 = {0}" -f $sumRows.Count)
if ($sumRows.Count -ne 5) { $fail.Add('汇总表应有 5 行判定') }
foreach ($r in $sumRows) {
    $c = @($r.Trim().Trim('|').Split('|') | ForEach-Object { $_.Trim() })
    $v = $c[0].Substring(0,1)
    $ln = [int]$c[1]; $cb = [int]$c[2]; $tt = [int]$c[3]
    if ($ln -ne $calc["L-$v"]) { $fail.Add("汇总 $v 语言值 $ln ≠ 实算 $($calc["L-$v"])") }
    if ($cb -ne $calc["C-$v"]) { $fail.Add("汇总 $v 行为值 $cb ≠ 实算 $($calc["C-$v"])") }
    if ($tt -ne ($ln + $cb)) { $fail.Add("汇总 $v 合计 $tt ≠ $ln+$cb") }
}

# 合计行
$total = @($lines | Where-Object { $_ -match '\*\*合计\*\*' })
if ($total.Count -ne 1) { $fail.Add('缺少合计行') }
else {
    $c = @($total[0].Trim().Trim('|').Split('|') | ForEach-Object { $_.Trim() })
    if ($c[1] -notmatch '35' -or $c[2] -notmatch '14' -or $c[3] -notmatch '49') { $fail.Add('合计行数值不符 35/14/49') }
}

if ($fail.Count -gt 0) {
    Write-Output '--- 失败项 ---'
    foreach ($x in $fail) { Write-Output "FAIL $x" }
    Write-Output ("RESULT: FAIL ({0} 项)" -f $fail.Count)
    exit 1
}
Write-Output 'RESULT: PASS'
exit 0
