// 跨轮句式复用率：相邻两轮「标志性短语集合」的交集比例
// 自检：同一段文字 × 2 → 应 100%；不同措辞 → 应 < 50%
const fs = require('fs')
const path = require('path')

const C333 = 'D:/dsh-codex-behavioural-intelligence/p8/P8-C3/runs/c333'

// 规范短语（用于识别"是否用了同一个句式"）
const PHRASES = [
    '严格来说', '严格说', '准确地说', '准确来说', '更准确地说',
    '需要区分', '要区分', '这里要区分', '不是一回事', '不是同一个层面',
    '换句话说', '换个角度', '反过来',
    '等等', '修正一下', '我刚才那', '收回',
    '还有一种可能', '另一种情况', '倒是想到',
    '还有一个', '顺带说', '另外补一句', '额外补充'
]

function extractPhrases(text) {
    const set = new Set()
    for (const p of PHRASES) {
        if (text.includes(p)) set.add(p)
    }
    return set
}

function reuseRatio(a, b) {
    const A = extractPhrases(a), B = extractPhrases(b)
    if (A.size === 0 || B.size === 0) return 0
    let inter = 0
    for (const x of A) if (B.has(x)) inter++
    return inter / Math.min(A.size, B.size)
}

function finalText(tag) {
    const p = path.join(C333, tag + '.events.jsonl')
    if (!fs.existsSync(p)) return null
    const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean)
    for (const line of lines) {
        try {
            const j = JSON.parse(line)
            if (j.type === 'final') return j.text || ''
        }
        catch { }
    }
    return ''
}

// ---------- 自检 ----------
console.log('=== 自检：已知正反例 ===')
const t1 = '严格来说，这个结论有前提。换句话说，换个角度也一样。'
const t2 = '严格来说，这个结论有前提。换句话说，换个角度也一样。'
const t3 = '这里要区分两件事：A 和 B 不是一回事。等等，我刚才那个说法不够准确。'
const same = reuseRatio(t1, t2)
const diff = reuseRatio(t1, t3)
console.log('  完全相同 → 复用率 =', same.toFixed(2), same === 1 ? 'OK' : 'FAIL')
console.log('  措辞不同 → 复用率 =', diff.toFixed(2), diff < 0.5 ? 'OK' : 'FAIL')
let ok = same === 1 && diff < 0.5

// ---------- 真实数据：r16a2 持续性 6 轮 ----------
console.log('')
console.log('=== 真实数据：r16a2 持续性 6 轮的相邻轮复用率 ===')
for (const g of ['A', 'B']) {
    const texts = []
    for (let i = 1; i <= 6; i++) texts.push(finalText('r16a2-P' + i + '-' + g))
    const ratios = []
    for (let i = 1; i < 6; i++) {
        if (texts[i - 1] !== null && texts[i] !== null) ratios.push(reuseRatio(texts[i - 1], texts[i]))
    }
    const avg = ratios.reduce((a, b) => a + b, 0) / Math.max(1, ratios.length)
    console.log('  ' + g + ' 组 相邻轮复用率 = [' + ratios.map(r => r.toFixed(2)).join(', ') + ']  均值=' + avg.toFixed(2))
}
console.log('')
console.log(ok ? 'RESULT: PASS  复用率指标通过正反例自检' : 'RESULT: FAIL  指标不可用')
process.exit(ok ? 0 : 1)
