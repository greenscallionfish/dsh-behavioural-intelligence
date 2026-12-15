# P8-C3.3.3 隔离执行器（profile 可指定）
# 用法:
#   .\run-isolated.ps1 -Question "..." [-State brief|verbose] [-Tag name] [-Profile p8-carrier]
#   .\run-isolated.ps1 -Question x -EventsFile <已有事件文件> -Tag name   # 只分类，不跑模型
#   .\run-isolated.ps1 -Question x [-DryRun]   # 只打印将执行的命令，不落盘、不启动进程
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
    $sf = Join-Path $here 'probe-plugin\state.json'
    Write-Output ("[DryRun] New-Item -ItemType Directory -Force -Path '{0}'" -f $out)
    if ($EventsFile) {
        Write-Output ("[DryRun] Get-Content -Raw -Encoding UTF8 '{0}'" -f $EventsFile)
    }
    else {
        $stateJson = @{ state = $State; text = $StateText } | ConvertTo-Json -Compress
        Write-Output ("[DryRun] [System.IO.File]::WriteAllText('{0}', '{1}', UTF8无BOM)" -f $sf, $stateJson)
        Write-Output ("[DryRun] Get-FileHash '{0}' -Algorithm SHA256" -f $sf)
        Write-Output "[DryRun] Get-Content -LiteralPath 'C:\Users\44762\.dsh\.credentials.yaml' -Encoding UTF8  # 提取 DEEPSEEK_API_KEY（不打印明文）"
        $bin = if ($env:DSH_INSTALL_DIR) { Join-Path $env:DSH_INSTALL_DIR 'lib/bin.js' } else { '<DSH_INSTALL_DIR>\lib\bin.js' }
        $node = if ($env:DSH_NODE_EXECUTABLE) { $env:DSH_NODE_EXECUTABLE } else { '<DSH_NODE_EXECUTABLE>' }
        $argLine = '"' + $bin + '" --profile ' + $Profile + ' --json "' + ($Question -replace '"', '\"') + '"'
        Write-Output ("[DryRun] {0} {1}" -f $node, $argLine)
        Write-Output ("[DryRun] env: ELECTRON_RUN_AS_NODE=1 DSH_PROFILE={0} DSH_PROFILE_DIR='{1}' DSH_HOME='C:\Users\44762\.dsh' DEEPSEEK_API_KEY=<masked>" -f $Profile, $ProfileDir)
        Write-Output ("[DryRun] Get-FileHash '{0}' -Algorithm SHA256" -f $sf)
    }
    Write-Output ("[DryRun] [System.IO.File]::WriteAllText('{0}', <stdout>, UTF8无BOM)" -f (Join-Path $out "$Tag.events.jsonl"))
    Write-Output ("[DryRun] [System.IO.File]::WriteAllText('{0}', <stderr>, UTF8无BOM)" -f (Join-Path $out "$Tag.stderr.txt"))
    Write-Output ("[DryRun] 分类事件后 [System.IO.File]::WriteAllText('{0}', <records>, UTF8无BOM)" -f (Join-Path $out "$Tag.records.jsonl"))
    Write-Output ("[DryRun] 输出汇总: tag={0} profile={1}" -f $Tag, $Profile)
    exit 0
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
