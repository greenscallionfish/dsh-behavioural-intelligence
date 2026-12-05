const fs = require('fs');
const crypto = require('crypto');
const doc = fs.readFileSync('D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase1\\PHASE15-R2-ANALYSIS.md', 'utf8');
const ws = 'C:\\Users\\44762\\Documents\\deepseek-harness\\default-workspace\\cf-r2\\';
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase();
const checks = [
  ['doc four sessions', ['52b32685', 'e991c431', 'de0b1777', 'd5367959'].every(s => doc.includes(s))],
  ['doc execution finding', doc.includes('执行型也自然出现 CF')],
  ['doc BI-off', doc.includes('BI-off')],
  ['fixture js restored', sha(ws + 'discount.js') === '0700C6AE38C4142C571EF3F4F7B4CACF8E2A407C3C0345B108F9E19376E6E8C8'],
  ['fixture test restored', sha(ws + 'discount.test.js') === 'EB98337F6858D646956E9A522AAE6C3C1C1C74688EFCC43A621759ACEAB52CA9']
];
let ok = true;
for (const [n, p] of checks) { console.log(n + ':', p ? 'PASS' : 'FAIL'); if (!p) ok = false; }
console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
process.exit(ok ? 0 : 1);
