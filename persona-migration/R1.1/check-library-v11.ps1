# R1.1 v1.1 一致性检查
# 校验：状态/类别/节点合法、无重复表达、10 槽 + 5 族全覆盖、
#       来源可回溯、P/C 数量与验收表处置一致、同类别 3 字前缀不重复、
#       模板词不超载、执行规范与人格库分家未串
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot

$dailyMd  = Join-Path $here 'library-daily-v1.1.md'
$engMd    = Join-Path $here 'library-engineering-v1.1.md'
$wfMd     = Join-Path $here 'engineering-workflow.md'
$reviewMd = Join-Path $here 'review\R1.1-A-REVIEW-2026-12-05.md'

$SLOTS = @('概念拆分','否定与限定','概念纠正','正式化扩写','替代解释','术语精确','证据与风险','让步转折','自我审查','行动意向')
$FAMS  = @('过度解释','反复限定','主动纠正','自我推翻','干燥幽默')
$TPL   = @('严格来说','更准确地说','需要说明的是','需要注意的是','换句话说')

$fail = New-Object System.Collections.Generic.List[string]

function Read-Rows {
    param([string]$Path, [string]$Pattern, [string]$Layer)
    if (-not (Test-Path -LiteralPath $Path)) { $fail.Add("缺失文件: $Path"); return @() }
    $out = New-Object System.Collections.Generic.List[object]
    foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $Path)) {
        if ($ln -notmatch $Pattern) { continue }
        $c = @($ln.Trim().Trim('|').Split('|'))
        if ($c.Count -lt 6) { $fail.Add("${Layer}: 列数不足 -> $ln"); continue }
        $out.Add([pscustomobject]@{
            id = $c[0].Trim(); status = $c[1].Trim(); cat = $c[2].Trim(); node = $c[3].Trim()
            expr = $c[4].Trim(); src = $c[6].Trim(); layer = $Layer
        })
    }
    return $out
}

$daily = Read-Rows -Path $dailyMd -Pattern '^\|\s*[DN]-\d{2}\s*\|' -Layer 'daily'
$eng   = Read-Rows -Path $engMd   -Pattern '^\|\s*[EN]-\d{2}\s*\|' -Layer 'eng'
$all = New-Object System.Collections.Generic.List[object]
foreach ($x in $daily) { $all.Add($x) }
foreach ($x in $eng)   { $all.Add($x) }

# 1. 状态 / 类别 / 节点 / 引号
foreach ($x in $all) {
    if ($x.status -notin @('P','C','N')) { $fail.Add("$($x.id): 状态非法 '$($x.status)'") }
    if (($SLOTS -notcontains $x.cat) -and ($FAMS -notcontains $x.cat)) { $fail.Add("$($x.id): 类别非法 '$($x.cat)'") }
    if ($x.expr -notmatch '「.+」') { $fail.Add("$($x.id): 表达未用「」包裹") }
    if ($x.layer -eq 'eng') { if ($x.node -notmatch '^N[1-6]$') { $fail.Add("$($x.id): 工程节点非法 '$($x.node)'") } }
    else { if ($x.node -ne '-') { $fail.Add("$($x.id): 日常节点应为 '-'") } }
    if ($x.src -eq '') { $fail.Add("$($x.id): 来源为空") }
}

# 2. 重复表达
$seen = @{}
foreach ($x in $all) { $k = ($x.expr -replace '\s',''); if ($seen.ContainsKey($k)) { $fail.Add("重复表达: $($x.id) 与 $($seen[$k])") } else { $seen[$k] = $x.id } }

# 3. 覆盖：10 槽 + 5 族
$cats = @($all | ForEach-Object { $_.cat })
foreach ($s in $SLOTS) { if ($cats -notcontains $s) { $fail.Add("功能槽未覆盖: $s") } }
foreach ($f in $FAMS)  { if ($cats -notcontains $f)  { $fail.Add("语气族未覆盖: $f") } }

# 4. 验收表：每个原 id 恰出现一次，处置统计与 v1.1 一致
$disp = @{}
if (-not (Test-Path -LiteralPath $reviewMd)) { $fail.Add('缺失验收表') }
else {
    foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $reviewMd)) {
        if ($ln -notmatch '^\|\s*([DE]-\d{2})\s*\|') { continue }
        $c = @($ln.Trim().Trim('|').Split('|'))
        $id = $c[0].Trim(); $d = $c[2].Trim()
        if ($disp.ContainsKey($id)) { $fail.Add("验收表重复登记: $id") }
        $disp[$id] = $d
    }
    for ($i = 1; $i -le 40; $i++) {
        foreach ($p in @('D','E')) {
            $id = ('{0}-{1:00}' -f $p, $i)
            if (-not $disp.ContainsKey($id)) { $fail.Add("验收表缺 $id") }
        }
    }
    # P/C 数量对账
    foreach ($layer in @('daily','eng')) {
        $prefix = if ($layer -eq 'daily') { 'D' } else { 'E' }
        $expP = @($disp.Keys | Where-Object { $_ -like "$prefix-*" -and $disp[$_] -like 'P*' }).Count
        $expC = @($disp.Keys | Where-Object { $_ -like "$prefix-*" -and $disp[$_] -like 'C*' }).Count
        $gotP = @($all | Where-Object { $_.layer -eq $layer -and $_.status -eq 'P' }).Count
        $gotC = @($all | Where-Object { $_.layer -eq $layer -and $_.status -eq 'C' }).Count
        if ($expP -ne $gotP) { $fail.Add("$layer P 数不符: 验收 $expP vs 库 $gotP") }
        if ($expC -ne $gotC) { $fail.Add("$layer C 数不符: 验收 $expC vs 库 $gotC") }
    }
    # 来源可回溯
    foreach ($x in $all) {
        if ($x.src -eq '新增') { continue }
        if ($x.src -match '^([DE]-\d{2})') { if (-not $disp.ContainsKey($matches[1])) { $fail.Add("$($x.id): 来源 $($matches[1]) 不在验收表") } }
        else { $fail.Add("$($x.id): 来源格式非法 '$($x.src)'") }
    }
}

# 5. 同类别 3 字前缀不重复
foreach ($layer in @('daily','eng')) {
    $catsInLayer = @($all | Where-Object { $_.layer -eq $layer } | ForEach-Object { $_.cat } | Sort-Object -Unique)
    foreach ($c in $catsInLayer) {
        $g = @($all | Where-Object { $_.layer -eq $layer -and $_.cat -eq $c })
        $pre = @{}
        foreach ($x in $g) {
            $plain = ($x.expr -replace '[「」『』\s]','')
            if ($plain.Length -lt 3) { $fail.Add("$($x.id): 表达过短"); continue }
            $k = $plain.Substring(0,3)
            if ($pre.ContainsKey($k)) { $fail.Add("${layer}/${c}: 前缀 '$k' 重复 ($($pre[$k]) vs $($x.id))") } else { $pre[$k] = $x.id }
        }
    }
}

# 6. 模板词
foreach ($layer in @('daily','eng')) {
    $t = (@($all | Where-Object { $_.layer -eq $layer } | ForEach-Object { $_.expr }) -join "`n")
    foreach ($w in $TPL) {
        $n = ([regex]::Matches($t,[regex]::Escape($w))).Count
        if ($n -gt 4) { $fail.Add("${layer} 模板词 '$w' 出现 $n 次 (>4)") }
    }
}

# 7. 执行规范分家：WF 条目不得混进人格库
if (-not (Test-Path -LiteralPath $wfMd)) { $fail.Add('缺失 engineering-workflow.md') }
else {
    $wf = @(Select-String -LiteralPath $wfMd -Pattern '^\|\s*WF-\d{2}\s*\|')
    if ($wf.Count -lt 1) { $fail.Add('执行规范文件无条目') }
    foreach ($x in $all) { if ($x.id -like 'WF-*') { $fail.Add("人格库混入流程条目 $($x.id)") } }
}

# 输出
Write-Output '--- 规模 ---'
Write-Output ("日常 v1.1={0} 条（P={1} C={2} N={3}）" -f $daily.Count, @($daily|Where-Object{$_.status -eq 'P'}).Count, @($daily|Where-Object{$_.status -eq 'C'}).Count, @($daily|Where-Object{$_.status -eq 'N'}).Count)
Write-Output ("工程 v1.1={0} 条（P={1} C={2} N={3}）" -f $eng.Count, @($eng|Where-Object{$_.status -eq 'P'}).Count, @($eng|Where-Object{$_.status -eq 'C'}).Count, @($eng|Where-Object{$_.status -eq 'N'}).Count)
Write-Output ("验收入库 {0} 条 | 类别 {1} 个" -f $disp.Count, ($cats | Sort-Object -Unique).Count)

if ($fail.Count -gt 0) {
    Write-Output '--- 失败项 ---'
    foreach ($x in $fail) { Write-Output "FAIL $x" }
    Write-Output ("RESULT: FAIL ({0} 项)" -f $fail.Count)
    exit 1
}
Write-Output 'RESULT: PASS'
exit 0
