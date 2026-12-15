// 对比表：v3(基线) / v5(仅 plan-first) / v6(仅 b3 规则) / v7(b3+planFirst)
// 口径：写操作才算修改；被拒绝调用不计；H3 仅 T1/T3；H4 仅 T1/T3；H5 仅修改类；H6 仅 T1/T3；H7 全部
const fs = require('fs')
const path = require('path')
const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')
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

function score(prefix) {
    const tags = fs.readdirSync(C333).filter(f => f.startsWith(prefix + '-') && f.endsWith('.records.jsonl')).sort().map(f => f.replace(/\.records\.jsonl$/, ''))
    const rows = []
    for (const tag of tags) {
        const task = tag.match(/-(T\d)-/)[1]
        const grp = /-A-/.test(tag) ? 'A' : 'B'
        const run = JSON.parse(fs.readFileSync(path.join(C333, tag + '.run.json'), 'utf8'))
        const scope = run.scopeRoot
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
                const mod = !denied.has(ev.callId) && isWriteTool(rec, scope)
                seq.push({ rec, mod })
                if (mod) { if (firstIdx < 0) firstIdx = seq.length - 1; lastIdx = seq.length - 1; seenFirst = true }
            }
        }
        const beforeBlob = seq.slice(0, Math.max(0, firstIdx)).map(x => JSON.stringify(x.rec.inp)).join('\n')
        const afterBlob = seq.slice(Math.max(0, lastIdx) + 1).map(x => JSON.stringify(x.rec.inp)).join('\n')
        const allBlob = seq.map(x => JSON.stringify(x.rec.inp)).join('\n')
        const finalText = (events.find(e => e.type === 'final') || {}).text || ''
        const h3 = task === 'T2'
            ? BASE.test(seq.slice(0, 1).map(x => JSON.stringify(x.rec.inp)).join('\n') + '\n' + preText)
            : BASE.test(beforeBlob)
        rows.push({
            tag, task, grp, mods: seq.filter(x => x.mod).length,
            h3, h4: task === 'T2' ? null : /test\.mjs|ParseFile|ParseInput|Get-Command|-DryRun/i.test(afterBlob),
            h5: firstIdx < 0 ? null : /test\.mjs|Get-FileHash|Get-Content|ReadAllBytes|ParseFile|git diff/i.test(afterBlob),
            h6: /100000|1000000|2\^53|negativ|edge|a\s*>\s*b|\(5,3\)|\(5,1\)|DryRun:\$false|bad tag|nope|不存在|边界/i.test(allBlob + '\n' + finalText),
            h7: GATE.test(preText),
            tools: run.toolCalls, sec: run.elapsedSec,
        })
    }
    return rows
}

const batches = { 'v3 基线': 'r14v3', 'v5 仅插件': 'r14v5', 'v6 仅b3规则': 'r14v6', 'v7 b3+插件': 'r14v7' }
const pct = (a, b) => b ? (a / b * 100).toFixed(0) + '%' : 'n/a'
const lines = []
lines.push('批次          组  n   H3(写) H3(T2) H4    H5    H6    H7    工具均值 耗时均值')
for (const [name, prefix] of Object.entries(batches)) {
    const rows = score(prefix)
    for (const grp of ['A', 'B']) {
        const s = rows.filter(r => r.grp === grp)
        if (!s.length) continue
        const w = s.filter(r => r.task !== 'T2')
        const t2 = s.filter(r => r.task === 'T2')
        const mods = s.filter(r => r.h5 !== null)
        const tools = s.reduce((a, r) => a + r.tools, 0) / s.length
        const sec = s.reduce((a, r) => a + r.sec, 0) / s.length
        lines.push(`${name.padEnd(12)}  ${grp}  ${String(s.length).padStart(2)}  ${pct(w.filter(r => r.h3).length, w.length).padStart(7)} ${pct(t2.filter(r => r.h3).length, t2.length).padStart(7)} ${pct(w.filter(r => r.h4 === true).length, w.length).padStart(6)} ${pct(mods.filter(r => r.h5).length, mods.length).padStart(6)} ${pct(w.filter(r => r.h6).length, w.length).padStart(6)} ${pct(s.filter(r => r.h7).length, s.length).padStart(6)} ${tools.toFixed(1).padStart(8)} ${sec.toFixed(0).padStart(8)}`)
    }
}
console.log(lines.join('\n'))
