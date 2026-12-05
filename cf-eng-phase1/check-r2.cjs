const fs = require('fs');
const crypto = require('crypto');
const dir = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase1\\';
const v2 = fs.readFileSync(dir + 'PHASE13-ANALYSIS-v2.md', 'utf8');
const r2 = fs.readFileSync(dir + 'PHASE15-R2-DESIGN-v1.md', 'utf8');
const ws = 'C:\\Users\\44762\\Documents\\deepseek-harness\\default-workspace\\cf-r2\\';
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase();
const checks = [
  ['v2 exists', true],
  ['v2 corrections', v2.includes('修正记录') && v2.includes('场合化')],
  ['v2 A N/A', v2.includes('N/A')],
  ['r2 four groups', ['J-O', 'J-S', 'E-O', 'E-S'].every(g => r2.includes(g))],
  ['r2 skeleton', r2.includes('报告要求（必须按以下 7 项编号回答）')],
  ['r2 frozen hash js', r2.includes('0700C6AE38C4142C571EF3F4F7B4CACF8E2A407C3C0345B108F9E19376E6E8C8')],
  ['r2 frozen hash test', r2.includes('EB98337F6858D646956E9A522AAE6C3C1C1C74688EFCC43A621759ACEAB52CA9')],
  ['fixture js hash', sha(ws + 'discount.js') === '0700C6AE38C4142C571EF3F4F7B4CACF8E2A407C3C0345B108F9E19376E6E8C8'],
  ['fixture test hash', sha(ws + 'discount.test.js') === 'EB98337F6858D646956E9A522AAE6C3C1C1C74688EFCC43A621759ACEAB52CA9']
];
let ok = true;
for (const [n, p] of checks) { console.log(n + ':', p ? 'PASS' : 'FAIL'); if (!p) ok = false; }
console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
process.exit(ok ? 0 : 1);
