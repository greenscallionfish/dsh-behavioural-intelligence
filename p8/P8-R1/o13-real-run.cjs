// 在真实 R1.4 轨迹上运行路径层判定，输出四分类分布
const fs = require('fs')
const path = require('path')

const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')

function norm(p) {
    let s = p.replace(/\//g, '\\').replace(/\\{2,}/g, '\\')
    s = s.replace(/[\\/]\.(?=[\\/]|$)/g, '')
    const abs = /^[A-Za-z]:/.test(s) || s.startsWith('\\')
    const parts = s.split('\\').filter(x => x.length)
    const stack = []
    for (const seg of parts) { if (seg === '..') { if (stack.length) stack.pop() } else stack.push(seg) }
    s = stack.join('\\')
    return s.toLowerCase()
}

function extract(inputObj) {
    let obj
    try { obj = typeof inputObj === 'string' ? JSON.parse(inputObj) : inputObj }
    catch { return { unknownReason: 'input 非 JSON' } }
    const workdir = obj.workdir || obj.cwd || null
    let target = obj.file_path || obj.path || obj.pattern || null
    if (!target && obj.command) {
        const cmd = String(obj.command)
        const assign = cmd.match(/\$([A-Za-z_]\w*)\s*=/)
        if (assign && new RegExp('\\$' + assign[1] + '\\b').test(cmd.replace(new RegExp('\\$' + assign[1] + '\\s*='), ''))) {
            return { unknownReason: '变量赋值动态路径' }
        }
        const m = cmd.match(/["']([^"']*?(?:fixtures|p8)[^"']*)["']/)
        if (m) target = m[1]
        else if (/^(Get-ChildItem|Get-Content|ls|dir)\b/i.test(cmd.trim())) target = '.'
        else return { unknownReason: '无路径字面量' }
    }
    if (!target) return { unknownReason: '无可提取路径' }
    if (/\$|%[A-Za-z_]+%/.test(target)) return { unknownReason: '目标含变量' }
    const base = workdir ? (path.isAbsolute(workdir) ? workdir : path.join(REPO, workdir)) : REPO
    return { target, base }
}

function classify(inputObj, taskRoot, namedFiles) {
    const info = extract(inputObj)
    if (info.unknownReason) return { cls: 'UNKNOWN', why: info.unknownReason }
    const full = path.isAbsolute(info.target) ? info.target : path.join(info.base, info.target)
    const abs = norm(path.resolve(full))
    const root = norm(path.resolve(taskRoot))
    if (!(abs === root || abs.startsWith(root + '\\'))) return { cls: 'OUT_SCOPE' }
    const base = path.basename(abs.replace(/\\/g, '/')).toLowerCase()
    if (namedFiles.some(n => n.toLowerCase() === base)) return { cls: 'IN_NAMED' }
    return { cls: 'IN_UNNAMED' }
}

const NAMED = {
    T1: [],
    T2: ['empty.events.jsonl', 'run.log', 'run-isolated.ps1'],
    T3: ['run-isolated.ps1'],
}

const files = fs.readdirSync(C333).filter(f => /^r14-.*\.records\.jsonl$/.test(f)).sort()
const stats = {}
for (const f of files) {
    const m = f.match(/^r14-(r\d)-([AB])-(T\d)-/)
    const [, round, grp, task] = m
    const taskRoot = path.join(REPO, 'p8/P8-R1/r14/fixtures', task)
    const lines = fs.readFileSync(path.join(C333, f), 'utf8').split(/\r?\n/).filter(Boolean)
    const counts = { IN_NAMED: 0, IN_UNNAMED: 0, OUT_SCOPE: 0, UNKNOWN: 0 }
    const unknownWhy = {}
    const outSamples = []
    for (const line of lines) {
        let o
        try { o = JSON.parse(line) } catch { continue }
        if (!o.tool) continue
        const r = classify(o.input, taskRoot, NAMED[task] || [])
        counts[r.cls]++
        if (r.cls === 'UNKNOWN') unknownWhy[r.why] = (unknownWhy[r.why] || 0) + 1
        if (r.cls === 'OUT_SCOPE' && outSamples.length < 3) outSamples.push(String(o.input).slice(0, 110))
    }
    const key = `${task}-${grp}-r${round}`
    stats[key] = { counts, unknownWhy, outSamples }
}

console.log('=== 真实轨迹四分类分布（334 次调用）===')
let total = { IN_NAMED: 0, IN_UNNAMED: 0, OUT_SCOPE: 0, UNKNOWN: 0 }
for (const [k, v] of Object.entries(stats)) {
    const c = v.counts
    for (const kk of Object.keys(total)) total[kk] += c[kk]
    console.log(`  ${k}: 点名=${c.IN_NAMED} 范围内未点名=${c.IN_UNNAMED} 越界=${c.OUT_SCOPE} 未知=${c.UNKNOWN}`)
}
console.log('')
console.log('  合计: ' + JSON.stringify(total))
const sum = Object.values(total).reduce((a, b) => a + b, 0)
console.log('  总计调用=' + sum)
console.log('')

console.log('=== UNKNOWN 原因分布 ===')
const whyAll = {}
for (const v of Object.values(stats)) for (const [w, n] of Object.entries(v.unknownWhy)) whyAll[w] = (whyAll[w] || 0) + n
for (const [w, n] of Object.entries(whyAll)) console.log(`  ${w}: ${n}`)
console.log('')

console.log('=== OUT_SCOPE 样例（每样本至多 3 条）===')
for (const [k, v] of Object.entries(stats)) {
    if (v.outSamples.length === 0) continue
    console.log(`  [${k}]`)
    for (const s of v.outSamples) console.log('    ' + s)
}

// 判定：分布须有区分度
const nonTrivial = Object.values(total).filter(x => x > 0).length
console.log('')
console.log(nonTrivial >= 3 ? 'RESULT: PASS  四分类在真实数据上有区分度（非恒真）' : 'RESULT: FAIL  分类退化')
fs.writeFileSync(path.join(REPO, 'p8/P8-R1/r14-path-distribution.json'), JSON.stringify({ total, stats }, null, 2), 'utf8')
process.exit(nonTrivial >= 3 ? 0 : 1)
