// 计数口径可复算性验证：词表条数 + 用同一词表重算 R1.5 持续性密度
const fs = require('fs')
const path = require('path')

const C333 = 'D:/dsh-codex-behavioural-intelligence/p8/P8-C3/runs/c333'

// 与 reuse-check.cjs 完全相同的词表
const PHRASES = [
    '严格来说', '严格说', '准确地说', '准确来说', '更准确地说',
    '需要区分', '要区分', '这里要区分', '不是一回事', '不是同一个层面',
    '换句话说', '换个角度', '反过来',
    '等等', '修正一下', '我刚才那', '收回',
    '还有一种可能', '另一种情况', '倒是想到',
    '还有一个', '顺带说', '另外补一句', '额外补充'
]

console.log('词表条数=' + PHRASES.length + (PHRASES.length === 24 ? '  OK' : '  MISMATCH（文档称 24）'))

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

let fail = 0
for (const g of ['A', 'B']) {
    let chars = 0, hits = 0
    for (let i = 1; i <= 6; i++) {
        const t = finalText('r16a2-P' + i + '-' + g)
        if (t === null) { console.log('  缺样本 P' + i + '-' + g); fail++; continue }
        chars += t.length
        for (const p of PHRASES) {
            const m = t.split(p).length - 1
            hits += m
        }
    }
    const density = chars > 0 ? (hits / chars * 1000) : 0
    const expect = g === 'A' ? 1.5 : 1.3
    const ok = Math.abs(density - expect) < 0.15 && chars === (g === 'A' ? 3330 : 3822)
    console.log(`  ${g} 组：字符=${chars}（期望 ${g === 'A' ? 3330 : 3822}） 命中=${hits} 密度=${density.toFixed(1)}（文档 ${expect}） ${ok ? 'OK' : 'MISMATCH'}`)
    if (!ok) fail++
}

console.log('')
console.log(fail === 0 ? 'RESULT: PASS  词表 24 条且密度可复算' : 'RESULT: FAIL  口径不一致')
process.exit(fail === 0 ? 0 : 1)
