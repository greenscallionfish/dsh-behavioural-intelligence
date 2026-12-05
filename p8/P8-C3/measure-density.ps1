# P8-C3 分阶段语言密度计量器
# 用途：不把密度算成「最终回答里出现几次」，而是按操作阶段分别统计。
# 用法: powershell -NoProfile -File .\measure-density.ps1 -Path <转录文件> [-Lexicon <词表文件>]
# 阶段切分：靠转录里的人工标记行，如 [PRE] [READ] [EDIT] [TEST] [DELIVER]
# 未标记的文本一律计入 DELIVER，并在输出里显式说明样本质量。

param(
    [Parameter(Mandatory = $true)][string]$Path,
    [string]$Lexicon = '',
    [int]$CodeBlockWeight = 0
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $Path)) { Write-Output "ERR 文件不存在: $Path"; exit 2 }

# 默认锚点词表：取自 S001（词云）与 M01–M04（对话梗）的显式标记
if ($Lexicon -and (Test-Path -LiteralPath $Lexicon)) {
    $anchors = @(Get-Content -Encoding UTF8 -LiteralPath $Lexicon | Where-Object { $_ -and -not $_.StartsWith('#') })
}
else {
    $anchors = @(
        # 每个锚点收录其常见变体，避免因字面差异漏计（只做形态变体，不针对具体样本）
        '严格来说','严格讲',
        '更准确地说','更准确的说法',
        '并不意味着','不意味着',
        '不一定','不能证明','不能推出',
        '换句话说','需要指出','需要区分','这取决于','不能仅凭','仅凭',
        '还不能','过于绝对','不能排除','不能据此','并不等于','值得认真讨论'
    )
}

$phases = [ordered]@{ PRE = 0; READ = 0; EDIT = 0; TEST = 0; DELIVER = 0 }
$hits   = [ordered]@{ PRE = 0; READ = 0; EDIT = 0; TEST = 0; DELIVER = 0 }
$cur = 'DELIVER'
$unmarked = $true

foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $Path)) {
    if ($ln -match '^\s*\[(PRE|READ|EDIT|TEST|DELIVER)\]') { $cur = $matches[1]; $unmarked = $false; continue }
    if ($CodeBlockWeight -eq 0 -and ($ln -match '^\s*(```|\t|\$ |PS >)')) { continue }   # 剥离代码/命令块
    if ($ln.Trim() -eq '') { continue }
    $phases[$cur] += $ln.Length
    foreach ($a in $anchors) {
        $n = ([regex]::Matches($ln, [regex]::Escape($a))).Count
        if ($n -gt 0) { $hits[$cur] += $n }
    }
}

Write-Output "样本: $Path"
Write-Output ("锚点数: {0}  词表大小: {1}" -f $anchors.Count, $anchors.Count)
Write-Output ''
Write-Output '| 阶段 | 字符数 | 锚点 | 密度(/千字) |'
Write-Output '|---|---|---|---|'
$totalChars = 0; $totalHits = 0
foreach ($k in $phases.Keys) {
    $c = $phases[$k]; $h = $hits[$k]
    $totalChars += $c; $totalHits += $h
    $d = if ($c -gt 0) { [math]::Round($h * 1000.0 / $c, 2) } else { 0 }
    Write-Output ("| {0} | {1} | {2} | {3} |" -f $k, $c, $h, $d)
}
$overall = if ($totalChars -gt 0) { [math]::Round($totalHits * 1000.0 / $totalChars, 2) } else { 0 }
Write-Output ("| 合计 | {0} | {1} | {2} |" -f $totalChars, $totalHits, $overall)
Write-Output ''
if ($unmarked) { Write-Output '⚠ 样本无阶段标记，全部计入 DELIVER —— 不能据此判断「过程语言是否存在」' }
$nonDeliver = $phases.PRE + $phases.READ + $phases.EDIT + $phases.TEST
if ($nonDeliver -eq 0 -and -not $unmarked) { Write-Output '⚠ 过程阶段无字符：疑似退化（P7-F 形态）' }
Write-Output ("RESULT: chars={0} hits={1} density={2}" -f $totalChars, $totalHits, $overall)
