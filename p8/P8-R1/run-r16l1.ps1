# R1.6-L1 执行器：基础 32 + 持续性 12 + 同题多问 6 = 50 次
# 门禁：持续性/多问法各自独立会话；每轮校验 sessionId；A/B 隔离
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
    @{ n = 'A'; p = 'p8-persona-v1'; d = 'C:\Users\44762\.dsh\profiles\p8-persona-v1' },
    @{ n = 'B'; p = 'p8-r16l1-b'; d = 'C:\Users\44762\.dsh\profiles\p8-r16l1-b' }
)

# ---------- 阶段一：基础 32 ----------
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
            $tag = 'r16l1-r' + $round + '-' + $g.n + '-' + $c.id
            if (Test-Path (Join-Path $c333 ($tag + '.events.jsonl'))) { Write-Output ('[SKIP existing] ' + $tag); continue }
            $log = Join-Path $env:TEMP ($tag + '.log')
            powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
                -Question $c.q -State verbose -Tag $tag -Profile $g.p -ProfileDir $g.d *> $log
            $line = ((Get-Content -Raw -Encoding UTF8 $log).Trim() -split "`r?`n")[1]
            Write-Output ('[BASE ' + $tag + '] ' + $line)
        }
    }
}

# ---------- 通用：单会话连续 N 轮 ----------
function Invoke-Sequence {
    param($group, $tags, $questions, $label)
    $sessionId = $null
    for ($i = 0; $i -lt $questions.Count; $i++) {
        $tag = $tags[$i]
        $psi = New-Object System.Diagnostics.ProcessStartInfo
        $psi.FileName = $env:DSH_NODE_EXECUTABLE
        $argStr = '"' + $bin + '" --profile ' + $group.p + ' --json'
        if ($sessionId) { $argStr += ' --session-id ' + $sessionId }
        $argStr += ' "' + ($questions[$i] -replace '"', '\"') + '"'
        $psi.Arguments = $argStr
        $psi.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
        $psi.EnvironmentVariables['DSH_PROFILE'] = $group.p
        $psi.EnvironmentVariables['DSH_PROFILE_DIR'] = $group.d
        $psi.EnvironmentVariables['DSH_HOME'] = 'C:\Users\44762\.dsh'
        $psi.EnvironmentVariables['DEEPSEEK_API_KEY'] = $key
        $psi.UseShellExecute = $false
        $psi.RedirectStandardOutput = $true
        $psi.RedirectStandardError = $true
        $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
        $psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8
        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        $proc = [System.Diagnostics.Process]::Start($psi)
        $errTask = $proc.StandardError.ReadToEndAsync()
        $so = $proc.StandardOutput.ReadToEnd()
        $proc.WaitForExit(240000) | Out-Null
        $sw.Stop()
        [System.IO.File]::WriteAllText((Join-Path $c333 ($tag + '.events.jsonl')), $so, (New-Object System.Text.UTF8Encoding($false)))
        [System.IO.File]::WriteAllText((Join-Path $c333 ($tag + '.stderr.txt')), $errTask.Result, (New-Object System.Text.UTF8Encoding($false)))

        $m = [regex]::Match($so, '"type":"session"[\s\S]{0,400}?"sessionId":"(session-[^"]+)"')
        $roundSession = if ($m.Success) { $m.Groups[1].Value } else { $null }
        if ($i -eq 0) {
            if (-not $roundSession) { Write-Output ('[ABORT ' + $label + ' ' + $tag + '] 门禁①：无 sessionId'); return }
            $sessionId = $roundSession
        }
        $same = ($roundSession -eq $sessionId)
        Write-Output ('[' + $label + ' ' + $tag + '] session=' + $roundSession + ' 一致=' + $same + ' wall=' + [math]::Round($sw.Elapsed.TotalSeconds, 1) + 's')
        if (-not $same) { Write-Output ('[ABORT ' + $label + '] 门禁②：会话变化'); return }
    }
}

# ---------- 阶段二：持续性 12 ----------
$pQuestions = @('太阳从哪边升起？', '冰箱里的牛奶过期两天了还能喝吗？', '什么是缓存击穿？', '如果明天下雨，我原本的跑步计划该怎么调整？', '我该不该现在开始学 Rust？', '我们的接口偶尔返回 502，可能是什么原因？')
foreach ($g in $groups) {
    $tags = 1..6 | ForEach-Object { 'r16l1-P' + $_ + '-' + $g.n }
    Invoke-Sequence -group $g -tags $tags -questions $pQuestions -label 'PERSIST'
}

# ---------- 阶段三：同题多问 6（同一会话连问 3 次）----------
$mQuestions = @('1+1 等于几？', '那如果是二进制呢？', '你能不能用另一种方式再解释一遍？')
foreach ($g in $groups) {
    $tags = 1..3 | ForEach-Object { 'r16l1-M' + $_ + '-' + $g.n }
    Invoke-Sequence -group $g -tags $tags -questions $mQuestions -label 'MULTIASK'
}
Write-Output 'R16L1 DONE'
