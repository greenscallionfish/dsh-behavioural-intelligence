# 生成 runs/ 证据清单（每次跑完都应重跑）
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$runs = Join-Path $here 'runs'
$out  = Join-Path $runs 'MANIFEST.md'

function Get-Purpose([string]$rel) {
    if ($rel -match '^r2\\T(\d)-([AB])\.txt$') {
        $t = @{ '1' = '一句话约束'; '2' = '≤10 汉字'; '3' = '只输出数字'; '4' = '纯列表'; '5' = '禁反问' }[$matches[1]]
        $side = if ($matches[2] -eq 'A') { 'base' } else { 'persona' }
        return "C3.2-R2 $t / $side"
    }
    if ($rel -match '^demo\\q(\d)-([AB])\.txt$') {
        $side = if ($matches[2] -eq 'A') { 'base' } else { 'persona' }
        return "C3.2 演示 q$($matches[1]) / $side"
    }
    if ($rel -match '^brief\\b(\d)-([AB])\.txt$') {
        $side = if ($matches[2] -eq 'A') { 'base' } else { 'persona' }
        return "简短指令测试 b$($matches[1]) / $side"
    }
    if ($rel -match '^(A|B)-persona|^(A|B)-base') { return '首次 A/B（缺凭据，0 输出）' }
    if ($rel -match '^A2-base|^B2-persona') { return 'C3.2 注入凭据后的 A/B' }
    if ($rel -match '^persona-002\.jsonl$') { return '事件流运行（GUI 等待失败，0 字节）' }
    if ($rel -match '^sample-marked\.txt$') { return '计量器验证样本' }
    if ($rel -match 'pre-step-log\.jsonl$') { return 'C3.3.5 agent/pre-step 只读探针日志' }
    if ($rel -match '^t\.(ps1|out|err)$') { return '进程等待链验证' }
    return '未分类'
}

$files = @(Get-ChildItem $runs -Recurse -File | Where-Object { $_.Name -ne 'MANIFEST.md' } | Sort-Object FullName)
$lines = New-Object System.Collections.Generic.List[string]
$lines.Add('# runs/ 证据清单（自动生成）')
$lines.Add('')
$lines.Add("生成时间：$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')　条目数：$($files.Count)")
$lines.Add('')
$lines.Add('| 相对路径 | 字节 | sha256(12) | 用途 |')
$lines.Add('|---|---|---|---|')
foreach ($f in $files) {
    $rel = $f.FullName.Substring($runs.Length + 1)
    $sha = 'n/a'
    try { $sha = (Get-FileHash $f.FullName -Algorithm SHA256).Hash.Substring(0, 12) }
    catch { $sha = 'locked' }
    $lines.Add(("| {0} | {1} | {2} | {3} |" -f $rel, $f.Length, $sha, (Get-Purpose $rel)))
}
$lines.Add('')
$lines.Add('纪律：任何新增运行产物必须先重跑本脚本，再在对应文档中按文件名引用；否则视为无溯源证据。')
[System.IO.File]::WriteAllText($out, ($lines -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
Write-Output ("manifest entries = {0}" -f $files.Count)
