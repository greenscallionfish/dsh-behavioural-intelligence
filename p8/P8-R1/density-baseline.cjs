// 计算 r15 / r16a2 / r16l1 各批次的 24 词表密度（每千字）
const fs = require('fs')
const path = require('path')
const C333 = 'D:/dsh-codex-behavioural-intelligence/p8/P8-C3/runs/c333'
const PHRASES = ['严格来说','严格说','准确地说','准确来说','更准确地说','需要区分','要区分','这里要区分','不是一回事','不是同一个层面','换句话说','换个角度','反过来','等等','修正一下','我刚才那','收回','还有一种可能','另一种情况','倒是想到','还有一个','顺带说','另外补一句','额外补充']

function finalText(tag) {
    const p = path.join(C333, tag + '.events.jsonl')
    if (!fs.existsSync(p)) return null
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean)) {
        try { const j = JSON.parse(line); if (j.type === 'final') return j.text || '' } catch { }
    }
    return ''
}
function countPhrases(text) {
    let n = 0
    for (const p of PHRASES) {
        let i = 0
        while ((i = text.indexOf(p, i)) !== -1) { n++; i += p.length }
    }
    return n
}

function batch(prefix) {
    const tags = fs.readdirSync(C333).filter(f => f.startsWith(prefix) && f.endsWith('.events.jsonl')).sort()
    const groups = {}
    for (const f of tags) {
        const tag = f.replace(/\.events\.jsonl$/, '')
        const text = finalText(tag)
        if (text === null) continue
        const grp = /-A(-|$)/.test(tag) ? 'A' : /-B(-|$)/.test(tag) ? 'B' : '?'
        const g = groups[grp] || (groups[grp] = { n: 0, chars: 0, hits: 0, zero: 0 })
        g.n++; g.chars += text.length; const h = countPhrases(text); g.hits += h; if (h === 0) g.zero++
    }
    return groups
}

for (const prefix of ['r15-', 'r16a2-', 'r16l1-']) {
    const gs = batch(prefix)
    console.log('=== ' + prefix.replace(/-$/, '') + ' ===')
    for (const k of Object.keys(gs).sort()) {
        const g = gs[k]
        console.log(`  ${k}组: n=${g.n} 总字符=${g.chars} 命中=${g.hits} 密度=${(g.hits / Math.max(1, g.chars) * 1000).toFixed(2)}/千字 零命中份=${g.zero}`)
    }
}
