// YAML 安全性验证：把 FUSION 配置 + L2 规则行拼起来，用 js-yaml 解析并逐字回读
const fs = require('fs')
const yaml = require('C:/Users/44762/AppData/Roaming/npm/node_modules/@deepseek-ai/dsh/node_modules/js-yaml')

const basePath = 'C:/Users/44762/.dsh/profiles/p8-r15-b/cordis.patch.yml'
const docPath = process.argv[2] || 'D:/dsh-codex-behavioural-intelligence/p8/P8-R1/R1.6/R1.6-B-RULE-FINAL.md'

const base = fs.readFileSync(basePath, 'utf8')
const doc = fs.readFileSync(docPath, 'utf8')

const fence = '\u0060\u0060\u0060'
const start = doc.indexOf(fence + '\n')
if (start < 0) { console.log('FENCE_NOT_FOUND'); process.exit(2) }
const bodyStart = start + fence.length + 1
const end = doc.indexOf('\n' + fence, bodyStart)
if (end < 0) { console.log('FENCE_END_NOT_FOUND'); process.exit(2) }
const rule = doc.slice(bodyStart, end).trim()

console.log('rule_chars=' + rule.length)
console.log('rule_single_line=' + (rule.split('\n').length === 1))
console.log('rule_has_double_quote=' + rule.includes('"'))

const composed = base.replace(/\s*$/, '') + '\n      - "' + rule + '"\n'
let parsed
try {
  parsed = yaml.load(composed)
}
catch (e) {
  console.log('YAML_ERR ' + e.message)
  process.exit(1)
}

const dirs = parsed[0].config.extraDirectives
const last = dirs[dirs.length - 1]
console.log('directives_total=' + dirs.length)
console.log('parsed_chars=' + last.length)
console.log('roundtrip_equal=' + (last === rule))
if (last !== rule) {
  let i = 0
  while (i < Math.max(last.length, rule.length) && last[i] === rule[i]) i++
  console.log('first_diff_at=' + i)
  console.log('expected: ' + rule.slice(Math.max(0, i - 20), i + 20))
  console.log('parsed  : ' + last.slice(Math.max(0, i - 20), i + 20))
  process.exit(3)
}
console.log('RESULT: PASS  YAML 解析通过且逐字一致')
