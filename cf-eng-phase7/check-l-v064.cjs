const fs = require('fs');
const crypto = require('crypto');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
function sha(p) { return crypto.createHash('sha256').update(fs.readFileSync(base + p)).digest('hex').toUpperCase(); }
const design = sha('PHASE7-L-DESIGN-v0.6.4.md');
const patch = sha('persona/p7-l-v0.6.4.patch.yml');
const acc = sha('PHASE7-L-V064-ACCEPTANCE.md');
const freeze = fs.readFileSync(base + 'PHASE7-L-V064-FREEZE.md', 'utf8');
const yml = fs.readFileSync(base + 'persona/p7-l-v0.6.4.patch.yml', 'utf8');
const checks = [
  ['design hash', freeze.includes(design)],
  ['patch hash', freeze.includes(patch)],
  ['acceptance hash', freeze.includes(acc)],
  ['conclusion-integrated', yml.includes('Conclusion-integrated qualification')],
  ['forbid tail-only', yml.includes('Do NOT state an unconditional conclusion')],
  ['positive when justified', yml.includes('never evade a justified judgment')],
  ['keeps v0.6.3', fs.existsSync(base + 'persona/p7-l-v0.6.3.patch.yml')],
  ['no D1', !yml.includes('D1 input defense')]
];
let ok = true;
for (const [n, x] of checks) { console.log(n + ':', x ? 'PASS' : 'FAIL'); if (!x) ok = false; }
console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
process.exit(ok ? 0 : 1);
