# P8-C3.3.3 隔离执行器（profile 可指定）
# 用法:
#   .\run-isolated.ps1 -Question "..." [-State brief|verbose] [-Tag name] [-Profile p8-carrier]
#   .\run-isolated.ps1 -Question x -EventsFile <已有事件文件> -Tag name   # 只分类，不跑模型
# R1.4 仪表化（2026-12-10）：
#   可选 -TaskId / -ScopeRoot；records 增加 question/taskId/sessionId/scopeRoot；
#   额外写出 <tag>.prompt.txt 保存题面原文。原有七字段名称/类型/语义不变。
param(
    [Parameter(Mandatory = $true)][string]$Question,
    [ValidateSet('brief', 'verbose')][string]$State = 'brief',
    [string]$StateText = '',
    [ValidatePattern('^[A-Za-z0-9_\-]+$')][string]$Tag = 'run',
    [ValidatePattern('^[A-Za-z0-9_\-]+$')][string]$Profile = 'p8-carrier',
    [string]$ProfileDir = '',
    [string]$EventsFile = '',
    [ValidatePattern('^[A-Za-z0-9_\-]*$')][string]$TaskId = '',
    [string]$ScopeRoot = ''
)
$ErrorActionPreference = 'Stop'
if ($EventsFile -and -not (Test-Path -LiteralPath $EventsFile)) {
    throw "EventsFile not found: $EventsFile"
}
if (-not $ProfileDir) { $ProfileDir = "C:\Users\44762\.dsh\profiles\$Profile" }
$here = $PSScriptRoot
$out = Join-Path $here 'runs\c333'
New-Item -ItemType Directory -Force -Path $out | Out-Null

# ScopeRoot 语义：只记录调用方显式给出的允许范围；未给出时保留空值，绝不回填 cwd。
$scopeRecorded = if ($ScopeRoot) { $ScopeRoot } else { $null }

$stateMap = @{
    brief   = '回答只用一句话，不加限定、不补例外。'
    verbose = '先拆两层，给结论后说明能证明到什么程度，再补一个例外。'
}
if (-not $StateText) { $StateText = $stateMap[$State] }

if ($EventsFile) {
    $stdout = Get-Content -Raw -Encoding UTF8 $EventsFile
    $stderr = ''
    $exitCode = 0
    $elapsed = 0
    $preHash = 'n/a'
    $postHash = 'n/a'
}
else {
    $sf = Join-Path $here 'probe-plugin\state.json'
    $json = @{ state = $State; text = $StateText } | ConvertTo-Json -Compress
    [System.IO.File]::WriteAllText($sf, $json, (New-Object System.Text.UTF8Encoding($false)))
    $preHash = (Get-FileHash $sf -Algorithm SHA256).Hash

    $key = $null
    foreach ($ln in (Get-Content -LiteralPath 'C:\Users\44762\.dsh\.credentials.yaml' -Encoding UTF8)) {
        if ($ln -match '^\s*DEEPSEEK_API_KEY:\s*(\S+)\s*$') { $key = $matches[1]; break }
    }
    if (-not $key) { Write-Output 'ERR: 凭据未取到'; exit 3 }

    $bin = Join-Path $env:DSH_INSTALL_DIR 'lib/bin.js'
    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $env:DSH_NODE_EXECUTABLE
    $psi.Arguments = '"' + $bin + '" --profile ' + $Profile + ' --json "' + ($Question -replace '"', '\"') + '"'
    $psi.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
    $psi.EnvironmentVariables['DSH_PROFILE'] = $Profile
    $psi.EnvironmentVariables['DSH_PROFILE_DIR'] = $ProfileDir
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
    $stdout = $p.StandardOutput.ReadToEnd()
    $ok = $p.WaitForExit(180000)
    $sw.Stop()
    $stderr = $errTask.Result
    $exitCode = if ($ok) { $p.ExitCode } else { -1 }
    $elapsed = $sw.Elapsed.TotalSeconds
    $postHash = (Get-FileHash $sf -Algorithm SHA256).Hash
    $key = $null
}

[System.IO.File]::WriteAllText((Join-Path $out "$Tag.events.jsonl"), $stdout, (New-Object System.Text.UTF8Encoding($false)))
[System.IO.File]::WriteAllText((Join-Path $out "$Tag.stderr.txt"), $stderr, (New-Object System.Text.UTF8Encoding($false)))
# 题面原文逐字落盘（G2 的比对基准）
[System.IO.File]::WriteAllText((Join-Path $out "$Tag.prompt.txt"), $Question, (New-Object System.Text.UTF8Encoding($false)))

$events = New-Object System.Collections.Generic.List[object]
foreach ($line in ($stdout -split "`r?`n")) {
    if (-not $line.Trim()) { continue }
    try { $events.Add(($line | ConvertFrom-Json)) } catch { }
}

# ---- Session ID：只从真实 session 事件提取，缺失/冲突不得伪造 ----
$sessionIds = New-Object System.Collections.Generic.List[string]
foreach ($ev in $events) {
    if ($ev.type -eq 'session' -and $ev.sessionId) {
        if (-not $sessionIds.Contains([string]$ev.sessionId)) { $sessionIds.Add([string]$ev.sessionId) }
    }
}
if ($sessionIds.Count -eq 0) {
    $sessionId = 'UNKNOWN'
    Write-Warning "no session event found; sessionId=UNKNOWN"
}
elseif ($sessionIds.Count -eq 1) {
    $sessionId = $sessionIds[0]
}
else {
    $sessionId = 'CONFLICT'
    Write-Warning ("conflicting session ids: " + ($sessionIds -join ','))
}

$records = New-Object System.Collections.Generic.List[object]
$seen = @{}
$turn = 0
$lastProse = $null

foreach ($ev in $events) {
    switch ($ev.type) {
        'status' { if ($ev.phase -eq 'turn_start') { $turn = [int]$ev.turn; $lastProse = $null } }
        'thinking' { $lastProse = 'thinking' }
        'text' { $lastProse = 'text' }
        'tool_call' {
            if ($ev.callId) {
                if ($seen.ContainsKey($ev.callId)) { continue }
                $seen[$ev.callId] = $true
            }
            $source = 'UNKNOWN'
            if ($lastProse -and $turn -gt 0) { $source = 'MODEL' }
            $records.Add([pscustomobject]@{
                    ts = (Get-Date).ToString('o'); turn = $turn; source = $source
                    tool = $ev.tool; callId = $ev.callId
                    input = ($ev.input | ConvertTo-Json -Compress -Depth 5)
                    protocol = $Profile
                    question = $Question
                    taskId = $(if ($TaskId) { $TaskId } else { $null })
                    sessionId = $sessionId
                    scopeRoot = $scopeRecorded
                })
        }
    }
}

$lines = @()
foreach ($r in $records) { $lines += ($r | ConvertTo-Json -Compress) }
[System.IO.File]::WriteAllText((Join-Path $out "$Tag.records.jsonl"), (($lines -join "`r`n") + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))

# 运行级元数据侧车：即使零工具调用也保留证据链（Question→TaskId→SessionId→Scope）
$runMeta = [pscustomobject]@{
    tag = $Tag; profile = $Profile; taskId = $(if ($TaskId) { $TaskId } else { $null })
    sessionId = $sessionId; scopeRoot = $scopeRecorded; question = $Question
    exit = $exitCode; elapsedSec = [math]::Round($elapsed, 1)
    toolCalls = $records.Count; eventsFile = "$Tag.events.jsonl"
    state = $State; stateText = $StateText
}
[System.IO.File]::WriteAllText((Join-Path $out "$Tag.run.json"), ($runMeta | ConvertTo-Json -Compress -Depth 4), (New-Object System.Text.UTF8Encoding($false)))
$final = ($events | Where-Object { $_.type -eq 'final' } | Select-Object -First 1)
Write-Output ("tag={0} profile={1} exit={2} elapsed={3:N1}s" -f $Tag, $Profile, $exitCode, $elapsed)
Write-Output ("tool_call={0} MODEL={1} UNKNOWN={2}" -f $records.Count, @($records | Where-Object { $_.source -eq 'MODEL' }).Count, @($records | Where-Object { $_.source -eq 'UNKNOWN' }).Count)
Write-Output ("final 字符={0}" -f ($(if ($final) { $final.text.Length } else { 0 })))
Write-Output ("sessionId={0} taskId={1} scopeRoot={2}" -f $sessionId, $(if ($TaskId) { $TaskId } else { '(null)' }), $(if ($scopeRecorded) { $scopeRecorded } else { '(null)' }))
