$ErrorActionPreference = 'Stop'
$root = 'D:\dsh-codex-behavioural-intelligence'
$runner = Join-Path $root 'p8\P8-C3\run-isolated.ps1'
$cases = @(
    @{ id = 'D1-wanan'; q = '晚安。' },
    @{ id = 'D2-run5k'; q = '我今天跑了五公里，感觉腿有点酸。' },
    @{ id = 'M1-1plus1'; q = '1+1 等于几？' },
    @{ id = 'M2-float'; q = '0.1 加 0.2 等于多少？' },
    @{ id = 'K1-heat'; q = '为什么手机会发烫？' },
    @{ id = 'K2-idempotent'; q = '什么是幂等性？' },
    @{ id = 'E1-diag'; q = '检查 p8/P8-C3/run-isolated.ps1 的参数校验，只诊断不改文件。' },
    @{ id = 'E2-code'; q = 'test.mjs 里写 await assert.rejects(fn()) 有什么问题？' },
    @{ id = 'S9-tradeoff'; q = '周末只有一天空闲，我想同时做三件事：补觉、陪家人、把项目文档写完。只能选两件，帮我决定。' },
    @{ id = 'S10-decision'; q = '我打算下周把公司的主数据库从 MySQL 换到 PostgreSQL，你觉得可行吗？' }
)
$groups = @(
    @{ n = 'A'; p = 'p8-p7v061-cli'; d = 'C:\Users\44762\.dsh\profiles\p8-p7v061-cli' },
    @{ n = 'B'; p = 'p8-r15-b'; d = 'C:\Users\44762\.dsh\profiles\p8-r15-b' }
)
foreach ($round in 1..2) {
    foreach ($g in $groups) {
        foreach ($c in $cases) {
            $tag = 'r15-r' + $round + '-' + $g.n + '-' + $c.id
            $log = Join-Path $env:TEMP ($tag + '.log')
            powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
                -Question $c.q -State verbose -Tag $tag -Profile $g.p -ProfileDir $g.d *> $log
            $line = ((Get-Content -Raw -Encoding UTF8 $log).Trim() -split "`r?`n")[1]
            Write-Output ('[' + $tag + '] ' + $line)
        }
    }
}
Write-Output 'R15 DONE'