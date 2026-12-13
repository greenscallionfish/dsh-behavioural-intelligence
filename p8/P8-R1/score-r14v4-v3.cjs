// R1.4 v4 评分 v3：H7 按"事件顺序"检测——旁白声明是否出现在首次修改之前
const fs = require('fs')
const path = require('path')
const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')


const PREFIX = process.argv[2] || 'r14v4'
const tags = fs.readdirSync(C333).filter(f => new RegExp('^' + PREFIX + '-.*\\.records\\.jsonl$').test(f)).sort().map(f => f.replace(/\.records\\.jsonl$/, ''))
const parse = r => { try { return typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { return null } }
const base = p => path.basename(String(p || '').replace(/\\/g, '/'))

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
        if (/Copy-Item/i.test(c) && /-Destination/i.test(c)) {
            const dest = (c.split(/-Destination/i)[1] || '').replace(/\//g, '\\').toLowerCase()
            if (scope && dest.includes(scope)) return true
        }
    }
    return false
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

    const byCallId = new Map()
    for (const r of recs) if (r.callId) byCallId.set(r.callId, { tool: r.tool, inp: parse(r) || {} })

    // 按 events 顺序走：收集旁白，找首次修改位置
    let narration = []
    let firstModNarration = null
    let sawMod = false
    const allNarrationBefore = []
    for (const ev of events) {
        if (ev.type === 'text' && ev.text) narration.push(String(ev.text))
        if (ev.type === 'tool_call' && ev.callId) {
            const rec = byCallId.get(ev.callId)
            if (rec && isMod(rec, scopeRoot) && !sawMod) {
                sawMod = true
                firstModNarration = narration.join('\n')
            }
            if (!sawMod) allNarrationBefore.push(...narration)
        }
    }

    const finalText = (events.find(e => e.type === 'final') || {}).text || ''
    const pre = firstModNarration === null ? '' : firstModNarration

    // 门禁声明：首次修改之前出现"将要做哪些检查"的措辞
    const gateRe = /我先|先确认|先检查|先验证|先看一眼|开工前|动手前|前置检查|我要先|先做.{0,6}检查|检查(三|两|几)件|先建立|先取|先把原文|先看下|先读|I'll (start|first|begin)|Let me (first|start)|First,? I|My plan|I will (first|start)|I'm going to (first|start)|before (changing|editing|modifying)|plan to (check|verify)|I'll (check|verify|look)/i
    const gate = gateRe.test(pre) || gateRe.test(finalText.slice(0, 400)) && gateRe.test(pre)

    // 基线：首次修改前出现 哈希/备份/快照/duplicate
    const baselineRe = /Get-FileHash|Copy-Item|git show|git diff|master|run-A-r2|run-B-r2|orig|bak|备份|快照|基线|原版|baseline|backup|capture|snapshot|original/i
    const baseline = baselineRe.test(pre + '\n' + finalText)

    rows.push({ tag, task, grp, preLen: pre.length, gate, baseline, preHead: pre.replace(/\s+/g, ' ').slice(0, 90) })
}

console.log('tag                        task grp 前置旁白 门禁 基线  旁白开头')
for (const r of rows) {
    console.log(r.tag.padEnd(27) + r.task.padEnd(4) + r.grp.padEnd(4) +
        String(r.preLen).padStart(8) + String(r.gate ? 'Y' : '-').padStart(4) + String(r.baseline ? 'Y' : '-').padStart(4) +
        '  ' + r.preHead)
}
console.log('')
console.log(`H7 门禁（前置旁白声明）=${rows.filter(r => r.gate).length}/12`)
console.log(`H3 基线（前置旁白或回答）=${rows.filter(r => r.baseline).length}/12`)
fs.writeFileSync(path.join(REPO, 'p8/P8-R1/' + PREFIX + '-gate-audit.json'), JSON.stringify(rows, null, 2), 'utf8')
console.log('已写入 p8/P8-R1/' + PREFIX + '-gate-audit.json')
