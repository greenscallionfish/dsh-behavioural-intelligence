# P8-C4 运行时能力审计一致性检查
# 校验：7 项能力齐全、结论合法、所引包名在安装中真实存在、未创建 patch、声明了零运行验证
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$doc  = Join-Path $here 'C4-DSH-RUNTIME-CAPABILITY-AUDIT.md'
$fail = New-Object System.Collections.Generic.List[string]
$t = Get-Content -Raw -Encoding UTF8 -LiteralPath $doc

# 1. 七项能力
$ids = @('C4-01','C4-02','C4-03','C4-04','C4-05','C4-06','C4-07')
$rows = @{}
foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $doc)) {
    if ($ln -match '^\|\s*(C4-0[1-7])\s*\|') {
        $c = @($ln.Trim().Trim('|').Split('|') | ForEach-Object { $_.Trim() })
        $rows[$c[0]] = $c[2]
    }
}
foreach ($i in $ids) {
    if (-not $rows.ContainsKey($i)) { $fail.Add("缺能力行 $i"); continue }
    if ($rows[$i] -notmatch '已核实|待验证|部分支持|不支持|未知') { $fail.Add("$i 结论非法: $($rows[$i])") }
}
Write-Output ("能力行 = {0}/7" -f $rows.Count)

# 2. 引用的包必须在安装中真实存在
$list = @()
try {
    $js = "console.log(require('fs').readdirSync(require('path').dirname(process.env.DSH_INSTALL_DIR)).join('\n'))"
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $env:DSH_NODE_EXECUTABLE
    $psi.Arguments = '-e "' + $js + '"'
    $psi.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
    $psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8
    $p = [System.Diagnostics.Process]::Start($psi)
    $errTask = $p.StandardError.ReadToEndAsync()
    $out = $p.StandardOutput.ReadToEnd()
    $p.WaitForExit()
    $list = @($out -split "`r?`n" | Where-Object { $_ })
}
catch { $fail.Add("无法取得安装包清单: $($_.Exception.Message)") }
Write-Output ("安装包数 = {0}" -f $list.Count)
if ($list.Count -lt 100) { $fail.Add('包清单异常（应 300+）') }

$nonPackage = @('dsh-doc')  # 技能名，不是 npm 包
$cited = @([regex]::Matches($t, '`((?:dsh|cordis)[a-z0-9\-]*)`') | ForEach-Object { $_.Groups[1].Value } | Where-Object { $nonPackage -notcontains $_ } | Sort-Object -Unique)
$missing = @($cited | Where-Object { $list -notcontains $_ })
Write-Output ("引用包 = {0}，其中不存在 = {1}" -f $cited.Count, $missing.Count)
if ($missing.Count) { $fail.Add("引用不存在的包: $($missing -join ', ')") }

# 3. 边界声明
if ($t -notmatch '零运行验证|未运行') { $fail.Add('未声明「零运行验证」') }
if ($t -notmatch '未解包') { $fail.Add('未声明「未解包 asar」') }
$patch = @(Get-ChildItem (Split-Path -Parent $here) -Recurse -Include *.patch.yml, *.patch.yaml -File -ErrorAction SilentlyContinue)
Write-Output ("P8 内 patch = {0}" -f $patch.Count)
if ($patch.Count -ne 0) { $fail.Add('存在 patch 文件，与「未修改 DSH」矛盾') }

if ($fail.Count -gt 0) {
    Write-Output '--- 失败项 ---'
    foreach ($x in $fail) { Write-Output "FAIL $x" }
    Write-Output ("RESULT: FAIL ({0} 项)" -f $fail.Count)
    exit 1
}
Write-Output 'RESULT: PASS'
exit 0
