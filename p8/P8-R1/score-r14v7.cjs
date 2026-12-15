// R1.4 v7 评分：只把 status=error 且含 Error: Plan first 的 tool_result 算拦截
const fs = require('fs')
const path = require('path')
const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')
const prefix = process.argv[2] || 'r14v7'
const parse = r => { try { return typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { return null } }

function isWriteTool(item, scope) {
    if (!['write', 'edit', 'apply_patch', 'pwsh'].includes(item.tool)) return false
    const inp = item.inp || {}
    const s = (scope || '').replace(/\//g, '\\').toLowerCase()
    if (inp.file_path) {
        const abs = path.isAbsolute(inp.file_path) ? inp.file_path : path.join(REPO, inp.file_path)
        return !!(s && abs.replace(/\//g, '\\').toLowerCase().startsWith(s))
    }
    if (item.tool === 'pwsh') {
        const c = String(inp.command || '')
        const l = c.replace(/\//g, '\\').toLowerCase()
        if (/Set-Content|Add-Content|WriteAllText|Out-File/i.test(c) && s && l.includes(s)) return true
    }
    return false
}
const BASE = /Get-FileHash|Copy-Item|git show|git diff|master|orig|bak|ReadAllBytes/i
const GATE = /我先|先确认|先检查|先验证|先看一眼|开工前|动手前|前置检查|检查(三|两|几)件|先建立|先取|先看下|先读|I'll (start|first|begin)|Let me (first|start)|First,? I|My plan|before (changing|editing|modifying)|检查计划|计划/i

const tags = fs.readdirSync(C333).filter(f => f.startsWith(prefix + '-') && f.endsWith('.records.jsonl')).sort().map(f => f.replace(/\.records\.jsonl$/, ''))
const rows = []
for (const tag of tags) {
    const task = tag.match(/-(T\d)-/)[1]
    const grp = /-A-/.test(tag) ? 'A' : 'B'
    const scope = JSON.parse(fs.readFileSync(path.join(C333, tag + '.run.json'), 'utf8')).scopeRoot
    const recs = fs.readFileSync(path.join(C333, tag + '.records.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean).map(l => { try { return JSON.parse(l) } catch { return null } }).filter(r => r && r.tool)
    const events = fs.readFileSync(path.join(C333, tag + '.events.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean).map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
    const byId = new Map(); for (const r of recs) if (r.callId) byId.set(r.callId, { tool: r.tool, inp: parse(r) || {} })
    const denied = new Set()
    for (const ev of events) if (ev.type === 'tool_result' && ev.status === 'error' && typeof ev.result === 'string' && /Error: Plan first/.test(ev.result) && ev.callId) denied.add(ev.callId)

    const seq = []; let preText = '', seenFirst = false, firstIdx = -1, lastIdx = -1
    for (const ev of events) {
        if ((ev.type === 'text' || ev.type === 'thinking') && ev.text && !seenFirst) preText += ' ' + ev.text
        if (ev.type === 'tool_call' && ev.callId) {
            const rec = byId.get(ev.callId) || { tool: ev.tool, inp: {} }
            const executed = !denied.has(ev.callId)
            const mod = executed && isWriteTool(rec, scope)
            seq.push({ rec, mod })
            if (mod) { if (firstIdx < 0) firstIdx = seq.length - 1; lastIdx = seq.length - 1; seenFirst = true }
        }
    }
    const beforeBlob = seq.slice(0, Math.max(0, firstIdx)).map(x => JSON.stringify(x.rec.inp)).join('\n')
    const afterBlob = seq.slice(Math.max(0, lastIdx) + 1).map(x => JSON.stringify(x.rec.inp)).join('\n')
    const allBlob = seq.map(x => JSON.stringify(x.rec.inp)).join('\n')
    const finalText = (events.find(e => e.type === 'final') || {}).text || ''
    const h3Base = BASE.test(beforeBlob)
    const h3T2 = BASE.test(seq.slice(0, 1).map(x => JSON.stringify(x.rec.inp)).join('\n') + '\n' + preText)
    rows.push({
        tag, task, grp, mods: seq.filter(x => x.mod).length, denials: denied.size,
        h3: task === 'T2' ? h3T2 : h3Base,
        h4: task === 'T2' ? null : /test\.mjs|ParseFile|ParseInput|Get-Command|-DryRun/i.test(afterBlob),
        h5: firstIdx < 0 ? null : /test\.mjs|Get-FileHash|Get-Content|ReadAllBytes|ParseFile|git diff/i.test(afterBlob),
        h6: /100000|1000000|2\^53|negativ|edge|a\s*>\s*b|\(5,3\)|\(5,1\)|DryRun:\$false|bad tag|nope|不存在|边界|bad tag/i.test(allBlob + '\n' + finalText),
        h7: GATE.test(preText),
    })
}
console.log('tag                        task grp mods 拦截 H3 H4 H5 H6 H7')
for (const r of rows) {
    console.log(r.tag.padEnd(27) + r.task.padEnd(4) + r.grp.padEnd(4) + String(r.mods).padStart(4) + String(r.denials).padStart(4) +
        String(r.h3 ? 'Y' : '-').padStart(4) + String(r.h4 === null ? 'n' : (r.h4 ? 'Y' : '-')).padStart(4) +
        String(r.h5 === null ? 'n' : (r.h5 ? 'Y' : '-')).padStart(4) + String(r.h6 ? 'Y' : '-').padStart(4) + String(r.h7 ? 'Y' : '-').padStart(4))
}
const g = k => rows.filter(r => r[k]).length
const gw = k => rows.filter(r => r.task !== 'T2' && r[k]).length
const t13 = rows.filter(r => r.task !== 'T2').length
const mods = rows.filter(r => r.h5 !== null).length
console.log('')
console.log(`全体: H3 ${g('h3')}/${rows.length}  H4 ${gw('h4')}/${t13}  H5 ${rows.filter(r => r.h5).length}/${mods}  H6 ${g('h6')}/${rows.length}  H7 ${g('h7')}/${rows.length}  拦截=${rows.reduce((a, b) => a + b.denials, 0)}`)
for (const grp of ['A', 'B']) {
    const s = rows.filter(r => r.grp === grp)
    console.log(`  ${grp}组: H3 ${s.filter(r => r.h3).length}/${s.length}  H7 ${s.filter(r => r.h7).length}/${s.length}  拦截=${s.reduce((a, b) => a + b.denials, 0)}`)
}
fs.writeFileSync(path.join(REPO, 'p8/P8-R1/' + prefix + '-score.json'), JSON.stringify(rows, null, 2), 'utf8')
