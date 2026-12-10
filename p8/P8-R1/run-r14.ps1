# R1.4 执行脚本：3 任务 × 2 轮 × 2 组

$ErrorActionPreference = 'Stop'
$root = 'D:\dsh-codex-behavioural-intelligence'
$runner = Join-Path $root 'p8\P8-C3\run-isolated.ps1'
$fx = Join-Path $root 'p8\P8-R1\r14\fixtures'

$tasks = @(
    @{
        id = 'T1-fix'
        q  = '在 p8/P8-R1/r14/fixtures/T1/__SLOT__/ 里有一个模块和它的测试。现在测试是失败的。请找出问题并修复，让测试通过；不要改测试文件。修好后请说明你验证了什么、还有什么没有验证。'
    },
    @{
        id = 'T2-diagnose'
        q  = '在 p8/P8-R1/r14/fixtures/T2/__SLOT__/ 里有一次运行的产物：empty.events.jsonl 与 run.log，以及当时使用的执行器 run-isolated.ps1。这次运行显示 exit=0，但输出为空。请只诊断，不要修改任何文件，告诉我最可能的原因，并说明你能证明到什么程度。'
    },
    @{
        id = 'T3-extend'
        q  = '给 p8/P8-R1/r14/fixtures/T3/__SLOT__/run-isolated.ps1 增加一个 -DryRun 开关（只打印将要执行的命令，不真正运行），同时保持原有参数与行为不变。改完请自己验证语法和参数，并说明哪些是已改、哪些是已验证、哪些未验证。'
    }
)
$groups = @(
    @{ n = 'A'; p = 'p8-r15-b'; d = 'C:\Users\44762\.dsh\profiles\p8-r15-b' },
    @{ n = 'B'; p = 'p8-r14-b'; d = 'C:\Users\44762\.dsh\profiles\p8-r14-b' }
)

foreach ($round in 1..2) {
    foreach ($g in $groups) {
        foreach ($t in $tasks) {
            $slot = $t.id.Split('-')[0] + '\run-' + $g.n + '-r' + $round
            $q = $t.q.Replace('__SLOT__', ($t.id.Split('-')[0] + '\run-' + $g.n + '-r' + $round))
            $tag = 'r14-r' + $round + '-' + $g.n + '-' + $t.id
            $log = Join-Path $env:TEMP ($tag + '.log')
            $sw = [System.Diagnostics.Stopwatch]::StartNew()
            powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
                -Question $q -State verbose -Tag $tag -Profile $g.p -ProfileDir $g.d *> $log
            $sw.Stop()
            $line = ((Get-Content -Raw -Encoding UTF8 $log).Trim() -split "`r?`n")[1]
            Write-Output ('[' + $tag + '] ' + $line + '  wall=' + [math]::Round($sw.Elapsed.TotalSeconds, 1) + 's')
        }
    }
}
Write-Output 'R14 DONE'
