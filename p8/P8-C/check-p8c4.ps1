# P8-C4 架构与采集计划一致性检查
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$arch = Join-Path $here 'C4-HYBRID-ARCHITECTURE.md'
$plan = Join-Path $here 'CORPUS-PLAN-G.md'
$charter = Join-Path (Split-Path -Parent $here) 'CHARTER.md'

$fail = New-Object System.Collections.Generic.List[string]
$t = Get-Content -Raw -Encoding UTF8 -LiteralPath $arch
$p = Get-Content -Raw -Encoding UTF8 -LiteralPath $plan
$c = Get-Content -Raw -Encoding UTF8 -LiteralPath $charter

# 1. 架构三机制 + 数据流 + 关键限制
foreach ($k in @('Prompt Layer','Personality State','Tool Hooks','Evidence Store')) {
    if ($t -notmatch [regex]::Escape($k)) { $fail.Add("架构缺组件: $k") }
}
if ($t -notmatch '不能保证模型一定产生某种语言') { $fail.Add('架构缺 owner 的关键限制表述') }
if ($t -notmatch '声明—兑现|声明-兑现') { $fail.Add('架构缺「声明—兑现」契约') }
$states = @('IDLE','PLANNING','EXECUTING','VERIFYING','DIAGNOSING','DELIVERING')
$missingStates = @($states | Where-Object { $t -notmatch [regex]::Escape($_) })
if ($missingStates.Count) { $fail.Add("状态机缺状态: $($missingStates -join ',')") }
Write-Output ("架构：4 组件 / 6 状态 / 限制声明 = {0}" -f ((-not $missingStates.Count)))

# 2. 断言「未修改程序」
$patch = @(Get-ChildItem (Split-Path -Parent $here) -Recurse -Include *.patch.yml,*.patch.yaml -File -ErrorAction SilentlyContinue)
Write-Output ("P8 内 patch 文件 = {0}" -f $patch.Count)
if ($patch.Count -ne 0) { $fail.Add('声称仅设计，但存在 patch 文件') }

# 3. 采集计划：三集 + 六字段 + 数量 + 反污染
foreach ($k in @('G-Daily','G-Engineering','G-Meme')) {
    if ($p -notmatch [regex]::Escape($k)) { $fail.Add("采集计划缺语料集 $k") }
}
foreach ($k in @('用户原始任务','过程性表达','工具调用','工具执行结果','后续修正','最终交付')) {
    if ($p -notmatch [regex]::Escape($k)) { $fail.Add("采集计划缺字段 $k") }
}
if ($p -notmatch '12[–-]20') { $fail.Add('采集计划缺样本量区间 12–20') }
if ($p -notmatch '不得.*冒充') { $fail.Add('采集计划缺反污染条款') }
if ($p -notmatch '不作为统计充分样本') { $fail.Add('采集计划缺「非统计充分」声明') }
Write-Output '采集计划：三集 / 六字段 / 数量区间 / 反污染 / 非统计声明 —— 已核对'

# 4. 立项书三条新原则 + 编号对照
foreach ($k in @('不以专业程度代替人格相似度','不以表达数量代替风格辨识度','不以机制存在代替机制生效')) {
    if ($c -notmatch [regex]::Escape($k)) { $fail.Add("CHARTER 缺原则: $k") }
}
if ($c -notmatch 'G-Engineering') { $fail.Add('CHARTER 缺 G 集决策') }
if ($c -notmatch '编号对照') { $fail.Add('CHARTER 缺编号对照表') }
Write-Output '立项书：三原则 / G 集决策 / 编号对照 —— 已核对'

# 5. 审计回灌：v1.1 三处修正必须在场
$archText = Get-Content -Raw -Encoding UTF8 -LiteralPath $arch
foreach ($k in @('Observe','Policy','Owned Tools','storageDomain','prompt 变量','v1.1')) {
    if ($archText -notmatch [regex]::Escape($k)) { $fail.Add("架构缺审计回灌项: $k") }
}
foreach ($ln in ($archText -split "`n")) {
    if ($ln -match 'Prompt 层订阅事件' -and $ln -notmatch '修正|不成立') { $fail.Add('旧表述未标注作废') }
}
Write-Output '审计回灌：Observe/Policy/Owned Tools、storageDomain、prompt 变量、v1.1 记录 —— 已核对'

if ($fail.Count -gt 0) {
    Write-Output '--- 失败项 ---'
    foreach ($x in $fail) { Write-Output "FAIL $x" }
    Write-Output ("RESULT: FAIL ({0} 项)" -f $fail.Count)
    exit 1
}
Write-Output 'RESULT: PASS'
exit 0
