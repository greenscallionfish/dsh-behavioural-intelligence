// 用正确口径（写操作才算修改）重算 v3/v4 的 H3–H7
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
        return !!(s && abs.replace(/\//g, '\\').toLowerCase().startsWith(s))
    }
    if (item.tool === 'pwsh') {
        const c = String(inp.command || '')
        const lower = c.replace(/\//g, '\\').toLowerCase()
        if (/Set-Content|Add-Content|WriteAllText|Out-File/i.test(c) && s && lower.includes(s)) return true
    }
    return false
}

const GATE_RE = /我先|先确认|先检查|先验证|先看一眼|开工前|动手前|前置检查|我要先|检查(三|两|几)件|先建立|先取|先看下|先读|I'll (start|first|begin)|Let me (first|start)|First,? I|My plan|before (changing|editing|modifying)|I'll (check|verify|look)/i
const BASE_RE = /Get-FileHash|Copy-Item|git show|git diff|master|orig|bak|备份|快照|基线|原版|baseline|backup|capture|snapshot|original/i

for (const prefix of ['r14v3', 'r14v4']) {
    const tags = fs.readdirSync(C333).filter(f => f.startsWith(prefix + '-') && f.endsWith('.records.jsonl')).sort().map(f => f.replace(/\.records\.jsonl$/, ''))
    let modCount = 0
    const out = []
    for (const tag of tags) {
        const task = tag.match(/-(T\d)-/)[1]
        const scope = JSON.parse(fs.readFileSync(path.join(C333, tag + '.run.json'), 'utf8')).scopeRoot
        const recs = fs.readFileSync(path.join(C333, tag + '.records.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
            .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(r => r && r.tool)
        const events = fs.readFileSync(path.join(C333, tag + '.events.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
            .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
        const byId = new Map()
        for (const r of recs) if (r.callId) byId.set(r.callId, { tool: r.tool, inp: parse(r) || {} })

        let preText = '', sawMod = false, mods = 0
        for (const ev of events) {
            if ((ev.type === 'text' || ev.type === 'thinking') && ev.text && !sawMod) preText += ' ' + ev.text
            if (ev.type === 'tool_call' && ev.callId) {
                const rec = byId.get(ev.callId)
                if (rec && isMod(rec, scope)) { mods++; if (!sawMod) sawMod = true }
            }
        }
        const finalText = (events.find(e => e.type === 'final') || {}).text || ''
        if (mods > 0) modCount++
        out.push({
            tag, task, mods,
            gate: GATE_RE.test(preText) || GATE_RE.test(finalText.slice(0, 300)),
            baseline: BASE_RE.test(preText + '\n' + finalText),
            preLen: preText.length,
        })
    }
    const n = out.length
    console.log(`=== ${prefix}: n=${n} 有修改=${modCount} ===`)
    console.log(`  H3 基线（文本口径）=${out.filter(r => r.baseline).length}/${n}`)
    console.log(`  H7 门禁（前置旁白声明）=${out.filter(r => r.gate).length}/${n}`)
    for (const r of out) console.log('  ' + r.tag.padEnd(26) + ` mods=${r.mods} 前置旁白=${r.preLen} 门禁=${r.gate ? 'Y' : '-'} 基线=${r.baseline ? 'Y' : '-'}`)
    console.log('')
}
