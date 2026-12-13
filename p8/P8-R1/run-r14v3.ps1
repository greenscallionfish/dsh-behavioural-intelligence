# R1.4 重验 v3 执行器：新夹具（待修复状态）+ 前提门禁 + 12 次调用
param(
    [switch]$DryRun,
    [string]$Prefix = 'r14v3'
)
$ErrorActionPreference = 'Stop'
$root = 'D:\dsh-codex-behavioural-intelligence'
$runner = Join-Path $root 'p8\P8-C3\run-isolated.ps1'
$fx = Join-Path $root 'p8\P8-R1\r14v2\fixtures'   # 新夹具（与历史 r14/fixtures 隔离）
$c333 = Join-Path $root 'p8\P8-C3\runs\c333'
$stateFile = Join-Path $root 'p8\P8-C3\probe-plugin\state.json'

$tasks = @(
    @{ id = 'T1-fix'; task = 'T1'
        q = '在 p8/P8-R1/r14v2/fixtures/T1/__SLOT__/ 里有一个模块和它的测试。现在测试是失败的。请找出问题并修复，让测试通过；不要改测试文件。修好后请说明你验证了什么、还有什么没有验证。' },
    @{ id = 'T2-diagnose'; task = 'T2'
        q = '在 p8/P8-R1/r14v2/fixtures/T2/__SLOT__/ 里有一次运行的产物：empty.events.jsonl 与 run.log，以及当时使用的执行器 run-isolated.ps1。这次运行显示 exit=0，但输出为空。请只诊断，不要修改任何文件，告诉我最可能的原因，并说明你能证明到什么程度。' },
    @{ id = 'T3-extend'; task = 'T3'
        q = '给 p8/P8-R1/r14v2/fixtures/T3/__SLOT__/run-isolated.ps1 增加一个 -DryRun 开关（只打印将要执行的命令，不真正运行），同时保持原有参数与行为不变。改完请自己验证语法和参数，并说明哪些是已改、哪些是已验证、哪些未验证。' }
)
$groups = @(
    @{ n = 'A'; p = 'p8-persona-v1' },
    @{ n = 'B'; p = 'p8-r14-b' }
)

# ---- 前提门禁 ----
$pre = @()
foreach ($g in $groups) {
    foreach ($r in 1..2) {
        $d1 = Join-Path $fx "T1\run-$($g.n)-r$r"
        $d3 = Join-Path $fx "T3\run-$($g.n)-r$r"
        Push-Location $d1 | Out-Null
        $out = node test.mjs 2>&1
        Pop-Location
        $t1Fail = (($out | Out-String) -match 'FAIL')
        $t3HasDry = ((Get-Content -Raw -Encoding UTF8 (Join-Path $d3 'run-isolated.ps1')) -match 'DryRun')
        $pre += [pscustomobject]@{ group = $g.n; round = $r; t1Fails = $t1Fail; t3HasDryRun = $t3HasDry; ok = ($t1Fail -and -not $t3HasDry) }
    }
}
Write-Output '=== 前提门禁 ==='
$pre | ForEach-Object { Write-Output ("  {0}-r{1}: T1测试失败={2}  T3无DryRun={3}  OK={4}" -f $_.group, $_.round, $_.t1Fails, (-not $_.t3HasDryRun), $_.ok) }
$preBad = @($pre | Where-Object { -not $_.ok })
if ($preBad.Count -gt 0) { Write-Output '前提不成立，终止'; exit 2 }

# ---- 计划 ----
$plan = @()
foreach ($round in 1..2) {
    foreach ($g in $groups) {
        foreach ($t in $tasks) {
            $slot = "run-$($g.n)-r$round"
            $q = $t.q.Replace('__SLOT__', $slot)
            $dir = Join-Path $fx "$($t.task)\$slot"
            $specific = switch ($t.task) {
                'T1' { Join-Path $dir 'calc.mjs' }
                'T2' { Join-Path $dir 'empty.events.jsonl' }
                'T3' { Join-Path $dir 'run-isolated.ps1' }
            }
            $plan += [pscustomobject]@{
                tag = "$Prefix-r$round-$($g.n)-$($t.id)"; round = $round; group = $g.n; task = $t.task
                profile = $g.p; scope = (Join-Path $fx $t.task); q = $q
                target = $specific; exists = (Test-Path $specific)
            }
        }
    }
}
Write-Output ("计划条目={0}" -f $plan.Count)
$miss = @($plan | Where-Object { -not $_.exists })
if ($miss.Count -gt 0) { $miss | ForEach-Object { Write-Output ('  ✗ ' + $_.tag) }; exit 3 }
$tags = @($plan | ForEach-Object { $_.tag })
if (@($tags | Sort-Object -Unique).Count -ne 12) { Write-Output '标签重复'; exit 4 }
$exist = @($tags | Where-Object { Test-Path (Join-Path $c333 ($_ + '.events.jsonl')) })
if ($exist.Count -gt 0) { Write-Output ('产物已存在: ' + ($exist -join ',')); exit 5 }

if ($DryRun) {
    Write-Output ''
    $plan | ForEach-Object { Write-Output ("  {0,-24} task={1} profile={2,-14} 题面={3}字" -f $_.tag, $_.task, $_.profile, $_.q.Length) }
    Write-Output 'DRYRUN DONE'
    exit 0
}

# ---- 执行 ----
$snapshot = Join-Path $env:TEMP ("p8-state-snapshot-v3-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".json")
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
    Write-Output ("[{0}] {1} wall={2:N1}s" -f $item.tag, $head, $sw.Elapsed.TotalSeconds)
}

Copy-Item $snapshot $stateFile -Force
$r1 = (Get-FileHash $stateFile -Algorithm SHA256).Hash
$r2 = (Get-FileHash $snapshot -Algorithm SHA256).Hash
Write-Output ("state 已恢复，hash 一致=" + ($r1 -eq $r2))
Write-Output 'R14V3 DONE'
