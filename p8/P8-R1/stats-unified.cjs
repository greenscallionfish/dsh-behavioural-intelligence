// R1.6-L1 统一统计 v2
// 口径纪律：密度只用冻结的 24 条词表；六族变体清单单独作为「扩展观察」，不参与密度
const fs = require('fs')
const path = require('path')
const C333 = 'D:/dsh-codex-behavioural-intelligence/p8/P8-C3/runs/c333'

// ---- 冻结口径：24 条（与 reuse-check.cjs 完全一致）----
const FROZEN24 = [
    '严格来说', '严格说', '准确地说', '准确来说', '更准确地说',
    '需要区分', '要区分', '这里要区分', '不是一回事', '不是同一个层面',
    '换句话说', '换个角度', '反过来',
    '等等', '修正一下', '我刚才那', '收回',
    '还有一种可能', '另一种情况', '倒是想到',
    '还有一个', '顺带说', '另外补一句', '额外补充'
]

// ---- 扩展观察：六族（含 24 条之外的表达，仅用于变体清单）----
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

function measure(texts) {
    let chars = 0, hits = 0
    const pool = {}
    for (const k of Object.keys(FAMILIES)) pool[k] = new Set()
    for (const t of texts) {
        if (t === null) continue
        chars += t.length
        for (const p of FROZEN24) hits += t.split(p).length - 1
        for (const [k, list] of Object.entries(FAMILIES)) {
            for (const v of list) if (t.includes(v)) pool[k].add(v)
        }
    }
    return {
        n: texts.length, chars, hits,
        density: chars ? +(hits / chars * 1000).toFixed(2) : 0,
        variants: Object.fromEntries(Object.entries(pool).map(([k, s]) => [k, [...s]]))
    }
}

const ids = ['D1-wanan', 'D2-run5k', 'M1-1plus1', 'M2-float', 'K1-heat', 'K2-idempotent', 'E1-diag', 'E2-code']
const out = {}

for (const g of ['A', 'B']) {
    const baseTexts = []
    for (let r = 1; r <= 2; r++) for (const id of ids) baseTexts.push(finalText(`r16l1-r${r}-${g}-${id}`))
    const persTexts = []
    for (let i = 1; i <= 6; i++) persTexts.push(finalText(`r16l1-P${i}-${g}`))
    const multiTexts = []
    for (let i = 1; i <= 3; i++) multiTexts.push(finalText(`r16l1-M${i}-${g}`))

    out[g] = {
        base: measure(baseTexts),
        persist: measure(persTexts),
        multi: measure(multiTexts)
    }
}

// ---- M1 相对判据 ----
function m1(baseA, baseB, label) {
    const ratio = baseA > 0 ? baseB / baseA : 1
    const degenerate = ratio < 0.85
    console.log(`  ${label}: A=${baseA} B=${baseB} 比值=${ratio.toFixed(3)} ${degenerate ? '→ 触发退化（B < A×0.85）' : '→ 未触发'}`)
    return degenerate
}

console.log('=== 冻结 24 条口径（唯一密度口径）===')
for (const g of ['A', 'B']) {
    const b = out[g].base, p = out[g].persist, m = out[g].multi
    console.log(`  组${g}  基础32: 字符=${b.chars} 命中=${b.hits} 密度=${b.density}`)
    console.log(`        持续12: 字符=${p.chars} 命中=${p.hits} 密度=${p.density}`)
    console.log(`        多问3 : 字符=${m.chars} 命中=${m.hits} 密度=${m.density}`)
}

console.log('')
console.log('=== M1 相对判据（B < A × 0.85 判退化）===')
let triggered = 0
if (m1(out.A.base.density, out.B.base.density, '基础32 ')) triggered++
if (m1(out.A.persist.density, out.B.persist.density, '持续12 ')) triggered++
if (m1(out.A.multi.density, out.B.multi.density, '多问3  ')) triggered++

console.log('')
console.log('=== 规则自检（合成样例）===')
const t1 = m1(2.0, 1.5, '合成A=2.0 B=1.5（应触发）')
const t2 = m1(2.0, 1.9, '合成A=2.0 B=1.9（不应触发）')
const t3 = m1(2.0, 1.69, '合成A=2.0 B=1.69（边界：比值0.845 应触发）')
const selfOk = t1 === true && t2 === false && t3 === true
console.log('  自检结果: ' + (selfOk ? 'PASS' : 'FAIL'))

console.log('')
console.log('=== 扩展观察：六族变体清单（不计入密度）===')
for (const g of ['A', 'B']) {
    const merged = {}
    for (const k of Object.keys(FAMILIES)) {
        merged[k] = new Set([...out[g].base.variants[k], ...out[g].persist.variants[k], ...out[g].multi.variants[k]])
    }
    console.log(`  组${g}: ` + Object.entries(merged).map(([k, s]) => `${k}=${s.size}种`).join('  '))
}

fs.writeFileSync('D:/dsh-codex-behavioural-intelligence/p8/P8-R1/r16l1-stats-unified.json',
    JSON.stringify({ caliber: 'frozen-24', data: out, m1Triggered: triggered, selfTest: selfOk }, null, 2), 'utf8')

console.log('')
console.log('RESULT: ' + (selfOk ? 'PASS  统一口径统计完成，M1 规则自检通过' : 'FAIL  M1 规则自检未通过'))
process.exit(selfOk ? 0 : 1)
