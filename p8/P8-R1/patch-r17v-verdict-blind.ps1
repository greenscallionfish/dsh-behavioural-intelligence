# 给 R1.7-V 判定文档补盲审横幅并提交
$ErrorActionPreference = 'Continue'
$root = 'D:\dsh-codex-behavioural-intelligence'
$vp = Join-Path $root 'p8\P8-R1\R1.7-V-VERDICT.md'
$vt = Get-Content -Raw -Encoding UTF8 $vp

$banner = @'
> **补评（2026-12-15）**：盲审五维完成 —— 刻板词汇 +0.64、**人格辨识度 +0.18（<0.20）**、过度解释 −0.09、多问场景 0.00。**按旧口径不足以采用**；详见 `R1.7-V-BLIND-REVIEW.md`。产品保持 `p8-persona-v1`（`D2CDC4A39B54`），本候选不并入。

'@
if (-not $vt.Contains('补评（2026-12-15）')) { $vt = $banner + $vt }
[System.IO.File]::WriteAllText($vp, $vt, (New-Object System.Text.UTF8Encoding($false)))
Write-Output ('判定文档已补盲审横幅=' + ((Get-Content -Raw -Encoding UTF8 $vp).Contains('补评（2026-12-15）')))
Write-Output ('盲审文档存在=' + (Test-Path (Join-Path $root 'p8\P8-R1\R1.7-V-BLIND-REVIEW.md')))
Write-Output ('blind 文件数=' + @(Get-ChildItem (Join-Path $root 'p8\P8-R1\r17v\blind') -Filter 'C*.txt').Count + '  KEY=' + (Test-Path (Join-Path $root 'p8\P8-R1\r17v\blind\KEY.json')))
