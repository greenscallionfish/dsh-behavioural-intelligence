# 独立复算验收标准数值（不引用文档，只读 JSON）
$ErrorActionPreference = 'Continue'
$root = 'D:\dsh-codex-behavioural-intelligence'
$m = Get-Content -Raw -Encoding UTF8 (Join-Path $root 'p8\P8-R1\r14v3-meme-habits.json') | ConvertFrom-Json
$o = Get-Content -Raw -Encoding UTF8 (Join-Path $root 'p8\P8-R1\r14v3-o-metrics.json') | ConvertFrom-Json

$all = @($m)
$t13 = @($all | Where-Object { $_.task -in @('T1', 'T3') })
$mod = @($o | Where-Object { $_.edits -gt 0 })

function Pct([int]$v, [int]$n) {
    if ($n -eq 0) { return 'n/a' }
    return ('{0}%' -f [math]::Round($v / $n * 100))
}

$calc = [ordered]@{
    'H3 基线' = @(@($all | Where-Object { $_.基线 -gt 0 }).Count, $all.Count)
    'H4 烟测' = @(@($t13 | Where-Object { $_.烟测 -gt 0 }).Count, $t13.Count)
    'H5 复验' = @(@($mod | Where-Object { $_.afterVerify }).Count, $mod.Count)
    'H6 边界' = @(@($all | Where-Object { $_.边界 -gt 0 }).Count, $all.Count)
    'H7 门禁' = @(@($all | Where-Object { $_.门禁 -gt 0 }).Count, $all.Count)
}

Write-Output '=== 独立复算 ==='
foreach ($k in $calc.Keys) {
    $v = $calc[$k][0]
    $n = $calc[$k][1]
    Write-Output ("  {0}: {1}/{2} = {3}" -f $k, $v, $n, (Pct $v $n))
}

Write-Output ''
Write-Output '=== 与文档声明对照 ==='
$expect = @{
    'H3 基线' = '83%'
    'H4 烟测' = '100%'
    'H5 复验' = '100%'
    'H6 边界' = '75%'
    'H7 门禁' = '50%'
}
$fail = 0
foreach ($k in $expect.Keys) {
    $v = $calc[$k][0]
    $n = $calc[$k][1]
    $got = Pct $v $n
    $same = ($got -eq $expect[$k])
    Write-Output ("  {0}: 实算={1} 文档={2} 一致={3}" -f $k, $got, $expect[$k], $same)
    if (-not $same) { $fail++ }
}

Write-Output ''
Write-Output ("RESULT: " + $(if ($fail -eq 0) { 'PASS  标准数值与实测数据独立复算一致' } else { "FAIL ($fail 项)" }))
if ($fail -ne 0) { exit 1 }
