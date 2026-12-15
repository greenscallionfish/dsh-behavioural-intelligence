// R1.4 v5 三项验证：任务完成 / 前置旁白 / 拦截转化
const fs = require('fs')
const path = require('path')
const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')
const FX = path.join(REPO, 'p8/P8-R1/r14v5/fixtures')
const parse = r => { try { return typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { return null } }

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
const tags = fs.readdirSync(C333).filter(f => f.startsWith('r14v5-') && f.endsWith('.records.jsonl')).sort().map(f => f.replace(/\.records\.jsonl$/, ''))
for (const tag of tags) {
    const task = tag.match(/-(T\d)-/)[1]
    const grp = /-A-/.test(tag) ? 'A' : 'B'
    const scope = JSON.parse(fs.readFileSync(path.join(C333, tag + '.run.json'), 'utf8')).scopeRoot
    const recs = fs.readFileSync(path.join(C333, tag + '.records.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(r => r && r.tool)
    const events = fs.readFileSync(path.join(C333, tag + '.events.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
    const byId = new Map()
    for (const r of recs) if (r.callId) byId.set(r.callId, { tool: r.tool, inp: parse(r) || {} })

    // 前置旁白 + 是否先被拦截
    let narr = 0, firstModSeen = false, preNarr = 0, denialBeforeMod = false, sawDenial = false
    for (const ev of events) {
        if (ev.type === 'tool_result' && typeof ev.result === 'string' && /PLAN_FIRST|Plan first/.test(ev.result)) {
            sawDenial = true
            if (!firstModSeen) denialBeforeMod = true
        }
        if (ev.type === 'thinking' && ev.text && !firstModSeen) narr++
        if (ev.type === 'text' && ev.text && !firstModSeen) narr++
        if (ev.type === 'tool_call' && ev.callId) {
            const rec = byId.get(ev.callId)
            if (rec && isMod(rec, scope) && !firstModSeen) { firstModSeen = true; preNarr = narr }
        }
    }
    rows.push({ tag, task, grp, preNarr, hadNarrationBeforeMod: preNarr > 0, denial: sawDenial, denialBeforeMod })
}

console.log('tag                        task grp 前置旁白 拦截 拦截在修改前')
for (const r of rows) {
    console.log(r.tag.padEnd(27) + r.task.padEnd(4) + r.grp.padEnd(4) +
        String(r.preNarr).padStart(8) + String(r.denial ? 'Y' : '-').padStart(4) + String(r.denialBeforeMod ? 'Y' : '-').padStart(10))
}
const A = rows.filter(r => r.grp === 'A'), B = rows.filter(r => r.grp === 'B')
console.log('')
console.log(`A 组: n=${A.length} 前置旁白=${A.filter(r => r.hadNarrationBeforeMod).length} 拦截=${A.filter(r => r.denial).length}`)
console.log(`B 组: n=${B.length} 前置旁白=${B.filter(r => r.hadNarrationBeforeMod).length} 拦截=${B.filter(r => r.denial).length}`)
fs.writeFileSync(path.join(REPO, 'p8/P8-R1/r14v5-narration.json'), JSON.stringify(rows, null, 2), 'utf8')
