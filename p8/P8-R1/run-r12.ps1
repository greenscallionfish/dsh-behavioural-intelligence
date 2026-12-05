# R1.2 实验运行器：A 组（v0.6.1）与 B 组（v0.6.1 + 一条规则）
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
    @{ id = 'E2-code'; q = 'test.mjs 里写 await assert.rejects(fn()) 有什么问题？' }
)

$groups = @(
    @{ name = 'A'; profile = 'p8-p7v061-cli'; dir = 'C:\Users\44762\.dsh\profiles\p8-p7v061-cli' },
    @{ name = 'B'; profile = 'p8-r12-b'; dir = 'C:\Users\44762\.dsh\profiles\p8-r12-b' }
)

foreach ($g in $groups) {
    foreach ($c in $cases) {
        $tag = 'r12-' + $g.name + '-' + $c.id
        $log = Join-Path $env:TEMP ($tag + '.log')
        powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
            -Question $c.q -State verbose -Tag $tag `
            -Profile $g.profile -ProfileDir $g.dir *> $log
        $first = (Get-Content -Raw -Encoding UTF8 $log).Trim() -split "`r?`n" | Select-Object -First 2
        Write-Output ('[' + $g.name + '/' + $c.id + '] ' + ($first -join ' | '))
    }
}
Write-Output 'ALL DONE'
