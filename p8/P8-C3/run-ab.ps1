# P8-C3.2 A/B 运行器
# A = p8-carrier-base（无注入）  B = p8-carrier（有 personaPrefix）
# 要求：stdout/stderr 分开落盘；真实 ExitCode；5 分钟硬超时；超时标记 TIMEOUT；监控子进程
param(
    [string]$Task = '1+1 等于几？请简单回答。',
    [int]$TimeoutSec = 300,
    [string]$OutDir = 'D:\dsh-codex-behavioural-intelligence\p8\P8-C3\runs'
)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$bin = Join-Path $env:DSH_INSTALL_DIR 'lib/bin.js'
$exe = $env:DSH_NODE_EXECUTABLE

function Invoke-Carrier {
    param([string]$Tag, [string]$Profile, [string]$Dir)
    $so = Join-Path $OutDir "$Tag.stdout.txt"
    $se = Join-Path $OutDir "$Tag.stderr.txt"
    $mt = Join-Path $OutDir "$Tag.meta.json"
    $sbOut = New-Object System.Text.StringBuilder
    $sbErr = New-Object System.Text.StringBuilder

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $exe
    $psi.Arguments = '"' + $bin + '" --profile ' + $Profile + ' "' + $Task + '"'
    $psi.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
    $psi.EnvironmentVariables['DSH_PROFILE'] = $Profile
    $psi.EnvironmentVariables['DSH_PROFILE_DIR'] = $Dir
    $psi.EnvironmentVariables['DSH_HOME'] = 'C:\Users\44762\.dsh'
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
    $psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8
    $psi.CreateNoWindow = $true

    $p = [System.Diagnostics.Process]::Start($psi)
    $p.add_OutputDataReceived({ param($s, $e) if ($null -ne $e.Data) { [void]$sbOut.AppendLine($e.Data) } })
    $p.add_ErrorDataReceived({ param($s, $e) if ($null -ne $e.Data) { [void]$sbErr.AppendLine($e.Data) } })
    $p.BeginOutputReadLine()
    $p.BeginErrorReadLine()

    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $timedOut = $false
    $peakChildren = 0
    while (-not $p.HasExited) {
        if ($sw.Elapsed.TotalSeconds -ge $TimeoutSec) { $timedOut = $true; break }
        try {
            $kids = @(Get-CimInstance Win32_Process -Filter "ParentProcessId=$($p.Id)" -ErrorAction SilentlyContinue)
            if ($kids.Count -gt $peakChildren) { $peakChildren = $kids.Count }
        } catch { }
        Start-Sleep -Seconds 3
    }

    $exitCode = $null
    if ($timedOut) {
        try { $p.Kill() } catch { }
        try { $p.WaitForExit(10000) | Out-Null } catch { }
        $exitCode = $null
    }
    else {
        # WaitForExit() 返回不代表异步读取已完成，显式等待流结束
        $p.WaitForExit()
        Start-Sleep -Milliseconds 500
        $exitCode = $p.ExitCode
    }
    $sw.Stop()

    [System.IO.File]::WriteAllText($so, $sbOut.ToString(), (New-Object System.Text.UTF8Encoding($false)))
    [System.IO.File]::WriteAllText($se, $sbErr.ToString(), (New-Object System.Text.UTF8Encoding($false)))
    $meta = [ordered]@{
        tag = $Tag; profile = $Profile; task = $Task
        exitCode = $exitCode; timedOut = $timedOut
        elapsedSec = [math]::Round($sw.Elapsed.TotalSeconds, 1)
        peakChildren = $peakChildren
        stdoutChars = $sbOut.Length; stderrChars = $sbErr.Length
    }
    [System.IO.File]::WriteAllText($mt, ($meta | ConvertTo-Json), (New-Object System.Text.UTF8Encoding($false)))
    Write-Output ("{0}: exit={1} timeout={2} {3}s out={4} err={5} children={6}" -f $Tag, $exitCode, $timedOut, $meta.elapsedSec, $sbOut.Length, $sbErr.Length, $peakChildren)
}

Invoke-Carrier -Tag 'A-base'    -Profile 'p8-carrier-base' -Dir 'C:\Users\44762\.dsh\profiles\p8-carrier-base'
Invoke-Carrier -Tag 'B-persona' -Profile 'p8-carrier'      -Dir 'C:\Users\44762\.dsh\profiles\p8-carrier'
Write-Output 'DONE'
