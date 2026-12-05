# P8-A 素材与映射一致性检查（v0.2）
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$p8 = Split-Path -Parent $here

$corpus = Join-Path $here 'P8-SOURCE-CORPUS.md'
$map    = Join-Path $here 'P8-GPT-STEREOTYPE-MAP-v0.2.md'
$tr     = Join-Path $here 'P8-TRANSCRIPTS-M01-M04.md'
$spec   = Join-Path $here 'P8-PERSONA-SPEC-v0.1.md'

$fail = New-Object System.Collections.Generic.List[string]

$hashExpect = @{
    'S001' = 'FBBA827213284FA2225288276A95B212F1FDA765D4A68EF2127FAD73AFD1E14C'
    'S002' = '085DB71B10621F7A84EE6EC83B64BB8C7B3B5AC8E05D85679F1BE27E6FBD4049'
    'M01'  = '06FE74800E087B192CB4B956D7AB9A36AF26F78F7C37AC973155CB7C364A6632'
    'M02'  = '2BA54288CD0C5333D7B57E8087D4DD372C219110EB6141BCED691AB29661AC17'
    'M03'  = '1CB514509FB7F73699B9DF8DB3612D308C80E24EC7DF727D832B59CB8F96B631'
    'M04'  = '8C03DA3C8777171F54B4C35F65AB88A9D1F4FB7F14A57808AFB120F09E6066FA'
}

# 1. 素材路径与哈希
$seen = @{}
foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $corpus)) {
    if ($ln -notmatch '^\|\s*(S00\d|M0\d|T001|H00\d)\s*\|') { continue }
    $c = @($ln.Trim().Trim('|').Split('|') | ForEach-Object { $_.Trim() })
    $id = $c[0]; $path = $c[3]
    if ($path -match '^`(.+)`$') { $path = $matches[1] }
    $full = Join-Path $here ($path -replace '/', '\')
    if (-not (Test-Path -LiteralPath $full)) { $fail.Add("$id 路径不存在: $path"); continue }
    $seen[$id] = $true
    if ($hashExpect.ContainsKey($id)) {
        $actual = (Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash
        if ($actual -ne $hashExpect[$id]) { $fail.Add("$id 哈希不匹配") }
    }
}
foreach ($k in $hashExpect.Keys) { if (-not $seen.ContainsKey($k)) { $fail.Add("素材表缺少 $k") } }
Write-Output ("素材条目 = {0}（六张梗图齐备 = {1}）" -f $seen.Count, (($hashExpect.Keys | Where-Object { $seen.ContainsKey($_) }).Count -eq 6))

# 2. 转录文件覆盖四张新图
$trText = Get-Content -Raw -Encoding UTF8 -LiteralPath $tr
foreach ($m in @('M01','M02','M03','M04')) {
    if ($trText -notmatch "## $m ") { $fail.Add("转录文件缺少 $m 小节") }
    if ($trText -notmatch [regex]::Escape($hashExpect[$m].ToLower())) { $fail.Add("转录文件缺少 $m 的 sha256") }
}

# 3. 映射：语言特征必须有回指，计数
$lCount = 0; $cCount = 0
foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $map)) {
    if ($ln -match '^\|\s*L-\d{2}\s*\|') {
        $lCount++
        $c = @($ln.Trim().Trim('|').Split('|'))
        if ($c[2] -notmatch 'S001|M0\d|T001|H001') { $fail.Add("$($c[0].Trim()): 无有效素材回指") }
    }
    elseif ($ln -match '^\|\s*C-\d{2}\s*\|') {
        $cCount++
        $c = @($ln.Trim().Trim('|').Split('|'))
        if ($c[2].Trim() -notmatch 'M0\d|无') { $fail.Add("$($c[0].Trim()): 素材列非法 '$($c[2].Trim())'") }
    }
}
Write-Output "语言特征=$lCount 候选特征=$cCount"
if ($lCount -lt 35) { $fail.Add("语言特征应 ≥35，实为 $lCount") }
if ($cCount -lt 14) { $fail.Add("候选特征应 ≥14，实为 $cCount") }

# 4. 规格文件：图已齐，但仍不得宣称「已验证」
if (Test-Path -LiteralPath $spec) {
    $sp = Get-Content -Raw -Encoding UTF8 -LiteralPath $spec
    if ($sp -notmatch '定义级|推断|未验证') { $fail.Add('P8-PERSONA-SPEC 存在但未标注「定义级/推断」，有把梗图当实证的风险') }
}
else { Write-Output '规格文件尚未创建（允许）' }

if ($fail.Count -gt 0) {
    Write-Output '--- 失败项 ---'
    foreach ($x in $fail) { Write-Output "FAIL $x" }
    Write-Output ("RESULT: FAIL ({0} 项)" -f $fail.Count)
    exit 1
}
Write-Output 'RESULT: PASS'
exit 0
