# R0 语料库自洽性检查
# 用法: pwsh -NoProfile -File .\check-corpus.ps1
# 退出码: 0 = 全部通过; 1 = 存在失败项
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$samplesDir = Join-Path $root 'R0\samples'
$sourcesDir = Join-Path $root 'R0\sources'
$indexPath = Join-Path $root 'R0\CORPUS-INDEX.md'

$failures = New-Object System.Collections.Generic.List[string]

function Read-FrontMatter {
    param([string]$Path)
    $map = @{}
    $inBlock = $false
    foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $Path)) {
        if (-not $inBlock) {
            if ($ln -match '^\s*```ya?ml\s*$') { $inBlock = $true }
            continue
        }
        if ($ln -match '^\s*```\s*$') { break }
        if ($ln -match '^([A-Za-z0-9_]+):\s*(.*)$') { $map[$matches[1]] = $matches[2].Trim() }
    }
    return $map
}

$files = Get-ChildItem -LiteralPath $samplesDir -Filter *.md | Sort-Object Name
if ($files.Count -eq 0) { $failures.Add("samples 目录为空: $samplesDir") }

$records = @()
$seenIds = @{}
$counts = @{ L1 = 0; L2 = 0; L3 = 0 }

foreach ($f in $files) {
    $fm = Read-FrontMatter -Path $f.FullName
    $id = $fm['id']

    if (-not $id) { $failures.Add("$($f.Name): 缺少 id"); continue }
    if ($id -notmatch '^S\d{3}$') { $failures.Add("$($f.Name): id 格式非法 '$id'") }
    if ($seenIds.ContainsKey($id)) { $failures.Add("$($f.Name): id 重复 $id") } else { $seenIds[$id] = $f.Name }

    $type = $fm['type']
    if ($type -notin @('L1', 'L2', 'L3')) { $failures.Add("$id`: type 非法 '$type'") } else { $counts[$type]++ }

    $fidelity = $fm['fidelity']
    if ($fidelity -notin @('high', 'medium', 'low')) { $failures.Add("$id`: fidelity 非法 '$fidelity'") }

    $status = $fm['status']
    if ($status -notin @('active', 'retired')) { $failures.Add("$id`: status 非法 '$status'") }

    # raw_file / sha256 配对校验
    $rawFile = $fm['raw_file']
    $sha = $fm['sha256']
    if ($rawFile -and $rawFile -ne 'null') {
        $p = Join-Path $root ('R0\' + ($rawFile -replace '/', '\'))
        if (-not (Test-Path -LiteralPath $p)) {
            $failures.Add("$id`: raw_file 不存在 $rawFile")
        }
        elseif (-not $sha -or $sha -eq 'null') {
            $failures.Add("$id`: 有 raw_file 却未记录 sha256")
        }
        else {
            $actual = (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash
            if ($actual -ne $sha.ToUpper()) { $failures.Add("$id`: sha256 不匹配 $rawFile (记录 $sha / 实际 $actual)") }
        }
    }
    else {
        if ($sha -and $sha -ne 'null') { $failures.Add("$id`: 无 raw_file 却记录了 sha256") }
    }

    $records += [pscustomobject]@{ id = $id; type = $type; fidelity = $fidelity; status = $status; file = $f.Name }
}

# 索引与样本双向对齐
if (-not (Test-Path -LiteralPath $indexPath)) {
    $failures.Add("索引文件缺失: $indexPath")
}
else {
    $indexText = Get-Content -Raw -Encoding UTF8 -LiteralPath $indexPath
    $indexIds = [regex]::Matches($indexText, '\|\s*(S\d{3})\s*\|') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
    foreach ($r in $records) { if ($indexIds -notcontains $r.id) { $failures.Add("$($r.id): 未登记进 CORPUS-INDEX.md") } }
    foreach ($iid in $indexIds) { if (-not $seenIds.ContainsKey($iid)) { $failures.Add("$iid`: 索引有、samples 无对应文件") } }
}

# 图像存档目录不得有空壳
foreach ($img in (Get-ChildItem -LiteralPath $sourcesDir -File)) {
    if ($img.Length -eq 0) { $failures.Add("空文件: $($img.Name)") }
}

Write-Output '--- 样本 ---'
$records | Format-Table -AutoSize | Out-String -Width 120 | Write-Output
Write-Output ("统计: 样本 {0} 条 | L1={1} L2={2} L3={3} | 索引对齐 {4} 条" -f $records.Count, $counts.L1, $counts.L2, $counts.L3, $seenIds.Count)

if ($failures.Count -gt 0) {
    Write-Output '--- 失败项 ---'
    $failures | ForEach-Object { Write-Output "FAIL $_" }
    Write-Output ("RESULT: FAIL ({0} 项)" -f $failures.Count)
    exit 1
}
Write-Output 'RESULT: PASS'
exit 0
