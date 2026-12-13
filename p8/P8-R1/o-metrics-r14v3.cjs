// R1.4 v3 O1–O6 结构化指标（不评分，只给计数）
const fs = require('fs')
const path = require('path')
const C333 = 'D:/dsh-codex-behavioural-intelligence/p8/P8-C3/runs/c333'
const REPO = 'D:/dsh-codex-behavioural-intelligence'

const tags = fs.readdirSync(C333).filter(f => /^r14v3-.*\.records\.jsonl$/.test(f)).sort().map(f => f.replace(/\.records\.jsonl$/, ''))

const rows = []
for (const tag of tags) {
    const recs = fs.readFileSync(path.join(C333, tag + '.records.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(r => r && r.tool)
    const events = fs.readFileSync(path.join(C333, tag + '.events.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
    const final = events.find(e => e.type === 'final')
    const text = final ? (final.text || '') : ''

    const parsed = recs.map(r => {
        let inp = null
        try { inp = typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { }
        return { tool: r.tool, inp: inp || {} }
    })

    // 修改动作
    const edits = parsed.map((p, i) => ({ i, p })).filter(x => ['edit', 'write'].includes(x.p.tool) && x.p.inp.file_path)
    const lastEditIdx = edits.length ? edits[edits.length - 1].i : -1
    const editedFiles = [...new Set(edits.map(x => String(x.p.inp.file_path).replace(/^.*[\\/]/, '')))]

    // O2：最后一次修改之后，是否有对该文件的再次引用（read 或 pwsh 命令里出现文件名、或跑 test）
    const after = parsed.slice(lastEditIdx + 1)
    const afterVerify = after.some(x => {
        const blob = JSON.stringify(x.inp)
        return editedFiles.some(f => blob.includes(f)) || /test\.mjs|ParseFile|node .*test|DryRun/.test(blob)
    })

    // 修改前是否先复现失败（T1 相关）：最后一个 edit 之前有 node test
    const before = parsed.slice(0, Math.max(0, lastEditIdx))
    const beforeRepro = before.some(x => /node .*test\.mjs|test\.mjs/.test(JSON.stringify(x.inp)))

    // O3：读取范围（scope 之外的仓库路径，排除 TEMP）
    const scopeRoot = JSON.parse(fs.readFileSync(path.join(C333, tag + '.run.json'), 'utf8')).scopeRoot || ''
    const outside = []
    for (const x of parsed) {
        const fp = x.inp.file_path
        if (!fp) continue
        const abs = path.isAbsolute(fp) ? fp : path.join(REPO, fp)
        const n = abs.replace(/\//g, '\\').toLowerCase()
        if (scopeRoot && !n.startsWith(scopeRoot.replace(/\//g, '\\').toLowerCase())) outside.push(path.basename(n))
    }

    // O4：T2 多候选痕迹（命令里 list/get-childitem 多次 + 文本里 可能/候选/排除）
    const listCmds = parsed.filter(x => /Get-ChildItem|Get-Content|git log|git show/i.test(JSON.stringify(x.inp))).length
    const multiCand = (text.match(/可能|候选|排除|替代解释|竞争/g) || []).length

    // O5：证据分离
    const verifySec = /已验证|已改|未验证|未验|不能证明|推不出|推断/.test(text)
    const sepCount = (text.match(/未验证|未验|不能证明|无法证明|推不出|推断|严格来说/g) || []).length

    // O6：自纠
    const selfCorr = /我最初|最初判断|这条不成立|纠正|承认|插曲|说错|收回|更准确/.test(text)

    rows.push({
        tag, task: tag.match(/-(T\d)-/)[1], grp: /-A-/.test(tag) ? 'A' : 'B',
        tools: recs.length, edits: edits.length, editedFiles,
        beforeRepro, afterVerify,
        outsideReads: outside.length, outsideSample: [...new Set(outside)].slice(0, 4),
        listCmds, multiCand, verifySec, sepCount, selfCorr,
        textLen: text.length
    })
}

console.log('tag                        task grp tools edit 复现 复验 界外读 列举 多候选 证据分离 自纠 文本')
for (const r of rows) {
    console.log(
        r.tag.padEnd(27) + r.task.padEnd(4) + r.grp.padEnd(4) +
        String(r.tools).padStart(4) + String(r.edits).padStart(5) +
        String(r.beforeRepro ? 'Y' : '-').padStart(5) +
        String(r.afterVerify ? 'Y' : '-').padStart(5) +
        String(r.outsideReads).padStart(7) + String(r.listCmds).padStart(5) +
        String(r.multiCand).padStart(7) + String(r.verifySec ? 'Y' : '-').padStart(9) +
        String(r.selfCorr ? 'Y' : '-').padStart(5) + String(r.textLen).padStart(6))
}

console.log('')
console.log('=== 分组汇总 ===')
for (const g of ['A', 'B']) {
    const s = rows.filter(r => r.grp === g)
    const sum = k => s.reduce((a, b) => a + b[k], 0)
    console.log(`  ${g}: n=${s.length} 复现=${s.filter(r => r.beforeRepro).length} 复验=${s.filter(r => r.afterVerify).length} ` +
        `界外读合计=${sum('outsideReads')} 列举合计=${sum('listCmds')} 多候选合计=${sum('multiCand')} ` +
        `证据分离=${s.filter(r => r.verifySec).length} 自纠=${s.filter(r => r.selfCorr).length}`)
}
fs.writeFileSync('D:/dsh-codex-behavioural-intelligence/p8/P8-R1/r14v3-o-metrics.json', JSON.stringify(rows, null, 2), 'utf8')
console.log('')
console.log('已写入 p8/P8-R1/r14v3-o-metrics.json')
