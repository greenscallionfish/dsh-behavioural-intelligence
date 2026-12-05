# R1.1 表达库机械检查
# 用法: powershell -NoProfile -File .\check-library.ps1
# 退出码: 0 = 通过; 1 = 存在失败项
$ErrorActionPreference = 'Stop'

$here = $PSScriptRoot
$libDaily = Join-Path $here 'library-daily.md'
$libEng = Join-Path $here 'library-engineering.md'
$termsMd = Join-Path $here 'terms.md'

$FUNCS = @('概念拆分','否定与限定','概念纠正','正式化扩写','替代解释','术语精确','证据与风险','让步转折','自我审查','行动意向')
$TPL = @('严格来说','更准确地说','需要说明的是','需要注意的是','换句话说')
$CHECK = @('拆分形','账本形','让位形')

$fail = New-Object System.Collections.Generic.List[string]
$entries = New-Object System.Collections.Generic.List[object]

function Read-Lib {
    param([string]$Path, [string]$Layer, [string]$Prefix)
    if (-not (Test-Path -LiteralPath $Path)) { $fail.Add("缺失文件: $Path"); return @() }
    $out = New-Object System.Collections.Generic.List[object]
    foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $Path)) {
        if ($ln -notmatch '^\|\s*' + $Prefix + '-\d{2}\s*\|') { continue }
        $cells = @($ln.Trim().Trim('|').Split('|'))
        if ($cells.Count -lt 5) { $fail.Add("${Path}: 列数不足 -> $ln"); continue }
        $out.Add([pscustomobject]@{
            id     = $cells[0].Trim()
            func   = $cells[1].Trim()
            node   = $cells[2].Trim()
            expr   = $cells[3].Trim()
            usage  = $cells[4].Trim()
            layer  = $Layer
        })
    }
    return $out
}

$daily = Read-Lib -Path $libDaily -Layer 'daily' -Prefix 'D'
$eng = Read-Lib -Path $libEng -Layer 'eng' -Prefix 'E'
foreach ($e in $daily) { $entries.Add($e) }
foreach ($e in $eng) { $entries.Add($e) }

if ($daily.Count -eq 0) { $fail.Add('日常库未解析到任何条目') }
if ($eng.Count -eq 0) { $fail.Add('工程库未解析到任何条目') }

# 1. 字段合法性
foreach ($e in $entries) {
    if ($e.func -notin $FUNCS) { $fail.Add("$($e.id): 功能槽非法 '$($e.func)'") }
    if ($e.expr -notmatch '「.*」') { $fail.Add("$($e.id): 表达未用「」包裹") }
    if ([string]::IsNullOrWhiteSpace($e.usage)) { $fail.Add("$($e.id): 用法列为空") }
    if ($e.layer -eq 'eng') {
        if ($e.node -notmatch '^N[1-6]$') { $fail.Add("$($e.id): 工程条目节点非法 '$($e.node)'") }
    }
    else {
        if ($e.node -ne '-') { $fail.Add("$($e.id): 日常条目节点列应为 '-'，实为 '$($e.node)'") }
    }
}

# 2. 重复表达
$seen = @{}
foreach ($e in $entries) {
    $k = ($e.expr -replace '\s', '')
    if ($seen.ContainsKey($k)) { $fail.Add("重复表达: $($e.id) 与 $($seen[$k])") } else { $seen[$k] = $e.id }
}

# 3. 每层每槽 >= 3 条；每层总数 >= 30
foreach ($layer in @('daily', 'eng')) {
    $sub = @($entries | Where-Object { $_.layer -eq $layer })
    if ($sub.Count -lt 30) { $fail.Add("$layer 层条目数 $($sub.Count) < 30") }
    foreach ($f in $FUNCS) {
        $n = @($sub | Where-Object { $_.func -eq $f }).Count
        if ($n -lt 3) { $fail.Add("$layer / $f 只有 $n 条 (<3)") }
    }
}

# 4. 模板词频次（每层 <= 4）
foreach ($layer in @('daily', 'eng')) {
    $text = (@($entries | Where-Object { $_.layer -eq $layer }) | ForEach-Object { $_.expr }) -join "`n"
    foreach ($t in $TPL) {
        $c = ([regex]::Matches($text, [regex]::Escape($t))).Count
        if ($c -gt 4) { $fail.Add("$layer 层模板词 '$t' 出现 $c 次 (>4)") }
    }
}

# 5. 同槽内 3 字前缀不得重复
foreach ($layer in @('daily', 'eng')) {
    foreach ($f in $FUNCS) {
        $group = @($entries | Where-Object { $_.layer -eq $layer -and $_.func -eq $f })
        $prefixes = @{}
        foreach ($e in $group) {
            $plain = ($e.expr -replace '[「」『』\s]', '')
            if ($plain.Length -lt 3) { $fail.Add("$($e.id): 表达过短"); continue }
            $p = $plain.Substring(0, 3)
            if ($prefixes.ContainsKey($p)) { $fail.Add("${layer} / ${f}: 前缀 '$p' 重复 ($($prefixes[$p]) 与 $($e.id))") }
            else { $prefixes[$p] = $e.id }
        }
    }
}

# 6. 术语库每个术语必须在工程库出现
$termRows = @()
if (Test-Path -LiteralPath $termsMd) {
    foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $termsMd)) {
        if ($ln -match '^\|\s*([^\|\s]+)\s*\|') {
            $t = $matches[1]
            if ($t -ne '术语' -and $t -notmatch '^-+$') { $termRows += $t }
        }
    }
}
else { $fail.Add('缺失 terms.md') }
$engText = (@($entries | Where-Object { $_.layer -eq 'eng' }) | ForEach-Object { $_.expr }) -join "`n"
foreach ($t in $termRows) {
    if ($engText -notmatch [regex]::Escape($t)) { $fail.Add("术语 '$t' 未在工程库中出现") }
}

# 输出
Write-Output '--- 规模 ---'
Write-Output ("日常库 {0} 条 | 工程库 {1} 条 | 术语 {2} 个" -f $daily.Count, $eng.Count, $termRows.Count)
Write-Output '--- 功能槽覆盖 ---'
foreach ($f in $FUNCS) {
    $d = @($daily | Where-Object { $_.func -eq $f }).Count
    $e = @($eng | Where-Object { $_.func -eq $f }).Count
    Write-Output ("{0,-6} 日常 {1}  工程 {2}" -f $f, $d, $e)
}

if ($fail.Count -gt 0) {
    Write-Output '--- 失败项 ---'
    foreach ($x in $fail) { Write-Output "FAIL $x" }
    Write-Output ("RESULT: FAIL ({0} 项)" -f $fail.Count)
    exit 1
}
Write-Output 'RESULT: PASS'
exit 0
