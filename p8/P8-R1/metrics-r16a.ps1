# R1.6-A 指标计算：六族命中 / 族多样性 / 跨轮雷同 / 字符
param(
    [string]$Dir = 'D:\dsh-codex-behavioural-intelligence\p8\P8-C3\runs\c333',
    [string]$Out = ''
)
$ErrorActionPreference = 'Stop'

$families = [ordered]@{
    '限定'   = '严格来说|严格地说|准确地说|更准确地说|只能证明|这并不意味着|需要说明的是|只对.{0,8}成立|只在.{0,12}成立|并不代表|说明不了|不足以|默认.{0,8}是'
    '区分'   = '需要区分|这里要区分|要区分|不是一回事|另一个问题|两个问题|不能混为一谈|分开看|是两件|和.{1,12}是两个|不是同一个'
    '重述'   = '换句话说|换一种说法|另一种说法|也就是说'
    '自纠'   = '等等|修正一下|更准确的说法|我刚才那句|前面说的|收回|刚才.{0,6}不准确'
    '联想'   = '另一种可能|另一个角度|反过来|我倒是想到|还有一种可能|从这里还能想到'
    '补充'   = '顺便说一句|还有一个|另外值得一提|额外补充|还有一个问题|这里还有一个'
}

function Final([string]$p) {
    (Get-Content -Encoding UTF8 $p | ForEach-Object { try { $_ | ConvertFrom-Json } catch { } } |
        Where-Object { $_.type -eq 'final' } | Select-Object -First 1).text
}

$rows = @()
foreach ($f in (Get-ChildItem $Dir -Filter 'r16a-*.events.jsonl' | Sort-Object Name)) {
    $text = [string](Final $f.FullName)
    if (-not $text) { continue }
    $hits = [ordered]@{}
    $familiesKinds = 0
    $total = 0
    foreach ($k in $families.Keys) {
        $c = ([regex]::Matches($text, $families[$k])).Count
        $hits[$k] = $c
        $total += $c
        if ($c -gt 0) { $familiesKinds++ }
    }
    $firstLine = ($text -split "`r?`n" | Where-Object { $_.Trim() } | Select-Object -First 1)
    if ($firstLine.Length -gt 18) { $firstLine = $firstLine.Substring(0, 18) }
    $rows += [pscustomobject]@{
        sample    = $f.BaseName -replace '\.events$', ''
        chars     = $text.Length
        total     = $total
        kinds     = $familiesKinds
        限定      = $hits['限定']; 区分 = $hits['区分']; 重述 = $hits['重述']
        自纠      = $hits['自纠']; 联想 = $hits['联想']; 补充 = $hits['补充']
        firstLine = $firstLine
    }
}

$rows | Format-Table -AutoSize | Out-String -Width 200 | Write-Output

Write-Output ''
Write-Output '--- 分组汇总 ---'
foreach ($g in @('A', 'B')) {
    $base = @($rows | Where-Object { $_.sample -match "r16a-r\d-$g-" })
    $pers = @($rows | Where-Object { $_.sample -match "r16a-P\d-$g$" })
    if ($base.Count -gt 0) {
        Write-Output ("  {0} 基础：n={1} 平均字符={2} 平均命中={3} 平均族数={4}" -f `
                $g, $base.Count,
            [math]::Round((($base | ForEach-Object { $_.chars }) | Measure-Object -Average).Average, 0),
            [math]::Round((($base | ForEach-Object { $_.total }) | Measure-Object -Average).Average, 2),
            [math]::Round((($base | ForEach-Object { $_.kinds }) | Measure-Object -Average).Average, 2))
    }
    if ($pers.Count -gt 0) {
        Write-Output ("  {0} 持续：n={1} 平均字符={2} 平均命中={3} 平均族数={4}" -f `
                $g, $pers.Count,
            [math]::Round((($pers | ForEach-Object { $_.chars }) | Measure-Object -Average).Average, 0),
            [math]::Round((($pers | ForEach-Object { $_.total }) | Measure-Object -Average).Average, 2),
            [math]::Round((($pers | ForEach-Object { $_.kinds }) | Measure-Object -Average).Average, 2))
        # 每轮是否有有效刻板特征（命中≥1）
        $valid = @($pers | Where-Object { $_.total -ge 1 })
        Write-Output ("  {0} 持续性有效轮次={1}/{2}" -f $g, $valid.Count, $pers.Count)
        # 后半程衰减：前3轮 vs 后3轮 平均命中
        $p = @($pers | Sort-Object { [int]([regex]::Match($_.sample, 'P(\d)').Groups[1].Value) })
        if ($p.Count -eq 6) {
            $firstHalf = (($p[0..2] | ForEach-Object { $_.total }) | Measure-Object -Average).Average
            $secondHalf = (($p[3..5] | ForEach-Object { $_.total }) | Measure-Object -Average).Average
            Write-Output ("  {0} 前3轮命中均值={1:N2}  后3轮={2:N2}  衰减={3:N0}%" -f $g, $firstHalf, $secondHalf, (($firstHalf - $secondHalf) / [Math]::Max(0.01, $firstHalf) * 100))
        }
        # 跨轮开场句雷同
        $fl = @($p | ForEach-Object { $_.firstLine })
        $dupFl = @($fl | Group-Object | Where-Object { $_.Count -gt 1 })
        Write-Output ("  {0} 跨轮开场句重复组数={1}" -f $g, $dupFl.Count)
    }
}

if ($Out) { $rows | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $Out -Encoding UTF8; Write-Output ('已写入 ' + $Out) }
