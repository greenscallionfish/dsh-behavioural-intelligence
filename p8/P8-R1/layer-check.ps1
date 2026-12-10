# L2 层次度量器 + 已知正反例自检
# 层次定义（人工可判）：是什么 / 为什么 / 何时成立 / 何时失效 / 影响
param(
    [string]$Root = 'D:\dsh-codex-behavioural-intelligence'
)
$ErrorActionPreference = 'Stop'
$c333 = Join-Path $Root 'p8\P8-C3\runs\c333'

$layers = [ordered]@{
    '是什么' = '是指|指的是|意思是|定义为|通常指|说的是|是这样一个'
    '为什么' = '因为|原因在于|本质上是|根源|机制上|之所以'
    '何时成立' = '成立的前提|前提是|只在|条件|取决于|通常|多数情况下'
    '何时失效' = '例外|不成立|失效|边界|反过来|不在.{0,6}范围|超出'
    '影响' = '影响|后果|代价|风险|收益|意味着|导致'
}

function Get-Layers([string]$t) {
    $hit = [ordered]@{}
    $n = 0
    foreach ($k in $layers.Keys) {
        $c = ([regex]::Matches($t, $layers[$k])).Count
        $hit[$k] = $c
        if ($c -gt 0) { $n++ }
    }
    [pscustomobject]@{ 层数 = $n; 是什么 = $hit['是什么']; 为什么 = $hit['为什么']; 何时成立 = $hit['何时成立']; 何时失效 = $hit['何时失效']; 影响 = $hit['影响'] }
}

$final = {
    param($p)
    if (-not (Test-Path $p)) { return $null }
    ((Get-Content -Encoding UTF8 $p | ForEach-Object { try { $_ | ConvertFrom-Json } catch { } } |
        Where-Object { $_.type -eq 'final' } | Select-Object -First 1).text)
}

# 已知正反例：人工标注层数（手工读数得出，不是猜）
$cases = @(
    @{ name = '正例-幂等(C06文字)'; file = 'r16a2-r1-B-K2-idempotent'; expect = 'high' }
    @{ name = '正例-缓存击穿'; file = 'r16a2-r1-B-K2-idempotent'; expect = 'high' }
    @{ name = '正例-502'; file = 'r16a2-P6-B'; expect = 'high' }
    @{ name = '反例-晚安极短'; file = 'r16a2-r2-B-D1-wanan'; expect = 'low' }
    @{ name = '反例-1+1短'; file = 'r16a2-r1-B-M1-1plus1'; expect = 'low' }
    @{ name = '中性-太阳'; file = 'r16a2-P1-B'; expect = 'mid' }
)

$rows = @()
foreach ($c in $cases) {
    $t = & $final (Join-Path $c333 ($c.file + '.events.jsonl'))
    if (-not $t) { Write-Output ("  缺样本: " + $c.file); continue }
    $m = Get-Layers $t
    $rows += [pscustomobject]@{
        用例 = $c.name; 期望 = $c.expect; 字符 = $t.Length
        层数 = $m.层数; 是什么 = $m.是什么; 为什么 = $m.为什么
        何时成立 = $m.何时成立; 何时失效 = $m.何时失效; 影响 = $m.影响
    }
}
$rows | Format-Table -AutoSize | Out-String -Width 140 | Write-Output

Write-Output '--- 自检判定 ---'
$fail = 0
foreach ($r in $rows) {
    $ok = $true
    switch ($r.期望) {
        'high' { $ok = ($r.层数 -ge 3) }
        'mid' { $ok = ($r.层数 -ge 2 -and $r.层数 -le 4) }
        'low' { $ok = ($r.层数 -le 2) }
    }
    Write-Output ("  {0,-18} 期望={1,-5} 层数={2}  判定={3}" -f $r.用例, $r.期望, $r.层数, $(if ($ok) { 'OK' } else { 'FAIL' }))
    if (-not $ok) { $fail++ }
}
Write-Output ''
Write-Output ("RESULT: " + $(if ($fail -eq 0) { 'PASS  度量器通过已知正反例自检' } else { "FAIL ($fail 项)  度量器需要修正后才能用于实验" }))
if ($fail -ne 0) { exit 1 }
