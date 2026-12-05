# 把基线仓库推送到远端（需要先提供远端 URL）
# 用法：.\tools\push-baseline.ps1 -Remote "https://github.com/<owner>/<repo>.git"
param(
    [Parameter(Mandatory = $true)][string]$Remote,
    [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
# 向上查找仓库根（含 .git 的目录），不依赖脚本所在层级
$root = $PSScriptRoot
while ($root -and -not (Test-Path (Join-Path $root '.git'))) {
    $parent = Split-Path -Parent $root
    if ($parent -eq $root) { break }
    $root = $parent
}
if (-not (Test-Path (Join-Path $root '.git'))) { Write-Host '找不到仓库根（.git）'; exit 1 }
Set-Location $root
$env:GIT_TERMINAL_PROMPT = '0'

# 1) 前置校验：必须是干净的工作区，否则不推
$dirty = @(git status --porcelain)
if ($dirty.Count -gt 0) {
    Write-Host "工作区不干净，拒绝推送："
    $dirty | Select-Object -First 10 | ForEach-Object { Write-Host ("  " + $_) }
    exit 2
}

# 2) 校验基线文件与哈希
$baseline = 'cf-eng-phase7/persona/p7-l-v0.6.1.patch.yml'
if (-not (Test-Path (Join-Path $root $baseline))) { Write-Host '基线 patch 缺失'; exit 3 }
$sha = (Get-FileHash (Join-Path $root $baseline) -Algorithm SHA256).Hash.Substring(0, 12)
Write-Host ("基线 patch sha256 = {0}" -f $sha)
if ($sha -ne '9FE44F9E1220') { Write-Host '基线哈希不等于 9FE44F9E1220，停止'; exit 4 }

# 3) 配置远端
$existing = git remote 2>$null
if ($existing -contains 'origin') { git remote set-url origin $Remote } else { git remote add origin $Remote }
Write-Host ("origin -> " + (git remote get-url origin))

# 4) 推送
$branch = (git rev-parse --abbrev-ref HEAD).Trim()
Write-Host ("分支: {0}  提交: {1}" -f $branch, (git log --oneline -1))
if ($DryRun) {
    Write-Host '--- dry run（不实际推送）---'
    git push --dry-run -u origin $branch
}
else {
    git push -u origin $branch
}
$code = $LASTEXITCODE
Write-Host ("push exit = {0}" -f $code)
if ($code -ne 0) { exit $code }

# 5) 推后核对远端 HEAD
if (-not $DryRun) {
    $remoteHead = (git ls-remote origin "refs/heads/$branch" 2>$null)
    Write-Host ("远端 HEAD: " + $remoteHead)
    if (-not $remoteHead) { Write-Host '远端未返回 HEAD，请人工核对'; exit 5 }
}
Write-Host '推送完成'
