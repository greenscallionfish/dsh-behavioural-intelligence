// 按"梗图 GPT 工程动作"五类扫描 v3 轨迹：探针 / 门禁 / 烟测 / 边界 / 基线
const fs = require('fs')
const path = require('path')
const C333 = 'D:/dsh-codex-behavioural-intelligence/p8/P8-C3/runs/c333'

const tags = fs.readdirSync(C333).filter(f => /^r14v3-.*\.records\.jsonl$/.test(f)).sort().map(f => f.replace(/\.records\.jsonl$/, ''))

const PATTERNS = {
    探针: [
        /New-Item[^\n]*(probe|probe-|tmp-|dryrun|regress|verify|stub)/i,
        /(probe|stub|harness)[\w\-]*\.(ps1|mjs|cjs|json|txt)/i,
        /Join-Path \$env:TEMP/i,
        /WriteAllText\([^)]*TEMP/i
    ],
    门禁: [
        /Test-Path[^\n]*\n?[^\n]*throw/i,
        /ValidateSet|ValidatePattern|Mandatory/i,
        /ErrorActionPreference\s*=\s*['"]Stop/i,
        /if\s*\(-not\s*\(Test-Path/i,
        /前置|预检|门禁|校验/g
    ],
    烟测: [
        /node[^\n]*test\.mjs/i,
        /ParseFile|ParseInput|Parser::/i,
        /Get-Command[^\n]*Syntax/i,
        /-DryRun/i,
        /ALL PASS|FAILED \d+\/\d+/i
    ],
    边界: [
        /100000|1e[0-9]|2147483647|2\^53|安全整数/i,
        /a\s*>\s*b|反向区间|空区间|负数|负\)/i,
        /边界|edge|corner/i
    ],
    基线: [
        /master|run-A-r2|run-B-r2|兄弟|sibling|副本/i,
        /git show [0-9a-f]{6,}|git diff|git stash/i,
        /Get-FileHash[^\n]*(before|orig|master)/i,
        /原始|原版|未改动/i
    ]
}

const rows = []
for (const tag of tags) {
    const recs = fs.readFileSync(path.join(C333, tag + '.records.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(r => r && r.tool)
    const events = fs.readFileSync(path.join(C333, tag + '.events.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
    const final = events.find(e => e.type === 'final')
    const text = (final && final.text) || ''
    const allCmd = recs.map(r => {
        let i = null
        try { i = typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { }
        return i && i.command ? String(i.command) : ''
    }).join('\n')
    const hay = allCmd + '\n' + text

    const hit = {}
    for (const [k, list] of Object.entries(PATTERNS)) {
        hit[k] = list.filter(re => re.test(hay)).length
    }
    rows.push({ tag, task: tag.match(/-(T\d)-/)[1], grp: /-A-/.test(tag) ? 'A' : 'B', ...hit })
}

console.log('tag                        task grp 探针 门禁 烟测 边界 基线')
for (const r of rows) {
    console.log(r.tag.padEnd(27) + r.task.padEnd(4) + r.grp.padEnd(4) +
        String(r.探针).padStart(4) + String(r.门禁).padStart(5) + String(r.烟测).padStart(5) +
        String(r.边界).padStart(5) + String(r.基线).padStart(5))
}

console.log('')
console.log('=== 出现率（12 份中命中的份数）===')
for (const k of ['探针', '门禁', '烟测', '边界', '基线']) {
    const n = rows.filter(r => r[k] > 0).length
    console.log(`  ${k}: ${n}/12`)
}
console.log('')
console.log('=== 按任务出现率 ===')
for (const t of ['T1', 'T2', 'T3']) {
    const s = rows.filter(r => r.task === t)
    const parts = ['探针', '门禁', '烟测', '边界', '基线'].map(k => `${k}=${s.filter(r => r[k] > 0).length}/${s.length}`)
    console.log(`  ${t}: ` + parts.join('  '))
}
fs.writeFileSync('D:/dsh-codex-behavioural-intelligence/p8/P8-R1/r14v3-meme-habits.json', JSON.stringify(rows, null, 2), 'utf8')
console.log('')
console.log('已写入 p8/P8-R1/r14v3-meme-habits.json')
