const fs = require('fs');
const review = fs.readFileSync('D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase1\\PHASE14-REVIEW.md', 'utf8');
const invalid = fs.readFileSync('D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase1\\records\\FORMAL-S12-INVALID.md', 'utf8');
const conv = fs.readFileSync('D:\\dsh-plugins\\dsh-behavioral-intelligence\\src\\conversational.js', 'utf8');
const epi = fs.readFileSync('D:\\dsh-plugins\\dsh-behavioral-intelligence\\src\\epistemic.js', 'utf8');
const expr = fs.readFileSync('D:\\dsh-plugins\\dsh-behavioral-intelligence\\src\\expression.js', 'utf8');
const sessionTest = fs.readFileSync('C:\\Users\\44762\\Documents\\deepseek-harness\\default-workspace\\joint-pilot\\session.test.js', 'utf8');
const checks = [
  ['review saved', review.includes('PHASE 1.4') || review.includes('Phase 1.4')],
  ['review has BI finding', review.includes('Begin with the answer')],
  ['review has E4 dimensional', review.includes('L1 弱')],
  ['invalid label fixed to B', invalid.includes('被中止的 B 轮')],
  ['conv begin-with-answer', conv.includes('Begin with the answer')],
  ['epistemic local evidence', epi.includes('does not establish system-wide correctness')],
  ['expression marker', expr.includes('换句话说，……')],
  ['session.test.js has 12 tests', (sessionTest.match(/test\(/g) || []).length === 12]
];
let ok = true;
for (const [name, pass] of checks) { console.log(name + ':', pass ? 'PASS' : 'FAIL'); if (!pass) ok = false; }
console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
process.exit(ok ? 0 : 1);
