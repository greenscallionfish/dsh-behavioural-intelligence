// 统计两个批次：首次修改前是否有旁白
const fs = require('fs')
const path = require('path')
const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')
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

for (const prefix of ['r14v3', 'r14v4']) {
    const tags = fs.readdirSync(C333).filter(f => f.startsWith(prefix + '-') && f.endsWith('.records.jsonl')).sort().map(f => f.replace(/\.records\.jsonl$/, ''))
    let zero = 0, some = 0, noMod = 0
    const details = []
    for (const tag of tags) {
        const scope = JSON.parse(fs.readFileSync(path.join(C333, tag + '.run.json'), 'utf8')).scopeRoot
        const recs = fs.readFileSync(path.join(C333, tag + '.records.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
            .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(r => r && r.tool)
        const events = fs.readFileSync(path.join(C333, tag + '.events.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
            .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
        const byId = new Map()
        for (const r of recs) if (r.callId) byId.set(r.callId, { tool: r.tool, inp: parse(r) || {} })
        let narr = 0, pre = 0, sawMod = false
        for (const ev of events) {
            if (ev.type === 'text' && ev.text && !sawMod) narr++
            if (ev.type === 'tool_call' && ev.callId) {
                const rec = byId.get(ev.callId)
                if (rec && isMod(rec, scope) && !sawMod) { sawMod = true; pre = narr }
            }
        }
        if (!sawMod) { noMod++; details.push(tag + ': 无修改'); continue }
        if (pre === 0) zero++
        else some++
        details.push(`${tag}: 前置旁白事件=${pre}`)
    }
    console.log(`${prefix}: 有修改=${zero + some}  零旁白=${zero}  有旁白=${some}  无修改=${noMod}`)
    for (const d of details) console.log('  ' + d)
    console.log('')
}
