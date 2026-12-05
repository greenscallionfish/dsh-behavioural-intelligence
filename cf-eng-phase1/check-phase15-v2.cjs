const fs = require('fs');
const crypto = require('crypto');
const dir = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase1\\';
const doc = fs.readFileSync(dir + 'PHASE15-ANALYSIS-v2.md', 'utf8');
const ws = 'C:\\Users\\44762\\Documents\\deepseek-harness\\default-workspace\\cf-r2\\';
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase();
const sessions = ['52b32685', 'e991c431', 'de0b1777', 'd5367959', '13fa4d6a', '6f3e19cb', '8fa1e936', '9d37b291', '81aa50b8'];
const checks = [
  ['all 9 sessions', sessions.every(s => doc.includes(s))],
  ['three layers', doc.includes('任务骨架') && doc.includes('BI 寄存器') && doc.includes('任务措辞')],
  ['register claim', doc.includes('寄存器')],
  ['fixture js', sha(ws + 'discount.js') === '0700C6AE38C4142C571EF3F4F7B4CACF8E2A407C3C0345B108F9E19376E6E8C8'],
  ['fixture test', sha(ws + 'discount.test.js') === 'EB98337F6858D646956E9A522AAE6C3C1C1C74688EFCC43A621759ACEAB52CA9']
];
let ok = true;
for (const [n, p] of checks) { console.log(n + ':', p ? 'PASS' : 'FAIL'); if (!p) ok = false; }
console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
process.exit(ok ? 0 : 1);
