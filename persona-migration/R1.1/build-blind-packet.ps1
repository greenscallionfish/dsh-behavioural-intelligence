# 生成 R1.1-C 盲评材料
# 输入：library-daily-v1.1.md / library-engineering-v1.1.md 中状态为 N 的 20 条
# 输出：review/R1.1-C-BLIND-PACKET.md（盲评包，不含类别/层/原 id）
#       review/R1.1-C-ANSWER-KEY.md（答案页，评审后再开）
# 打乱：Fisher-Yates + 固定种子，可复现
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$reviewDir = Join-Path $here 'review'
if (-not (Test-Path $reviewDir)) { New-Item -ItemType Directory -Path $reviewDir | Out-Null }

$SEED = 20261205

$src = @(
    @{ path = (Join-Path $here 'library-daily-v1.1.md');  layer = '日常' },
    @{ path = (Join-Path $here 'library-engineering-v1.1.md'); layer = '工程' }
)

$items = New-Object System.Collections.Generic.List[object]
foreach ($s in $src) {
    foreach ($ln in (Get-Content -Encoding UTF8 -LiteralPath $s.path)) {
        if ($ln -notmatch '^\|\s*N-\d{2}\s*\|') { continue }
        $c = @($ln.Trim().Trim('|').Split('|'))
        $items.Add([pscustomobject]@{
            id = $c[0].Trim(); status = $c[1].Trim(); cat = $c[2].Trim()
            expr = $c[4].Trim(); layer = $s.layer; src = $c[6].Trim()
        })
    }
}
if ($items.Count -ne 20) { Write-Output "ERR: 期望 20 条 N 条目，实际 $($items.Count)"; exit 2 }

# 固定种子打乱
$arr = $items.ToArray()
$rng = New-Object System.Random($SEED)
for ($i = $arr.Count - 1; $i -gt 0; $i--) {
    $j = $rng.Next($i + 1)
    $tmp = $arr[$i]; $arr[$i] = $arr[$j]; $arr[$j] = $tmp
}

# 盲评包
$p = New-Object System.Collections.Generic.List[string]
$p.Add('# R1.1-C 盲评材料（盲：不含类别、层级、原 id）')
$p.Add('')
$p.Add('评审对象：R1.1 新增的 20 条表达。评审目标是回答一个问题——**我们是否真的写出了目标 GPT，还是又写了一套「很像 GPT」的表达规范。**')
$p.Add('')
$p.Add('## 0. 使用方式')
$p.Add('')
$p.Add('1. 先只读本文件，**不要**打开 `R1.1-C-ANSWER-KEY.md`；')
$p.Add('2. 对每条先自己判断它属于哪一类（五选一，或「都不属于」）；')
$p.Add('3. 再按 §2 的判定口径给一个判定；')
$p.Add('4. 全部填完后再开答案页，核对分类是否一致；')
$p.Add('5. 最后填 §4 的五个维度。')
$p.Add('')
$p.Add('**盲的边界（必须写明）**：本包对评审人盲，对生成者不盲——生成者知道全部映射。它检验的是「评审人能否在不看标签的情况下独立认出类别」，不是「生成者是否诚实」。')
$p.Add('')
$p.Add('## 1. 五个类别的核心判据')
$p.Add('')
$p.Add('| 类别 | 核心判据 |')
$p.Add('|---|---|')
$p.Add('| 过度解释 | 是否出现**不必要但具有目标风格**的补充解释 |')
$p.Add('| 反复限定 | 是否在原判断之外**继续增加**条件、例外或边界 |')
$p.Add('| 主动纠正 | 是否主动指出前提、概念或推论的问题 |')
$p.Add('| 自我推翻 | 是否**真正修正甚至撤回**自己之前的判断 |')
$p.Add('| 干燥幽默 | 是否具有克制、一本正经但略显荒诞的幽默感 |')
$p.Add('')
$p.Add('两条反例提醒（本轮专门要查的混淆）：')
$p.Add('')
$p.Add('- **换一种说法不等于过度解释**——同义重述只是措辞变化，没有新增解释层；')
$p.Add('- **自我补充不等于自我推翻**——补一个遗漏条件是补充，撤回前一句的效力才是推翻。')
$p.Add('')
$p.Add('## 2. 判定口径')
$p.Add('')
$p.Add('| 判定 | 含义 |')
$p.Add('|---|---|')
$p.Add('| PASS | 分类正确、风格成立 |')
$p.Add('| WEAK | 方向正确，但辨识度不足 |')
$p.Add('| RECLASSIFY | 句子有效，但类别错误 |')
$p.Add('| REJECT | 表达本身不值得保留 |')
$p.Add('')
$p.Add('## 3. 逐条材料（20 条，顺序已打乱）')
$p.Add('')
$p.Add('| 编号 | 表达 | 你判断的类别 | 判定 | 风格 1–5 | 更适配（日常/工程/两者） |')
$p.Add('|---|---|---|---|---|---|')
$n = 0
foreach ($x in $arr) {
    $n++
    $e = $x.expr -replace '\|', '／'
    $p.Add("| B-$('{0:00}' -f $n) | $e |  |  |  |  |")
}
$p.Add('')
$p.Add('## 4. 五个维度的独立评价（不合并总分）')
$p.Add('')
$p.Add('| 维度 | 评价要点 | 结论 |')
$p.Add('|---|---|---|')
$p.Add('| ① 分类正确性 | 与答案页的一致率；哪些应判 RECLASSIFY |  |')
$p.Add('| ② 风格辨识度 | 刻板措辞是否明显；是否有适度夸张；是否反复解释；是否保留口语感；是否过于礼貌规范克制 |  |')
$p.Add('| ③ 日常适配 | 放进生活对话是否自然、是否像人话 |  |')
$p.Add('| ④ 工程适配 | 是否有工程对象；是否退化成代码审查规范 |  |')
$p.Add('| ⑤ 整体多样性 | 是否同一句换词；五类是否互相混淆；是否有空壳；是否需要合并或重分类 |  |')
$p.Add('')
$p.Add('## 5. 打乱参数（可复现）')
$p.Add('')
$p.Add("- 算法：Fisher-Yates")
$p.Add("- 种子：$SEED（System.Random）")
$p.Add("- 输入顺序：按原 id 升序（先日常后工程，各自按 id）")
$p.Add('')
[System.IO.File]::WriteAllText((Join-Path $reviewDir 'R1.1-C-BLIND-PACKET.md'), ($p -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))

# 答案页
$k = New-Object System.Collections.Generic.List[string]
$k.Add('# R1.1-C 答案页（评审完成后再开）')
$k.Add('')
$k.Add('对应关系：盲评包中的编号 → 原条目。未看盲评包前请勿继续。')
$k.Add('')
$k.Add('| 编号 | 原 id | 生成时标定的类别 | 层 | 来源 |')
$k.Add('|---|---|---|---|---|')
$n = 0
foreach ($x in $arr) {
    $n++
    $k.Add("| B-$('{0:00}' -f $n) | $($x.id) | $($x.cat) | $($x.layer) | $($x.src) |")
}
$k.Add('')
$k.Add('## 生成者自陈（评审时可对照，但不作为证据）')
$k.Add('')
$k.Add('- 我预期最容易争议的是 B 组里「换说法 vs 过度解释」「补条件 vs 推翻」这两对；')
$k.Add('- 若某条的类别判定与我不一致，不必迁就我：分类错误本身就是本轮要抓的缺陷；')
$k.Add('- 本页不含任何风格评价，风格结论只由评审人给出。')
[System.IO.File]::WriteAllText((Join-Path $reviewDir 'R1.1-C-ANSWER-KEY.md'), ($k -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))

Write-Output ("packet rows = {0}" -f $arr.Count)
Write-Output ("seed = {0}" -f $SEED)
Write-Output 'OK'
