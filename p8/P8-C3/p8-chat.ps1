# P8 体验入口
# 用法：
#   .\p8-chat.ps1 "你的问题"                  # 人格版（默认 brief 状态）
#   .\p8-chat.ps1 "你的问题" -State verbose   # 人格版 + verbose 状态
#   .\p8-chat.ps1 "你的问题" -Base            # 对照组（无人格注入）
param(
    [Parameter(Mandatory = $true)][string]$Q,
    [ValidateSet('brief', 'verbose')][string]$State = 'brief',
    [switch]$Base
)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot

# 1) 若选择了状态，先写进探针（A 方案：显式写，不靠记忆）
if (-not $Base) {
    $map = @{
        brief   = '回答只用一句话，不加限定、不补例外。'
        verbose = '先拆两层，给结论后说明能证明到什么程度，再补一个例外。'
    }
    $json = @{ state = $State; text = $map[$State] } | ConvertTo-Json -Compress
    [System.IO.File]::WriteAllText((Join-Path $here 'probe-plugin\state.json'), $json, (New-Object System.Text.UTF8Encoding($false)))
}

# 2) 从本机凭据取 key（不落盘、不打印）
$key = $null
foreach ($ln in (Get-Content -LiteralPath 'C:\Users\44762\.dsh\.credentials.yaml' -Encoding UTF8)) {
    if ($ln -match '^\s*DEEPSEEK_API_KEY:\s*(\S+)\s*$') { $key = $matches[1]; break }
}
if (-not $key) { Write-Host '找不到 DEEPSEEK_API_KEY'; exit 3 }

# 3) 运行隔离载体
$profile = if ($Base) { 'p8-carrier-base' } else { 'p8-carrier' }
$bin = Join-Path $env:DSH_INSTALL_DIR 'lib/bin.js'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $env:DSH_NODE_EXECUTABLE
$safeQ = $Q -replace '\\', '\\\\' -replace '"', '\"' -replace "`r?`n", ' '
$psi.Arguments = '"' + $bin + '" --profile ' + $profile + ' "' + $safeQ + '"'
$psi.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
$psi.EnvironmentVariables['DSH_PROFILE'] = $profile
$psi.EnvironmentVariables['DSH_PROFILE_DIR'] = "C:\Users\44762\.dsh\profiles\$profile"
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
$out = $p.StandardOutput.ReadToEnd()
$p.WaitForExit(180000) | Out-Null
$sw.Stop()

$tag = if ($Base) { 'BASE' } else { "PERSONA/$State" }
Write-Host ("--- [{0}] {1:N1}s ---" -f $tag, $sw.Elapsed.TotalSeconds) -ForegroundColor DarkGray
Write-Host $out.Trim()
if ($p.ExitCode -ne 0) {
    Write-Host '--- stderr ---' -ForegroundColor DarkYellow
    Write-Host $errTask.Result.Trim()
}
$key = $null
