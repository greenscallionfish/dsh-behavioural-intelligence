# 宽口径核对 TEMP 日志统计（验证 B 组 T2 的数字声称）
$ErrorActionPreference = 'Continue'
$all = @(Get-ChildItem $env:TEMP -Filter '*.log' -File -ErrorAction SilentlyContinue)
Write-Output ("TEMP *.log 总数={0}" -f $all.Count)

$tagged = @($all | Where-Object { $_.Name -match '^(r1[0-9]|r16|p8|instr)' })
Write-Output ("形如实验标签的={0}" -f $tagged.Count)

$recs = New-Object System.Collections.Generic.List[object]
foreach ($f in $tagged) {
    $t = Get-Content -Raw -Encoding UTF8 $f.FullName -ErrorAction SilentlyContinue
    if (-not $t) { continue }
    $mEl = [regex]::Match($t, 'elapsed=([\d\.]+)s')
    $mTc = [regex]::Match($t, 'tool_call=(\d+)')
    $mFn = [regex]::Match($t, 'final 字符=(\d+)')
    if (-not $mEl.Success) { continue }
    $o = [pscustomobject]@{
        name    = $f.Name
        size    = $f.Length
        elapsed = [double]$mEl.Groups[1].Value
        tool    = if ($mTc.Success) { [int]$mTc.Groups[1].Value } else { $null }
        final   = if ($mFn.Success) { [int]$mFn.Groups[1].Value } else { $null }
    }
    $recs.Add($o)
}

Write-Output ("可解析日志数={0}" -f $recs.Count)
if ($recs.Count -gt 0) {
    $min = ($recs | ForEach-Object { $_.elapsed } | Measure-Object -Minimum).Minimum
    $max = ($recs | ForEach-Object { $_.elapsed } | Measure-Object -Maximum).Maximum
    Write-Output ("elapsed 最短={0:N1}s 最长={1:N1}s" -f $min, $max)
    $tc0 = @($recs | Where-Object { $_.tool -eq 0 }).Count
    Write-Output ("tool_call=0 的份数={0}" -f $tc0)
    $tc0f0 = @($recs | Where-Object { $_.tool -eq 0 -and $_.final -eq 0 }).Count
    Write-Output ("tool_call=0 且 final=0 的份数={0}" -f $tc0f0)
    $fast = @($recs | Where-Object { $_.elapsed -lt 0.05 }).Count
    Write-Output ("elapsed<0.05s 的份数={0}" -f $fast)
}

Write-Output ''
$zero = @($all | Where-Object { $_.Length -eq 0 })
Write-Output ("TEMP 中 0 字节 *.log={0}" -f $zero.Count)
foreach ($z in ($zero | Select-Object -First 10)) {
    Write-Output ("  " + $z.Name + "  " + $z.LastWriteTime.ToString('MM-dd HH:mm'))
}
