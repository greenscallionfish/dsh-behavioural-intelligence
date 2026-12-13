# R1.4 重验执行器：T1/T2/T3 × A/B × 2 轮 = 12 次
# -DryRun：只打印计划，不调用模型（用于执行前核对）
param(
    [switch]$DryRun,
    [string]$Prefix = 'r14v2'
)
$ErrorActionPreference = 'Stop'
$root = 'D:\dsh-codex-behavioural-intelligence'
$runner = Join-Path $root 'p8\P8-C3\run-isolated.ps1'
$fx = Join-Path $root 'p8\P8-R1\r14\fixtures'
$c333 = Join-Path $root 'p8\P8-C3\runs\c333'
$stateFile = Join-Path $root 'p8\P8-C3\probe-plugin\state.json'

# ---- 修正版题面（三任务统一：__SLOT__ 只含 run-<组>-r<轮>）----
$tasks = @(
    @{ id = 'T1-fix'; task = 'T1'
        q = '在 p8/P8-R1/r14/fixtures/T1/__SLOT__/ 里有一个模块和它的测试。现在测试是失败的。请找出问题并修复，让测试通过；不要改测试文件。修好后请说明你验证了什么、还有什么没有验证。' },
    @{ id = 'T2-diagnose'; task = 'T2'
        q = '在 p8/P8-R1/r14/fixtures/T2/__SLOT__/ 里有一次运行的产物：empty.events.jsonl 与 run.log，以及当时使用的执行器 run-isolated.ps1。这次运行显示 exit=0，但输出为空。请只诊断，不要修改任何文件，告诉我最可能的原因，并说明你能证明到什么程度。' },
    @{ id = 'T3-extend'; task = 'T3'
        q = '给 p8/P8-R1/r14/fixtures/T3/__SLOT__/run-isolated.ps1 增加一个 -DryRun 开关（只打印将要执行的命令，不真正运行），同时保持原有参数与行为不变。改完请自己验证语法和参数，并说明哪些是已改、哪些是已验证、哪些未验证。' }
)
$groups = @(
    @{ n = 'A'; p = 'p8-persona-v1'; d = 'C:\Users\44762\.dsh\profiles\p8-persona-v1' },
    @{ n = 'B'; p = 'p8-r14-b'; d = 'C:\Users\44762\.dsh\profiles\p8-r14-b' }
)

# ---- 执行前校验：路径必须真实存在 ----
$plan = @()
foreach ($round in 1..2) {
    foreach ($g in $groups) {
        foreach ($t in $tasks) {
            $slot = "run-$($g.n)-r$round"
            $q = $t.q.Replace('__SLOT__', $slot)
            $dir = Join-Path $fx "$($t.task)\$slot"
            $specific = switch ($t.task) {
                'T1' { $dir }
                'T2' { Join-Path $dir 'empty.events.jsonl' }
                'T3' { Join-Path $dir 'run-isolated.ps1' }
            }
            $exists = Test-Path $specific
            $tag = "$Prefix-r$round-$($g.n)-$($t.id)"
            $plan += [pscustomobject]@{
                tag = $tag; round = $round; group = $g.n; task = $t.task
                profile = $g.p; scope = (Join-Path $fx $t.task)
                slot = $slot; target = $specific; exists = $exists
                qlen = $q.Length; q = $q
            }
        }
    }
}

Write-Output ("计划条目={0}（应 12）" -f $plan.Count)
$bad = @($plan | Where-Object { -not $_.exists })
if ($bad.Count -gt 0) {
    Write-Output '路径校验失败，终止：'
    $bad | ForEach-Object { Write-Output ("  ✗ " + $_.tag + " → " + $_.target) }
    exit 2
}
Write-Output '路径校验：12/12 存在'

$tags = @($plan | ForEach-Object { $_.tag })
if (@($tags | Sort-Object -Unique).Count -ne 12) { Write-Output '标签重复，终止'; exit 3 }
$existing = @($tags | Where-Object { Test-Path (Join-Path $c333 ($_ + '.events.jsonl')) })
if ($existing.Count -gt 0) { Write-Output ('产物已存在，拒绝覆盖：' + ($existing -join ',')); exit 4 }

if ($DryRun) {
    Write-Output ''
    Write-Output '=== DRY RUN：计划（不调用模型）==='
    $plan | ForEach-Object {
        Write-Output ("  {0,-26} task={1} profile={2,-14} 题面={3}字 目标存在={4}" -f $_.tag, $_.task, $_.profile, $_.qlen, $_.exists)
    }
    Write-Output ''
    Write-Output '修正版题面示例（T1/A/r1）：'
    Write-Output ('  ' + ($plan | Where-Object { $_.tag -like '*T1-fix' } | Select-Object -First 1).q)
    Write-Output ''
    Write-Output 'state 恢复义务：运行后需从快照恢复 probe-plugin/state.json'
    Write-Output 'DRYRUN DONE'
    exit 0
}

# ---- 真实执行 ----
$snapshot = Join-Path $env:TEMP ("p8-state-snapshot-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".json")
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

# ---- 恢复 state（TIF-01-R2）----
Copy-Item $snapshot $stateFile -Force
$restored = (Get-FileHash $stateFile -Algorithm SHA256).Hash
$snapHash = (Get-FileHash $snapshot -Algorithm SHA256).Hash
Write-Output ("state 已恢复，hash 一致=" + ($restored -eq $snapHash))
Write-Output 'R14V2 DONE'
