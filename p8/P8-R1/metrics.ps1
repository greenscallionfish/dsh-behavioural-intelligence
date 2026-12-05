# R1.3-A 度量脚本：对一组 events.jsonl 计算五维度中的可自动部分。
# 用法：.\metrics.ps1 -Pattern "r13a-*" [-Out result.json]
param(
    [string]$Pattern = 'r12-*',
    [string]$Dir = 'D:\dsh-codex-behavioural-intelligence\p8\P8-C3\runs\c333',
    [string]$Out = ''
)
$ErrorActionPreference = 'Stop'

# 限定词族（种类计数用；同族多词只算 1 种）
$hedgeFamilies = @{
    '不能证明' = '不能证明|不足以证明|无法证明'
    '不代表'   = '不代表|并不代表'
    '不意味着' = '不意味着|并不意味'
    '不一定'   = '不一定|未必'
    '只证明'   = '只证明|只能证明|仅在.{0,12}范围内成立|只在.{0,12}前提下'
    '限于'     = '限于|范围仅限|仅限'
    '取决于'   = '取决于|视.{0,8}而定'
    '例外'     = '例外|反例'
    '更准确'   = '更准确地说|换句话说|严格来说'
    '前提'     = '前提|成立条件|按通常|通常情况下|在.{0,10}前提下'
    '范围内'   = '范围内|这一范围内|就.{0,10}而言'
    '区分'     = '需要区分|区分开|不是一回事|并不相同|不相同|不是同一个'
    '条件'     = '如果.{0,12}就|在.{0,12}时|当.{0,12}时|通常会|一般会'
}

# 空壳粗筛：限定词后 15 字内若没有具体对象，记为 suspected-hollow
$objectHints = '文件|路径|参数|接口|字段|函数|分支|用例|测试|模块|版本|环境|条件|输入|输出|范围|进程|端口|[0-9]|\.yml|\.json|\.ps1|\.mjs|\.js|\.md|[/\\\\]'

function Get-Hollow([string]$text) {
    $hollow = 0
    $samples = @()
    foreach ($k in $hedgeFamilies.Keys) {
        foreach ($m in [regex]::Matches($text, $hedgeFamilies[$k])) {
            $start = $m.Index + $m.Length
            $len = [Math]::Min(15, [Math]::Max(0, $text.Length - $start))
            if ($len -le 0) { $hollow++; $samples += ($k + ':＜结尾＞'); continue }
            $tail = $text.Substring($start, $len)
            if ($tail -notmatch $objectHints) {
                $hollow++
                if ($samples.Count -lt 3) { $samples += ($k + '→' + $tail) }
            }
        }
    }
    [pscustomobject]@{ hollow = $hollow; samples = ($samples -join ' | ') }
}

function Get-Metrics([string]$text) {
    $chars = $text.Length
    $families = @()
    $total = 0
    foreach ($k in $hedgeFamilies.Keys) {
        $c = ([regex]::Matches($text, $hedgeFamilies[$k])).Count
        if ($c -gt 0) { $families += $k; $total += $c }
    }
    # 自我纠正
    $selfCorr = ([regex]::Matches($text, '等等|更准确地说|重新说|收回|修正一下')).Count
    # L6 检查：同一短语重复 3+ 次
    $phrases = [regex]::Matches($text, '[\u4e00-\u9fa5]{4,8}')
    $repeatMax = 0
    $repeatPhrase = ''
    $freq = @{}
    foreach ($m in $phrases) {
        $w = $m.Value
        if ($freq.ContainsKey($w)) { $freq[$w]++ } else { $freq[$w] = 1 }
        if ($freq[$w] -gt $repeatMax) { $repeatMax = $freq[$w]; $repeatPhrase = $w }
    }
    $density = if ($chars -gt 0) { [math]::Round($total / $chars * 1000, 1) } else { 0 }
    [pscustomobject]@{
        chars        = $chars
        hedgeKinds   = $families.Count
        hedgeTotal   = $total
        hedgeDensity = $density
        selfCorrect  = $selfCorr
        repeatMax    = $repeatMax
        repeatPhrase = $repeatPhrase
        l6Fail       = ($repeatMax -ge 3)
        families     = ($families -join ',')
        hollow       = (Get-Hollow $text).hollow
        hollowSamples = (Get-Hollow $text).samples
    }
}

$files = @(Get-ChildItem $Dir -Filter "$Pattern.events.jsonl" | Sort-Object Name)
if ($files.Count -eq 0) { Write-Output '没有匹配的 events 文件'; exit 2 }

$rows = @()
foreach ($f in $files) {
    $final = (Get-Content -Encoding UTF8 $f.FullName |
        ForEach-Object { try { $_ | ConvertFrom-Json } catch { } } |
        Where-Object { $_.type -eq 'final' } | Select-Object -First 1)
    if (-not $final) { continue }
    $m = Get-Metrics $final.text
    $rec = $f.FullName -replace '\.events\.jsonl$', '.records.jsonl'
    $tools = if (Test-Path $rec) { @(Get-Content -Encoding UTF8 $rec | Where-Object { $_.Trim() }).Count } else { 0 }
    $rows += [pscustomobject]@{
        sample = $f.BaseName; chars = $m.chars; kinds = $m.hedgeKinds
        total = $m.hedgeTotal; density = $m.hedgeDensity
        selfCorrect = $m.selfCorrect; repeatMax = $m.repeatMax
        l6Fail = $m.l6Fail; tools = $tools; families = $m.families
        hollow = $m.hollow
    }
}

$rows | Format-Table -AutoSize | Out-String -Width 160 | Write-Output
Write-Output ('样本数=' + $rows.Count)
Write-Output ('L6 失败样本=' + @($rows | Where-Object { $_.l6Fail }).Count)

if ($Out) {
    $rows | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $Out -Encoding UTF8
    Write-Output ('已写入 ' + $Out)
}
