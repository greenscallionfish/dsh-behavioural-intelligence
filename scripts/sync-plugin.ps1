# 把仓库里的插件产品文件同步到已安装插件目录（默认 D:\dsh-plugins\dsh-behavioral-intelligence），并校验一致性。
# 仓库是唯一真源；已安装插件目录只是部署副本。
param(
    [string]$PluginDir = 'D:\dsh-plugins\dsh-behavioral-intelligence'
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$fail = 0

$files = @('index.js', 'cordis.patch.yml', 'package.json', 'README.md', 'README.en.md', 'icon.svg', 'switch-variant.mjs', 'CHANGELOG.md', 'LICENSE')
$dirs = @('src', 'locale', 'docs', 'evals', 'variants')

foreach ($f in $files) {
    $src = Join-Path $repo $f
    if (-not (Test-Path $src)) { continue }
    Copy-Item $src (Join-Path $PluginDir $f) -Force
}
foreach ($d in $dirs) {
    $src = Join-Path $repo $d
    if (-not (Test-Path $src)) { continue }
    $dst = Join-Path $PluginDir $d
    if (Test-Path $dst) { Remove-Item $dst -Recurse -Force }
    Copy-Item $src $dst -Recurse -Force
}

# 校验：仓库与插件目录中产品文件哈希一致
$all = @()
foreach ($f in $files) { if (Test-Path (Join-Path $repo $f)) { $all += (Join-Path $repo $f) } }
foreach ($d in $dirs) {
    $src = Join-Path $repo $d
    if (Test-Path $src) { $all += (Get-ChildItem $src -Recurse -File | ForEach-Object { $_.FullName }) }
}
foreach ($f in $all) {
    $rel = $f.Substring($repo.Length).TrimStart('\')
    $a = (Get-FileHash $f -Algorithm SHA256).Hash
    $b = (Get-FileHash (Join-Path $PluginDir $rel) -Algorithm SHA256).Hash
    if ($a -ne $b) { Write-Output ('MISMATCH ' + $rel); $fail++ }
}
Write-Output ("synced files=" + $all.Count + " mismatch=" + $fail)
if ($fail -ne 0) { exit 1 }
