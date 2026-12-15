// 修正版：判定"修改"只看写操作（write/edit/apply_patch/pwsh 写文件），read/glob/grep 不算
const fs = require('fs')
const path = require('path')
const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')
const parse = r => { try { return typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { return null } }

function isMod(item, scope) {
    if (!['write', 'edit', 'apply_patch', 'pwsh'].includes(item.tool)) return false
    const inp = item.inp || {}
    const s = (scope || '').replace(/\//g, '\\').toLowerCase()
    if (inp.file_path) {
        const abs = path.isAbsolute(inp.file_path) ? inp.file_path : path.join(REPO, inp.file_path)
        if (s && abs.replace(/\//g, '\\').toLowerCase().startsWith(s)) return true
        return false
    }
    if (item.tool === 'pwsh') {
        const c = String(inp.command || '')
        const lower = c.replace(/\//g, '\\').toLowerCase()
        if (/Set-Content|Add-Content|WriteAllText|Out-File/i.test(c) && s && lower.includes(s)) return true
        if (/Copy-Item/i.test(c) && /-Destination/i.test(c)) {
            const dest = (c.split(/-Destination/i)[1] || '').replace(/\//g, '\\').toLowerCase()
            if (s && dest.includes(s)) return true
        }
    }
    return false
}

for (const prefix of ['r14v3', 'r14v4', 'r14v5']) {
    const tags = fs.readdirSync(C333).filter(f => f.startsWith(prefix + '-') && f.endsWith('.records.jsonl')).sort().map(f => f.replace(/\.records\.jsonl$/, ''))
    let zero = 0, some = 0, noMod = 0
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
            if ((ev.type === 'text' || ev.type === 'thinking') && ev.text && !sawMod) narr++
            if (ev.type === 'tool_call' && ev.callId) {
                const rec = byId.get(ev.callId)
                if (rec && isMod(rec, scope) && !sawMod) { sawMod = true; pre = narr }
            }
        }
        if (!sawMod) { noMod++; continue }
        if (pre === 0) zero++; else some++
    }
    console.log(`${prefix}: 有修改=${zero + some} 零旁白=${zero} 有旁白=${some} 无修改=${noMod}`)
}
