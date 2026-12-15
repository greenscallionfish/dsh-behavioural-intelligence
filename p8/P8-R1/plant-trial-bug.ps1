$trial = 'D:\p8-human-trial'
$sum = @'
export function sum(list) {
  let total = 0
  for (let i = 0; i < list.length - 1; i++) total += list[i]
  return total
}
'@
[System.IO.File]::WriteAllText((Join-Path $trial 'sum.mjs'), $sum, (New-Object System.Text.UTF8Encoding($false)))
Push-Location $trial
$out = node sum.test.mjs 2>&1 | Out-String
Pop-Location
Write-Output '=== 已植入一个 bug（i < length-1），测试应失败 ==='
$trimmed = $out.Trim()
if ($trimmed.Length -gt 400) { $trimmed = $trimmed.Substring(0, 400) }
Write-Output $trimmed
