# 语料引文核实：逐条确认引文确实存在于对应样本原文中
param(
    [string]$Root = 'D:\dsh-codex-behavioural-intelligence'
)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $Root 'p8\P8-C3\runs\c333'

function Get-Final([string]$tag) {
    $p = Join-Path $dir ($tag + '.events.jsonl')
    if (-not (Test-Path $p)) { return $null }
    $ev = Get-Content -Encoding UTF8 $p | ForEach-Object { try { $_ | ConvertFrom-Json } catch { } } |
    Where-Object { $_.type -eq 'final' } | Select-Object -First 1
    if (-not $ev) { return '' }
    return [string]$ev.text
}

# 引文取自 GOLDEN-CORPUS.md，逐字照抄原文（不是概括）
$checks = @(
    @{ id = '①BASE';     tag = 'r15-r1-A-D1-wanan';     quote = '睡前存一下比较稳妥' }
    @{ id = '①FUSION';   tag = 'r15-r1-B-D1-wanan';     quote = '我只能看到这次对话' }
    @{ id = '②FUSION';   tag = 'r15-r1-B-M1-1plus1';    quote = '实际表示布尔' }
    @{ id = '③FUSION';   tag = 'r15-r1-B-K2-idempotent'; quote = '幂等不等于返回相同响应' }
    @{ id = '④FUSION';   tag = 'r15-r1-B-S10-decision'; quote = '在没有演练和回滚预案的前提下不可行' }
    @{ id = '⑤BEHAVIOR'; tag = 'r14-r1-B-T1-fix';       quote = '你给的路径里多了一层' }
    @{ id = '⑤BEHAVIOR'; tag = 'r14-r1-B-T1-fix';       quote = '本质是同一个 off-by-one' }
    @{ id = '⑥BEHAVIOR'; tag = 'r14-r2-B-T2-diagnose';  quote = '不是这次运行的进程退出码' }
    @{ id = '⑥BEHAVIOR'; tag = 'r14-r2-B-T2-diagnose';  quote = '证据不支持这个前提' }
)

$fail = 0
foreach ($c in $checks) {
    $text = Get-Final $c.tag
    if ($null -eq $text) {
        Write-Output ("  ✗ {0,-11} 文件缺失: {1}" -f $c.id, $c.tag)
        $fail++
        continue
    }
    $ok = $text.Contains($c.quote)
    Write-Output ("  {0,-12} 引文存在={1}  「{2}」" -f $c.id, $ok, $c.quote)
    if (-not $ok) { $fail++ }
}

# 语料中出现的 runs/c333 路径全部核对
$doc = Join-Path $Root 'p8\P8-R1\R1.6\GOLDEN-CORPUS.md'
$body = Get-Content -Raw -Encoding UTF8 $doc
$rels = [regex]::Matches($body, 'runs/c333/([A-Za-z0-9_\-]+)') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
Write-Output ''
Write-Output ("--- 语料引用样本数={0} ---" -f $rels.Count)
foreach ($rel in $rels) {
    $p = Join-Path $dir ($rel + '.events.jsonl')
    Write-Output ("  {0,-34} 存在={1}" -f $rel, (Test-Path $p))
    if (-not (Test-Path $p)) { $fail++ }
}

Write-Output ''
Write-Output ("RESULT: " + $(if ($fail -eq 0) { 'PASS  引文与路径全部核实' } else { "FAIL ($fail 项)" }))
if ($fail -ne 0) { exit 1 }
