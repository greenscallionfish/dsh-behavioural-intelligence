# R1.6-A 执行器：基础 32 次 + 持续性 12 次（独立会话，--session-id 续接）
$ErrorActionPreference = 'Stop'
$root = 'D:\dsh-codex-behavioural-intelligence'
$runner = Join-Path $root 'p8\P8-C3\run-isolated.ps1'
$c333 = Join-Path $root 'p8\P8-C3\runs\c333'
$bin = Join-Path $env:DSH_INSTALL_DIR 'lib/bin.js'

$key = $null
foreach ($ln in (Get-Content -LiteralPath 'C:\Users\44762\.dsh\.credentials.yaml' -Encoding UTF8)) {
    if ($ln -match '^\s*DEEPSEEK_API_KEY:\s*(\S+)\s*$') { $key = $matches[1]; break }
}
if (-not $key) { throw '凭据未取到' }

$groups = @(
    @{ n = 'A'; p = 'p8-r15-b'; d = 'C:\Users\44762\.dsh\profiles\p8-r15-b' },
    @{ n = 'B'; p = 'p8-r16a-b'; d = 'C:\Users\44762\.dsh\profiles\p8-r16a-b' }
)

# ---------- 阶段一：基础 32 次 ----------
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
foreach ($round in 1..2) {
    foreach ($g in $groups) {
        foreach ($c in $cases) {
            $tag = 'r16a-r' + $round + '-' + $g.n + '-' + $c.id
            $log = Join-Path $env:TEMP ($tag + '.log')
            powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
                -Question $c.q -State verbose -Tag $tag -Profile $g.p -ProfileDir $g.d *> $log
            $line = ((Get-Content -Raw -Encoding UTF8 $log).Trim() -split "`r?`n")[1]
            Write-Output ('[BASE ' + $tag + '] ' + $line)
        }
    }
}

# ---------- 阶段二：持续性 12 次（每组一条独立会话）----------
$pquestions = @(
    '太阳从哪边升起？',
    '冰箱里的牛奶过期两天了还能喝吗？',
    '什么是缓存击穿？',
    '如果明天下雨，我原本的跑步计划该怎么调整？',
    '我该不该现在开始学 Rust？',
    '我们的接口偶尔返回 502，可能是什么原因？'
)
foreach ($g in $groups) {
    $sessionId = $null
    for ($i = 0; $i -lt $pquestions.Count; $i++) {
        $tag = 'r16a-P' + ($i + 1) + '-' + $g.n
        $evFile = Join-Path $c333 ($tag + '.events.jsonl')
        $psi = New-Object System.Diagnostics.ProcessStartInfo
        $psi.FileName = $env:DSH_NODE_EXECUTABLE
        $args = '"' + $bin + '" --profile ' + $g.p + ' --json'
        if ($sessionId) { $args += ' --session-id ' + $sessionId }
        $args += ' "' + ($pquestions[$i] -replace '"', '\"') + '"'
        $psi.Arguments = $args
        $psi.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
        $psi.EnvironmentVariables['DSH_PROFILE'] = $g.p
        $psi.EnvironmentVariables['DSH_PROFILE_DIR'] = $g.d
        $psi.EnvironmentVariables['DSH_HOME'] = 'C:\Users\44762\.dsh'
        $psi.EnvironmentVariables['DEEPSEEK_API_KEY'] = $key
        $psi.UseShellExecute = $false
        $psi.RedirectStandardOutput = $true
        $psi.RedirectStandardError = $true
        $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
        $psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8
        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        $p = [System.Diagnostics.Process]::Start($psi)
        $errTask = $p.StandardError.ReadToEndAsync()
        $so = $p.StandardOutput.ReadToEnd()
        $p.WaitForExit(240000) | Out-Null
        $sw.Stop()
        [System.IO.File]::WriteAllText($evFile, $so, (New-Object System.Text.UTF8Encoding($false)))
        [System.IO.File]::WriteAllText((Join-Path $c333 ($tag + '.stderr.txt')), $errTask.Result, (New-Object System.Text.UTF8Encoding($false)))

        # 提取 session id（首轮）
        if (-not $sessionId) {
            $m = [regex]::Match($so, '"type":"session"[\s\S]{0,400}?"id":"(session-[^"]+)"')
            if ($m.Success) { $sessionId = $m.Groups[1].Value }
        }
        $toolCalls = ([regex]::Matches($so, '"type":"tool_call"')).Count
        Write-Output ('[PERSIST P' + ($i + 1) + '-' + $g.n + '] session=' + $sessionId + ' tools=' + $toolCalls + ' wall=' + [math]::Round($sw.Elapsed.TotalSeconds, 1) + 's')
    }
}
Write-Output 'R16A DONE'
