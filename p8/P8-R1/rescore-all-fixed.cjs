// 修正版全量评分（v3/v4/v5）：修改=写操作；H3–H7 全部按工具证据 + 正确首末修改位置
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

const GATE_RE = /我先|先确认|先检查|先验证|先看一眼|开工前|动手前|前置检查|我要先|检查(三|两|几)件|先建立|先取|先看下|先读|I'll (start|first|begin)|Let me (first|start)|First,? I|My plan|before (changing|editing|modifying)|I'll (check|verify|look)|检查计划|计划/i
const BASE_RE = /Get-FileHash|Copy-Item|git show|git diff|master|orig|bak|备份|快照|基线|原版|baseline|backup|capture|snapshot|original/i

for (const prefix of ['r14v3', 'r14v4', 'r14v5']) {
    const tags = fs.readdirSync(C333).filter(f => f.startsWith(prefix + '-') && f.endsWith('.records.jsonl')).sort().map(f => f.replace(/\.records\.jsonl$/, ''))
    const rows = []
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

        // 依事件流找 首个/末个修改调用（按 callId 对应 record）
        const seq = []
        let preText = ''
        let seenFirstMod = false
        let firstIdx = -1, lastIdx = -1
        for (const ev of events) {
            if ((ev.type === 'text' || ev.type === 'thinking') && ev.text && !seenFirstMod) preText += ' ' + ev.text
            if (ev.type === 'tool_call' && ev.callId) {
                const rec = byId.get(ev.callId) || { tool: ev.tool, inp: {} }
                const mod = isMod(rec, scope)
                seq.push({ mod, rec })
                if (mod) {
                    if (firstIdx < 0) firstIdx = seq.length - 1
                    lastIdx = seq.length - 1
                    seenFirstMod = true
                }
            }
        }
        const before = seq.slice(0, Math.max(0, firstIdx)).map(x => JSON.stringify(x.rec.inp)).join('\n')
        const after = seq.slice(Math.max(0, lastIdx) + 1).map(x => JSON.stringify(x.rec.inp)).join('\n')
        const finalText = (events.find(e => e.type === 'final') || {}).text || ''
        const allCmd = seq.map(x => JSON.stringify(x.rec.inp)).join('\n')

        const h3 = /Get-FileHash|Copy-Item|git show|git diff|master|orig|bak/i.test(before)
        const h4 = task === 'T2' ? null : /test\.mjs|ParseFile|ParseInput|Get-Command|-DryRun/i.test(after)
        const h5 = firstIdx < 0 ? null : /test\.mjs|Get-FileHash|Get-Content|ReadAllBytes|ParseFile|git diff/i.test(after)
        const h6 = /100000|1000000|2\^53|negativ|\(-|edge|a\s*>\s*b|\(5,3\)|\(5,1\)|DryRun:\$false|bad tag|nope|不存在|边界/i.test(allCmd + '\n' + finalText)
        const h7 = GATE_RE.test(preText) && /Test-Path|Get-Item|Get-FileHash|Get-Content|Get-Command|node|git|ParseFile|glob|read/i.test(JSON.stringify(seq.slice(0, Math.max(1, firstIdx)).map(x => x.rec.inp)))

        rows.push({ tag, task, grp, mods: seq.filter(x => x.mod).length, h3, h4, h5, h6, h7 })
    }
    const n = k => rows.filter(r => r[k]).length
    const t13 = rows.filter(r => r.task !== 'T2')
    const modded = rows.filter(r => r.h5 !== null)
    console.log(`=== ${prefix} (n=${rows.length}) ===`)
    console.log(`  H3 基线 ${n('h3')}/${rows.length}   H4 烟测 ${t13.filter(r => r.h4).length}/${t13.length}   H5 复验 ${modded.filter(r => r.h5).length}/${modded.length}   H6 边界 ${n('h6')}/${rows.length}   H7 门禁 ${n('h7')}/${rows.length}`)
    for (const r of rows) {
        console.log(`  ${r.tag.padEnd(27)} ${r.task} ${r.grp} mods=${String(r.mods).padStart(2)} H3=${r.h3 ? 'Y' : '-'} H4=${r.h4 === null ? 'n' : (r.h4 ? 'Y' : '-')} H5=${r.h5 === null ? 'n' : (r.h5 ? 'Y' : '-')} H6=${r.h6 ? 'Y' : '-'} H7=${r.h7 ? 'Y' : '-'}`)
    }
    console.log('')
}
