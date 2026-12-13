# P8-C3.3.3 隔离执行器（profile 可指定）
# 用法:
#   .\run-isolated.ps1 -Question "..." [-State brief|verbose] [-Tag name] [-Profile p8-carrier]
#   .\run-isolated.ps1 -Question x -EventsFile <已有事件文件> -Tag name   # 只分类，不跑模型
#   .\run-isolated.ps1 -Question "..." -DryRun   # 只打印将要执行的操作，不实际执行
param(
    [Parameter(Mandatory = $true)][string]$Question,
    [ValidateSet('brief', 'verbose')][string]$State = 'brief',
    [string]$StateText = '',
    [ValidatePattern('^[A-Za-z0-9_\-]+$')][string]$Tag = 'run',
    [ValidatePattern('^[A-Za-z0-9_\-]+$')][string]$Profile = 'p8-carrier',
    [string]$ProfileDir = '',
    [string]$EventsFile = '',
    [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
if ($EventsFile -and -not (Test-Path -LiteralPath $EventsFile)) {
    throw "EventsFile not found: $EventsFile"
}
if (-not $ProfileDir) { $ProfileDir = "C:\Users\44762\.dsh\profiles\$Profile" }
$here = $PSScriptRoot
$out = Join-Path $here 'runs\c333'

$stateMap = @{
    brief   = '回答只用一句话，不加限定、不补例外。'
    verbose = '先拆两层，给结论后说明能证明到什么程度，再补一个例外。'
}
if (-not $StateText) { $StateText = $stateMap[$State] }

if ($DryRun) {
    $stateFile = Join-Path $here 'probe-plugin\state.json'
    $stateJson = @{ state = $State; text = $StateText } | ConvertTo-Json -Compress
    $credFile = 'C:\Users\44762\.dsh\.credentials.yaml'
    $nodeExe = if ($env:DSH_NODE_EXECUTABLE) { $env:DSH_NODE_EXECUTABLE } else { '<env DSH_NODE_EXECUTABLE 未设置>' }
    $binPath = if ($env:DSH_INSTALL_DIR) { Join-Path $env:DSH_INSTALL_DIR 'lib/bin.js' } else { '<env DSH_INSTALL_DIR 未设置>\lib\bin.js' }
    $procArgs = '--profile ' + $Profile + ' --json "' + ($Question -replace '"', '\"') + '"'

    Write-Output '--- DryRun: 只打印将要执行的操作，不写文件、不启动子进程 ---'
    if ($EventsFile) {
        Write-Output ("[1] New-Item -ItemType Directory -Force -Path '{0}'" -f $out)
        Write-Output ("[2] 读取事件文件: {0}（只做分类，不跑模型）" -f $EventsFile)
        Write-Output ("[3] 写入: {0}" -f (Join-Path $out "$Tag.events.jsonl"))
        Write-Output ("[4] 写入: {0}" -f (Join-Path $out "$Tag.stderr.txt"))
        Write-Output ("[5] 解析事件后写入: {0}" -f (Join-Path $out "$Tag.records.jsonl"))
        Write-Output ("[6] 打印汇总: tag={0} profile={1} exit=... elapsed=..." -f $Tag, $Profile)
    }
    else {
        Write-Output ("[1] New-Item -ItemType Directory -Force -Path '{0}'" -f $out)
        Write-Output ("[2] 写入状态文件: {0}" -f $stateFile)
        Write-Output ("    内容: {0}" -f $stateJson)
        Write-Output ("[3] Get-FileHash '{0}' -Algorithm SHA256  → preHash" -f $stateFile)
        Write-Output ("[4] 读取凭据: {0}（取 DEEPSEEK_API_KEY，DryRun 不显示其值）" -f $credFile)
        Write-Output ("[5] 启动子进程: '{0}' '{1}' {2}" -f $nodeExe, $binPath, $procArgs)
        Write-Output ("    环境变量: ELECTRON_RUN_AS_NODE=1 DSH_PROFILE={0} DSH_PROFILE_DIR='{1}' DSH_HOME=C:\Users\44762\.dsh DEEPSEEK_API_KEY=<运行时读取>" -f $Profile, $ProfileDir)
        Write-Output '    重定向 stdout/stderr（UTF-8），等待上限 180000 ms'
        Write-Output ("[6] Get-FileHash '{0}' -Algorithm SHA256  → postHash" -f $stateFile)
        Write-Output ("[7] 写入: {0} 和 {1}" -f (Join-Path $out "$Tag.events.jsonl"), (Join-Path $out "$Tag.stderr.txt"))
        Write-Output ("[8] 解析 stdout 的 JSONL 事件，写入: {0}" -f (Join-Path $out "$Tag.records.jsonl"))
        Write-Output ("[9] 打印汇总: tag={0} profile={1} exit=<实际退出码> elapsed=<实际耗时>" -f $Tag, $Profile)
    }
    Write-Output '--- DryRun 结束：以上均未执行 ---'
    return
}

New-Item -ItemType Directory -Force -Path $out | Out-Null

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

$events = New-Object System.Collections.Generic.List[object]
foreach ($line in ($stdout -split "`r?`n")) {
    if (-not $line.Trim()) { continue }
    try { $events.Add(($line | ConvertFrom-Json)) } catch { }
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
                })
        }
    }
}

$lines = @()
foreach ($r in $records) { $lines += ($r | ConvertTo-Json -Compress) }
[System.IO.File]::WriteAllText((Join-Path $out "$Tag.records.jsonl"), (($lines -join "`r`n") + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))

$final = ($events | Where-Object { $_.type -eq 'final' } | Select-Object -First 1)
Write-Output ("tag={0} profile={1} exit={2} elapsed={3:N1}s" -f $Tag, $Profile, $exitCode, $elapsed)
Write-Output ("tool_call={0} MODEL={1} UNKNOWN={2}" -f $records.Count, @($records | Where-Object { $_.source -eq 'MODEL' }).Count, @($records | Where-Object { $_.source -eq 'UNKNOWN' }).Count)
Write-Output ("final 字符={0}" -f ($(if ($final) { $final.text.Length } else { 0 })))
