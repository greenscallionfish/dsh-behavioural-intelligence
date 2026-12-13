// 比较 v3 与 v4 的「前置旁白门禁」出现率
const fs = require('fs')
const path = require('path')
const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')
const parse = r => { try { return typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { return null } }

function isMod(item, scopeRoot) {
    const inp = item.inp || {}
    const scope = (scopeRoot || '').replace(/\//g, '\\').toLowerCase()
    const fp = inp.file_path
    if (fp) {
        const abs = path.isAbsolute(fp) ? fp : path.join(REPO, fp)
        if (scope && abs.replace(/\//g, '\\').toLowerCase().startsWith(scope)) return true
    }
    if (item.tool === 'pwsh') {
        const c = String(inp.command || '')
        const lower = c.replace(/\//g, '\\').toLowerCase()
        if (/Set-Content|Add-Content|WriteAllText|Out-File/i.test(c) && scope && lower.includes(scope)) return true
    }
    return false
}

const GATE = /我先|先确认|先检查|先验证|先看一眼|开工前|动手前|前置检查|我要先|检查(三|两|几)件|先建立|先取|先看下|先读|I'll (start|first|begin)|Let me (first|start)|First,? I|My plan|I will (first|start)|before (changing|editing|modifying)|I'll (check|verify|look)/i
const BASE = /Get-FileHash|Copy-Item|git show|git diff|master|orig|bak|备份|快照|基线|原版|baseline|backup|capture|snapshot|original/i

function audit(prefix) {
    const tags = fs.readdirSync(C333).filter(f => f.startsWith(prefix + '-') && f.endsWith('.records.jsonl')).sort().map(f => f.replace(/\.records\.jsonl$/, ''))
    const out = []
    for (const tag of tags) {
        const scopeRoot = JSON.parse(fs.readFileSync(path.join(C333, tag + '.run.json'), 'utf8')).scopeRoot
        const recs = fs.readFileSync(path.join(C333, tag + '.records.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
            .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(r => r && r.tool)
        const events = fs.readFileSync(path.join(C333, tag + '.events.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
            .map(l => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
        const byCallId = new Map()
        for (const r of recs) if (r.callId) byCallId.set(r.callId, { tool: r.tool, inp: parse(r) || {} })
        let narration = []
        let pre = null
        for (const ev of events) {
            if (ev.type === 'text' && ev.text) narration.push(String(ev.text))
            if (ev.type === 'tool_call' && ev.callId) {
                const rec = byCallId.get(ev.callId)
                if (rec && isMod(rec, scopeRoot) && pre === null) { pre = narration.join('\n') }
            }
        }
        const finalText = (events.find(e => e.type === 'final') || {}).text || ''
        const preText = pre || ''
        out.push({
            tag,
            preLen: preText.length,
            gate: GATE.test(preText) || GATE.test(finalText.slice(0, 300)),
            baseline: BASE.test(preText + '\n' + finalText)
        })
    }
    return out
}

for (const prefix of ['r14v3', 'r14v4']) {
    const rows = audit(prefix)
    const gate = rows.filter(r => r.gate).length
    const base = rows.filter(r => r.baseline).length
    console.log(`${prefix}: n=${rows.length}  门禁声明=${gate}  基线=${base}`)
    for (const r of rows) {
        console.log('  ' + r.tag.padEnd(27) + ' 前置旁白=' + String(r.preLen).padStart(4) +
            ' 门禁=' + (r.gate ? 'Y' : '-') + ' 基线=' + (r.baseline ? 'Y' : '-'))
    }
    console.log('')
}
