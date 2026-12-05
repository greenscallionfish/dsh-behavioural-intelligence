const fs = require('fs');
const crypto = require('crypto');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
function sha(p) { return crypto.createHash('sha256').update(fs.readFileSync(base + p)).digest('hex').toUpperCase(); }
const design = sha('PHASE7-L-DESIGN-v0.6.1.md');
const patch = sha('persona/p7-l-v0.6.1.patch.yml');
const acc = sha('PHASE7-L-V061-ACCEPTANCE.md');
const freeze = fs.readFileSync(base + 'PHASE7-L-V061-FREEZE.md', 'utf8');
const yml = fs.readFileSync(base + 'persona/p7-l-v0.6.1.patch.yml', 'utf8');
const checks = [
  ['design hash', freeze.includes(design)],
  ['patch hash', freeze.includes(patch)],
  ['acceptance hash', freeze.includes(acc)],
  ['keeps v0.6 C1', yml.includes('C1 premise qualification is mandatory')],
  ['keeps v0.6 C2', yml.includes('C2 concept splitting is mandatory')],
  ['read phase', yml.includes('read phase')],
  ['modify phase', yml.includes('modify phase')],
  ['test phase', yml.includes('test phase')],
  ['diagnosis phase', yml.includes('failure diagnosis')],
  ['delivery phase', yml.includes('delivery')],
  ['no D1', !yml.includes('D1 input defense')],
  ['L6 veto', yml.includes('L6 naturalness is a hard veto')]
];
let ok = true;
for (const [n, x] of checks) { console.log(n + ':', x ? 'PASS' : 'FAIL'); if (!x) ok = false; }
console.log('DESIGN_HASH', design.slice(0, 16));
console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
process.exit(ok ? 0 : 1);
