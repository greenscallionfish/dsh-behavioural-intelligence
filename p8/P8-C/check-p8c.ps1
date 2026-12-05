# P8-C 架构层一致性检查（C1 + C2 + C3）
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$c1 = Join-Path $here 'C1-EXEMPTION-REGISTER.md'
$c2 = Join-Path $here 'C2-PERSONA-ARCHITECTURE.md'
$c3 = Join-Path $here 'C3-FEATURE-TRACEABILITY.md'
$map = Join-Path (Split-Path -Parent $here) 'P8-A\P8-GPT-STEREOTYPE-MAP-v0.2.md'

$fail = New-Object System.Collections.Generic.List[string]

# C1：三条豁免，各含人格/权限判据
$t1 = Get-Content -Raw -Encoding UTF8 -LiteralPath $c1
foreach ($id in @('C-03','C-06','L-34')) { if ($t1 -notmatch [regex]::Escape($id)) { $fail.Add("C1 缺豁免条目 $id") } }
if ($t1 -notmatch '人格层面' -or $t1 -notmatch '权限层面') { $fail.Add('C1 缺少人格/权限分离表述') }
Write-Output ("C1 豁免条目 3/3 存在，人格-权限分离：{0}" -f ($t1 -match '人格层面' -and $t1 -match '权限层面'))

# C2：五层齐全
$t2 = Get-Content -Raw -Encoding UTF8 -LiteralPath $c2
$layers = @('L1','L2','L3','L4','L5')
foreach ($l in $layers) { if ($t2 -notmatch "$l ") { $fail.Add("C2 缺层 $l") } }
if ($t2 -notmatch 'Behavior–Language Coupling') { $fail.Add('C2 缺 Behavior–Language Coupling') }
Write-Output ("C2 五层：{0}/5" -f (@($layers | Where-Object { $t2 -match "$_ " }).Count))

# C3：49 条，层级合法，证据等级合法，且与 v0.2 特征 id 集合一致
$rows = @(Get-Content -Encoding UTF8 -LiteralPath $c3 | Where-Object { $_ -match '^\|\s*[LC]-\d{2}\s*\|' })
$ids = @{}; $lvl = @{}; $lyr = @{}
foreach ($r in $rows) {
    $c = @($r.Trim().Trim('|').Split('|') | ForEach-Object { $_.Trim() })
    $id = $c[0]
    if ($ids.ContainsKey($id)) { $fail.Add("C3 重复 $id") }
    $ids[$id] = 1
    if ($c[1] -notin @('L1','L2','L3','L4','L5')) { $fail.Add("$id 层级非法 '$($c[1])'") }
    if ($c[2] -notin @('梗图级','历史实验级','真实语料级','推断级')) { $fail.Add("$id 证据等级非法 '$($c[2])'") }
    if (-not $lyr.ContainsKey($c[1])) { $lyr[$c[1]] = 0 }; $lyr[$c[1]]++
    if (-not $lvl.ContainsKey($c[2])) { $lvl[$c[2]] = 0 }; $lvl[$c[2]]++
}
Write-Output ("C3 条目 = {0}（应 49）" -f $rows.Count)
if ($rows.Count -ne 49) { $fail.Add("C3 条目数 $($rows.Count) ≠ 49") }

# 与 v0.2 特征集合一致
$mapIds = @{}
foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $map)) {
    if ($ln -match '^\|\s*([LC]-\d{2})\s*\|') { $mapIds[$matches[1]] = 1 }
}
$missing = @($mapIds.Keys | Where-Object { -not $ids.ContainsKey($_) })
$extra = @($ids.Keys | Where-Object { -not $mapIds.ContainsKey($_) })
Write-Output ("与 v0.2 对齐：缺 {0} 多 {1}（v0.2 共 {2}）" -f $missing.Count, $extra.Count, $mapIds.Count)
if ($missing.Count) { $fail.Add("C3 缺: $($missing -join ',')") }
if ($extra.Count) { $fail.Add("C3 多: $($extra -join ',')") }

# 汇总数字对账
Write-Output ("层级分布: {0}" -f (($layers | ForEach-Object { "$_=$($lyr[$_])" }) -join ' '))
Write-Output ("证据分布: {0}" -f (($lvl.Keys | Sort-Object | ForEach-Object { "$_=$($lvl[$_])" }) -join ' '))
if ($lvl['真实语料级']) { $fail.Add('声称存在真实语料级证据，但仓库中真实 GPT 语料为 0') }
$t3 = Get-Content -Raw -Encoding UTF8 -LiteralPath $c3
foreach ($pair in @(@('梗图级',41),@('历史实验级',4),@('推断级',4))) {
    $k = $pair[0]; $v = $pair[1]
    if ($lvl[$k] -ne $v) { $fail.Add("$k 实算 $($lvl[$k]) ≠ 声明 $v") }
    if ($t3 -notmatch "\|\s*$k\s*\|\s*$v\s*\|") { $fail.Add("C3 汇总表未写 $k=$v") }
}

if ($fail.Count -gt 0) {
    Write-Output '--- 失败项 ---'
    foreach ($x in $fail) { Write-Output "FAIL $x" }
    Write-Output ("RESULT: FAIL ({0} 项)" -f $fail.Count)
    exit 1
}
Write-Output 'RESULT: PASS'
exit 0
