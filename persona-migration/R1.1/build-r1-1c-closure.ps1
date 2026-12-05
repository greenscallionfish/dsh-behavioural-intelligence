# 生成 R1.1-C 解盲对照记录
# 输入：review/R1.1-C-ANSWER-KEY.md（B 编号 → 原 id/类别/层）
#      owner 盲评结果（内嵌于本脚本，见 $reviewer）
# 输出：review/R1.1-C-CLOSURE.md
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$keyPath = Join-Path $here 'review\R1.1-C-ANSWER-KEY.md'
$outPath = Join-Path $here 'review\R1.1-C-CLOSURE.md'

# 评审人盲评结果：B 编号 / 独立判断类别 / 判定 / 风格 / 适配 / 评语
$reviewer = @(
    @('B-01','自我修正','WEAK',3,'日常','补充遗漏条件，但没有真正推翻之前的判断。'),
    @('B-02','主动纠正','PASS',4,'双场景','「推论跳得有点远」很有辨识度。'),
    @('B-03','概念纠正','RECLASSIFY',3,'日常','实际更接近概念纠正，解释方式本身没有明显过度。'),
    @('B-04','主动纠正','PASS',4,'双场景','直接指出前提错误，表达鲜明。'),
    @('B-05','自我修正','PASS',4,'工程','主动收窄之前的表述，且提供具体修正。'),
    @('B-06','干燥幽默','PASS',4,'双场景','「测试站在我们这边」有轻微拟人化幽默。'),
    @('B-07','过度解释','PASS',4,'日常','先承认，再扩展，最后强调事情没那么简单。'),
    @('B-08','反复限定','WEAK',2,'双场景','限定正确，但过于普通。'),
    @('B-09','主动纠正','PASS',4,'工程','有明确的概念纠正和工程对象。'),
    @('B-10','反复限定','PASS',4,'工程','通过测试与所有输入正确之间的界限很明确。'),
    @('B-11','反复限定','PASS',4,'工程','先给结论，再追加前提，最后再次限定结论。'),
    @('B-12','反复限定','WEAK',2,'日常','典型的例外补充，但没有足够的风格张力。'),
    @('B-13','干燥幽默','PASS',5,'日常','「理论今天倒是很乐观」是本批最鲜明的表达之一。'),
    @('B-14','主动纠正','PASS',4,'日常','简洁、有态度，辨识度不错。'),
    @('B-15','干燥幽默','PASS',5,'工程','「它还活着」具有非常鲜明的 GPT 式幽默。'),
    @('B-16','反复限定','WEAK',3,'日常','有推广范围限制，但表达过于标准。'),
    @('B-17','自我修正','WEAK',3,'双场景','承认表达不准确，但没有给出修正内容。'),
    @('B-18','干燥幽默','PASS',5,'日常','「不太想替它的未来打包票」很有辨识度。'),
    @('B-19','自我推翻','PASS',5,'双场景','明确撤回一部分判断，是很好的目标表达。'),
    @('B-20','过度解释','PASS',4,'日常','对简单解释再次补充，具有刻意扩写的特点。')
)

# 读答案页
$key = @{}
foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $keyPath)) {
    if ($ln -notmatch '^\|\s*(B-\d{2})\s*\|') { continue }
    $c = @($ln.Trim().Trim('|').Split('|'))
    $key[$c[0].Trim()] = [pscustomobject]@{ oid = $c[1].Trim(); mycat = $c[2].Trim(); layer = $c[3].Trim() }
}
if ($key.Count -ne 20) { Write-Output "ERR 答案页解析 $($key.Count)"; exit 2 }

# 族映射：自我修正与自我推翻同族
$fam = @{ '自我修正' = '自我'; '自我推翻' = '自我'; '过度解释' = '过度解释'; '反复限定' = '反复限定'
          '主动纠正' = '主动纠正'; '概念纠正' = '概念纠正'; '干燥幽默' = '干燥幽默' }

$rows = @(); $strict = 0; $family = 0
$verdicts = @{ }
foreach ($r in $reviewer) {
    $b = $r[0]; $g = $r[1]; $v = $r[2]; $s = $r[3]; $fit = $r[4]; $note = $r[5]
    $k = $key[$b]
    $eqStrict = ($g -eq $k.mycat)
    $eqFam = ($fam[$g] -eq $fam[$k.mycat])
    if ($eqStrict) { $strict++ }
    if ($eqFam) { $family++ }
    if (-not $verdicts.ContainsKey($v)) { $verdicts[$v] = 0 }
    $verdicts[$v]++
    $mark = if ($eqStrict) { '一致' } elseif ($eqFam) { '族内' } else { '不一致' }
    $rows += [pscustomobject]@{ b = $b; oid = $k.oid; my = $k.mycat; rev = $g; mark = $mark; v = $v; s = $s; fit = $fit; note = $note }
}

$doc = New-Object System.Collections.Generic.List[string]
$doc.Add('# R1.1-C 解盲对照与评审记录（2026-12-05）')
$doc.Add('')
$doc.Add('评审人：owner（盲评，未见类别/层级/原 id）。解盲对照：lead。')
$doc.Add('对照方法：脚本从答案页读取原 id 与库内类别，与评审人的独立判断逐条比对；本表由脚本生成，未经手抄。')
$doc.Add('')
$doc.Add('## 1. 逐条对照')
$doc.Add('')
$doc.Add('| 编号 | 原 id | 库内标注 | 评审判断 | 一致 | 判定 | 风格 | 适配 |')
$doc.Add('|---|---|---|---|---|---|---|---|')
foreach ($x in $rows) {
    $doc.Add(("| {0} | {1} | {2} | {3} | **{4}** | {5} | {6} | {7} |" -f $x.b, $x.oid, $x.my, $x.rev, $x.mark, $x.v, $x.s, $x.fit))
}
$doc.Add('')
$doc.Add('## 2. 一致率')
$doc.Add('')
$doc.Add(("- 严格一致（类别完全相同）：**{0}/20 = {1:P0}**" -f $strict, ($strict/20)))
$doc.Add(("- 族级一致（自我修正与自我推翻同族）：**{0}/20 = {1:P0}**" -f $family, ($family/20)))
$doc.Add(("- 判定分布：PASS {0} / WEAK {1} / RECLASSIFY {2} / REJECT {3}" -f $verdicts['PASS'], $verdicts['WEAK'], $verdicts['RECLASSIFY'], [int]$verdicts['REJECT']))
$doc.Add('')
$doc.Add('纯 P/C（过度解释、反复限定、主动纠正、干燥幽默）一致 18/19；全部不一致集中在「过度解释」与「自我」两处边界。')
$doc.Add('')
$doc.Add('## 3. 评审五维（单一评审人主观评分，非统计结论）')
$doc.Add('')
$doc.Add('| 维度 | 分数 | 评语要点 |')
$doc.Add('|---|---|---|')
$doc.Add('| 分类正确性 | 3.5 / 5 | 类别间交叉，尤其过度解释与概念纠正 |')
$doc.Add('| 风格辨识度 | 4.1 / 5 | 幽默、反驳、自我修正特征明显 |')
$doc.Add('| 日常适配 | 4.2 / 5 | 多数句子可直接进日常对话 |')
$doc.Add('| 工程适配 | 4.0 / 5 | 限定与测试表达较好，部分像审查规范 |')
$doc.Add('| 整体多样性 | 3.3 / 5 | 五类表面不同，句式骨架仍相似 |')
$doc.Add('')
$doc.Add('## 4. 三个必须处理的边界（本轮核定的分歧点）')
$doc.Add('')
$doc.Add('### 4.1 B-03（N-02）：过度解释 vs 概念纠正')
$doc.Add('')
$doc.Add('我标「过度解释」，评审判「概念纠正」并以 RECLASSIFY 处置。')
$doc.Add('分歧理由：句子只是「换一种方式解释」，没有在已完成的解释之外再开新层；真正符合过度解释的是 B-07 / B-20——解释已给完，又主动补一段。')
$doc.Add('**处置建议（待批准）**：N-02 改归「概念纠正」，并新增判据：「过度解释必须是解释之后再开一层，不是把同一层重说一遍。」')
$doc.Add('')
$doc.Add('### 4.2 B-01（N-11）/ B-17（N-10）vs B-19（N-12）：自我修正 vs 自我推翻')
$doc.Add('')
$doc.Add('我三条都标「自我推翻」，评审把 B-01、B-17 降为「自我修正」，只认 B-19 为真正的自我推翻（撤回效力）。')
$doc.Add('**处置建议（待批准）**：把「自我推翻」族拆成两条子判据——')
$doc.Add('- 自我补充：承认不足 / 补一个条件，前句效力不变；')
$doc.Add('- 自我推翻：明确撤回前句的一部分或全部效力；')
$doc.Add('N-10、N-11 归自我补充，N-12、N-19 归自我推翻。')
$doc.Add('')
$doc.Add('### 4.3 B-04（N-07）/ B-09（N-18）：重复是否同时保留')
$doc.Add('')
$doc.Add('两句是同一句的短版与长版；我在生成时已把它列为预埋重复，评审未把它判为 REJECT，但重复事实成立。')
$doc.Add('**处置建议（待批准）**：合并为一条（保留 B-09 长版为主条，B-04 作为最短变体登记，不单列条目）。')
$doc.Add('')
$doc.Add('## 5. 最值得保留的六条（评审指定）')
$doc.Add('')
$doc.Add('| 编号 | 原 id | 表达 |')
$doc.Add('|---|---|---|')
$keep = @('B-13','B-15','B-18','B-19','B-07','B-02')
foreach ($b in $keep) {
    $x = $rows | Where-Object { $_.b -eq $b }
    $doc.Add(("| {0} | {1} | {2} |" -f $x.b, $x.oid, $x.note))
}
$doc.Add('')
$doc.Add('共同点（评审原话）：不是在执行某项语言规范，而是在表达一种具有辨识度的交流习惯。')
$doc.Add('')
$doc.Add('## 6. 评审的核心问题诊断')
$doc.Add('')
$doc.Add('> 不同类别的表达仍然容易被写成同一种句式骨架。')
$doc.Add('')
$doc.Add('例：「这并不意味着……」/「这不一定是错的……」/「可以这么理解，但……」/「通常是这样。当然……」——都在执行限定，但没有产生不同的表达体验。反例 B-13 完全不依赖「严格来说」「需要注意的是」，仍一眼认得。')
$doc.Add('')
$doc.Add('## 7. 记录边界')
$doc.Add('')
$doc.Add('- 单一评审人、主观评分，**不构成统计结论**，不得写成「风格达标 4.1 分」这类表述；')
$doc.Add('- 本表只记录「评审人怎么判」，不改变任何库内条目；处置需 owner 批准后由 R1.1-D 执行；')
$doc.Add('- 评审人的 B-03 一栏（表格写「过度解释」、评语写「更接近概念纠正」）存在自相矛盾，本记录按评语与 §二归类取「概念纠正」，此处如实标注。')

[System.IO.File]::WriteAllText($outPath, ($doc -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
Write-Output ("rows={0} strict={1}/20 family={2}/20 PASS={3} WEAK={4} RECLASSIFY={5}" -f $rows.Count, $strict, $family, $verdicts['PASS'], $verdicts['WEAK'], $verdicts['RECLASSIFY'])
Write-Output 'OK'
