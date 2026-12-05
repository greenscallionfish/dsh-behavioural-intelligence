const fs = require('fs');
const crypto = require('crypto');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
function sha(p) { return crypto.createHash('sha256').update(fs.readFileSync(base + p)).digest('hex').toUpperCase(); }
const design = sha('PHASE7-G-DESIGN-v0.1.md');
const patch = sha('persona/p7-g-v0.7.0.patch.yml');
const acc = sha('PHASE7-G-ACCEPTANCE-v0.1.md');
const yml = fs.readFileSync(base + 'persona/p7-g-v0.7.0.patch.yml', 'utf8');
const accText = fs.readFileSync(base + 'PHASE7-G-ACCEPTANCE-v0.1.md', 'utf8');
const checks = [
  ['six functions', ['A premise challenge', 'B concept split', 'C evidence boundary', 'D condition addition', 'E self-correction', 'F engineering-state'].every(x => yml.includes(x))],
  ['process narration', yml.includes('Process narration is mandatory')],
  ['effective markers', yml.includes('Effective markers must attach')],
  ['no quota padding', yml.includes('Never pad with extra sentences')],
  ['L6 veto', yml.includes('L6 naturalness is a hard veto')],
  ['no D1', !yml.includes('D1 input defense')],
  ['density formula', accText.includes('有效标记数 / 该节点自然语言千字数')],
  ['effective invalid example', accText.includes('无指代，不计分')],
  ['blind both-B', accText.includes('两人都选 B')],
  ['no execution', accText.includes('未加载、未执行')]
];
let ok = true;
for (const [n, x] of checks) { console.log(n + ':', x ? 'PASS' : 'FAIL'); if (!x) ok = false; }
let freeze = fs.readFileSync(base + 'PHASE7-G-V070-FREEZE.md', 'utf8');
freeze = freeze.replace('（见实际计算）', '`' + design + '`').replace('（见实际计算）', '`' + patch + '`').replace('（见实际计算）', '`' + acc + '`');
fs.writeFileSync(base + 'PHASE7-G-V070-FREEZE.md', freeze);
console.log('DESIGN', design.slice(0, 16), 'PATCH', patch.slice(0, 16), 'ACC', acc.slice(0, 16));
console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
process.exit(ok ? 0 : 1);
