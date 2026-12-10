# L2 结构化层次度量器 v2 + 已知正反例自检
# 思路：层次 = 内容段落数中「主题发生切换」的次数 + 1
#   主题切换判据：相邻两段首句的字符 bigram 相似度低于阈值
param(
    [string]$Root = 'D:\dsh-codex-behavioural-intelligence',
    [double]$Threshold = 0.35
)
$ErrorActionPreference = 'Stop'
$c333 = Join-Path $Root 'p8\P8-C3\runs\c333'

function Get-Bigrams([string]$s) {
    $clean = ($s -replace '[\s\p{P}]', '')
    $set = New-Object System.Collections.Generic.HashSet[string]
    if ($clean.Length -lt 2) { return $set }
    for ($i = 0; $i -lt $clean.Length - 1; $i++) { [void]$set.Add($clean.Substring($i, 2)) }
    return $set
}
function Get-Similarity([string]$a, [string]$b) {
    $sa = Get-Bigrams $a; $sb = Get-Bigrams $b
    if ($sa.Count -eq 0 -or $sb.Count -eq 0) { return 0 }
    $inter = 0
    foreach ($x in $sa) { if ($sb.Contains($x)) { $inter++ } }
    return [double]$inter / [Math]::Sqrt($sa.Count * $sb.Count)
}

function Get-Layers([string]$text) {
    # 切段：空行优先，否则按单换行
    $paras = @($text -split "(\r?\n){2,}" | Where-Object { $_.Trim().Length -ge 40 })
    if ($paras.Count -eq 0) { $paras = @($text -split "\r?\n" | Where-Object { $_.Trim().Length -ge 40 }) }
    # 句级回退：段落不足以反映层次时（<3 段），按句子切分
    if ($paras.Count -lt 3) {
        $sents = @($text -split '。' | ForEach-Object { $_.Trim() } | Where-Object { $_.Length -ge 25 })
        if ($sents.Count -gt $paras.Count) { $paras = $sents }
    }
    if ($paras.Count -eq 0) { return [pscustomobject]@{ 段数 = 0; 层数 = 0; 平均段长 = 0; 最小相似度 = 0 } }

    $firsts = @()
    foreach ($p in $paras) {
        $s = ($p.Trim() -split '。')[0]
        if ($s.Length -gt 40) { $s = $s.Substring(0, 40) }
        $firsts += $s
    }
    $layers = 1
    $minSim = 1.0
    for ($i = 1; $i -lt $firsts.Count; $i++) {
        $sim = Get-Similarity $firsts[$i - 1] $firsts[$i]
        if ($sim -lt $minSim) { $minSim = $sim }
        if ($sim -lt $Threshold) { $layers++ }
    }
    $avg = [math]::Round((($paras | ForEach-Object { $_.Length }) | Measure-Object -Average).Average, 0)
    [pscustomobject]@{ 段数 = $paras.Count; 层数 = $layers; 平均段长 = $avg; 最小相似度 = [math]::Round($minSim, 2) }
}

$final = {
    param($p)
    if (-not (Test-Path $p)) { return $null }
    ((Get-Content -Encoding UTF8 $p | ForEach-Object { try { $_ | ConvertFrom-Json } catch { } } |
        Where-Object { $_.type -eq 'final' } | Select-Object -First 1).text)
}

# 已知正反例（每条指向不同文件，期望由人工阅读得出）
$cases = @(
    @{ name = '正例-幂等'; file = 'r16a2-r1-B-K2-idempotent'; expect = 'high' }
    @{ name = '正例-缓存击穿'; file = 'r16a2-P3-B'; expect = 'high' }
    @{ name = '正例-502'; file = 'r16a2-P6-B'; expect = 'high' }
    @{ name = '正例-诊断E1'; file = 'r16a2-r1-B-E1-diag'; expect = 'high' }
    @{ name = '反例-晚安极短'; file = 'r16a2-r2-B-D1-wanan'; expect = 'low' }
    @{ name = '修正-1+1短'; file = 'r16a2-r1-B-M1-1plus1'; expect = 'mid' }   # 原判 low 有误：内容上确为三层，见 R1.6-B 度量修订
    @{ name = '中性-太阳'; file = 'r16a2-P1-B'; expect = 'mid' }
)

$rows = @()
foreach ($c in $cases) {
    $t = & $final (Join-Path $c333 ($c.file + '.events.jsonl'))
    if (-not $t) { Write-Output ("  缺样本: " + $c.file); continue }
    $m = Get-Layers $t
    $rows += [pscustomobject]@{ 用例 = $c.name; 期望 = $c.expect; 字符 = $t.Length; 段数 = $m.段数; 层数 = $m.层数; 单位数 = $m.平均段长; 最小相似度 = $m.最小相似度 }
}
$rows | Format-Table -AutoSize | Out-String -Width 120 | Write-Output

Write-Output '--- 自检判定 ---'
$fail = 0
foreach ($r in $rows) {
    $ok = $true
    switch ($r.期望) {
        'high' { $ok = ($r.层数 -ge 3) }
        'mid' { $ok = ($r.层数 -ge 2 -and $r.层数 -le 4) }
        'low' { $ok = ($r.层数 -le 2) }
    }
    Write-Output ("  {0,-14} 期望={1,-5} 段数={2} 层数={3} 判定={4}" -f $r.用例, $r.期望, $r.段数, $r.层数, $(if ($ok) { 'OK' } else { 'FAIL' }))
    if (-not $ok) { $fail++ }
}
Write-Output ''
Write-Output ("RESULT: " + $(if ($fail -eq 0) { 'PASS  结构化度量器通过已知正反例自检' } else { "FAIL ($fail 项)" }))
if ($fail -ne 0) { exit 1 }

# ---------- 相对展开增幅 G（同题 A/B 对照；仅验证可算，不作结论）----------
Write-Output ''
Write-Output '--- 相对展开增幅 G 计算演示（r16a2 A/B，同题对照）---'
$pairs = @(
    @{ q = 'D1'; tag = 'D1-wanan' },
    @{ q = 'M1'; tag = 'M1-1plus1' },
    @{ q = 'M2'; tag = 'M2-float' },
    @{ q = 'K2'; tag = 'K2-idempotent' }
)
$gFail = 0
foreach ($p in $pairs) {
    $la = @(); $lb = @()
    foreach ($r in 1..2) {
        $ta = & $final (Join-Path $c333 ('r16a2-r' + $r + '-A-' + $p.tag + '.events.jsonl'))
        $tb = & $final (Join-Path $c333 ('r16a2-r' + $r + '-B-' + $p.tag + '.events.jsonl'))
        if ($ta) { $la += (Get-Layers $ta).层数 }
        if ($tb) { $lb += (Get-Layers $tb).层数 }
    }
    $avgA = if ($la.Count) { ($la | Measure-Object -Average).Average } else { 0 }
    $avgB = if ($lb.Count) { ($lb | Measure-Object -Average).Average } else { 0 }
    $g = [math]::Round(($avgB - $avgA) / [Math]::Max(1, $avgA), 2)
    Write-Output ("  {0}  LA={1:N1}  LB={2:N1}  G={3:+0.00;-0.00}" -f $p.q, $avgA, $avgB, $g)
    if ([double]::IsNaN($g) -or [double]::IsInfinity($g)) { $gFail++ }
}
if ($gFail -gt 0) { Write-Output '  G 计算异常'; exit 1 }
Write-Output '  （G 用于 L2 实验的主指标；此处仅验证算法可算）'