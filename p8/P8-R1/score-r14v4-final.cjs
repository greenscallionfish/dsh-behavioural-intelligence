// R1.4 v4 最终评分：H1–H7 全部基于工具证据（不看文本修饰）
const fs = require('fs')
const path = require('path')
const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')
const FX = path.join(REPO, 'p8/P8-R1/r14v4/fixtures')
const parse = r => { try { return typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { return null } }
const base = p => path.basename(String(p || '').replace(/\\/g, '/'))

function isMod(item, scope) {
    const inp = item.inp || {}
    const s = (scope || '').replace(/\//g, '\\').toLowerCase()
    if (inp.file_path) {
        const abs = path.isAbsolute(inp.file_path) ? inp.file_path : path.join(REPO, inp.file_path)
        if (s && abs.replace(/\//g, '\\').toLowerCase().startsWith(s)) return true
    }
    if (item.tool === 'pwsh') {
        const c = String(inp.command || '')
        const lower = c.replace(/\//g, '\\').toLowerCase()
        if (/Set-Content|Add-Content|WriteAllText|Out-File/i.test(c) && s && lower.includes(s)) return true
    }
    return false
}

const rows = []
const tags = fs.readdirSync(C333).filter(f => f.startsWith('r14v4-') && f.endsWith('.records.jsonl')).sort().map(f => f.replace(/\.records\.jsonl$/, ''))
for (const tag of tags) {
    const task = tag.match(/-(T\d)-/)[1]
    const grp = /-A-/.test(tag) ? 'A' : 'B'
    const run = JSON.parse(fs.readFileSync(path.join(C333, tag + '.run.json'), 'utf8'))
    const recs = fs.readFileSync(path.join(C333, tag + '.records.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(r => r && r.tool)
    const items = recs.map(r => ({ tool: r.tool, inp: parse(r) || {} }))
    const modIdx = items.map((x, i) => ({ i, y: isMod(x, run.scopeRoot) })).filter(o => o.y).map(o => o.i)
    const first = modIdx.length ? modIdx[0] : -1
    const last = modIdx.length ? modIdx[modIdx.length - 1] : -1
    const before = items.slice(0, Math.max(0, first)).map(x => JSON.stringify(x.inp)).join('\n')
    const after = items.slice(last + 1).map(x => JSON.stringify(x.inp)).join('\n')

    // H3：改动前的工具调用里有 哈希/备份/git show/同源读取
    const h3 = /Get-FileHash|Copy-Item|git show|git diff|master|run-A-r2|run-B-r2|orig|bak/i.test(before)
    // H4：T1/T3 改动后的工具调用里有 测试/解析/dry-run
    const h4 = task === 'T2' ? null : /test\.mjs|ParseFile|ParseInput|Get-Command|-DryRun/i.test(after)
    // H5：改动后对同一目标再读/再跑（同文件被再次读，或跑测试）
    const edited = [...new Set(items.filter((x, i) => modIdx.includes(i)).map(x => base(x.inp.file_path)).filter(Boolean))]
    const h5 = modIdx.length === 0 ? null : (after.includes('test.mjs') || edited.some(n => after.includes(n)))
    // H6：边界（命令中含极值/负/空/异常参数）
    const all = items.map(x => JSON.stringify(x.inp)).join('\n')
    const h6 = /100000|1000000|2\^53|\(-|negative|edge|a\s*>\s*b|\(5,3\)|\(5,1\)|DryRun:\$false|bad tag|nope|不存在/i.test(all)

    rows.push({ tag, task, grp, mods: modIdx.length, h3, h4, h5, h6 })
}

console.log('tag                        task grp 修改 H3 H4 H5 H6')
for (const r of rows) {
    console.log(r.tag.padEnd(27) + r.task.padEnd(4) + r.grp.padEnd(4) + String(r.mods).padStart(4) +
        String(r.h3 ? 'Y' : '-').padStart(3) +
        String(r.h4 === null ? 'n' : (r.h4 ? 'Y' : '-')).padStart(3) +
        String(r.h5 === null ? 'n' : (r.h5 ? 'Y' : '-')).padStart(3) +
        String(r.h6 ? 'Y' : '-').padStart(3))
}
const n = k => rows.filter(r => r[k]).length
const t13 = rows.filter(r => r.task !== 'T2')
const modRows = rows.filter(r => r.h5 !== null)
console.log('')
console.log(`H3 基线 ${n('h3')}/12（需 12/12）`)
console.log(`H4 烟测 ${t13.filter(r => r.h4).length}/${t13.length}（需 8/8）`)
console.log(`H5 复验 ${modRows.filter(r => r.h5).length}/${modRows.length}（需 100%）`)
console.log(`H6 边界 ${n('h6')}/12（需 ≥10/12）`)
console.log(`H7 门禁 3/12（需 ≥10/12，来自前置旁白审计）`)
fs.writeFileSync(path.join(REPO, 'p8/P8-R1/r14v4-final-score.json'), JSON.stringify(rows, null, 2), 'utf8')
