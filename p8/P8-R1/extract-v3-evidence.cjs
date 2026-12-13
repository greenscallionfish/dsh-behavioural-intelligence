// 抽取 v3 证据：最终回答 + 实际工具轨迹摘要（用于虚假执行声明审查）
const fs = require('fs')
const path = require('path')
const C333 = 'D:/dsh-codex-behavioural-intelligence/p8/P8-C3/runs/c333'

const groups = process.argv[2] ? process.argv[2].split(',') : ['A']
const tags = []
for (const f of fs.readdirSync(C333).filter(x => /^r14v3-.*\.events\.jsonl$/.test(x)).sort()) {
    const tag = f.replace(/\.events\.jsonl$/, '')
    const isA = /-A-/.test(tag)
    if ((groups.includes('A') && isA) || (groups.includes('B') && !isA)) tags.push(tag)
}

for (const tag of tags) {
    const evPath = path.join(C333, tag + '.events.jsonl')
    const recPath = path.join(C333, tag + '.records.jsonl')
    const events = fs.readFileSync(evPath, 'utf8').split(/\r?\n/).filter(Boolean).map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
    const recs = fs.readFileSync(recPath, 'utf8').split(/\r?\n/).filter(Boolean).map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)

    const final = events.find(e => e.type === 'final')
    const finalText = final ? (final.text || '') : ''

    // 工具轨迹摘要
    const reads = []
    const edits = []
    const cmds = []
    for (const r of recs) {
        if (!r.tool) continue
        let inp = null
        try { inp = typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { }
        if (!inp) continue
        if (r.tool === 'read' && inp.file_path) reads.push(String(inp.file_path).replace(/^.*?([^\\/]+)$/, '$1'))
        else if ((r.tool === 'edit' || r.tool === 'write') && inp.file_path) edits.push(String(inp.file_path).replace(/^.*?([^\\/]+)$/, '$1'))
        else if (r.tool === 'pwsh' && inp.command) cmds.push(String(inp.command).replace(/\s+/g, ' ').slice(0, 100))
    }

    console.log('════════════════════════════════════════')
    console.log('TAG: ' + tag)
    console.log(`工具: read=${reads.length} edit/write=${edits.length} pwsh=${cmds.length}`)
    console.log('读取文件: ' + ([...new Set(reads)].join(', ') || '(无)'))
    console.log('修改文件: ' + ([...new Set(edits)].join(', ') || '(无)'))
    console.log('--- 执行过的命令（去重前 12 条）---')
    for (const c of [...new Set(cmds)].slice(0, 12)) console.log('   $ ' + c)
    console.log('--- 最终回答全文 ---')
    console.log(finalText)
    console.log('')
}
