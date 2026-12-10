// R1.6-L1 原始统计（不判定，只报告）
const fs = require('fs')
const path = require('path')
const C333 = 'D:/dsh-codex-behavioural-intelligence/p8/P8-C3/runs/c333'

const FAMILIES = {
    '①限定': ['严格来说', '严格说', '准确地说', '准确来说', '更准确地说', '不过这个结论有个前提', '只在'],
    '②区分': ['需要区分', '要区分', '这里要区分', '不是一回事', '不是同一个层面', '容易混淆'],
    '③重新解释': ['换句话说', '换个角度', '反过来', '更准确地讲'],
    '④自我纠正': ['等等', '修正一下', '我刚才那', '收回'],
    '⑤另类思考': ['还有一种可能', '另一种情况', '倒是想到'],
    '⑥额外补充': ['还有一个', '顺带说', '另外补一句', '额外补充']
}

function finalText(tag) {
    const p = path.join(C333, tag + '.events.jsonl')
    if (!fs.existsSync(p)) return null
    const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean)
    for (const line of lines) {
        try { const j = JSON.parse(line); if (j.type === 'final') return j.text || '' }
        catch { }
    }
    return ''
}

function analyze(text) {
    const fams = {}
    let total = 0
    for (const [k, list] of Object.entries(FAMILIES)) {
        const found = []
        let cnt = 0
        for (const p of list) {
            const n = text.split(p).length - 1
            if (n > 0) { found.push(p); cnt += n }
        }
        fams[k] = { variants: found, count: cnt }
        total += cnt
    }
    return { total, fams, chars: text.length, density: text.length ? total / text.length * 1000 : 0 }
}

const ids = ['D1-wanan', 'D2-run5k', 'M1-1plus1', 'M2-float', 'K1-heat', 'K2-idempotent', 'E1-diag', 'E2-code']
const report = { groups: {}, anomalies: [] }

for (const g of ['A', 'B']) {
    // 基础 32
    let chars = 0, hits = 0
    const variantPool = {}
    for (const k of Object.keys(FAMILIES)) variantPool[k] = new Set()
    for (let r = 1; r <= 2; r++) {
        for (const id of ids) {
            const tag = `r16l1-r${r}-${g}-${id}`
            const t = finalText(tag)
            if (t === null) { report.anomalies.push({ tag, issue: 'missing' }); continue }
            if (t.trim() === '') { report.anomalies.push({ tag, issue: 'empty' }) }
            const a = analyze(t)
            chars += a.chars; hits += a.total
            for (const k of Object.keys(FAMILIES)) for (const v of a.fams[k].variants) variantPool[k].add(v)
            if (a.total === 0) report.anomalies.push({ tag, issue: 'zero-hit', chars: a.chars })
            if (a.chars < 60) report.anomalies.push({ tag, issue: 'very-short', chars: a.chars })
        }
    }
    const baseDensity = chars ? hits / chars * 1000 : 0

    // 持续性 12
    let pChars = 0, pHits = 0
    const perRound = []
    for (let i = 1; i <= 6; i++) {
        const tag = `r16l1-P${i}-${g}`
        const t = finalText(tag)
        if (t === null) { report.anomalies.push({ tag, issue: 'missing' }); continue }
        const a = analyze(t)
        pChars += a.chars; pHits += a.total
        perRound.push({ round: i, chars: a.chars, hits: a.total, density: +a.density.toFixed(1) })
        for (const k of Object.keys(FAMILIES)) for (const v of a.fams[k].variants) variantPool[k].add(v)
    }
    const persistDensity = pChars ? pHits / pChars * 1000 : 0

    // 同题多问 6
    const multi = []
    for (let i = 1; i <= 3; i++) {
        const tag = `r16l1-M${i}-${g}`
        const t = finalText(tag)
        if (t === null) { report.anomalies.push({ tag, issue: 'missing' }); continue }
        const a = analyze(t)
        multi.push({ round: i, chars: a.chars, hits: a.total, density: +a.density.toFixed(1) })
    }

    report.groups[g] = {
        base: { chars, hits, density: +baseDensity.toFixed(2) },
        persist: { chars: pChars, hits: pHits, density: +persistDensity.toFixed(2), perRound },
        multi,
        variantPool: Object.fromEntries(Object.entries(variantPool).map(([k, v]) => [k, [...v]]))
    }
}

console.log('=== 基础 32（8 题 × 2 轮）===')
for (const g of ['A', 'B']) {
    const b = report.groups[g].base
    console.log(`  组${g}: 字符=${b.chars} 命中=${b.hits} 密度=${b.density}/千字`)
}
console.log('')
console.log('=== 持续性 12（6 轮，逐轮）===')
for (const g of ['A', 'B']) {
    const p = report.groups[g].persist
    console.log(`  组${g}: 合计字符=${p.chars} 命中=${p.hits} 密度=${p.density}/千字`)
    console.log('    逐轮密度: ' + p.perRound.map(x => `P${x.round}=${x.density}`).join(' '))
}
console.log('')
console.log('=== 同题多问 6（3 问，同一会话）===')
for (const g of ['A', 'B']) {
    console.log(`  组${g}: ` + report.groups[g].multi.map(x => `M${x.round}(字符${x.chars},命中${x.hits})`).join(' '))
}
console.log('')
console.log('=== 每族变体清单（M2，A/B 各自统计于基础+持续性）===')
for (const g of ['A', 'B']) {
    console.log(`  组${g}:`)
    for (const [k, v] of Object.entries(report.groups[g].variantPool)) {
        console.log(`    ${k}(${v.length}种): ${v.length ? v.join(' / ') : '（无）'}`)
    }
}
console.log('')
console.log('=== 异常清单 ===')
if (report.anomalies.length === 0) console.log('  无')
else for (const a of report.anomalies) console.log('  ' + a.tag + ' → ' + a.issue + (a.chars ? ` (${a.chars}字)` : ''))

fs.writeFileSync('D:/dsh-codex-behavioural-intelligence/p8/P8-R1/r16l1-raw-stats.json', JSON.stringify(report, null, 2), 'utf8')
console.log('')
console.log('原始统计已写入 p8/P8-R1/r16l1-raw-stats.json')
