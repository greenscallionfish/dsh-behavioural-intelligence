# 语料索引完整性验证：路径存在 / 路径唯一 / 哈希匹配 / 标签一致 / 轨迹可达
param(
    [string]$Root = 'D:\dsh-codex-behavioural-intelligence'
)
$ErrorActionPreference = 'Stop'
$idxPath = Join-Path $Root 'p8\P8-R1\R1.6\corpus-index.json'
if (-not (Test-Path $idxPath)) { Write-Output '索引文件缺失'; exit 2 }
$rows = Get-Content -Raw -Encoding UTF8 $idxPath | ConvertFrom-Json

$fail = 0
$paths = @()

Write-Output '--- 逐条验证 ---'
foreach ($r in $rows) {
    $ev = Join-Path $Root ($r.events相对路径 -replace '/', '\')
    $exists = Test-Path $ev
    $hashOk = $false
    if ($exists) { $hashOk = ((Get-FileHash $ev -Algorithm SHA256).Hash.Substring(0, 16) -eq $r.eventsSHA256) }
    $paths += $r.events相对路径

    # 标签与内容一致性：BASE 样本应来自 v0.6.1 profile，FUSION/BEHAVIOR 来自对应 profile
    $tag = [System.IO.Path]::GetFileNameWithoutExtension([System.IO.Path]::GetFileNameWithoutExtension($ev))
    $rec = Join-Path $Root ($r.records相对路径 -replace '/', '\')
    $recExists = $false
    $protocol = ''
    if ($r.records相对路径) {
        $recExists = Test-Path $rec
        if ($recExists) {
            $first = Get-Content -Encoding UTF8 $rec -TotalCount 1 | Where-Object { $_.Trim() }
            if ($first) { $protocol = ([string](($first | ConvertFrom-Json).protocol)) }
        }
    }

    $labelOk = $true
    if ($r.标签 -eq 'BASE' -and $protocol -and $protocol -ne 'p8-p7v061-cli') { $labelOk = $false }
    if ($r.标签 -eq 'FUSION' -and $protocol -and $protocol -notmatch 'r15') { $labelOk = $false }
    if ($r.标签 -eq 'BEHAVIOR' -and $protocol -and $protocol -notmatch 'r14') { $labelOk = $false }

    Write-Output ("  {0,-4} {1,-9} 文件={2,-5} 哈希={3,-5} 轨迹={4,-5} 标签一致={5}" -f `
            $r.id, $r.标签, $exists, $hashOk, $(if ($r.records相对路径) { $recExists } else { 'n/a' }), $labelOk)
    if (-not $exists) { $fail++ }
    if (-not $hashOk) { $fail++ }
    if ($r.records相对路径 -and -not $recExists) { $fail++ }
    if (-not $labelOk) { $fail++ }
}

Write-Output ''
$dup = @($paths | Group-Object | Where-Object { $_.Count -gt 1 })
Write-Output ("--- 路径唯一性：重复路径数={0}（应为 0）" -f $dup.Count)
if ($dup.Count -gt 0) { $dup | ForEach-Object { Write-Output ('  重复: ' + $_.Name) }; $fail++ }

Write-Output ("--- 样本数={0}（应为 7）" -f @($rows).Count)
if (@($rows).Count -ne 7) { $fail++ }

Write-Output ''
Write-Output ("RESULT: " + $(if ($fail -eq 0) { 'PASS  语料索引完整可复现' } else { "FAIL ($fail 项)" }))
if ($fail -ne 0) { exit 1 }
