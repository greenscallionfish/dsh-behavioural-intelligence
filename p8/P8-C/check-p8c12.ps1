# P8-C1/C2 集成与注入机制一致性检查
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$c1 = Join-Path $here 'C1-EXISTING-ASSETS-INTEGRATION.md'
$c2 = Join-Path $here 'C2-INJECTION-MECHANISM.md'
$g  = Join-Path $here 'CORPUS-PLAN-G.md'
$fail = New-Object System.Collections.Generic.List[string]

$t1 = Get-Content -Raw -Encoding UTF8 -LiteralPath $c1
$t2 = Get-Content -Raw -Encoding UTF8 -LiteralPath $c2
$tg = Get-Content -Raw -Encoding UTF8 -LiteralPath $g

# 1. C1：基线条目数与引用文件可解析
$rows = @(Get-Content -Encoding UTF8 -LiteralPath $c1 | Where-Object { $_ -match '^\|\s*\d+\s*\|' })
Write-Output ("C1 基线条目 = {0}" -f $rows.Count)
if ($rows.Count -lt 8) { $fail.Add("基线条目 $($rows.Count) < 8") }

$cited = @()
foreach ($ln in $rows) {
    $cells = @($ln.Trim().Trim('|').Split('|') | ForEach-Object { $_.Trim() })
    if ($cells.Count -ge 3) { $cited += $cells[2] }
}
$files = @([regex]::Matches(($cited -join ' '), '`([^`]+\.md)`') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
$missing = @()
foreach ($f in $files) {
    $cand = @(
        (Join-Path $here $f),
        (Join-Path (Split-Path -Parent $here) $f),
        (Join-Path (Split-Path -Parent (Split-Path -Parent $here)) $f)
    )
    if ($f.Contains('*')) {
        if (-not ($cand | Where-Object { @(Get-Item -Path $_ -ErrorAction SilentlyContinue).Count -gt 0 })) { $missing += $f }
    }
    elseif (-not ($cand | Where-Object { Test-Path -LiteralPath $_ })) { $missing += $f }
}
Write-Output ("C1 引用文件 = {0}，不可解析 = {1}" -f $files.Count, $missing.Count)
foreach ($m in $missing) { $fail.Add("C1 引用不可解析: $m") }

# 2. C2：四通道 / 三轴 / 三陷阱 / 节点
foreach ($k in @('CH-1','CH-2','CH-3','CH-4')) { if ($t2 -notmatch $k) { $fail.Add("C2 缺通道 $k") } }
foreach ($k in @('密度 D','自然度 N','辨识度 R')) { if ($t2 -notmatch [regex]::Escape($k)) { $fail.Add("C2 缺目标轴 $k") } }
foreach ($k in @('T1','T2','T3')) { if ($t2 -notmatch $k) { $fail.Add("C2 缺陷阱 $k") } }
foreach ($k in @('N1','N4','N5','N6')) { if ($t2 -notmatch $k) { $fail.Add("C2 缺工程节点 $k") } }
if ($t2 -notmatch 'DEGRADED') { $fail.Add('C2 缺退化标记 DEGRADED') }
if ($t2 -notmatch '声明—兑现') { $fail.Add('C2 缺声明—兑现契约引用') }
Write-Output 'C2：四通道 / 三轴 / 三陷阱 / 节点 / DEGRADED / 声明—兑现 —— 已核对'

# 3. 语料计划已降级
if ($tg -notmatch '后续补充证据' -or $tg -notmatch '不阻塞') { $fail.Add('G 计划未降级为补充证据') }
Write-Output 'G 计划：已标注「后续补充证据 / 不阻塞」'

# 4. 未创建 patch
$patch = @(Get-ChildItem (Split-Path -Parent $here) -Recurse -Include *.patch.yml, *.patch.yaml -File -ErrorAction SilentlyContinue)
Write-Output ("P8 内 patch = {0}" -f $patch.Count)
if ($patch.Count -ne 0) { $fail.Add('存在 patch 文件') }

if ($fail.Count -gt 0) {
    Write-Output '--- 失败项 ---'
    foreach ($x in $fail) { Write-Output "FAIL $x" }
    Write-Output ("RESULT: FAIL ({0} 项)" -f $fail.Count)
    exit 1
}
Write-Output 'RESULT: PASS'
exit 0
