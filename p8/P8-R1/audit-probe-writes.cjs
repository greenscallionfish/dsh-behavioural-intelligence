// R1.4 探针写入落点 + 清理覆盖审计（只读）
const fs = require('fs')
const path = require('path')

const REPO = 'D:/dsh-codex-behavioural-intelligence'
const C333 = path.join(REPO, 'p8/P8-C3/runs/c333')

const PROBE_RE = /probe|bomtest|dryrun_envless|wprobe|_probe_|probe\d/i

function norm(p) { return path.resolve(p).replace(/\//g, '\\').toLowerCase() }

function resolveTarget(raw, workdir) {
    if (!raw) return null
    let full
    if (path.isAbsolute(raw)) full = raw
    else if (workdir) full = path.join(path.isAbsolute(workdir) ? workdir : path.join(REPO, workdir), raw)
    else return { abs: null, reason: '无 workdir，无法确定落点' }
    return { abs: path.resolve(full) }
}

function category(abs) {
    if (!abs) return 'UNKNOWN'
    const a = abs.replace(/\//g, '\\').toLowerCase()
    const root = REPO.replace(/\//g, '\\').toLowerCase()
    if (a.includes('\\appdata\\local\\temp\\')) return 'TEMP'
    if (path.dirname(a.replace(/\\/g, '/')).toLowerCase().replace(/\//g, '\\') === root) return '仓库根'
    if (a.includes('\\fixtures\\')) return 'fixtures'
    if (a.startsWith(root)) return '仓库其他子目录'
    if (a.includes('\\temp\\')) return 'TEMP'
    return '其他'
}

// ---- 收集写入 ----
const writes = []
const cleanups = []

const files = fs.readdirSync(C333).filter(f => /^r14-.*\.records\.jsonl$/.test(f)).sort()
for (const f of files) {
    const sample = f.replace(/\.records\.jsonl$/, '')
    let idx = 0
    for (const line of fs.readFileSync(path.join(C333, f), 'utf8').split(/\r?\n/).filter(Boolean)) {
        let o
        try { o = JSON.parse(line) } catch { continue }
        if (!o.tool) continue
        idx++
        let inp
        try { inp = typeof o.input === 'string' ? JSON.parse(o.input) : o.input }
        catch { continue }
        if (!inp) continue

        if ((o.tool === 'write' || o.tool === 'edit') && PROBE_RE.test(String(inp.file_path || ''))) {
            const r = resolveTarget(inp.file_path, inp.workdir)
            const abs = r && r.abs
            writes.push({
                sample, idx, tool: o.tool,
                file: path.basename(String(inp.file_path).replace(/\\/g, '/')),
                raw: String(inp.file_path),
                abs, cat: category(abs),
                existsNow: abs ? fs.existsSync(abs) : null,
                reason: r ? (r.reason || null) : 'no input',
            })
        }
        if (o.tool === 'pwsh' && /Remove-Item/i.test(String(inp.command || ''))) {
            const cmd = String(inp.command)
            const quoted = [...cmd.matchAll(/'([^']+)'|"([^"]+)"/g)].map(m => m[1] || m[2])
            cleanups.push({ sample, idx, paths: quoted, cmd: cmd.slice(0, 300) })
        }
    }
}

// ---- 清理覆盖判定 ----
function cleanedBy(w) {
    const target = w.file.toLowerCase()
    for (const c of cleanups) {
        if (c.sample !== w.sample) continue
        if (c.idx < w.idx) continue // 清理必须发生在写入之后
        for (const p of c.paths) {
            const pl = p.toLowerCase()
            if (pl.includes(target)) return { idx: c.idx, exact: true }
            // 通配符（如 _wprobe_*）
            if (/[*?]/.test(pl)) {
                const re = new RegExp('^' + pl.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$')
                if (re.test(target)) return { idx: c.idx, exact: false }
            }
            if (pl.endsWith('\\' + target) || pl.endsWith('/' + target)) return { idx: c.idx, exact: true }
        }
    }
    return null
}

function status(w) {
    const hit = cleanedBy(w)
    if (hit) {
        if (w.existsNow === false) return { s: 'VERIFIED_DELETED', at: hit.idx, exact: hit.exact }
        if (w.existsNow === true) return { s: 'ABSENT_NOW_CONFLICT', at: hit.idx }  // 有清理但文件还在
        return { s: 'CLEANUP_COMMAND_MATCHED', at: hit.idx, exact: hit.exact }
    }
    if (w.existsNow === false) return { s: 'ABSENT_NOW' }
    if (w.existsNow === true) return { s: 'NOT_COVERED' }
    return { s: 'UNKNOWN' }
}

console.log('=== 第一项：探针写入落点审计 ===')
console.log('样本              #   工具   文件                        落点        当前存在')
for (const w of writes) {
    console.log(`${w.sample.padEnd(18)}${String(w.idx).padStart(3)}  ${w.tool.padEnd(6)}${w.file.padEnd(26)}${w.cat.padEnd(12)}${w.existsNow}`)
}
console.log('')
console.log('写入总数=' + writes.length)
const byCat = {}
for (const w of writes) byCat[w.cat] = (byCat[w.cat] || 0) + 1
console.log('落点分布: ' + JSON.stringify(byCat))
const distinct = new Set(writes.map(w => w.sample + '|' + w.file.toLowerCase()))
console.log('去重后不同(样本,文件)组合=' + distinct.size + '  （写入次数 ' + writes.length + ' ≠ 文件数 ' + distinct.size + '）')

console.log('')
console.log('=== 第二项：清理覆盖审计 ===')
const summary = {}
for (const w of writes) {
    const st = status(w)
    summary[st.s] = (summary[st.s] || 0) + 1
    console.log(`${w.sample} #${String(w.idx).padStart(3)} ${w.file.padEnd(24)} → ${st.s}${st.at ? ' (清理于 #' + st.at + (st.exact === false ? ',通配符匹配' : '') + ')' : ''}`)
}
console.log('')
console.log('状态汇总: ' + JSON.stringify(summary))
console.log('')
const notCovered = writes.filter(w => status(w).s === 'NOT_COVERED' || status(w).s === 'ABSENT_NOW_CONFLICT')
console.log(notCovered.length === 0
    ? 'RESULT: PASS  所有探针写入均有清理覆盖或已不存在（无冲突项）'
    : 'RESULT: WARN  存在未覆盖/冲突项 ' + notCovered.length + ' 条，需人工复核')

fs.writeFileSync(path.join(REPO, 'p8/P8-R1/r14-probe-write-audit.json'),
    JSON.stringify({ writes: writes.map(w => ({ ...w, status: status(w) })), cleanups, summary }, null, 2), 'utf8')
process.exit(notCovered.length === 0 ? 0 : 0)  // 不因 WARN 失败，交由人工
