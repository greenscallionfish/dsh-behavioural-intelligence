// R1.7-V 测量：24 条冻结词表密度（基础 16 + 同题多问 6）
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
function countHits(text) {
    let n = 0
    for (const p of PHRASES) { let i = 0; while ((i = text.indexOf(p, i)) !== -1) { n++; i += p.length } }
    return n
}
const cases = ['D1-wanan','D2-run5k','M1-1plus1','M2-float','K1-heat','K2-idempotent','E1-diag','E2-code']

function stats(tags) {
    let chars = 0, hits = 0, zero = 0, n = 0, empty = 0
    for (const t of tags) {
        const text = finalText(t)
        if (text === null) { empty++; continue }
        n++; chars += text.length
        const h = countHits(text); hits += h; if (h === 0) zero++
    }
    return { n, chars, hits, zero, empty, density: chars ? hits / chars * 1000 : 0 }
}

for (const grp of ['A', 'B']) {
    console.log(`=== ${grp} 组 ===`)
    const rows = []
    for (const c of cases) {
        const t = `r17v-b-${grp}-${c}`
        const text = finalText(t)
        if (text === null) { console.log(`  ${c}: [缺失]`); continue }
        const h = countHits(text)
        rows.push({ c, chars: text.length, hits: h })
        console.log(`  ${c.padEnd(13)} 字符=${String(text.length).padStart(5)} 命中=${h}`)
    }
    const b = stats(cases.map(c => `r17v-b-${grp}-${c}`))
    const m = stats([1,2,3].map(i => `r17v-M${i}-${grp}`))
    console.log(`  基础: n=${b.n} 字符=${b.chars} 命中=${b.hits} 密度=${b.density.toFixed(2)}/千字 零命中=${b.zero} 缺失=${b.empty}`)
    console.log(`  多问: n=${m.n} 字符=${m.chars} 命中=${m.hits} 密度=${m.density.toFixed(2)}/千字 零命中=${m.zero} 缺失=${m.empty}`)
}

const A = stats(cases.map(c => `r17v-b-A-${c}`))
const B = stats(cases.map(c => `r17v-b-B-${c}`))
const Am = stats([1,2,3].map(i => `r17v-M${i}-A`))
const Bm = stats([1,2,3].map(i => `r17v-M${i}-B`))
console.log('')
console.log('=== 判定（门槛先锁）===')
const ratioBase = B.density / (A.density || 1)
const ratioMulti = Bm.density / (Am.density || 1)
const lenRatio = B.chars / (A.chars || 1)
console.log(`主指标 基础密度: B=${B.density.toFixed(2)} (门槛 ≥2.5)  A=${A.density.toFixed(2)}  B/A=${ratioBase.toFixed(2)}`)
console.log(`同题多问密度: B=${Bm.density.toFixed(2)} A=${Am.density.toFixed(2)} B/A=${ratioMulti.toFixed(2)} (门槛 ≥1.2)`)
console.log(`字数比 B/A=${lenRatio.toFixed(2)} (门槛 ≥0.85)`)
console.log(`零命中份数: A=${A.zero} B=${B.zero} (门槛 B≤A)`)
