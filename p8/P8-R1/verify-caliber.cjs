// 口径核验：r16a2 vs r16l1，用同一词表与同一题集口径对比
const fs = require('fs')
const path = require('path')
const C333 = 'D:/dsh-codex-behavioural-intelligence/p8/P8-C3/runs/c333'

const PHRASES = [
    '严格来说', '严格说', '准确地说', '准确来说', '更准确地说',
    '需要区分', '要区分', '这里要区分', '不是一回事', '不是同一个层面',
    '换句话说', '换个角度', '反过来',
    '等等', '修正一下', '我刚才那', '收回',
    '还有一种可能', '另一种情况', '倒是想到',
    '还有一个', '顺带说', '另外补一句', '额外补充'
]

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

function density(prefix, ids, rounds, g) {
    let chars = 0, hits = 0, n = 0
    for (let r = 1; r <= rounds; r++) {
        for (const id of ids) {
            const tag = `${prefix}-r${r}-${g}-${id}`
            const t = finalText(tag)
            if (t === null) continue
            n++
            chars += t.length
            for (const p of PHRASES) hits += t.split(p).length - 1
        }
    }
    return { n, chars, hits, density: chars ? +(hits / chars * 1000).toFixed(2) : 0 }
}

function persistDensity(prefix, g) {
    let chars = 0, hits = 0, n = 0
    for (let i = 1; i <= 6; i++) {
        const t = finalText(`${prefix}-P${i}-${g}`)
        if (t === null) continue
        n++; chars += t.length
        for (const p of PHRASES) hits += t.split(p).length - 1
    }
    return { n, chars, hits, density: chars ? +(hits / chars * 1000).toFixed(2) : 0 }
}

const ids = ['D1-wanan', 'D2-run5k', 'M1-1plus1', 'M2-float', 'K1-heat', 'K2-idempotent', 'E1-diag', 'E2-code']

console.log('=== 同一 8 题 × 2 轮口径：r16a2 vs r16l1 ===')
for (const g of ['A', 'B']) {
    const a2 = density('r16a2', ids, 2, g)
    const l1 = density('r16l1', ids, 2, g)
    console.log(`  组${g}:`)
    console.log(`    r16a2  base: n=${a2.n} 字符=${a2.chars} 命中=${a2.hits} 密度=${a2.density}`)
    console.log(`    r16l1  base: n=${l1.n} 字符=${l1.chars} 命中=${l1.hits} 密度=${l1.density}`)
}

console.log('')
console.log('=== 同一持续性 6 轮口径：r16a2 vs r16l1 ===')
for (const g of ['A', 'B']) {
    const a2 = persistDensity('r16a2', g)
    const l1 = persistDensity('r16l1', g)
    console.log(`  组${g}: r16a2=${a2.density}（字符${a2.chars}/命中${a2.hits}）  r16l1=${l1.density}（字符${l1.chars}/命中${l1.hits}）`)
}

console.log('')
console.log('=== 结论：1.3 这个数字的来源是哪个口径 ===')
const persistA2A = persistDensity('r16a2', 'A').density
const persistA2B = persistDensity('r16a2', 'B').density
const baseA2A = density('r16a2', ids, 2, 'A').density
const baseA2B = density('r16a2', ids, 2, 'B').density
console.log(`  r16a2 持续性口径: A=${persistA2A} B=${persistA2B}  → 文档记录的 1.5/1.3 来自这里`)
console.log(`  r16a2 8题口径   : A=${baseA2A} B=${baseA2B}`)
console.log(`  差别倍数: A=${(baseA2A / persistA2A).toFixed(2)}x  B=${(baseA2B / persistA2B).toFixed(2)}x`)
console.log('')
console.log((baseA2A / persistA2A) > 1.2 ? 'RESULT: CONFIRMED  两种口径差异显著，1.3 不能直接作为 8 题口径的下限' : 'RESULT: 口径差异不显著')
