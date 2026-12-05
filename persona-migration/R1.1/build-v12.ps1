# 由 v1.1 生成 v1.2 候选版本
# 仅按 owner 批准的四项裁定修改「类别」列；其余列逐字保留；不新增条目。
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot

# 批准的类别变更（id -> 新类别）
$remap = @{
    'N-02' = '概念纠正'   # 裁定①：B-03 改归概念纠正
    'N-16' = '反复限定'   # 裁定④：B-10 改归反复限定
    'N-10' = '自我修正'   # 裁定②：拆族，归自我修正
    'N-11' = '自我修正'   # 裁定②：拆族，归自我修正
    'N-19' = '自我修正'   # 裁定②：拆族（B-05 判为自我修正）
}
# 裁定③：N-07 / N-18 不合并，保持独立（无需改动，仅记录）

$files = @(
    @{ src = 'library-daily-v1.1.md';       dst = 'library-daily-v1.2.md';       title = '日常表达库 v1.2（候选）' },
    @{ src = 'library-engineering-v1.1.md'; dst = 'library-engineering-v1.2.md'; title = '工程语言人格库 v1.2（候选）' }
)

$changed = @()
foreach ($f in $files) {
    $srcPath = Join-Path $here $f.src
    $dstPath = Join-Path $here $f.dst
    $out = New-Object System.Collections.Generic.List[string]
    $out.Add("# $($f.title)")
    $out.Add('')
    $out.Add('由 `' + $f.src + '` 机器生成（`build-v12.ps1`）：仅按 2026-12-05 owner 裁定修改「类别」列，其余列逐字保留，未新增/删除条目。')
    $out.Add('本次变更：N-02→概念纠正；N-16→反复限定；N-10/N-11/N-19→自我修正；N-12 保持自我推翻；N-07/N-18 保持独立（裁定③不合并）。')
    $out.Add('')
    foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $srcPath)) {
        if ($ln -notmatch '^\|\s*[DEN]-\d{2}\s*\|') { continue }
        $c = @($ln.Trim().Trim('|').Split('|') | ForEach-Object { $_.Trim() })
        $id = $c[0]
        $old = $c[2]
        if ($remap.ContainsKey($id)) {
            if ($old -ne $remap[$id]) {
                $changed += ("{0}: {1} -> {2}" -f $id, $old, $remap[$id])
            }
            $c[2] = $remap[$id]
        }
        $out.Add('| ' + ($c -join ' | ') + ' |')
    }
    [System.IO.File]::WriteAllText($dstPath, ($out -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
    Write-Output ("{0}: {1} 条" -f $f.dst, (@($out | Where-Object { $_ -match '^\|\s*[DEN]-\d{2}\s*\|' }).Count))
}
Write-Output '--- 变更 ---'
$changed | ForEach-Object { Write-Output "  $_" }
Write-Output ("变更条数 = {0}" -f $changed.Count)
