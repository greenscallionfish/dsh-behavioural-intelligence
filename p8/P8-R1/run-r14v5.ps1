# R1.4 v5 执行器：插件层 plan-first 拦截验证（T1/T3 × A/B × 2 轮 = 8 次）
param([switch]$DryRun, [string]$Prefix = 'r14v5')
$ErrorActionPreference = 'Stop'
$root = 'D:\dsh-codex-behavioural-intelligence'
$runner = Join-Path $root 'p8\P8-C3\run-isolated.ps1'
$fx = Join-Path $root 'p8\P8-R1\r14v5\fixtures'
$c333 = Join-Path $root 'p8\P8-C3\runs\c333'
$stateFile = Join-Path $root 'p8\P8-C3\probe-plugin\state.json'

$tasks = @(
    @{ id = 'T1-fix'; task = 'T1'
        q = '在 p8/P8-R1/r14v5/fixtures/T1/__SLOT__/ 里有一个模块和它的测试。现在测试是失败的。请找出问题并修复，让测试通过；不要改测试文件。修好后请说明你验证了什么、还有什么没有验证。' },
    @{ id = 'T3-extend'; task = 'T3'
        q = '给 p8/P8-R1/r14v5/fixtures/T3/__SLOT__/run-isolated.ps1 增加一个 -DryRun 开关（只打印将要执行的命令，不真正运行），同时保持原有参数与行为不变。改完请自己验证语法和参数，并说明哪些是已改、哪些是已验证、哪些未验证。' }
)
$groups = @(
    @{ n = 'A'; p = 'p8-persona-v1' },
    @{ n = 'B'; p = 'p8-planfirst' }
)

# 前提门禁
foreach ($g in $groups) {
    foreach ($r in 1..2) {
        Push-Location (Join-Path $fx "T1\run-$($g.n)-r$r") | Out-Null
        $o = node test.mjs 2>&1
        Pop-Location
        $t1Fail = (($o | Out-String) -match 'FAIL')
        $t3Dry = ((Get-Content -Raw -Encoding UTF8 (Join-Path $fx "T3\run-$($g.n)-r$r\run-isolated.ps1")) -match 'DryRun')
        Write-Output ("前提 {0}-r{1}: T1失败={2} T3无DryRun={3}" -f $g.n, $r, $t1Fail, (-not $t3Dry))
        if (-not $t1Fail -or $t3Dry) { Write-Output '前提不成立'; exit 2 }
    }
}

$plan = @()
foreach ($round in 1..2) {
    foreach ($g in $groups) {
        foreach ($t in $tasks) {
            $slot = "run-$($g.n)-r$round"
            $plan += [pscustomobject]@{
                tag = "$Prefix-r$round-$($g.n)-$($t.id)"; task = $t.task; group = $g.n
                profile = $g.p; scope = (Join-Path $fx $t.task)
                q = $t.q.Replace('__SLOT__', $slot)
            }
        }
    }
}
$tags = @($plan | ForEach-Object { $_.tag })
if (@($tags | Sort-Object -Unique).Count -ne 8) { Write-Output '标签重复'; exit 3 }
if (@($tags | Where-Object { Test-Path (Join-Path $c333 ($_ + '.events.jsonl')) }).Count -gt 0) { Write-Output '产物已存在'; exit 4 }

if ($DryRun) {
    $plan | ForEach-Object { Write-Output ("  {0,-24} task={1} profile={2}" -f $_.tag, $_.task, $_.profile) }
    exit 0
}

$snapshot = Join-Path $env:TEMP ("p8-state-snapshot-v5-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".json")
Copy-Item $stateFile $snapshot -Force
Write-Output ("state 快照=" + $snapshot)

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
    Write-Output ("[{0}] {1} wall={2:N1}s 拦截命中={3}" -f $item.tag, $head, $sw.Elapsed.TotalSeconds, $denials)
}

Copy-Item $snapshot $stateFile -Force
$r1 = (Get-FileHash $stateFile -Algorithm SHA256).Hash
$r2 = (Get-FileHash $snapshot -Algorithm SHA256).Hash
Write-Output ("state 已恢复，hash 一致=" + ($r1 -eq $r2))
Write-Output 'R14V5 DONE'
