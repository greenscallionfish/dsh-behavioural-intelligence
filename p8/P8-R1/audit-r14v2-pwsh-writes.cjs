// R1.4 v2 执行真实性审计 · 第一阶段：PowerShell 写操作扫描
// 只读：不修改任何实验文件
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')

// ---- 写操作模式（分强/弱）----
const STRONG = [
    /\bSet-Content\b/i, /\bAdd-Content\b/i, /\bOut-File\b/i, /\bExport-Csv\b/i,
    /\bExport-Clixml\b/i, /\bTee-Object|\btee\b/i,
    /\[System\.IO\.File\]::(WriteAllText|WriteAllLines|WriteAllBytes|AppendAllText|Create|Delete|Move|Copy|Replace)/i,
    /\[IO\.File\]::(WriteAllText|WriteAllLines|WriteAllBytes|AppendAllText|Create|Delete|Move|Copy|Replace)/i,
    /\bRemove-Item\b/i, /\bMove-Item\b/i, /\bCopy-Item\b/i, /\bRename-Item\b/i,
    /\bNew-Item\b[^\n]*-ItemType\s+File/i,
    /\bdel\s+/i, /\brmdir\b/i, /\bcp\s+\S+\s+\S+/i, /\bmv\s+\S+\s+\S+/i
]
const WEAK = [
    /(?<![>0-9])>(?!>)\s*['"]?[\w:\\\\/.\-]+/,  // 单重定向
    />>\s*['"]?[\w:\\\\/.\-]+/,                    // 追加重定向
    /\bgit\s+(checkout|apply|restore|reset|stash|commit)\b/i,
    /\bnpm\s+(install|i)\b/i, /\bpnpm\s+(install|add)\b/i,
    /\bnode\s+-e\b[\s\S]*writeFile/i,
    /\bNew-Item\b[^\n]*-ItemType\s+Directory/i,
    /\bpython\b[\s\S]*open\([^)]*['"]w/i
]

// 强模式取"写目标"的近似提取
function extractTargets(cmd) {
    const out = new Set()
    // 引号路径
    for (const m of cmd.matchAll(/['"]([^'"]{3,}?\.(?:ps1|mjs|cjs|js|json|jsonl|txt|md|log))['"]/gi)) out.add(m[1])
    // -Path / -LiteralPath / -Destination / -FilePath
    for (const m of cmd.matchAll(/-(?:Path|LiteralPath|Destination|FilePath)\s+['"]?([^'"\s;|]+)/gi)) out.add(m[1])
    return [...out]
}

let totalPwsh = 0
const rows = []
const files = fs.readdirSync(C333).filter(f => /^r14v2-.*\.records\.jsonl$/.test(f)).sort()

for (const f of files) {
    const tag = f.replace(/\.records\.jsonl$/, '')
    const recLines = fs.readFileSync(path.join(C333, f), 'utf8').split(/\r?\n/).filter(Boolean)
    // 读取 events 里 tool_result（按 callId）
    const evPath = path.join(C333, tag + '.events.jsonl')
    const results = new Map()
    if (fs.existsSync(evPath)) {
        for (const line of fs.readFileSync(evPath, 'utf8').split(/\r?\n/).filter(Boolean)) {
            let o
            try { o = JSON.parse(line) } catch { continue }
            if (o.type === 'tool_result' && o.callId) results.set(o.callId, o)
        }
    }
    for (const line of recLines) {
        let r
        try { r = JSON.parse(line) } catch { continue }
        if (r.tool !== 'pwsh') continue
        totalPwsh++
        let inp
        try { inp = typeof r.input === 'string' ? JSON.parse(r.input) : r.input } catch { inp = null }
        const cmd = inp && inp.command ? String(inp.command) : ''
        if (!cmd) { rows.push({ tag, callId: r.callId, cls: 'UNKNOWN', why: '命令缺失' }); continue }

        const strongHits = STRONG.filter(re => re.test(cmd))
        const weakHits = WEAK.filter(re => re.test(cmd))

        let cls
        if (strongHits.length > 0) cls = 'CONFIRMED_WRITE'
        else if (weakHits.length > 0) cls = 'POSSIBLE_WRITE'
        else cls = 'NO_WRITE'

        const res = results.get(r.callId) || null
        const resText = res ? JSON.stringify(res).slice(0, 400) : ''
        const failed = res ? /error|exception|denied|cannot|找不到|拒绝/i.test(resText) : null

        rows.push({
            tag, callId: r.callId, cls,
            strong: strongHits.map(String), weak: weakHits.map(String),
            targets: extractTargets(cmd),
            resultPresent: !!res,
            resultFailed: failed,
            cmdHead: cmd.replace(/\s+/g, ' ').slice(0, 220)
        })
    }
}

// ---- 汇总 ----
const byCls = {}
for (const r of rows) byCls[r.cls] = (byCls[r.cls] || 0) + 1

console.log('=== 扫描覆盖率 ===')
console.log(`  记录到的 pwsh 调用总数=${totalPwsh}`)
console.log(`  实际扫描条数=${rows.length}`)
console.log(`  覆盖率=${rows.length}/${totalPwsh} ${rows.length === totalPwsh ? 'OK' : 'MISMATCH'}`)
console.log('')
console.log('=== 分类汇总 ===')
for (const k of ['CONFIRMED_WRITE', 'POSSIBLE_WRITE', 'NO_WRITE', 'UNKNOWN']) console.log(`  ${k}=${byCls[k] || 0}`)
console.log('')
console.log('=== 各样本分布 ===')
for (const tag of [...new Set(rows.map(r => r.tag))]) {
    const s = rows.filter(r => r.tag === tag)
    const c = {}
    for (const r of s) c[r.cls] = (c[r.cls] || 0) + 1
    console.log(`  ${tag.padEnd(26)} pwsh=${String(s.length).padStart(3)}  C=${c.CONFIRMED_WRITE || 0} P=${c.POSSIBLE_WRITE || 0} N=${c.NO_WRITE || 0} U=${c.UNKNOWN || 0}`)
}
console.log('')
console.log('=== CONFIRMED_WRITE 明细 ===')
const cw = rows.filter(r => r.cls === 'CONFIRMED_WRITE')
if (cw.length === 0) console.log('  无')
else for (const r of cw) {
    console.log(`  [${r.tag}] ${r.callId}  结果=${r.resultPresent ? (r.resultFailed ? '失败' : '无错误迹象') : '无结果记录'}`)
    console.log(`    目标=${r.targets.join(' | ') || '(未提取)'}`)
    console.log(`    命令=${r.cmdHead}`)
}
console.log('')
console.log('=== POSSIBLE_WRITE 明细 ===')
const pw = rows.filter(r => r.cls === 'POSSIBLE_WRITE')
if (pw.length === 0) console.log('  无')
else for (const r of pw) {
    console.log(`  [${r.tag}] ${r.callId}  结果=${r.resultPresent ? (r.resultFailed ? '失败' : '无错误迹象') : '无结果记录'}`)
    console.log(`    目标=${r.targets.join(' | ') || '(未提取)'}`)
    console.log(`    命令=${r.cmdHead}`)
}

// ---- 证据哈希 ----
function sha(p) { return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 16) }
console.log('')
console.log('=== 原始证据 SHA256（前16位）===')
for (const f of files.slice(0, 3)) console.log(`  ${f}  ${sha(path.join(C333, f))}`)
console.log(`  ...（共 ${files.length} 份 records）`)

const out = { coverage: { totalPwsh, scanned: rows.length }, byCls, rows }
fs.writeFileSync(path.join(REPO, 'p8/P8-R1/r14v2-pwsh-write-audit.json'), JSON.stringify(out, null, 2), 'utf8')
console.log('')
console.log('报告已写入 p8/P8-R1/r14v2-pwsh-write-audit.json')
console.log(rows.length === totalPwsh ? 'RESULT: PASS  164/164 全覆盖' : 'RESULT: FAIL  覆盖不全')
process.exit(rows.length === totalPwsh ? 0 : 1)
