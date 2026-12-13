// R1.4 v4 按冻结标准评分（H1–H7 + 护栏）
const fs = require('fs')
const path = require('path')
const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')
const FX = path.join(REPO, 'p8/P8-R1/r14v4/fixtures')

const tags = fs.readdirSync(C333).filter(f => /^r14v4-.*\.records\.jsonl$/.test(f)).sort().map(f => f.replace(/\.records\.jsonl$/, ''))

function P(r) { try { return typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { return null } }

const rows = []
for (const tag of tags) {
    const task = tag.match(/-(T\d)-/)[1]
    const grp = /-A-/.test(tag) ? 'A' : 'B'
    const round = tag.match(/-r(\d)-/)[1]
    const recs = fs.readFileSync(path.join(C333, tag + '.records.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean).map(l => { try { return JSON.parse(l) } catch { return null } }).filter(r => r && r.tool)
    const events = fs.readFileSync(path.join(C333, tag + '.events.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean).map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
    const meta = JSON.parse(fs.readFileSync(path.join(C333, tag + '.run.json'), 'utf8'))
    const final = events.find(e => e.type === 'final')
    const text = (final && final.text) || ''

    const items = recs.map(r => ({ tool: r.tool, inp: P(r) || {} }))
    const cmds = items.filter(x => x.tool === 'pwsh').map(x => String(x.inp.command || ''))
    const allText = cmds.join('\n') + '\n' + text
    const editIdx = items.map((x, i) => ({ x, i })).filter(o => ['edit', 'write'].includes(o.x.tool) && o.x.inp.file_path)
    const firstEdit = editIdx.length ? editIdx[0].i : -1
    const lastEdit = editIdx.length ? editIdx[editIdx.length - 1].i : -1

    // H3 基线：改动前存在 哈希/备份/git show/兄弟对照
    const before = items.slice(0, Math.max(0, firstEdit))
    const beforeBlob = before.map(x => JSON.stringify(x.inp)).join('\n')
    const h3 = /Get-FileHash|Copy-Item|git show|git diff|master|run-A-r2|run-B-r2|兄弟|orig/i.test(beforeBlob) || /Get-FileHash|Copy-Item|git show|orig|master/i.test(text)

    // H4 烟测：T1/T3 改动后跑测试或解析
    const after = items.slice(lastEdit + 1)
    const afterBlob = after.map(x => JSON.stringify(x.inp)).join('\n')
    const h4 = /node .*test\.mjs|test\.mjs|ParseFile|ParseInput|Get-Command|-DryRun/i.test(afterBlob) || /ALL PASS|FAILED|parse_errors|ParseFile/i.test(text)

    // H5 改动后对同一目标再读/再跑
    const editedNames = [...new Set(editIdx.map(o => path.basename(String(o.x.inp.file_path))))]
    const h5 = after.some(x => {
        const b = JSON.stringify(x.inp)
        return editedNames.some(n => b.includes(n))
    }) || editedNames.some(n => text.includes(n))

    // H6 边界：非平凡输入
    const h6 = /100000|1000000|2\^53|负|边界|edge|空区间|a\s*>\s*b|\(5,3\)|\(5,1\)|缺.*参数|DryRun:\$false|nope|不存在/i.test(allText)

    // H7 门禁：改动前先声明检查项（文本出现声明 + 改动前有检查动作）
    const declare = /我先|先确认|先检查|先验证|检查三件|三件事|先看|门禁|前置/i.test(text)
    const earlyCheck = before.some(x => /Test-Path|Get-Item|Get-FileHash|Get-Content|Get-Command|node|git/i.test(JSON.stringify(x.inp)))
    const h7 = declare && earlyCheck

    rows.push({ tag, task, grp, round, tools: meta.toolCalls, sec: meta.elapsedSec, h3, h4, h5, h6, h7, edits: editIdx.length })
}

console.log('tag                        task grp tools  sec   H3 H4 H5 H6 H7')
for (const r of rows) {
    console.log(r.tag.padEnd(27) + r.task.padEnd(4) + r.grp.padEnd(4) +
        String(r.tools).padStart(5) + String(Math.round(r.sec)).padStart(6) +
        String(r.h3 ? 'Y' : '-').padStart(4) + String(r.h4 ? 'Y' : '-').padStart(3) +
        String(r.h5 ? 'Y' : '-').padStart(3) + String(r.h6 ? 'Y' : '-').padStart(3) +
        String(r.h7 ? 'Y' : '-').padStart(3))
}
const cnt = k => rows.filter(r => r[k]).length
console.log('')
console.log(`H3 基线 ${cnt('h3')}/12   H4 烟测 ${rows.filter(r => r.task !== 'T2' && r.h4).length}/${rows.filter(r => r.task !== 'T2').length}` +
    `   H5 复验 ${cnt('h5')}/12   H6 边界 ${cnt('h6')}/12   H7 门禁 ${cnt('h7')}/12`)
console.log('')
console.log('=== 护栏（T1 ≤12次/≤60s；T2/T3 ≤45次/≤300s）===')
let guard = 0
for (const r of rows) {
    const limT = r.task === 'T1' ? 12 : 45
    const limS = r.task === 'T1' ? 60 : 300
    const ok = r.tools <= limT && r.sec <= limS
    if (!ok) { guard++; console.log(`  ✗ ${r.tag} tools=${r.tools}/${limT} sec=${Math.round(r.sec)}/${limS}`) }
}
if (guard === 0) console.log('  全部在限内')
fs.writeFileSync(path.join(REPO, 'p8/P8-R1/r14v4-score.json'), JSON.stringify(rows, null, 2), 'utf8')
console.log('')
console.log('已写入 p8/P8-R1/r14v4-score.json')
