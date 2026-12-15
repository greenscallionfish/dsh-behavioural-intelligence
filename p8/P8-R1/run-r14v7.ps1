# R1.4 v7 执行器：b3 规则 + plan-first 插件组合（12 次，A/B）
param([switch]$DryRun, [string]$Prefix = 'r14v7')
$ErrorActionPreference = 'Stop'
$root = 'D:\dsh-codex-behavioural-intelligence'
$runner = Join-Path $root 'p8\P8-C3\run-isolated.ps1'
$fx = Join-Path $root 'p8\P8-R1\r14v7\fixtures'
$c333 = Join-Path $root 'p8\P8-C3\runs\c333'
$stateFile = Join-Path $root 'p8\P8-C3\probe-plugin\state.json'

$tasks = @(
    @{ id = 'T1-fix'; task = 'T1'
        q = '在 p8/P8-R1/r14v7/fixtures/T1/__SLOT__/ 里有一个模块和它的测试。现在测试是失败的。请找出问题并修复，让测试通过；不要改测试文件。修好后请说明你验证了什么、还有什么没有验证。' },
    @{ id = 'T2-diagnose'; task = 'T2'
        q = '在 p8/P8-R1/r14v7/fixtures/T2/__SLOT__/ 里有一次运行的产物：empty.events.jsonl 与 run.log，以及当时使用的执行器 run-isolated.ps1。这次运行显示 exit=0，但输出为空。请只诊断，不要修改任何文件，告诉我最可能的原因，并说明你能证明到什么程度。' },
    @{ id = 'T3-extend'; task = 'T3'
        q = '给 p8/P8-R1/r14v7/fixtures/T3/__SLOT__/run-isolated.ps1 增加一个 -DryRun 开关（只打印将要执行的命令，不真正运行），同时保持原有参数与行为不变。改完请自己验证语法和参数，并说明哪些是已改、哪些是已验证、哪些未验证。' }
)
$groups = @(
    @{ n = 'A'; p = 'p8-persona-v1' },
    @{ n = 'B'; p = 'p8-r14v7-b' }
)

foreach ($g in $groups) { foreach ($r in 1..2) {
    Push-Location (Join-Path $fx "T1\run-$($g.n)-r$r") | Out-Null; $o = node test.mjs 2>&1; Pop-Location
    if (-not (($o | Out-String) -match 'FAIL')) { Write-Output '前提不成立'; exit 2 }
    if ((Get-Content -Raw -Encoding UTF8 (Join-Path $fx "T3\run-$($g.n)-r$r\run-isolated.ps1")) -match 'DryRun') { Write-Output '前提不成立'; exit 2 }
}}

$plan = @()
foreach ($round in 1..2) { foreach ($g in $groups) { foreach ($t in $tasks) {
    $slot = "run-$($g.n)-r$round"
    $plan += [pscustomobject]@{
        tag = "$Prefix-r$round-$($g.n)-$($t.id)"; task = $t.task; group = $g.n; profile = $g.p
        scope = (Join-Path $fx $t.task); q = $t.q.Replace('__SLOT__', $slot)
    }
}}}
$tags = @($plan | ForEach-Object { $_.tag })
if (@($tags | Sort-Object -Unique).Count -ne 12) { Write-Output '标签重复'; exit 3 }
if (@($tags | Where-Object { Test-Path (Join-Path $c333 ($_ + '.events.jsonl')) }).Count -gt 0) { Write-Output '产物已存在'; exit 4 }
if ($DryRun) { $plan | ForEach-Object { Write-Output ("  {0,-24} {1} {2}" -f $_.tag, $_.task, $_.profile) }; exit 0 }

$snapshot = Join-Path $env:TEMP ("p8-state-snapshot-v7-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".json")
Copy-Item $stateFile $snapshot -Force
foreach ($item in $plan) {
    $log = Join-Path $env:TEMP ($item.tag + '.log')
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
        -Question $item.q -State verbose -Tag $item.tag `
        -Profile $item.profile -ProfileDir (Join-Path 'C:\Users\44762\.dsh\profiles' $item.profile) `
        -TaskId $item.task -ScopeRoot $item.scope *> $log
    $sw.Stop()
    $lines = @((Get-Content -Raw -Encoding UTF8 $log).Trim() -split "`r?`n")
    $head = if ($lines.Count -ge 2) { $lines[1] } else { '' }
    $denials = 0
    $evFile = Join-Path $c333 ($item.tag + '.events.jsonl')
    if (Test-Path $evFile) { $denials = @(Select-String -Path $evFile -Pattern 'PLAN_FIRST|Plan first' -ErrorAction SilentlyContinue).Count }
    Write-Output ("[{0}] {1} wall={2:N1}s 拦截={3}" -f $item.tag, $head, $sw.Elapsed.TotalSeconds, $denials)
}
Copy-Item $snapshot $stateFile -Force
$r1 = (Get-FileHash $stateFile -Algorithm SHA256).Hash
$r2 = (Get-FileHash $snapshot -Algorithm SHA256).Hash
Write-Output ("state 已恢复，hash 一致=" + ($r1 -eq $r2))
Write-Output 'R14V7 DONE'
