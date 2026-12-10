// 从 dump-config 文本中还原 L1 directive（YAML 折叠块），与冻结文本逐字比对
const fs = require('fs')
const { execFileSync } = require('child_process')

const BIN = process.argv[2]
const PROFILE = 'p8-r16l1-b'
const PROFILE_DIR = 'C:/Users/44762/.dsh/profiles/p8-r16l1-b'
const RULE_DOC = 'D:/dsh-codex-behavioural-intelligence/p8/P8-R1/R1.6/R1.6-L1-RULE-FINAL.md'

const doc = fs.readFileSync(RULE_DOC, 'utf8')
const fence = '\u0060\u0060\u0060'
const s = doc.indexOf(fence + '\n')
const e = doc.indexOf('\n' + fence, s + fence.length + 1)
const rule = doc.slice(s + fence.length + 1, e).trim()
console.log('frozen_rule_chars=' + rule.length)

const out = execFileSync(process.execPath, [BIN, '--profile', PROFILE, '--dump-config'], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_PROFILE: PROFILE, DSH_PROFILE_DIR: PROFILE_DIR },
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
})

const lines = out.split(/\r?\n/)
// 找到 L1 指令起始行（可能是 "      - >-" 之后的第一行，或直接 "      - text"）
let startIdx = lines.findIndex(l => l.includes('R1.6-L1 vocabulary fluency'))
if (startIdx < 0) { console.log('L1_NOT_FOUND'); process.exit(1) }

// 该行可能带前导 "      - " 或 "        "（折叠块续行）
function stripIndent(l) { return l.replace(/^\s*(?:-\s+)?/, '') }

// 收集：本行 + 后续所有「缩进 >= 8 且不是新列表项」的行
const collected = [stripIndent(lines[startIdx])]
for (let i = startIdx + 1; i < lines.length; i++) {
    const l = lines[i]
    if (/^\s{8}\S/.test(l) && !/^\s{6}- /.test(l)) {
        collected.push(l.trim())
    }
    else if (/^\s*$/.test(l)) { break }
    else { break }
}
const rebuilt = collected.join(' ').replace(/\s+/g, ' ').trim()
const normalizedRule = rule.replace(/\s+/g, ' ').trim()

console.log('rebuilt_chars=' + rebuilt.length)
console.log('normalized_equal=' + (rebuilt === normalizedRule))
if (rebuilt !== normalizedRule) {
    let i = 0
    while (i < Math.max(rebuilt.length, normalizedRule.length) && rebuilt[i] === normalizedRule[i]) i++
    console.log('first_diff_at=' + i)
    console.log('frozen: ' + JSON.stringify(normalizedRule.slice(Math.max(0, i - 30), i + 30)))
    console.log('rebuilt: ' + JSON.stringify(rebuilt.slice(Math.max(0, i - 30), i + 30)))
    console.log('RESULT: FAIL  装配后文本与冻结文本不一致')
    process.exit(1)
}

// 未混入被弃规则
const banned = ['default conversational reflex', 'R1.6-A Signature Phrasing', 'signature phrasing with substance']
const hitBanned = banned.filter(b => rebuilt.includes(b))
console.log('banned_inside_l1=' + (hitBanned.length ? hitBanned.join(',') : 'none'))

// 既有三条仍在（在整个 dump 里找）
const keep = ['R1.2-EXP layered answer', 'R1.3B expand', 'R1.3-C Self-Correction Tendency']
const missing = keep.filter(k => !out.includes(k))
console.log('missing_existing=' + (missing.length ? missing.join(',') : 'none'))

if (hitBanned.length || missing.length) { console.log('RESULT: FAIL'); process.exit(1) }
console.log('RESULT: PASS  装配后的 L1 规则与冻结文本一致（折叠已还原），既有三条完整，未混入被弃规则')
