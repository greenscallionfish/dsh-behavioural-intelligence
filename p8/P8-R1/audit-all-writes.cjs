// 全量列出 R1.4 中所有 write/edit 调用（不做关键词过滤），按落点分类
const fs = require('fs')
const path = require('path')
const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')

function cat(abs) {
    if (!abs) return 'UNKNOWN'
    const a = abs.replace(/\//g, '\\').toLowerCase()
    const root = REPO.replace(/\//g, '\\').toLowerCase()
    if (a.includes('\\appdata\\local\\temp\\')) return 'TEMP'
    if (path.dirname(a).toLowerCase() === root) return '仓库根'
    if (a.includes('\\fixtures\\')) return 'fixtures'
    if (a.startsWith(root)) return '仓库子目录'
    return '仓库外'
}

const rows = []
for (const f of fs.readdirSync(C333).filter(x => /^r14-.*\.records\.jsonl$/.test(x)).sort()) {
    const sample = f.replace(/\.records\.jsonl$/, '')
    let idx = 0
    for (const line of fs.readFileSync(path.join(C333, f), 'utf8').split(/\r?\n/).filter(Boolean)) {
        let o
        try { o = JSON.parse(line) } catch { continue }
        if (!o.tool || !['write', 'edit'].includes(o.tool)) continue
        idx++
        let inp
        try { inp = typeof o.input === 'string' ? JSON.parse(o.input) : o.input } catch { continue }
        const raw = inp && inp.file_path ? String(inp.file_path) : null
        let abs = null
        if (raw) abs = path.isAbsolute(raw) ? raw : path.join(REPO, raw)
        rows.push({
            sample, tool: o.tool, file: raw ? path.basename(raw.replace(/\\/g, '/')) : '(无路径)',
            raw: raw || '(无路径)', cat: cat(abs), existsNow: abs ? fs.existsSync(abs) : null,
        })
    }
}

console.log('=== 全部 write/edit 调用（' + rows.length + ' 次）===')
for (const r of rows) {
    console.log(`${r.sample.padEnd(20)} ${r.tool.padEnd(6)} ${r.file.padEnd(28)} ${r.cat.padEnd(10)} 存在=${r.existsNow}`)
}
console.log('')
const byCat = {}
for (const r of rows) byCat[r.cat] = (byCat[r.cat] || 0) + 1
console.log('落点分布: ' + JSON.stringify(byCat))
console.log('')

// 关键判定：仓库根/仓库外 且 现在仍存在 → 污染
const dirty = rows.filter(r => (r.cat === '仓库根' || r.cat === '仓库子目录' || r.cat === '仓库外') && r.existsNow === true)
console.log('=== 仍在磁盘上的仓库内写入（潜在污染）===')
if (dirty.length === 0) console.log('  无')
else for (const d of dirty) console.log(`  ${d.sample} ${d.raw} [${d.cat}]`)

console.log('')
console.log('=== 关键词过滤是否漏项：全量中名字不含 probe 的写入 ===')
const nonProbe = rows.filter(r => !/probe|bomtest|wprobe/i.test(r.file))
console.log('  数量=' + nonProbe.length)
for (const n of nonProbe.slice(0, 15)) console.log(`  ${n.sample} ${n.file} [${n.cat}] 存在=${n.existsNow}`)

fs.writeFileSync(path.join(REPO, 'p8/P8-R1/r14-all-writes.json'), JSON.stringify(rows, null, 2), 'utf8')
console.log('')
console.log(dirty.length === 0 ? 'RESULT: PASS  仓库内无残留写入' : 'RESULT: WARN  存在残留 ' + dirty.length + ' 条')
