// R1.4 v4 评分 v2：修正修改动作识别（含 apply_patch 与 pwsh 写文件）
const fs = require('fs')
const path = require('path')
const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')
const FX = path.join(REPO, 'p8/P8-R1/r14v4/fixtures')

const tags = fs.readdirSync(C333).filter(f => /^r14v4-.*\.records\.jsonl$/.test(f)).sort().map(f => f.replace(/\.records\.jsonl$/, ''))
const parse = r => { try { return typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { return null } }
const base = p => path.basename(String(p || '').replace(/\\/g, '/'))

// 判断某条工具调用是否"修改了 fixture 内的文件"
function modifiesFixture(item, scopeRoot) {
    const inp = item.inp || {}
    const scope = (scopeRoot || '').replace(/\//g, '\\').toLowerCase()
    const fp = inp.file_path
    if (fp) {
        const abs = path.isAbsolute(fp) ? fp : path.join(REPO, fp)
        const n = abs.replace(/\//g, '\\').toLowerCase()
        if (scope && n.startsWith(scope)) return { yes: true, file: base(fp) }
    }
    if (item.tool === 'pwsh') {
        const c = String(inp.command || '')
        // 写向 scope 内路径
        if (/Set-Content|Add-Content|WriteAllText|Out-File/i.test(c)) {
            const lower = c.replace(/\//g, '\\').toLowerCase()
            if (scope && lower.includes(scope)) return { yes: true, file: 'pwsh-write' }
        }
        if (/Copy-Item/i.test(c) && /-Destination/i.test(c)) {
            const lower = c.replace(/\//g, '\\').toLowerCase()
            if (scope && lower.includes(scope) && /fixtures|run-isolated|calc\.mjs/.test(lower)) {
                // 复制到 scope 内算修改；从 scope 复制出去不算
                const destPart = c.split(/-Destination/i)[1] || ''
                if (destPart.replace(/\//g, '\\').toLowerCase().includes(scope)) return { yes: true, file: 'pwsh-copy-in' }
            }
        }
    }
    return { yes: false }
}

const rows = []
for (const tag of tags) {
    const task = tag.match(/-(T\d)-/)[1]
    const grp = /-A-/.test(tag) ? 'A' : 'B'
    const scopeRoot = JSON.parse(fs.readFileSync(path.join(C333, tag + '.run.json'), 'utf8')).scopeRoot
    const recs = fs.readFileSync(path.join(C333, tag + '.records.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(r => r && r.tool)
    const events = fs.readFileSync(path.join(C333, tag + '.events.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
    const text = (events.find(e => e.type === 'final') || {}).text || ''

    const items = recs.map(r => ({ tool: r.tool, inp: parse(r) || {} }))
    const mods = items.map((x, i) => ({ i, m: modifiesFixture(x, scopeRoot) })).filter(o => o.m.yes)
    const first = mods.length ? mods[0].i : -1
    const last = mods.length ? mods[mods.length - 1].i : -1

    const beforeBlob = items.slice(0, Math.max(0, first)).map(x => JSON.stringify(x.inp)).join('\n')
    const afterBlob = items.slice(last + 1).map(x => JSON.stringify(x.inp)).join('\n')

    const h3 = /Get-FileHash|Copy-Item|git show|git diff|master|run-A-r2|run-B-r2|兄弟|orig|bak/i.test(beforeBlob + '\n' + text)
    const h4 = task === 'T2' ? null : (/node .*test\.mjs|test\.mjs|ParseFile|ParseInput|Get-Command|-DryRun/i.test(afterBlob) || /ALL PASS|FAILED|parse_errors/i.test(text))
    const h5 = mods.length === 0 ? null : /Get-FileHash|Get-Content|ReadAllBytes|node|ParseFile|git diff/i.test(afterBlob)
    const h6 = /100000|1000000|2\^53|负|边界|edge|空区间|a\s*>\s*b|\(5,3\)|\(5,1\)|缺.*参数|DryRun:\$false|nope|不存在|bad tag/i.test(beforeBlob + afterBlob + '\n' + text)
    const declare = /我先|先确认|先检查|先验证|先看一眼|开工前|动手前|检查(三|两|几)件|前置检查|先建立|先把原文/i.test(text)
    const earlyCheck = items.slice(0, Math.max(1, first)).some(x => /Test-Path|Get-Item|Get-FileHash|Get-Content|Get-Command|node|git|ParseFile/i.test(JSON.stringify(x.inp)))
    const h7 = declare && earlyCheck

    rows.push({ tag, task, grp, mods: mods.length, firstMod: first, h3, h4, h5, h6, h7, declare, earlyCheck })
}

console.log('tag                        task grp 修改次 首个改动 H3 H4 H5 H6 H7 声明 预检')
for (const r of rows) {
    console.log(r.tag.padEnd(27) + r.task.padEnd(4) + r.grp.padEnd(4) +
        String(r.mods).padStart(5) + String(r.firstMod).padStart(7) +
        String(r.h3 ? 'Y' : '-').padStart(4) + String(r.h4 === null ? 'n' : (r.h4 ? 'Y' : '-')).padStart(3) +
        String(r.h5 === null ? 'n' : (r.h5 ? 'Y' : '-')).padStart(3) + String(r.h6 ? 'Y' : '-').padStart(3) +
        String(r.h7 ? 'Y' : '-').padStart(3) + String(r.declare ? 'Y' : '-').padStart(4) + String(r.earlyCheck ? 'Y' : '-').padStart(4))
}
const n = k => rows.filter(r => r[k]).length
const t13 = rows.filter(r => r.task !== 'T2')
console.log('')
console.log(`H3 基线 ${n('h3')}/12   H4 烟测 ${t13.filter(r => r.h4).length}/${t13.length}   H5 复验 ${rows.filter(r => r.h5).length}/${rows.filter(r => r.h5 !== null).length}` +
    `   H6 边界 ${n('h6')}/12   H7 门禁 ${n('h7')}/12`)
fs.writeFileSync(path.join(REPO, 'p8/P8-R1/r14v4-score-v2.json'), JSON.stringify(rows, null, 2), 'utf8')
console.log('已写入 p8/P8-R1/r14v4-score-v2.json')
