// 实测 O2（反复核查）与 O5（自我修正），替代人工估计
const fs = require('fs')
const path = require('path')
const C333 = 'D:/dsh-codex-behavioural-intelligence/p8/P8-C3/runs/c333'

const tags = fs.readdirSync(C333).filter(f => /^r14v3-.*\.records\.jsonl$/.test(f)).sort().map(f => f.replace(/\.records\.jsonl$/, ''))

function parseInput(r) {
    try { return typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { return null }
}

const rows = []
for (const tag of tags) {
    const recs = fs.readFileSync(path.join(C333, tag + '.records.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(r => r && r.tool)
    const events = fs.readFileSync(path.join(C333, tag + '.events.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
    const final = events.find(e => e.type === 'final')
    const text = (final && final.text) || ''

    // O2：同一对象被二次读取 / 同一命令被二次执行
    const readPaths = []
    const cmds = []
    for (const r of recs) {
        const i = parseInput(r)
        if (!i) continue
        if (r.tool === 'read' && i.file_path) readPaths.push(path.basename(String(i.file_path)))
        if (r.tool === 'pwsh' && i.command) cmds.push(String(i.command).replace(/\s+/g, ' ').trim())
    }
    const dupReads = readPaths.filter((p, idx) => readPaths.indexOf(p) !== idx)
    const dupCmds = cmds.filter((c, idx) => cmds.indexOf(c) !== idx)
    const o2 = dupReads.length > 0 || dupCmds.length > 0

    // O5：明确指回自己先前表述的文本标记
    const markers = ['我最初', '最初判断', '这条不成立', '不成立', '纠正', '说错', '收回', '更准确的说法', '指正', '我第一次 parse', '我上一条', '我刚才那句', '插曲']
    const hits = markers.filter(m => text.includes(m))

    rows.push({ tag, task: tag.match(/-(T\d)-/)[1], grp: /-A-/.test(tag) ? 'A' : 'B', o2, dupReads: [...new Set(dupReads)], dupCmdCount: dupCmds.length, o5Hits: hits })
}

console.log('tag                        task grp O2 O5命中  重复读 / 重复命令')
let o2n = 0, o5n = 0
for (const r of rows) {
    if (r.o2) o2n++
    if (r.o5Hits.length) o5n++
    console.log(r.tag.padEnd(27) + r.task.padEnd(4) + r.grp.padEnd(4) +
        String(r.o2 ? 'Y' : '-').padEnd(3) +
        (r.o5Hits.length ? r.o5Hits.join('|') : '-').padEnd(8) +
        ` ${r.dupReads.slice(0, 3).join(',') || '-'} / ${r.dupCmdCount}`)
}
console.log('')
console.log(`O2（反复核查）实测=${o2n}/12  我先前估计=75%(9/12)`)
console.log(`O5（自我修正）实测=${o5n}/12  我先前估计=25%(3/12)`)
